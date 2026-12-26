// brain.js — asks the worker about a table and remembers the answer, so the coach and
// the computer never pay twice for the same one. Without a worker it thinks here.

const brain = {
  worker: null,
  waiting: new Map(),
  answers: new Map(),
  next: 0,
  broken: typeof Worker === 'undefined',

  start() {
    this.worker = new Worker('js/brain-worker.js');
    this.worker.onmessage = ({ data }) => {
      const w = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if (w) w.done(data.error ? think[w.ask](...w.about) : data.said);
    };
    this.worker.onerror = () => { // it could not load
      this.broken = true;
      this.waiting.forEach(w => w.done(think[w.ask](...w.about)));
      this.waiting.clear();
    };
  },
  ask(ask, ...about) {
    return new Promise(done => {
      if (this.broken) { done(think[ask](...about)); return; }
      if (!this.worker) this.start();
      this.waiting.set(++this.next, { ask, about, done });
      this.worker.postMessage({ id: this.next, ask, about });
    });
  },
  // deals: how many ways the hidden cards are dealt out, if not the usual number
  rate(view, deals) {
    const key = JSON.stringify([deals, view.me, view.phase, view.hands, view.table, view.gone.length, view.known, view.left, view.limit, view.opener, view.trump, view.attacker, view.defender, view.adder, view.passed, view.out, view.teams, view.slot, view.swap, view.transfer]);
    if (!this.answers.has(key)) {
      this.answers.set(key, this.ask('rate', view, deals));
      if (this.answers.size > 100) this.answers.delete(this.answers.keys().next().value);
    }
    return this.answers.get(key);
  },
  outlook(s, me) { return this.ask('outlook', s, me); },
};
