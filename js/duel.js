// duel.js — a table for two in any card game with hidden cards. One browser, the
// host, runs the game and tells the other only what that player may see.
// Playing alone is the same table with nobody on the line.
//
// The rules object gives: start(random, first), act(state, seat, action, emit, random),
// view(state, seat), check(view), over(state) and winner(state) (0, 1 or null for a draw).
// worth(state), if there, says how many games the win counts as.
// deals(state), if there, says who deals the next game: a seat, or null to start afresh.
// options(), if given, is asked when a game starts and handed to start as a third argument.
//
// show(frames) is handed what happened: [{ e: event or null, v: view after it }].
// change() says that something about the people changed.

// Steps that both players take on their own, often at the same moment: throwing to the crib, going on
// to the next round, agreeing to the count, another game. The other's does not change what yours means
const APART = ['discard', 'ready', 'show', 'agree', 'again'];

class Duel {
  constructor({ id, rules, net = null, name = 'You', other = null, saved = null, keep = () => {}, show, change = () => {}, options = () => undefined, random = Math.random }) {
    Object.assign(this, { id, rules, net, name, keep, show, change, options, random });
    this.t = null;          // host only: { s, cid, other, wins, again, n }
    this.seen = null;       // guest only: the last table we were told about
    this.knock = null;      // someone asking for the place of a player who dropped out
    this.full = this.down = this.asked = this.stopped = this.left = false; // left: they got up from the table
    if (!net) this.t = this.usable(saved) || this.fresh(null, other || 'Computer');
    else this.saved = saved;
  }

  fresh(cid, other) { return { s: this.begin(), cid, other, wins: [0, 0], again: [false, false], n: 0, g: 0 }; }
  begin(first) { return this.rules.start(this.random, first, this.options()); }
  usable(t) {
    try { return t && t.s && this.rules.check(this.rules.view(t.s, 0)) && Array.isArray(t.wins) && Array.isArray(t.again) ? t : null; } catch (err) { return null; }
  }

  get hosting() { return !this.net || this.net.isHost(); }
  get me() { return this.hosting ? 0 : 1; }
  get playing() { return Boolean(this.hosting ? this.t && this.t.s : this.seen); }
  get view() { return this.hosting ? this.rules.view(this.t.s, 0) : this.seen.view; }
  get them() { return this.known(this.hosting ? this.t.cid : this.net.host, this.hosting ? this.t.other : this.seen.other); }
  known(cid, name) { return this.net && this.net.called ? this.net.called(cid, name) : name; }
  // The browsers of the others at the table, by seat
  get others() { const cid = this.net && (this.hosting ? this.t && this.t.cid : this.net.host); return cid ? [{ i: 1 - this.me, cid }] : []; }
  // Which game at this table it is, the same number for everyone
  get round() { return this.hosting ? this.t.g || 0 : this.seen.g; }
  get wins() { return this.hosting ? this.t.wins : this.seen.wins; }
  get again() { return this.hosting ? this.t.again : this.seen.again; }
  get here() { return !this.net || this.net.peers.includes(this.hosting ? this.t && this.t.cid : this.net.host); }

  // The host runs the game, so a guest can only play while the host is there
  get open() { return this.hosting || (!this.down && this.here); }

  // ---- playing ----
  act(action) {
    if (this.stopped || !this.playing) return false;
    if (this.hosting) return this.apply(0, action);
    if (!this.open) return false;
    this.tell(this.net.host, { do: 'act', action, n: this.seen.n });
    return true;
  }
  // Does the computer play this seat?
  minds(seat) { return !this.net && seat !== 0; }
  // Who has said yes to another game, and who has yet to
  get votes() { const [mine, theirs] = this.again; return { mine, yes: theirs ? [this.them] : [], no: theirs ? [] : [this.them] }; }
  // A computer player's move, when playing alone. Some games have more than one of them
  answer(action, seat = 1) { return !this.net && this.apply(seat, action); }

