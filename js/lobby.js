// lobby.js — how a game of mahjong begins: alone, straight at the table, or at a table
// shared with friends, where you see each seat fill up while you wait.
//
// A shared table works like this: the person who opens it is the host, and
// the game runs in their browser. Everyone else sends their moves to the host
// and draws whatever picture of the table the host sends back.

const BOT_NAMES = ['Mei', 'Kenji', 'Hana'];
const CLAIM_SECONDS = 20; // how long players get to answer "do you want that discard?"
const READY_SECONDS = 60; // and to read a result, once someone is ready for the next round
const ROUNDS = 4;         // everyone deals once

// What this browser remembers: your round against the computer, and, for this
// tab only, the table you share with friends.
const kept = {
  read(where, key) { try { return JSON.parse(where().getItem(key)); } catch (err) { return null; } },
  write(where, key, v) { try { if (v) where().setItem(key, JSON.stringify(v)); else where().removeItem(key); } catch (err) { /* full or off */ } },
  solo(done) { const s = this.read(() => localStorage, 'ts-mahjong-game'); return s && MahjongEngine.usable(s) && (done || !(s.roundOver && s.roundNum >= s.rounds)) ? s : null; }, // done: a finished game too
  keepSolo(engine) { this.write(() => localStorage, 'ts-mahjong-game', engine); },
  // Full riichi has a place of its own, so that neither game loses the other
  riichi(done) { const s = this.read(() => localStorage, 'ts-riichi-game'); return s && RiichiEngine.usable(s) && (done || !(s.roundOver && s.last)) ? s : null; },
  keepRiichi(engine) { this.write(() => localStorage, 'ts-riichi-game', engine); },
  // What you last chose: { full, winds, red }
  prefs() { const p = this.read(() => localStorage, 'ts-mahjong-prefs') || {}; return { full: p.full === true, winds: p.winds === 2 ? 2 : 1, red: p.red !== false }; },
  keepPrefs(p) { this.write(() => localStorage, 'ts-mahjong-prefs', p); },
  table() { const t = this.read(() => sessionStorage, 'ts-mahjong-table'); return t && /^[A-Z]{5}$/.test(t.code) ? t : null; },
  keepTable(t) { net.keep('ts-mahjong-table', t); },
  name() {
    const shared = this.read(() => localStorage, 'ts-name');
    try { return cleanName(shared || localStorage.getItem('mj-name')); } catch (err) { return ''; }
  },
  keepName(name) { this.write(() => localStorage, 'ts-name', name); try { localStorage.setItem('mj-name', name); } catch (err) { /* off */ } },
};

// The rules of a table: { full (full riichi), winds (its length), red (red fives) }. A friend's browser may have sent them
const cleanRules = r => ({ full: Boolean(r && r.full === true), winds: r && r.winds === 2 ? 2 : 1, red: !(r && r.red === false) });

