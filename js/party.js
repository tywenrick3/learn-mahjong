// party.js — a friends' table for two, three or four, built on the table for two in
// duel.js. One browser, the host's, runs the game and tells each person only what their
// seat may see. With more than two, the host starts the game when everyone is there,
// the computer sits in the empty seats, and it plays for anyone who drops out until
// they are back.
//
// The rules object also gives tally(state): the seats a finished game counts for, and
// loose(action): may this be done at any moment, whatever others did meanwhile?
// options() must give players. bots are names for the computer's seats, and first(options)
// may give the order in which seats are filled.

if (typeof module !== 'undefined') Object.assign(globalThis, require('./duel.js'));

class Party extends Duel {
  constructor(o) {
    super(o);
    this.bots = o.bots || ['Computer'];
    this.first = o.first || (() => [1, 2, 3]);
    this.grace = o.grace === undefined ? 8000 : o.grace; // how long someone may be gone before the computer plays for them
    this.knocks = [];     // people asking for a place in a game under way
    this.people = null;   // guest only: who sits where, as the host tells it
    this.seat = null;     // guest only: which seat is ours
  }

  usable(t) {
    try {
      const n = t.seats.length;
      return [2, 3, 4].includes(n) && t.opts.players === n && t.seats.every(p => p && typeof p.name === 'string') && t.seats[0].cid
        && [t.tally, t.again].every(l => Array.isArray(l) && l.length === n) && [t.n, t.m, t.g].every(Number.isInteger)
        && (t.s === null || (t.s.hands.length === n && this.rules.check(this.rules.view(t.s, 0)))) ? t : null;
    } catch (err) { return null; }
  }
  begin(first) { return this.rules.start(this.random, first, this.t.opts); }

  // ---- who is who ----
  get size() { return this.hosting ? this.t ? this.t.seats.length : 0 : this.people ? this.people.length : 0; }
  get many() { return this.size > 2; }
  get me() { return this.hosting ? 0 : this.seat; }
  get playing() { return Boolean(this.hosting ? this.t && this.t.s : this.seen && this.people); }
  // Everyone at the table: { name, is: 'host', 'here', 'away', 'left' or 'computer' }
  get everyone() {
    if (!this.hosting) return (this.people || []).map(p => ({ ...p, name: this.known(p.cid, p.name) }));
    return this.t ? this.t.seats.map((p, i) => ({ name: this.known(p.cid, p.name), cid: p.cid, is: !i ? 'host' : !p.cid ? 'computer' : p.gone ? 'left' : p.away ? 'away' : 'here' })) : [];
  }
  get teams() { return this.hosting ? Boolean(this.t.opts.teams) : this.told.teams; }
  get others() { return this.everyone.map((p, i) => ({ i, cid: p.cid })).filter(p => p.cid && p.i !== this.me); }
  get round() { return this.hosting ? this.t.g : this.seen.g; }
  nameOf(seat) { const p = this.everyone[seat]; return p ? p.name : 'Computer'; }
  // With two this is the other person. With more it is the host, whom a guest cannot play without
  get them() { return this.hosting ? this.many ? '' : this.nameOf(1) : this.nameOf(0); }
  get here() { return !this.net.host ? false : this.hosting ? this.many || (this.t ? this.everyone[1].is === 'here' : true) : this.net.peers.includes(this.net.host); }
  get left() { return this.hosting ? !this.many && this.size > 0 && this.everyone[1].is === 'left' : Boolean(this.closed); }
  set left(x) { this.closed = x; }
  get knock() { return this.knocks ? this.knocks[0] || null : null; }
  set knock(x) { /* kept as a list here */ }
  get tally() { return this.hosting ? this.t.tally : this.told.tally; }
  get wins() { return this.many ? [0, 0] : [this.tally[this.me], this.tally[1 - this.me]]; }
  // Who else has said yes to another game, and who has yet to
  get votes() {
    const said = this.hosting ? this.t.again : this.told.again, others = this.everyone.map((p, i) => ({ ...p, i })).filter(p => p.i !== this.me && (this.many ? ['host', 'here'].includes(p.is) : true));
    return { mine: said[this.me], yes: others.filter(p => said[p.i]).map(p => p.name), no: others.filter(p => !said[p.i]).map(p => p.name) };
  }
  get again() { const v = this.votes; return [v.mine, v.yes.length > 0]; }

