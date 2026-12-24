// kata.js — asks KataGo about a position and remembers the answer, so the coach
// and the computer never pay twice for the same board.
//
// look(moves, size) promises { lead, win, own, best }: how far ahead black is in points, how likely black is to win,
// who holds each point (1 black, -1 white), and the good moves, best first.
// read(view) is the same for a player about to move, and checks whether passing is safe.

const kata = {
  VISITS: 200,
  worker: null,
  waiting: new Map(),
  looks: new Map(), // answers, or promises of them
  known: new Map(), // only the answers
  asked: 0,
  failed: 0,       // when it last stopped or did not load. It gets another try after a while
  broken: typeof SharedArrayBuffer === 'undefined' || !self.crossOriginIsolated, // it needs threads

  start(size) {
    this.size = size;
    this.worker = new Worker('js/kata-worker.js');
    this.up = new Promise((done, fail) => {
      this.worker.onmessage = ({ data }) => {
        if (data.up) done();
        if (data.fail) { fail(new Error(data.fail)); this.stop(data.fail); }
        if (data.line && data.line[0] === '{') {
          const r = JSON.parse(data.line), w = this.waiting.get(r.id);
          if (w) { this.waiting.delete(r.id); if (r.error) w.fail(new Error(r.error)); else w.done(r); }
        }
      };
      this.worker.onerror = e => { fail(new Error('the engine did not load')); this.stop(e.message); };
    });
    this.up.catch(() => {});
    this.worker.postMessage({ threads: Math.max(1, Math.min(4, navigator.hardwareConcurrency || 2)), size });
  },
  stop(why) { // the game goes on without it
    console.warn('KataGo stopped:', why);
    this.failed = Date.now();
    this.waiting.forEach(w => w.fail(new Error('the engine stopped')));
    this.waiting.clear();
    this.worker.terminate();
    this.worker = null;
  },

  // Two passes in a row change nothing on the board, and would tell KataGo that the game is over
  plain(moves) { const l = []; for (const p of moves) if (p < 0 && l[l.length - 1] === -1) l.pop(); else l.push(p); return l; },
  have(moves, size) { return this.known.get(`${size}:${this.plain(moves)}`); },

  look(moves, size, visits = this.VISITS) {
    const list = this.plain(moves), key = `${size}:${list}${visits === this.VISITS ? '' : ` in ${visits}`}`;
    if (this.looks.has(key)) return this.looks.get(key);
    const answer = this.ask(list, size, visits).then(r => { this.known.set(key, r); return r; });
    this.looks.set(key, answer);
    answer.catch(() => this.looks.delete(key));
    if (this.looks.size > 60) { const old = this.looks.keys().next().value; this.looks.delete(old); this.known.delete(old); }
    return answer;
  },
  // The same for a player about to move. When passing looks right, it also finds what passing would cost.
  async read(v) {
    const look = await this.look(v.moves, v.size);
    if (look.after == null && !coach.top(v, look)) look.after = (await this.look([...v.moves, -1], v.size)).lead;
    return look;
  },
  // Two more looks for the coach's words: after the best move, and after a pass. Nothing if they do not come
  async stakes(v, look) {
    const best = coach.top(v, look);
    if (!best) return null;
    return Promise.all([this.look([...v.moves, best.p], v.size), this.look([...v.moves, -1], v.size)]).then(([best, pass]) => ({ best, pass }), () => null);
  },
  async ask(list, size, visits) {
    if (this.broken) throw new Error('no engine');
    if (!this.worker && Date.now() - this.failed < 15000) throw new Error('the engine did not load');
    if (!this.worker) this.start(size);
    await this.up;
    const id = String(++this.asked);
    const r = await new Promise((done, fail) => {
      this.waiting.set(id, { done, fail });
      this.worker.postMessage(JSON.stringify({ id, moves: list.map((p, i) => ['BW'[i % 2], go.name(p, size)]), rules: 'chinese', komi: go.KOMI, boardXSize: size, boardYSize: size, maxVisits: visits, includeOwnership: true }));
    });
    return { lead: r.rootInfo.scoreLead, win: r.rootInfo.winrate, own: r.ownership, best: r.moveInfos.sort((a, b) => a.order - b.order).map(m => ({ p: go.point(m.move, size), lead: m.scoreLead, visits: m.visits })) };
  },
};
