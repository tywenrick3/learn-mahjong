// brain.js — asks the worker about a position and remembers the answer, so the coach
// and the computer never pay twice for the same board.

const brain = {
  FULL: { nodes: 220000, lines: 3 },   // what the coach goes by
  QUICK: { nodes: 5000, lines: 4 },    // for a computer player that does not see far
  worker: null,
  waiting: new Map(),
  looks: new Map(),
  next: 0,
  broken: typeof Worker === 'undefined',

  start() {
    this.worker = new Worker('js/brain-worker.js');
    this.worker.onmessage = ({ data }) => {
      const w = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if (w) { if (data.error) w.fail(new Error(data.error)); else w.done(data.look); }
    };
    // it could not load: answer everyone, and start afresh next time
    this.worker.onerror = () => {
      this.waiting.forEach(w => w.fail(new Error('the engine did not load')));
      this.waiting.clear();
      this.worker.terminate();
      this.worker = null;
    };
  },
  // v needs only from and moves. Options are FULL or QUICK.
  look(v, options = this.FULL) {
    const key = `${options.nodes} ${v.from} ${v.moves.join(' ')}`;
    if (!this.looks.has(key)) {
      const answer = new Promise((done, fail) => {
        if (!this.worker) this.start();
        this.waiting.set(++this.next, { done, fail });
        this.worker.postMessage({ id: this.next, from: v.from, moves: v.moves, options });
      });
      answer.catch(() => this.looks.delete(key));
      this.looks.set(key, answer);
      if (this.looks.size > 600) this.looks.delete(this.looks.keys().next().value);
    }
    return this.looks.get(key);
  },
};