  // Does the computer play this seat now?
  minds(seat) {
    if (!this.hosting || !this.t || !this.t.s || !this.many || this.stopped) return false;
    const p = this.t.seats[seat];
    return Boolean(seat && p && (!p.cid || p.mind));
  }

  // ---- playing ----
  act(action) {
    if (this.stopped || !this.playing) return false;
    if (this.hosting) return this.apply(0, action);
    if (!this.open) return false;
    this.tell(this.net.host, { do: 'act', action, m: this.seen.m, g: this.seen.g });
    return true;
  }
  answer(action, seat) { return this.minds(seat) && this.apply(seat, action); }

  apply(seat, action) {
    const { t, rules } = this;
    if (!t || !t.s || !action) return false;
    const frames = t.seats.map(() => []), emit = e => frames.forEach((f, i) => f.push({ e, v: rules.view(t.s, i) }));
    if (action.type === 'again') {
      if (!rules.over(t.s) || t.again[seat]) return false;
      t.again[seat] = true;
      if (!this.agreed()) { this.keep(t); this.tellPeople(); this.change(); return true; }
      this.another(emit);
    } else {
      const before = rules.over(t.s);
      if (!rules.act(t.s, seat, action, emit, this.random)) return false;
      if (!rules.loose(action)) t.m++;
      if (!before && rules.over(t.s)) { for (const i of rules.tally(t.s)) t.tally[i]++; this.tellPeople(); }
    }
    this.spread(frames);
    return true;
  }
  // Everyone who is here wants another game. With two, both have to be asked
  agreed() {
    const { t } = this;
    return t.again[0] && t.seats.every((p, i) => t.again[i] || (this.many && (!p.cid || p.away)));
  }
  another(emit) {
    const { t, rules } = this, first = rules.deals(t.s);
    t.s = this.begin(first === null ? undefined : first);
    t.again = t.again.map(() => false);
    t.g++;
    t.m++;
    this.tellPeople();
    emit({ type: 'deal', seat: t.s.dealer });
  }
  spread(frames) {
    const { t } = this;
    frames.forEach((f, i) => { if (f.length) f[f.length - 1].v = this.rules.view(t.s, i); }); // end on how things stand now
    t.n++;
    this.keep(t);
    t.seats.forEach((p, i) => { if (i && p.cid && !p.away) this.inform(i, frames[i]); });
    if (frames[0].length) this.show(frames[0]); else this.change();
  }
  inform(i, frames) {
    const { t } = this;
    this.tell(t.seats[i].cid, { do: 'table', seat: i, n: t.n, m: t.m, g: t.g, frames: frames && frames.length ? frames : [{ e: null, v: this.rules.view(t.s, i) }], first: !frames });
  }
  tellPeople() { const { t } = this; t.seats.forEach((p, i) => { if (i && p.cid && !p.away) this.tell(p.cid, { do: 'people', people: this.everyone, seat: i, tally: t.tally, again: t.again, teams: Boolean(t.opts.teams) }); }); }
  async leave() { this.tell(this.hosting ? null : this.net.host, { do: 'left' }); await this.net.sent(); }

