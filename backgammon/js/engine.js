// engine.js — asks the wildbg worker questions and hands back promises.

const engine = {
  worker: null,
  waiting: new Map(),
  nextId: 0,
  up: false, // has it answered yet?

  start() {
    this.worker = new Worker('js/engine-worker.js', { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      const w = this.waiting.get(data.id);
      if (!w) return;
      if (!data.error) engine.up = true;
      this.waiting.delete(data.id);
      if (data.error) w.fail(new Error(data.error)); else w.done(data.result);
    };
    // the worker itself could not load: answer everyone, and start afresh next time
    this.worker.onerror = () => {
      this.waiting.forEach(w => w.fail(new Error('the engine did not load')));
      this.waiting.clear();
      this.worker.terminate();
      this.worker = null;
    };
  },

  // Every legal turn, best first: [{ position, equity, probabilities, ... }]
  analyze(position, dice) { return this.ask({ type: 'analyze', position, dice }).then(r => r.moves); },

  // The chances of the player about to roll: { equity, phase, probabilities }
  evaluate(position) { return this.ask({ type: 'evaluate', position }); },

  // The same answer, for a turn that cannot wait: while the engine is still being
  // fetched it gives up after a moment, and the computer plays without it
  soon(answer) {
    if (this.up) return answer;
    return Promise.race([answer, new Promise((_, fail) => setTimeout(fail, 2500, new Error('the engine is not here yet')))]);
  },

  ask(question) {
    if (!this.worker) this.start();
    return new Promise((done, fail) => {
      const id = ++this.nextId;
      this.waiting.set(id, { done, fail });
      this.worker.postMessage({ id, ...question });
    });
  },
};