const mp = {
  rules: null,      // of the table you share, once known
  mode: 'menu',     // 'menu' (nothing yet) | 'join' | 'lobby' | 'playing' | 'solo'
  code: null,
  seats: [],        // [{ name, cid, away }], cid null = computer player
  started: false,
  hosting: false,
  needHello: false,
  note: '',
  el: null,
  view: null,

  open() {
    if (!this.el) {
      this.el = document.getElementById('lobby');
      this.view = document.getElementById('game-view');
      ui.init(document.getElementById('log'));
      this.choices();
      lake.twin({ key: () => this.mode !== 'solo' || !ui.engine ? null : ui.engine instanceof RiichiEngine ? 'ts-riichi-game' : 'ts-mahjong-game', stop: () => { ui.engine.gen++; }, reopen: () => this.solo(false, true) });
      this.view.addEventListener('click', e => {
        const b = e.target.closest('[data-mp]');
        if (b) this[b.dataset.mp](b);
      });
      this.el.addEventListener('submit', e => {
        e.preventDefault();
        if (this.mode === 'join') this.join();
      });
      this.el.addEventListener('change', e => { if (e.target.dataset.rule) this.setRule(e.target); });
      const { code, saved } = net.table('ts-mahjong-table');
      if (saved) { this.code = code; this.join(cleanName(saved.name) || 'Player'); return; } // back after a reload, or from another page
      if (code) {
        this.code = code;
        const together = lasting.arriving(code); // from another game, with the friend you played there
        if (together) {
          this.rules = cleanRules(kept.prefs());
          kept.keepTable({ code, name: together.name, rules: this.rules, host: together.host });
          this.join(cleanName(together.name) || 'Player');
          return;
        }
        if (net.joining(code)) { this.join(net.account().name); return; }
        net.back('ts-mahjong-table', code).then(old => {
          if (old) { kept.keepTable(old); this.join(cleanName(old.name) || 'Player'); } else { this.linked = true; counting.invited(); this.mode = 'join'; this.render(); }
        });
        return;
      }
      if (net.meeting()) { this.create(); return; }
      const link = new URLSearchParams(location.search).get('rules'); // from the lessons on full riichi
      if (link === 'full') { kept.keepPrefs({ ...kept.prefs(), full: true }); this.choices(); }
      if (link) history.replaceState(null, '', location.pathname);
      this.solo(false, ending.back());
    }
  },

  myName() {
    const input = document.getElementById('mp-name');
    const name = cleanName(input ? input.value : net.account() ? net.account().name : kept.name()) || 'Player';
    if (input) kept.keepName(name);
    return name;
  },

  showTable(on) {
    if (on && this.view.classList.contains('in-lobby')) scrollTo(0, 0); // the lobby may have been scrolled
    this.view.classList.toggle('in-lobby', !on);
    if (!on) lake.along(null);
    document.body.classList.toggle('with-friend', this.mode !== 'solo');
    ui.company(this.mode !== 'solo');
  },

  setNote(text) {
    this.panel();
    this.note = text || '';
    const el = document.getElementById('net-note');
    el.textContent = this.note;
    el.classList.toggle('hidden', !this.note);
  },

  // ---- buttons ----
  // Alone: carry on where you left off, or start afresh. done: go back to the result of a finished game
  // The choices in the New game card. They count from the next game on
  choices() {
    const get = id => document.getElementById(id), p = kept.prefs();
    get('rules').value = p.full ? 'full' : 'simple';
    get('length').value = String(p.winds);
    get('red-fives').checked = p.red;
  },
  chosen() { const get = id => document.getElementById(id); return { full: get('rules').value === 'full', winds: Number(get('length').value), red: get('red-fives').checked }; },
  riichi() { kept.keepPrefs({ ...kept.prefs(), full: true }); this.choices(); this.solo(!kept.riichi()); },
  solo(fresh = false, done = false) {
    this.myName();
    net.leave();
    this.mode = 'solo';
    this.setNote('');
    this.showTable(true);
    const { full, winds, red } = kept.prefs(), saved = fresh === true ? null : full ? kept.riichi(done === true) : kept.solo(done === true);
    ui.startGame({ rounds: ROUNDS, riichi: full ? { winds, red } : null, saved, keep: engine => { if (full) kept.keepRiichi(engine); else kept.keepSolo(engine); this.count(engine, 'solo'); } });
  },
  // For the owner's page: a game begins with the first discard, which is yours, even if somebody calls it away
  count(engine, how, id) {
    const full = (typeof RiichiEngine !== 'undefined' && engine instanceof RiichiEngine) || undefined;
    if (engine.gameOver) counting.ended(how, id, full);
    else if (engine.players.some(p => p.discards.length || p.melds.length)) counting.begun(how, id, full);
    else if (how === 'solo' && engine.roundNum === 1) counting.fresh(full);
  },
  async newGame() {
    const v = ui.state, begun = v && !v.gameOver && (v.roundNum > 1 || v.players[0].discards.length);
    const where = s => s.rules === 'riichi' ? `${WINDS[s.wind].name} ${s.dealer + 1}` : `round ${s.roundNum} of ${s.rounds}`, now = kept.prefs().full;
    // The other game may have been left half way: then you carry on with that one
    const waiting = () => { const { full } = this.chosen(); return full === now ? null : full ? kept.riichi() : kept.solo(); };
    const lost = () => { const other = waiting(); return other ? { text: `You left ${other.rules === 'riichi' ? 'a game of full riichi' : 'a simple game'} in ${where(other)}.`, yes: 'Carry on' } : { text: begun && this.chosen().full === now ? `You are in ${where(v)}. This game will be lost.` : '' }; };
    const got = await newgame.ask({ many: true, name: kept.name(), named: Boolean(net.account && net.account()), lost, withFriends: () => ' You choose the rules there.' });
    if (!got) return;
    if (!got.friend) { const back = Boolean(waiting()); kept.keepPrefs(this.chosen()); return this.solo(!back); }
    const rules = this.chosen(); // they go to the table with you, and what you play alone stays as it was
    this.choices();
    if (got.name) kept.keepName(cleanName(got.name) || 'Player');
    ui.putAway(); // your own game is kept for later
    this.create(rules);
  },

  create(rules = kept.prefs()) {
    this.rules = cleanRules(rules);
    this.linked = false;
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => letters[b % letters.length]).join('');
    history.replaceState(null, '', `?room=${this.code}`);
    this.join();
  },

  join(name = this.myName()) {
    this.name = name;
    const table = kept.table();
    const was = table && table.code === this.code ? table.host : null;
    if (!table || table.code !== this.code) kept.keepTable({ code: this.code, name, rules: this.rules });
    this.mode = 'lobby';
    this.seats = [];
    this.started = false;
    this.hosting = false;
    this.needHello = true;
    this.render();
    net.join(this.code, {
      onOpen: () => { this.needHello = true; },
      onRoster: () => this.onRoster(),
      onWho: () => { this.render(); this.panel(); if (this.mode === 'playing' && ui.state && ui.state.gameOver) ui.renderBoard(ui.state); },
      onMessage: (from, data) => this.onMessage(from, data),
    }, was);
  },

  // Tell the server how the game ended. Every browser has the same scores, so they name the game
  report(v) {
    if (this.mode !== 'playing') return;
    const s = v.scores, me = ui.seat;
    net.friends('result', s.join(' '), this.seats.map((p, i) => [i === me || p.away ? null : p.cid, s[me] === s[i] ? '' : s[me] > s[i] ? 'me' : 'them']).filter(([cid]) => cid));
  },
  // Two people at the table, with the computer in the other seats: how the two of you stand, and
  // whether you may go on to another game (lasting.js)
  pair(v) {
    const people = this.mode === 'playing' ? this.seats.map((p, i) => ({ ...p, i })).filter(p => p.cid) : [], o = people.length === 2 && people.find(p => p.cid !== net.id), s = v.scores;
    lasting.update(!o ? null : { cid: o.cid, name: net.called(o.cid, o.name), mine: this.name, key: 'ts-mahjong-table', over: v.gameOver, won: !v.gameOver || s[ui.seat] === s[o.i] ? null : s[ui.seat] > s[o.i] });
  },
  // Who is at the table with you, under the coach, and Add friend at the end
  panel() {
    const el = document.getElementById('at-table'), on = this.mode === 'playing' && net.account();
    const html = !on ? '' : this.seats.filter(s => s.cid && s.cid !== net.id).map(s => `<li><span>${esc(net.called(s.cid, s.name))}</span>${net.friends('face', s.cid)}</li>`).join('');
    if (el.dataset.now !== html) { el.innerHTML = html && `<h3>At the table</h3><ul>${html}</ul>`; el.dataset.now = html; }
  },
  async leave() {
    if (this.mode === 'playing' && !this.closed && !(ui.state && ui.state.gameOver)) {
      const text = this.hosting ? 'You opened this table, so the game ends for everyone.' : 'The computer will play your tiles from here.';
      if (!await lake.ask({ title: 'Leave the table?', text, yes: 'Leave the table', no: 'Keep playing' })) return;
    }
    bring.over();
    if (this.hosting) { net.send(null, { type: 'closed' }); await net.sent(); }
    kept.keepTable(null);
    location.href = location.pathname;
  },
  // Who has gone for now, and what happens to their tiles
  awayNote() {
    const gone = this.mode === 'playing' ? this.seats.filter(s => s.away).map(s => s.name) : [];
    return gone.length ? `${gone.join(' and ')} ${gone.length > 1 ? 'are' : 'is'} away. The computer is playing their tiles until they come back.` : '';
  },

  // ---- who is at the table ----
  onRoster() {
    if (net.isHost()) {
      if (!this.hosting) this.becomeHost();
      this.syncSeats();
      return;
    }
    this.hosting = false;
    const hostHere = net.peers.includes(net.host);
    if (hostHere && this.needHello) {
      this.needHello = false;
      net.send(net.host, { type: 'hello', name: this.name, riichi: true });
    }
    this.closed = this.closed && !hostHere;
    this.setNote(this.closed ? 'The host closed the table, so this game has ended.' : hostHere ? this.awayNote() : 'The host is away. The game waits until they come back.');
    if (!hostHere) this.needHello = true;
    this.render();
  },

  // ---- host side ----
  becomeHost() {
    this.hosting = true;
    const table = kept.table();
    this.rules = cleanRules(table && table.code === this.code && table.rules || this.rules);
    if (table && table.code === this.code && table.game && (table.game.rules === 'riichi' ? RiichiEngine : MahjongEngine).usable(table.game) && Array.isArray(table.seats) && table.seats.length === 4) {
      // back at our own table: everyone keeps their seat, and the computer minds the empty ones
      this.seats = table.seats.map((s, i) => ({ name: cleanName(s.name) || 'Player', cid: i ? s.cid : net.id, away: Boolean(i && s.cid && !net.peers.includes(s.cid)) }));
      this.rules = cleanRules({ full: table.game.rules === 'riichi', winds: table.game.winds, red: table.game.red });
      net.send(null, { type: 'who' });
      this.run(table.game);
      return;
    }
    this.started = false;
    this.seats = [{ name: this.name, cid: net.id, away: false }]
      .concat(BOT_NAMES.map(name => ({ name, cid: null, away: false })));
    this.mode = 'lobby';
    this.showTable(false);
    net.send(null, { type: 'who' }); // anyone already here: say hello again
  },

  // Seats whose player disconnected go to the computer until they return.
  syncSeats() {
    this.seats.forEach((s, i) => {
      if (!s.cid || s.cid === net.id || net.peers.includes(s.cid) || s.away) return;
      if (this.started) {
        s.away = true;
        ui.engine.setHuman(i, false);
      } else {
        s.cid = null;
        s.name = BOT_NAMES[i - 1];
      }
    });
    this.tellLobby();
    this.render();
  },

  tellLobby() {
    this.setNote(this.awayNote());
    net.send(null, {
      type: 'lobby',
      started: this.started,
      rules: this.rules,
      seats: this.seats.map(s => ({ name: s.name, cid: s.cid, away: s.away })),
    });
  },

  // The host chooses, until the game starts
  setRule(el) {
    if (!this.hosting || this.started) return;
    this.rules = cleanRules({ ...this.rules, [el.dataset.rule]: { full: el.value === 'full', winds: Number(el.value), red: el.checked }[el.dataset.rule] });
    kept.keepTable({ ...kept.table(), rules: this.rules });
    this.tellLobby();
    this.render();
    const now = this.el.querySelector(`[data-rule="${el.dataset.rule}"]`);
    if (now) now.focus({ preventScroll: true });
  },

  start() {
    if (!this.hosting || this.started) return;
    this.run(null);
  },

  run(saved) {
    this.started = true;
    this.mode = 'playing';
    this.tellLobby();
    this.seats.forEach(s => this.tellOld(s));
    net.friends('over');
    bring.over();
    this.showTable(true);
    ui.startGame({
      rounds: ROUNDS,
      riichi: this.rules.full ? { winds: this.rules.winds, red: this.rules.red } : null,
      saved,
      keep: engine => { kept.keepTable({ code: this.code, name: this.name, seats: this.seats, game: engine }); this.count(engine, 'friend', this.code); },
      seats: this.seats.map(s => ({ name: s.name, human: this.plays(s) })),
      claimTimeoutMs: CLAIM_SECONDS * 1000,
      readyMs: READY_SECONDS * 1000,
      onState: view => this.eachGuest((cid, i) => net.send(cid, { type: 'state', view: this.viewFor(view, i) })),
      onLogEntry: entry => this.eachGuest((cid, i) => {
        const text = entry.seat === i ? entry.you : entry.other;
        if (text) net.send(cid, { type: 'log', text });
      }),
    });
  },

  tellOld(s) { if (s.cid && s.old && this.rules.full) net.send(s.cid, { type: 'log', text: 'This page is too old for full riichi. Reload it to play.' }); },
  // The computer plays for whoever is away, or has a page too old for full riichi, until they are back
  plays(s) { return Boolean(s.cid && !s.away && !(s.old && this.rules.full)); },

  // Every other person currently sitting at the table.
  eachGuest(fn) {
    this.seats.forEach((s, i) => { if (s.cid && s.cid !== net.id && !s.away) fn(s.cid, i); });
  },

  // What one seat is allowed to see: their own tiles, everyone's discards and
  // called sets, and the winner's hand once the round is over.
  viewFor(view, seat) {
    const v = JSON.parse(JSON.stringify(view));
    if (v.rules === 'riichi') return table.shown(v, seat);
    v.players.forEach((p, q) => {
      const shown = q === seat || (v.roundOver && v.winner && v.winner.idx === q);
      if (!shown) p.hand = p.hand.map(() => null);
    });
    if (v.current !== seat && !v.roundOver) v.drawnTile = null;
    if (v.claim) {
      for (const q of Object.keys(v.claim.offers)) if (Number(q) !== seat) v.claim.offers[q] = {};
      for (const q of Object.keys(v.claim.answers)) if (Number(q) !== seat) v.claim.answers[q] = 'answered';
    }
    return v;
  },

  hostMessage(from, data) {
    if (data.type === 'hello') {
      let i = this.seats.findIndex(s => s.cid === from);          // coming back to their seat
      if (i === -1) i = this.seats.findIndex(s => !s.cid);        // or taking a computer's seat
      if (i === -1) { net.send(from, { type: 'full' }); return; }
      const s = this.seats[i];
      s.cid = from;
      s.away = false;
      s.name = cleanName(data.name) || 'Guest';
      s.old = data.riichi !== true; // their page is from before friends could play full riichi
      this.tellLobby();
      if (this.started) { this.tellOld(s); ui.engine.setHuman(i, this.plays(s), s.name); } // this also sends everyone the table
      this.render();
    } else if (data.type === 'act' && this.started) {
      const i = this.seats.findIndex(s => s.cid === from && !s.away);
      const a = this.cleanAct(data.action);
      if (i > 0 && a) ui.engine.act(i, a);
    }
  },

  // A move from another browser, with nothing in it but what a move has. Whether it is allowed is for the engine
  cleanAct(a) {
    if (typeof a === 'string') return ['tsumo', 'ron', 'pon', 'kan', 'pass', 'next'].includes(a) ? a : null;
    if (!a || typeof a !== 'object') return null;
    if (a.type === 'chi') return Array.isArray(a.tiles) && a.tiles.length === 2 && a.tiles.every(isTileId) ? { type: 'chi', tiles: [...a.tiles] } : null;
    if (!isTileId(a.tile)) return null;
    return a.type === 'discard' ? { type: 'discard', tile: a.tile, riichi: a.riichi === true } : a.type === 'kan' ? { type: 'kan', tile: a.tile } : null;
  },

  // ---- guest side ----
  guestMessage(from, data) {
    if (from !== net.host) return; // only the host tells us about the table
    if (data.type === 'who') {
      net.send(net.host, { type: 'hello', name: this.name, riichi: true });
    } else if (data.type === 'closed') {
      this.closed = true;
      this.setNote('The host closed the table, so this game has ended.');
    } else if (data.type === 'full') {
      this.full = true;
      this.setNote('');
      this.render();
    } else if (data.type === 'lobby' && Array.isArray(data.seats)) {
      this.seats = data.seats.slice(0, 4).map(s => ({ name: cleanName(s.name) || 'Player', cid: s.cid, away: !!s.away }));
      this.started = !!data.started;
      this.rules = cleanRules(data.rules);
      const mine = this.seats.findIndex(s => s.cid === net.id);
      if (mine >= 0) kept.keepTable({ code: this.code, name: this.name, host: from }); // the game is theirs to keep
      if (mine >= 0) this.full = false;
      else if (this.full && this.seats.some(s => !s.cid)) { this.full = false; net.send(from, { type: 'hello', name: this.name, riichi: true }); } // a place has come free
      if (this.started && mine >= 0) {
        if (this.mode !== 'playing') { document.getElementById('log').innerHTML = ''; motion.reset(); }
        this.mode = 'playing';
        ui.seat = mine;
        ui.engine = null;
        ui.remote = action => net.send(net.host, { type: 'act', action });
        this.showTable(true);
        this.setNote(this.awayNote());
      } else {
        this.mode = 'lobby';
        this.showTable(false);
      }
      this.render();
    } else if (data.type === 'state' && this.mode === 'playing' && this.validView(data.view)) {
      ui.renderBoard(data.view);
    } else if (data.type === 'log' && this.mode === 'playing') {
      ui.addLog({ seat: null, other: data.text });
    }
  },

  // The table picture comes from another browser: check it before drawing it.
  validView(v) {
    try {
      if (v && v.rules !== undefined && !(v.rules === 'riichi' && table.sound(v, ui.seat))) return false; // what full riichi adds
      const seat = i => [0, 1, 2, 3].includes(i), tiles = arr => Array.isArray(arr) && arr.length < 60 && arr.every(isTileId);
      const hidden = arr => Array.isArray(arr) && arr.every(t => t === null || isTileId(t)); // other hands arrive blanked
      const tileOrNull = t => t === null || t === undefined || isTileId(t);
      return v && Array.isArray(v.players) && v.players.length === 4 &&
        v.players.every(p => hidden(p.hand) && tiles(p.discards) && 'ESWN'.includes(p.seatWind) && p.seatWind.length === 1 &&
          Array.isArray(p.melds) && p.melds.every(m => tiles(m.tiles))) &&
        tiles(v.players[ui.seat].hand) && Array.isArray(v.scores) && v.scores.length === 4 && v.scores.every(Number.isFinite) &&
        seat(v.current) && tileOrNull(v.drawnTile) &&
        (!v.lastDiscard || (isTileId(v.lastDiscard.tile) && seat(v.lastDiscard.from))) &&
        (!v.claim || (isTileId(v.claim.tile) && [v.claim.offers, v.claim.answers].every(o => o && typeof o === 'object') && seat(v.claim.from))) &&
        (!v.winner || (seat(v.winner.idx) && tileOrNull(v.winner.tile) && (v.winner.type !== 'ron' || seat(v.winner.from)) && Array.isArray(v.winner.yaku)));
    } catch (err) { return false; }
  },

  onMessage(from, data) {
    if (!data || typeof data !== 'object') return;
    if (this.hosting) this.hostMessage(from, data);
    else this.guestMessage(from, data);
  },

  // ---- drawing the start screen and the lobby ----
  nameField() {
    if (net.account()) return '';
    const saved = esc(kept.name());
    return `<label class="field">Your name
      <input id="mp-name" maxlength="16" autocomplete="nickname" value="${saved}" placeholder="Player"></label>`;
  },

  // The card in the middle of the table, with the seats round it as you will see them in the game
  sat: new Set(),
  around(card) {
    const me = Math.max(0, this.seats.findIndex(s => s.cid === net.id)), backs = `<div class="lb-tiles" aria-hidden="true">${tileBackHTML().repeat(13)}</div>`;
    const seats = this.seats.map((s, i) => {
      const where = ['you', 'right', 'top', 'left'][(i - me + 4) % 4], wind = WINDS[i], mine = s.cid === net.id;
      if (!s.cid) return `<li class="lb-${where} lb-empty"><span><strong>Empty seat</strong><small>${esc(s.name)} will play</small></span></li>`;
      const small = mine ? (i ? 'Your seat' : 'You go first') : s.away ? 'Away' : s.cid === net.host ? 'Opened the table' : 'At the table';
      return `<li class="lb-${where}" data-who="${esc(s.cid)}"><div class="lb-who">${(!mine && net.friends('picture', s.cid)) || `<span class="wind">${wind.symbol}<i>${wind.key}</i></span>`}<span><strong>${mine ? 'You' : esc(net.called(s.cid, s.name))}${mine ? '' : net.friends('mark', s.cid)}</strong><small>${small}</small></span></div>${backs}</li>`;
    }).join('');
    return `<div class="lb-table">${card}${seats && `<ul class="lb-seats" aria-label="Seats">${seats}</ul>`}</div>`;
  },

  // What you will play: the host chooses, and everyone else reads it
  rulesHTML() {
    const r = cleanRules(this.rules), old = this.hosting && r.full ? this.seats.filter(s => s.cid && s.old && s.cid !== net.id).map(s => esc(s.name)) : [];
    const learn = r.full ? ' <a href="learn.html#more" target="_blank" rel="noopener">Lessons on full riichi</a>' : '';
    if (!this.hosting) return `<p class="hint">You will play ${r.full ? `full riichi, ${r.winds * 4} rounds or more, ${r.red ? 'with' : 'without'} red fives` : `the simple game, ${ROUNDS} rounds`}.${learn}</p>`;
    const row = (label, rule, options, now) => `<label class="ctl-row">${label} <select data-rule="${rule}">${options.map(([v, t]) => `<option value="${v}"${v === now ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
    return `<div class="lb-rules">${row('Rules', 'full', [['simple', 'Simple'], ['full', 'Full riichi']], r.full ? 'full' : 'simple')}${r.full ? row('Length', 'winds', [[1, '4 rounds or more'], [2, '8 rounds or more']], r.winds)
      + `<label class="ctl-row">Red fives <input type="checkbox" data-rule="red"${r.red ? ' checked' : ''}></label>` : ''}</div>${learn ? `<p class="hint">${learn}</p>` : ''}${old.length ? `<p class="hint"><strong>Ask ${old.join(' and ')} to reload the page first.</strong> Theirs is too old for full riichi.</p>` : ''}`;
  },

  render() {
    if (!this.el) return;
    let html;
    if (this.mode === 'join') {
      html = this.around(`<form class="lobby-card lk-paper">
        <h2>Join a friend’s table</h2>
        <p>They have kept you a place. ${net.account() ? 'T' : 'Pick a name and t'}ake a seat.</p>
        ${this.nameField()}
        <div class="lobby-actions">
          <button type="submit" class="lk-btn primary">Join the table</button>
          <button type="button" class="lk-btn" data-mp="leave">Play alone instead</button>
        </div>
      </form>`);
    } else if (this.mode === 'lobby') {
      const hostSeat = this.seats.find(s => s.cid && s.cid === net.host);
      const body = !this.seats.length
        ? `<p>${net.peers.length ? 'Waiting for the host to come back to the table…' : 'Connecting…'}</p>
             <div class="lobby-actions"><button type="button" class="lk-btn" data-mp="leave">Leave the table</button></div>`
        : this.hosting
          ? `${lasting.coming && this.seats.filter(s => s.cid).length < 2 ? `<p class="hint"><strong>${lasting.coming} is on the way.</strong></p>` : ''}${this.linked && this.seats.filter(s => s.cid).length < 2 ? '<p class="hint">Nobody else is here yet. If your friend has closed the table, ask them for a new link.</p>' : ''}<p class="hint">${net.account() ? 'Invite friends who are here, or send them the link' : 'Send your friends the link'}. They take a seat as soon as they open it.</p>
             <div data-friends></div>
             ${bring.ways()}<div class="lobby-actions share">${bring.buttons(false)}</div>
             ${this.rulesHTML()}
             <p class="hint">The game runs in this tab, so keep it open and in front while you play.</p>
             <div class="lobby-actions">
               <button type="button" class="lk-btn primary" data-mp="start">Start the game</button>
               <button type="button" class="lk-btn" data-mp="leave">Close the table</button>
             </div>`
          : this.full ? `<p class="hint">All four places are taken. If one comes free before the game starts, you will get it.</p>
             <div class="lobby-actions"><button type="button" class="lk-btn" data-mp="leave">Play alone instead</button></div>`
          : `<p class="hint">${this.started ? 'A round is in progress.' : `Waiting for ${esc(hostSeat ? hostSeat.name : 'the host')} to start the game.`}</p>
             ${this.rulesHTML()}
             <div class="lobby-actions"><button type="button" class="lk-btn" data-mp="leave">Leave the table</button></div>`;
      html = this.around(`<div class="lobby-card lk-paper"><h2>${this.hosting ? 'Your table' : this.full ? 'This table is full' : 'At the table'}</h2>${body}</div>`);
    } else {
      html = '';
    }
    if (this.html === html) { net.friends('fill'); bring.fill(); return; } // leave it alone while someone is using it
    this.html = html;
    this.el.innerHTML = html;
    this.el.querySelectorAll('[data-who]').forEach(li => { // somebody new sits down
      if (li.dataset.who && !this.sat.has(li.dataset.who)) li.classList.add('new');
    });
    this.sat = new Set(this.seats.map(s => s.cid));
    net.friends('fill');
    bring.fill();
  },
};