  // ---- people ----
  roster() {
    if (this.stopped) return;
    this.down = false;
    if (this.net.isHost()) {
      if (!this.t) this.sitDown();
      const { t } = this, { peers } = this.net;
      this.knocks = this.knocks.filter(k => peers.includes(k.cid));
      let news = false;
      t.seats.forEach((p, i) => {
        if (!i || !p.cid || p.away || peers.includes(p.cid)) return;
        news = true;
        if (!t.s) this.vacate(i); else this.lose(p);
      });
      if (news) this.settle();
    } else {
      const there = this.net.peers.includes(this.net.host);
      if (!there || (this.full && this.net.peers.length < this.crowd)) this.asked = false; // or somebody left a full table: ask again
      this.crowd = this.net.peers.length;
      if (there && !this.asked) this.hello();
    }
    this.change();
  }
  sitDown() {
    this.seen = this.people = null;
    const old = this.saved && this.usable(this.saved);
    if (old) {
      this.t = old;
      Object.assign(old.seats[0], { cid: this.net.id, name: this.name });
      for (const p of old.seats.slice(1)) if (p.away && !p.gone) this.lose(p);
    } else {
      const opts = this.options(), n = opts.players, none = x => Array(n).fill(x);
      this.t = { s: null, opts, seats: none(0).map((x, i) => ({ name: '', cid: i ? null : this.net.id, away: false, gone: false, mind: false })), tally: none(0), again: none(false), n: 0, m: 0, g: 0 };
      this.t.seats[0].name = this.name;
      for (let i = 1; i < n; i++) this.vacate(i);
    }
    this.tell(null, { do: 'who' }); // anyone already here: say hello again
    if (this.t.s) this.show([{ e: null, v: this.view }]);
  }
  // Someone's connection is gone. The computer steps in if they stay away
  lose(p) {
    Object.assign(p, { away: true, mind: false });
    const mind = () => { if (p.away && !this.stopped) { p.mind = true; this.change(); } };
    if (this.grace) setTimeout(mind, this.grace); else p.mind = true;
  }
  // After someone came or went: tell everyone, and go on if only they were being waited for
  settle() {
    const { t } = this;
    if (this.knocks.length && this.spare() < 0) for (const k of this.knocks.splice(0)) this.tell(k.cid, { do: 'full' }); // no place is free any more
    this.keep(t);
    this.tellPeople();
    if (t.s && this.many && this.rules.over(t.s) && this.agreed()) {
      const frames = t.seats.map(() => []);
      this.another(e => frames.forEach((f, i) => f.push({ e, v: this.rules.view(t.s, i) })));
      this.spread(frames);
    }
  }
  // No two people at a table share a name
  called(name, i) {
    const taken = this.t.seats.filter((p, j) => j !== i).map(p => p.name.toLowerCase());
    for (let k = 1; ; k++) { const x = k > 1 ? `${name} ${k}` : name; if (!taken.includes(x.toLowerCase())) return x; }
  }
  vacate(i) {
    const taken = this.t.seats.filter((p, j) => j !== i).map(p => p.name), name = this.bots.find(b => !taken.includes(b)) || this.called(this.bots[0], i);
    this.t.seats[i] = { name, cid: null, away: false, gone: false, mind: false };
  }
  place(i, cid, name) {
    const { t } = this;
    t.seats[i] = { name: '', cid, away: false, gone: false, mind: false };
    t.seats[i].name = this.called(name, i);
    t.seats.forEach((p, j) => { if (j && !p.cid && p.name.toLowerCase() === t.seats[i].name.toLowerCase()) this.vacate(j); });
    t.again[i] = false;
  }

  // ---- before the game ----
  start() {
    const { t } = this;
    if (!this.hosting || !t || t.s || this.stopped) return;
    t.s = this.begin(); // n stays 0 until someone plays
    this.keep(t);
    this.tellPeople();
    t.seats.forEach((p, i) => { if (i && p.cid) this.inform(i); });
    this.show([{ e: null, v: this.view }]);
  }
  // Everyone but the host moves one seat round, so the partners change
  shift() {
    const { t } = this;
    if (!this.hosting || !t || t.s || !this.many) return;
    t.seats = [t.seats[0], t.seats[t.seats.length - 1], ...t.seats.slice(1, -1)];
    this.settle();
    this.change();
  }

