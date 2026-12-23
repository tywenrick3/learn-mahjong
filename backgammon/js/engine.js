// engine.js — asks the wildbg worker questions and hands back promises.

const engine = {
  worker: null,
  waiting: new Map(),
  nextId: 0,

  start() {
    this.worker = new Worker('js/engine-worker.js', { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      const w = this.waiting.get(data.id);
      if (!w) return;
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

  ask(question) {
    if (!this.worker) this.start();
    return new Promise((done, fail) => {
      const id = ++this.nextId;
      this.waiting.set(id, { done, fail });
      this.worker.postMessage({ id, ...question });
    });
  },
};
