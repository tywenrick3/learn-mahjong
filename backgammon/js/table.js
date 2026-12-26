// table.js — a game between two people in different browsers.
//
// Both browsers keep the whole game and check everything against the rules.
// The player on turn makes a move and tells the other ("act"). Dice are rolled
// by one browser, the keeper: the relay's host, or whoever is left if the host
// is away. Acts are numbered, so when one goes missing (a dropped connection, a
// reload) the browsers notice, say hello again, and the newer table wins. There is
// no drawing here: the page is told what happened through `view`:
//   jump()                  the table is new or was caught up: draw it as it is
//   show(act, mine, before) one act to animate; returns a promise
//   refresh()               names, connection or waiting changed

(() => {
  const inNode = typeof module !== 'undefined';
  const Game = inNode ? require('./game.js').BackgammonGame : BackgammonGame;
  const clean = name => [...String(name || '').replace(/[<>&"'`]/g, '').trim()].slice(0, 16).join('') || 'Friend';
  const whole = n => Number.isSafeInteger(n) && n >= 0;
  const flickOf = f => f && [f.x, f.y].every(v => Number.isFinite(v) && Math.abs(v) < 20000) ? { x: Math.round(f.x), y: Math.round(f.y) } : null;
  const alike = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const PATIENCE = 4000; // how long to wait for the keeper's dice before asking for the table again

  class Table {
    // net: js/net.js, already given a code. keep(packed): save it for a reload.
    // cubed: a new table plays with the doubling cube. match: the points a match goes to, or 0
    // for single games. Only whoever opens the table decides these.
    constructor({ net, name, view, random = Math.random, keep = () => {}, saved = null, cubed = false, match = 0 }) {
      Object.assign(this, { net, view, random, keep });
      this.name = clean(name);
      this.cubed = Boolean(cubed);
      this.match = Game.newMatch(match) ? match : 0;
      this.t = saved && Table.read(saved, random); // { id, n, seats, cubed, match, game, opening, again, score }
      this.knock = null;    // someone who asks for the place of a player who dropped out: { cid, name }
      this.knocking = false; // we are the one asking
      this.full = false;    // both places are taken by other people
      this.down = true;     // not connected to the relay
      this.left = false;    // the other player got up from the table
      this.asking = null;   // waiting for the keeper to roll for us
      this.greet = true;
      this.back = false;    // we have just come (back) to the table, and nobody there has answered yet
      this.peers = 0;
      this.queue = Promise.resolve();
    }

    // Hand these to net.join
    handlers() {
      return {
        onOpen: () => { this.greet = true; },
        onDown: () => { this.down = true; this.view.refresh(); },
        onRoster: () => this.roster(),
        onWho: () => { if (!this.gone) this.view.refresh(); },
        onMessage: (from, m) => { if (m && m.type === 'bg') this.queue = this.queue.then(() => this.hear(from, m)).catch(err => console.error(err)); },
      };
    }

    async leave() { this.say(null, 'left'); await this.net.sent(); }
    stop() { this.gone = true; clearTimeout(this.asking); }

    // ---- who is here ----
    get me() { return this.t ? this.t.seats.findIndex(s => s && s.cid === this.net.id) : -1; }
    here(i) { const s = this.t && this.t.seats[i]; return Boolean(s && this.net.peers.includes(s.cid)); }
    get playing() { return Boolean(this.t && this.t.game && this.me >= 0); }

    keeper() {
      if (!this.t) return this.net.host;
      const at = [0, 1].filter(i => this.here(i)).map(i => this.t.seats[i].cid);
      return at.includes(this.net.host) ? this.net.host : at[0];
    }
    get keeping() { return this.keeper() === this.net.id; }

    roster() {
      this.down = false;
      if (!this.t && this.net.isHost()) this.set({ id: this.newId(), n: 0, seats: [{ cid: this.net.id, name: this.name }, null], cubed: this.cubed, match: this.match, game: null, opening: false, again: [false, false], score: [0, 0] });
      if (this.knock && (!this.net.peers.includes(this.knock.cid) || (this.here(0) && this.here(1)))) this.answer(false);
      const left = this.net.peers.length < this.peers;
      this.peers = this.net.peers.length;
      if (this.full && left) this.greet = true; // a place may have come free: ask again
      if (this.greet) { this.greet = false; this.back = true; this.hello(); }
      this.view.refresh();
    }

    newId() { return Math.floor(this.random() * 1e12); }
    say(to, what, more) { this.net.send(to, { type: 'bg', do: what, ...more }); }
    hello(to = null) { this.say(to, 'hello', { name: this.name, table: this.t && this.pack() }); }
    tell(to = null) { this.say(to, 'table', { table: this.pack() }); }
    set(t) { this.t = t; this.save(); }
    save() { this.keep(this.pack()); }

    pack() {
      const { id, n, seats, cubed, match, game, opening, again, score } = this.t;
      return { id, n, seats, cubed, ...(match && { match }), opening, again, score, game: game && game.pack() };
    }

    // The other browser's table: check all of it before using it.
    static read(d, random) {
      if (!d || !whole(d.id) || !whole(d.n) || !Array.isArray(d.seats) || d.seats.length !== 2) return null;
      const seats = d.seats.map(s => s && typeof s.cid === 'string' ? { cid: s.cid, name: clean(s.name) } : null);
      const game = d.game ? Game.unpack(d.game, { random }) : null;
      if ((d.game && !game) || !seats.some(Boolean)) return null;
      const cubed = d.cubed === true;
      const match = Game.newMatch(d.match) ? d.match : 0;
      if (game && (game.cubed !== cubed || (game.match ? game.match.to : 0) !== match)) return null;
      const score = [0, 1].map(i => (Array.isArray(d.score) && whole(d.score[i]) ? d.score[i] : 0));
      const again = [0, 1].map(i => Boolean(Array.isArray(d.again) && d.again[i]));
      return { id: d.id, n: d.n, seats, cubed, match, game, opening: Boolean(d.opening), again, score };
    }

    // May this table replace ours? It must carry on from the game we have: our
    // own moves and any dice already seen stay as they are, and only the sender's
    // turn can have moved on. A new game needs the last one to be over.
    follows(t, from) {
      const mine = this.t, me = this.me;
      if (!mine || !mine.game || me < 0) return true; // nothing of ours to guard
      const seat = (table, cid) => table.seats.findIndex(s => s && s.cid === cid), was = seat(mine, from), is = seat(t, from), my = seat(t, this.net.id);
      if (t.cubed !== mine.cubed || t.match !== mine.match) return false; // what we play for was settled when the table was opened
      if (!t.game || is < 0 || (was >= 0 && is !== was) || (my >= 0 && my !== me)) return false; // nobody changes sides (my < 0: our place was given away)
      if (t.id !== mine.id) { // a rematch: we asked for it, against the same person, and nothing of ours has been played
        return mine.game.phase === 'over' && mine.again[me] && my === me && was >= 0 && alike(t.game.match, this.nextMatch()) && this.untouched(t);
      }
      if (!alike(t.game.match, mine.game.match)) return false;
      if (t.n > mine.n + 1000 || (t.opening && !mine.opening)) return false;
      const a = mine.game.pack(), b = t.game.pack(), eq = (x, y) => String(x) === String(y), dice = x => x.slice(0, 2);
      if (!eq(a.opening, b.opening) || a.turns.some((turn, i) => !b.turns[i] || !eq(turn, b.turns[i]))) return false;
      if (!this.fairDoubles(a.doubles || [], b.doubles || [], b.turns.length === a.turns.length)) return false;
      const more = b.turns.slice(a.turns.length), ours = mine.game.turn === me;
      if (more.length) return more.length === 1 && !ours && (!a.now || eq(dice(a.now), dice(more[0]))) && (!b.now || b.now.length === 2);
      if (!a.now) return !b.now || !ours || b.now.length === 2;
      return Boolean(b.now) && eq(dice(a.now), dice(b.now)) && (!ours || eq(a.now, b.now));
    }

    // A new game may have gone on without us while we were away: the opening throw, and
    // the other player's first turn if they won it
    untouched({ n, opening, game }) {
      const { record, steps, doubles, turn } = game;
      if (n > 1000 || doubles.length) return false;
      if (opening) return n === 0 && !record.length && !steps.length;
      if (!record.length) return !steps.length || turn !== this.me;
      return record.length === 1 && turn === this.me && game.phase === 'roll';
    }

    // The sender may only have added what was theirs to do: answer our double, or offer one
    // of their own that still waits for our answer
    fairDoubles(ours, theirs, sameTurn) {
      const g = this.t.game, added = theirs.length - ours.length, last = ours.length - 1, mine = g.turn === this.me;
      if (added < 0 || added > 1) return false;
      let answered = false;
      for (let i = 0; i <= last; i++) {
        if (theirs[i][0] !== ours[i][0]) return false;
        if (theirs[i][1] === ours[i][1]) continue;
        if (i !== last || g.phase !== 'offer' || !mine) return false;
        answered = true;
      }
      return !added || (!answered && sameTurn && !mine && g.phase === 'roll' && theirs[last + 1][1] === null);
    }

    // What a finished game adds to the winner's score: in a match, nothing until the match is won
    prize(game) { return game.match ? Number(game.matchWon()) : game.cubed ? game.points() : 1; }

    // The match the next game belongs to: the one under way, or a new one
    nextMatch() { const { match, game } = this.t; return (game && game.nextMatch()) || Game.newMatch(match); }

    take(t) {
      if (this.t && this.t.game && t.game) { // the score is ours to keep, not the sender's to say
        t.score = [...this.t.score];
        if (t.id === this.t.id && this.me >= 0) t.again[this.me] = this.t.again[this.me]; // as is whether we want to play again
        if (t.id === this.t.id && t.game.phase === 'over' && this.t.game.phase !== 'over') t.score[t.game.result.winner] += this.prize(t.game);
      }
      this.knocking = this.back = false;
      const plain = x => JSON.stringify(x.game && x.game.pack());
      const same = this.t && this.t.id === t.id && this.t.n === t.n && plain(this.t) === plain(t);
      if (same) t.game = this.t.game; // nothing to redraw
      this.set(t);
      this.full = this.me < 0;
      this.unask();
      if (same) this.view.refresh(); else this.view.jump();
    }

    // ---- what the others say, one at a time and in order ----
    async hear(from, m) {
      if (this.gone) return;
      if (m.do === 'knock') { if (!this.playing) { this.knocking = true; this.full = false; this.view.refresh(); } return; }
      const seat = this.t ? this.t.seats.findIndex(s => s && s.cid === from) : -1;
      if (m.do === 'full') {
        // While we play it only counts as the answer to coming back, from whoever keeps the table: our place was
        // given away. At any other time it would let the other player throw away a game they are losing
        if (this.playing && !(this.back && seat >= 0 && from === this.keeper())) return;
        if (this.playing) { this.t = null; this.keep(null); }
        this.full = true;
        this.view.refresh();
        return;
      }
      if (m.do === 'left') { if (seat >= 0) { this.left = true; this.view.refresh(); } return; }
      if (seat >= 0) this.left = this.back = false;
      if (m.do === 'hello') { this.welcome(from, seat, m); return; }
      if (m.do === 'table') {
        const t = Table.read(m.table, this.random);
        if (!t) return;
        const known = this.t && t.id === this.t.id, boss = from === this.keeper();
        if (known && t.n < this.t.n) { if (boss) this.tell(from); return; } // never swap a newer table for an older one
        if ((!this.t || boss || (known && t.n > this.t.n && seat >= 0)) && this.follows(t, from)) this.take(t);
        return;
      }
      if (seat < 0 || !this.playing) return;
      if (m.do === 'again') { if (this.keeping) this.rematch(seat); return; }
      if (m.do !== 'ask' && m.do !== 'act') return;
      if (m.n !== this.t.n || m.id !== this.t.id) { this.hello(from); return; } // one of us missed something
      const g = this.t.game, rolls = m.what === 'open' ? this.t.opening : !this.t.opening && g.phase === 'roll';
      if (m.do === 'ask') {
        if (this.keeping && rolls && (m.what === 'open' || g.turn === seat)) await this.throwFor(seat, m.what, flickOf(m.flick));
        return;
      }
      const thrown = m.what === 'open' || m.what === 'roll', by = thrown ? (m.by === 0 ? 0 : 1) : seat;
      const answers = m.what === 'take' || m.what === 'drop'; // to a double, by the player who did not make it
      if (thrown ? from !== this.keeper() : (answers ? 1 - g.turn : g.turn) !== seat) return;
      const act = { what: m.what, by, dice: m.dice, from: m.from, to: m.to, flick: flickOf(m.flick) };
      const before = g.board(this.me);
      if (!this.apply(act)) { this.hello(from); return; }
      this.unask();
      await this.view.show(act, by === this.me, before);
    }

    welcome(from, seat, m) {
      const theirs = m.table && Table.read(m.table, this.random);
      if (!this.t) { if (theirs && from === this.net.host) this.hello(from); return; } // we came before the friend who has the table, and they did not hear us
      if (theirs && seat >= 0 && theirs.id === this.t.id && theirs.n > this.t.n && this.follows(theirs, from)) { this.take(theirs); return; }
      if (this.keeping) {
        if (seat < 0) { // a new face
          seat = [0, 1].find(i => this.t.seats[i] === null);
          if (seat === undefined) { // the place of someone who dropped out is only given away if the player here agrees
            const free = [0, 1].some(i => !this.here(i)) && (!this.knock || this.knock.cid === from);
            if (free) this.knock = { cid: from, name: clean(m.name) };
            this.say(from, free ? 'knock' : 'full');
            this.view.refresh();
            return;
          }
        }
        this.t.seats[seat] = { cid: from, name: clean(m.name) };
        if (this.t.seats.every(Boolean) && !this.t.game) this.deal(); else { this.save(); this.view.refresh(); }
        this.tell();
      } else if (theirs && theirs.id === this.t.id && theirs.n < this.t.n) this.tell(from);
    }

    // Our answer to someone asking for the empty place
    answer(yes) {
      const k = this.knock, seat = this.t ? [0, 1].find(i => !this.here(i)) : undefined;
      this.knock = null;
      if (!k) return;
      if (yes && this.keeping && seat !== undefined && this.net.peers.includes(k.cid)) {
        this.t.seats[seat] = { cid: k.cid, name: k.name };
        this.save();
        this.tell();
      } else this.say(k.cid, 'full');
      this.view.refresh();
    }

    // ---- playing ----
    deal() {
      Object.assign(this.t, { id: this.newId(), n: 0, game: new Game({ random: this.random, cubed: this.t.cubed, match: this.nextMatch() }), opening: true, again: [false, false] });
      this.save();
      this.view.jump();
    }

    apply({ what, dice, from, to }) {
      const t = this.t, g = t.game;
      if (t.opening !== (what === 'open')) return false;
      if (what === 'open') t.opening = false;
      else if (what === 'roll' ? !g.roll(dice) : what === 'play' ? !g.play(from, to) : what === 'undo' ? !g.undo() : what === 'finish' ? !g.finish()
        : what === 'double' ? !g.double() : what === 'take' || what === 'drop' ? !g.answer(what === 'take') : true) return false;
      if ((what === 'finish' || what === 'drop') && g.phase === 'over') t.score[g.result.winner] += this.prize(g);
      t.n++;
      this.save();
      return true;
    }

    // Our own move, already checked by the page: 'play', 'undo', 'finish' or 'double', or
    // 'take' or 'drop' when the other player has doubled
    act(what, more) {
      const { n, id, game } = this.t, ours = what === 'take' || what === 'drop' ? 1 - game.turn : game.turn;
      if (ours !== this.me || !this.apply({ what, ...more })) return false;
      this.say(null, 'act', { what, n, id, ...more });
      return true;
    }

    // Throw the dice: the keeper rolls, everyone else asks the keeper
    roll(flick) {
      const what = this.t.opening ? 'open' : 'roll', { n, id, game } = this.t;
      if (this.asking || (what === 'roll' && (game.turn !== this.me || game.phase !== 'roll'))) return;
      if (this.keeping) { this.queue = this.queue.then(() => this.t.n === n && this.throwFor(this.me, what, flickOf(flick))); return; }
      this.say(this.keeper(), 'ask', { what, n, id, flick: flickOf(flick) });
      this.asking = setTimeout(() => { this.asking = null; this.hello(); this.view.refresh(); }, PATIENCE);
      this.view.refresh();
    }
    unask() { clearTimeout(this.asking); this.asking = null; }

    async throwFor(by, what, flick) {
      const { n, id, game } = this.t, dice = what === 'roll' ? game.rollDice() : undefined;
      const act = { what, by, dice, flick };
      if (!this.apply(act)) return;
      this.say(null, 'act', { ...act, n, id });
      await this.view.show(act, by === this.me, null);
    }

    again() { if (this.keeping) this.rematch(this.me); else { this.say(this.keeper(), 'again'); this.t.again[this.me] = true; this.save(); this.view.refresh(); } }
    rematch(seat) {
      if (!this.t.game || this.t.game.phase !== 'over') return;
      this.t.again[seat] = true;
      if (this.t.again.every(Boolean)) this.deal(); else { this.save(); this.view.refresh(); }
      this.tell();
    }
  }

  if (inNode) module.exports = { Table };
  else globalThis.Table = Table;
})();