  hear(from, data) {
    if (this.hosting) this.hearGuest(from, data); else if (from === this.net.host) this.hearHost(from, data);
  }
  hearGuest(from, data) {
    const { t } = this;
    if (!t) return;
    const i = t.seats.findIndex((p, j) => j && p.cid === from), p = t.seats[i];
    if (data.do === 'left' && p) {
      if (t.s) Object.assign(p, { away: true, gone: true, mind: true }); else this.vacate(i);
      this.settle();
      this.change();
    } else if (data.do === 'hello') {
      const name = cleanName(data.name) || 'Guest';
      if (p) {
        Object.assign(p, { away: false, gone: false, mind: false, name: '' });
        p.name = this.called(name, i);
        this.settle();
        if (t.s) this.inform(i);
      } else if (!t.s) {
        const free = this.first(t.opts).find(j => j < t.seats.length && !t.seats[j].cid);
        if (free === undefined) this.tell(from, { do: 'full' });
        else { this.place(free, from, name); this.settle(); if (!this.many) this.start(); }
      } else if (this.spare() < 0) this.tell(from, { do: 'full' });
      else { this.knocks = [...this.knocks.filter(k => k.cid !== from), { cid: from, name }].slice(-6); this.tell(from, { do: 'wait' }); }
      this.change();
    } else if (data.do === 'act' && p && !p.away && data.action && typeof data.action === 'object') {
      const { action: a } = data;
      // They saw the same table, or it does not matter that something else happened. Several may say yes at once
      const fits = a.type === 'again' ? data.g === t.g : data.g === t.g && (data.m === t.m || this.rules.loose(a));
      if (!t.s || !fits || !this.apply(i, a)) { if (t.s) this.inform(i); }
    }
  }
  // A seat a newcomer could take: one whose player has gone, or else the computer's
  spare() {
    const { seats } = this.t, i = seats.findIndex(p => p.cid && p.away);
    return i > 0 || !this.many ? i : seats.findIndex((p, j) => j && !p.cid);
  }
  get offer() { const { knock } = this; return knock && { cid: knock.cid, seat: this.spare() }; }
  // offer: who and which seat the host was shown. If that has changed since, they are asked again
  letIn(yes, offer = this.offer) {
    const k = this.knock, i = k ? this.spare() : -1;
    if (k && offer && offer.cid === k.cid && (!yes || (i > 0 && offer.seat === i))) {
      this.knocks.shift();
      if (yes) { this.place(i, k.cid, k.name); this.settle(); this.inform(i); } else this.tell(k.cid, { do: 'full' });
    }
    this.change();
  }

  hearHost(from, data) {
    if (data.do === 'left') { this.closed = true; this.change(); return; }
    if (data.do === 'who') this.hello();
    if (data.do === 'full' || data.do === 'wait') { this.full = data.do === 'full'; this.waiting = data.do === 'wait'; this.change(); }
    if (data.do === 'people') {
      const l = data.people, n = Array.isArray(l) ? l.length : 0, all = (x, ok) => Array.isArray(x) && x.length === n && x.every(ok);
      if (![2, 3, 4].includes(n) || !all(l, p => p && typeof p.name === 'string' && ['host', 'here', 'away', 'left', 'computer'].includes(p.is))) return;
      if (!Number.isInteger(data.seat) || data.seat < 1 || data.seat >= n || !all(data.tally, x => Number.isInteger(x) && x >= 0) || !all(data.again, x => typeof x === 'boolean')) return;
      this.full = this.waiting = this.closed = false;
      this.people = l.map(p => ({ name: cleanName(p.name) || 'Player', cid: typeof p.cid === 'string' ? p.cid : null, is: p.is }));
      this.told = { tally: data.tally, again: data.again, teams: data.teams === true };
      this.seat = data.seat;
      this.keep(null, from); // the game is theirs to keep; remember who has it
      this.change();
    }
    if (data.do !== 'table' || !this.people || !Array.isArray(data.frames) || !data.frames.length || data.frames.length > 40) return;
    if (data.seat !== this.seat || ![data.n, data.m, data.g].every(Number.isInteger)) return;
    if (!data.frames.every(f => f && this.rules.check(f.v) && f.v.me === this.seat && f.v.hands.length === this.people.length && (f.e === null || (typeof f.e === 'object' && typeof f.e.type === 'string')))) return;
    if (this.seen && !data.first && data.n <= this.seen.n) return;
    const quiet = this.seen && this.seen.n !== data.n - 1 && !data.first;
    this.full = this.waiting = this.closed = false;
    this.seen = { n: data.n, m: data.m, g: data.g, view: data.frames[data.frames.length - 1].v };
    this.show(quiet ? data.frames.slice(-1) : data.frames);
  }
}

if (typeof module !== 'undefined') module.exports = { Party };