  apply(seat, action) {
    const { t, rules } = this, frames = [[], []];
    if (!t || !t.s || !action) return false;
    const emit = e => [0, 1].forEach(i => frames[i].push({ e, v: rules.view(t.s, i) }));
    const asked = () => rules.over(t.s) ? !t.again[1] : rules.view(t.s, 1).waiting.includes(1), was = asked() && t.s.phase, game = t.g;
    if (action.type === 'again') {
      if (!rules.over(t.s) || t.again[seat]) return false;
      t.again[seat] = true;
      if (this.net && !t.again[1 - seat]) { this.spread(frames, was && asked()); return true; }
      const first = rules.deals ? rules.deals(t.s) : rules.winner(t.s) === null ? null : 1 - rules.winner(t.s); // the loser gets the better seat
      t.s = this.begin(first === null ? undefined : first);
      t.again = [false, false];
      t.g = (t.g || 0) + 1;
      emit({ type: 'deal', seat: t.s.dealer });
    } else {
      const before = rules.over(t.s);
      if (!rules.act(t.s, seat, action, emit, this.random)) return false;
      if (!before && rules.over(t.s) && rules.winner(t.s) in t.wins) t.wins[rules.winner(t.s)] += rules.worth ? rules.worth(t.s) : 1;
    }
    this.spread(frames, seat === 0 && APART.includes(action.type) && t.g === game && was === t.s.phase && asked());
    return true;
  }

  // still: the guest is waited for just as before, so what they press on the table they saw last still counts (t.since)
  spread(frames, still = false) {
    frames.forEach((f, i) => { if (f.length) f[f.length - 1].v = this.rules.view(this.t.s, i); }); // end on how things stand now
    const { t } = this;
    t.since = still ? t.since ?? t.n : t.n + 1;
    t.n++;
    this.keep(this.t);
    if (this.t.cid) this.inform(frames[1]);
    if (frames[0].length) this.show(frames[0]); else this.change();
  }
  inform(frames) {
    const { t } = this;
    this.tell(t.cid, { do: 'table', n: t.n, g: t.g || 0, other: this.name, wins: [t.wins[1], t.wins[0]], again: [t.again[1], t.again[0]],
      frames: frames && frames.length ? frames : [{ e: null, v: this.rules.view(t.s, 1) }], first: !frames });
  }

  // n: they saw the same table, or one that differs only in what we did on our own
  fits({ n, action }) {
    const { t } = this;
    return n === t.n || (n >= t.since && n < t.n && Boolean(action) && APART.includes(action.type));
  }

  // ---- people ----
  tell(to, data) { this.net.send(to, { type: 'duel', game: this.id, ...data }); }
  handlers() {
    return {
      onOpen: () => { this.down = this.asked = false; this.change(); },
      onDown: () => { this.down = true; this.change(); },
      onRoster: () => this.roster(),
      onWho: () => { if (!this.stopped) this.change(); },
      onMessage: (from, data) => { if (data && data.type === 'duel' && data.game === this.id && !this.stopped) this.hear(from, data); },
    };
  }
  stop() { this.stopped = true; }
  async leave() { this.tell(this.hosting ? this.t && this.t.cid : this.net.host, { do: 'left' }); await this.net.sent(); }

  roster() {
    if (this.stopped) return;
    this.down = false;
    if (this.net.isHost()) {
      if (!this.t) {
        this.seen = null;
        const old = this.saved && this.usable(this.saved);
        this.t = old || { s: null, cid: null, other: '', wins: [0, 0], again: [false, false], n: 0, g: 0 };
        this.tell(null, { do: 'who' }); // anyone already here: say hello again
        if (old) this.show([{ e: null, v: this.view }]);
      }
      if (this.knock && !this.net.peers.includes(this.knock.cid)) this.knock = null;
    } else {
      const there = this.net.peers.includes(this.net.host);
      if (!there || (this.full && this.net.peers.length < this.crowd)) this.asked = false; // or somebody left a full table: ask again
      this.crowd = this.net.peers.length;
      if (!there) return this.change();
      if (!this.asked) this.hello();
    }
    this.change();
  }
  hello() { this.asked = true; this.tell(this.net.host, { do: 'hello', name: this.name, v: 2 }); }

  hear(from, data) {
    if (this.hosting) {
      const { t } = this;
      if (!t) return;
      if (data.do === 'left' && t.cid && from === t.cid) { t.cid = null; this.left = true; this.keep(t); this.change(); return; }
      if (data.do === 'hello') {
        const name = cleanName(data.name) || 'Guest';
        if (!t.cid || t.cid === from) t.old = !(data.v >= 2); // a page from before the capture game of Go cannot show it
        if (t.cid === from) { this.left = false; t.other = name; this.keep(t); this.inform(); if (this.knock) { this.tell(this.knock.cid, { do: 'full' }); this.knock = null; } }
        else if (!t.cid) this.seat(from, name);
        else if (!this.net.peers.includes(t.cid)) { this.knock = { cid: from, name }; this.tell(from, { do: 'wait' }); }
        else this.tell(from, { do: 'full' });
        this.change();
      } else if (data.do === 'act' && from === t.cid && this.fits(data)) this.apply(1, data.action);
      else if (data.do === 'act' && from === t.cid) this.inform();
      return;
    }
    if (from !== this.net.host) return;
    if (data.do === 'left') { this.left = true; this.change(); return; }
    if (data.do === 'who') this.hello();
    if (data.do === 'full' || data.do === 'wait') { this.full = data.do === 'full'; this.waiting = data.do === 'wait'; this.change(); }
    if (data.do !== 'table' || !Array.isArray(data.frames) || !data.frames.length || data.frames.length > 40) return;
    const two = (l, ok) => Array.isArray(l) && l.length === 2 && l.every(ok);
    if (!Number.isInteger(data.n) || !two(data.wins, Number.isInteger) || !two(data.again, x => typeof x === 'boolean')) return;
    if (!data.frames.every(f => f && this.rules.check(f.v) && f.v.me === 1 && (f.e === null || (typeof f.e === 'object' && typeof f.e.type === 'string')))) return;
    if (this.seen && !data.first && data.n <= this.seen.n) return;
    const quiet = this.seen && this.seen.n !== data.n - 1 && !data.first;
    this.full = this.waiting = this.left = false;
    this.keep(null, from); // the game is theirs to keep; remember who has it
    this.seen = { n: data.n, g: Number.isInteger(data.g) ? data.g : 0, other: cleanName(data.other) || 'Your friend', wins: data.wins, again: data.again, view: data.frames[data.frames.length - 1].v };
    // wins and again are numbered from our side; seats in the view are the host's
    this.show(quiet ? data.frames.slice(-1) : data.frames);
  }

  seat(cid, name) {
    const { t } = this;
    this.left = false;
    Object.assign(t, { cid, other: name, again: [false, false] });
    if (t.s) t.since = ++t.n; else t.s = this.begin(); // n stays 0 until someone plays
    this.keep(t);
    this.inform();
    this.show([{ e: null, v: this.view }]);
  }
  // Someone new asks for the place of the player who dropped out
  get offer() { return this.knock && { cid: this.knock.cid, seat: 1 }; }
  // offer: what the host was shown. If that has changed since, they are asked again
  letIn(yes, offer = this.offer) {
    const k = this.knock;
    if (!k || !offer || offer.cid !== k.cid) { this.change(); return; }
    this.knock = null;
    if (k && yes) this.seat(k.cid, k.name);
    else if (k) this.tell(k.cid, { do: 'full' });
    this.change();
  }
}

const cleanName = name => typeof name === 'string' ? [...name.replace(/[<>&"'`\u0000-\u001f\u007f]/g, '').trim()].slice(0, 16).join('') : '';

if (typeof module !== 'undefined') module.exports = { Duel, cleanName };
