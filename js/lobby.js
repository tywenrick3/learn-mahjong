// lobby.js — the start screen and shared tables.
//
// A shared table works like this: the person who opens it is the host, and
// the game runs in their browser. Everyone else sends their moves to the host
// and draws whatever picture of the table the host sends back.

const BOT_NAMES = ['Mei', 'Kenji', 'Hana'];
const CLAIM_SECONDS = 20; // how long players get to answer "do you want that discard?"

const mp = {
  mode: 'menu',     // 'menu' | 'join' | 'lobby' | 'playing' | 'solo'
  code: null,
  seats: [],        // [{ name, cid, away }], cid null = computer player
  started: false,
  hosting: false,
  needHello: false,
  note: '',
  el: null,
  view: null,

  invitedTo() {
    const code = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
    return /^[A-Z]{5}$/.test(code) ? code : null;
  },

  open() {
    if (!this.el) {
      this.el = document.getElementById('lobby');
      this.view = document.getElementById('game-view');
      ui.init(document.getElementById('log'));
      this.el.addEventListener('click', e => {
        const b = e.target.closest('[data-mp]');
        if (b) this[b.dataset.mp](b);
      });
      this.el.addEventListener('submit', e => {
        e.preventDefault();
        if (this.mode === 'join') this.join(); else this.solo();
      });
      const code = this.invitedTo();
      if (code) { this.code = code; this.mode = 'join'; }
      this.render();
    }
  },

  myName() {
    const input = document.getElementById('mp-name');
    const name = cleanName(input ? input.value : localStorage.getItem('mj-name')) || 'Player';
    localStorage.setItem('mj-name', name);
    return name;
  },

  link() { return `${location.origin}${location.pathname}?room=${this.code}`; },

  showTable(on) { this.view.classList.toggle('in-lobby', !on); },

  setNote(text) {
    this.note = text || '';
    const el = document.getElementById('net-note');
    el.textContent = this.note;
    el.classList.toggle('hidden', !this.note);
  },

  // ---- buttons ----
  solo() {
    this.myName();
    net.leave();
    this.mode = 'solo';
    this.setNote('');
    this.showTable(true);
    ui.startGame();
  },

  create() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => letters[b % letters.length]).join('');
    history.replaceState(null, '', `?room=${this.code}`);
    this.join();
  },

  join() {
    this.name = this.myName();
    this.mode = 'lobby';
    this.seats = [];
    this.started = false;
    this.hosting = false;
    this.needHello = true;
    this.render();
    net.join(this.code, {
      onOpen: () => { this.needHello = true; },
      onRoster: () => this.onRoster(),
      onMessage: (from, data) => this.onMessage(from, data),
    });
  },

  leave() { location.href = location.pathname; },

  copy(btn) {
    navigator.clipboard.writeText(this.link()).then(() => {
      btn.textContent = 'Link copied';
      setTimeout(() => { btn.textContent = 'Copy link'; }, 1500);
    });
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
      net.send(net.host, { type: 'hello', name: this.name });
    }
    this.setNote(hostHere ? '' : 'The host has left the table. The game is paused until they come back.');
    if (!hostHere) this.needHello = true;
    this.render();
  },

  // ---- host side ----
  becomeHost() {
    this.hosting = true;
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
    net.send(null, {
      type: 'lobby',
      started: this.started,
      seats: this.seats.map(s => ({ name: s.name, cid: s.cid, away: s.away })),
    });
  },

  start() {
    if (!this.hosting || this.started) return;
    this.started = true;
    this.mode = 'playing';
    this.tellLobby();
    this.showTable(true);
    ui.startGame({
      seats: this.seats.map(s => ({ name: s.name, human: !!s.cid && !s.away })),
      claimTimeoutMs: CLAIM_SECONDS * 1000,
      onState: view => this.eachGuest((cid, i) => net.send(cid, { type: 'state', view: this.viewFor(view, i) })),
      onLogEntry: entry => this.eachGuest((cid, i) => {
        const text = entry.seat === i ? entry.you : entry.other;
        if (text) net.send(cid, { type: 'log', text });
      }),
    });
  },

  // Every other person currently sitting at the table.
  eachGuest(fn) {
    this.seats.forEach((s, i) => { if (s.cid && s.cid !== net.id && !s.away) fn(s.cid, i); });
  },

  // What one seat is allowed to see: their own tiles, everyone's discards and
  // called sets, and the winner's hand once the round is over.
  viewFor(view, seat) {
    const v = JSON.parse(JSON.stringify(view));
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
      this.tellLobby();
      if (this.started) ui.engine.setHuman(i, true, s.name); // this also sends everyone the table
      this.render();
    } else if (data.type === 'act' && this.started) {
      const i = this.seats.findIndex(s => s.cid === from && !s.away);
      const a = data.action;
      const ok = typeof a === 'string' || (a && a.type === 'discard' && typeof a.tile === 'string');
      if (i > 0 && ok) ui.engine.act(i, a);
    }
  },

  // ---- guest side ----
  guestMessage(from, data) {
    if (from !== net.host) return; // only the host tells us about the table
    if (data.type === 'who') {
      net.send(net.host, { type: 'hello', name: this.name });
    } else if (data.type === 'full') {
      this.setNote('That table is full.');
    } else if (data.type === 'lobby' && Array.isArray(data.seats)) {
      this.seats = data.seats.slice(0, 4).map(s => ({ name: cleanName(s.name) || 'Player', cid: s.cid, away: !!s.away }));
      this.started = !!data.started;
      const mine = this.seats.findIndex(s => s.cid === net.id);
      if (this.started && mine >= 0) {
        if (this.mode !== 'playing') { document.getElementById('log').innerHTML = ''; motion.reset(); }
        this.mode = 'playing';
        ui.seat = mine;
        ui.engine = null;
        ui.remote = action => net.send(net.host, { type: 'act', action });
        this.showTable(true);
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
      const tiles = arr => Array.isArray(arr) && arr.every(isTileId);
      const hidden = arr => Array.isArray(arr) && arr.every(t => t === null || isTileId(t)); // other hands arrive blanked
      const tileOrNull = t => t === null || t === undefined || isTileId(t);
      return v && Array.isArray(v.players) && v.players.length === 4 &&
        v.players.every(p => hidden(p.hand) && tiles(p.discards) && 'ESWN'.includes(p.seatWind) && p.seatWind.length === 1 &&
          Array.isArray(p.melds) && p.melds.every(m => tiles(m.tiles))) &&
        Array.isArray(v.scores) && v.scores.length === 4 &&
        [0, 1, 2, 3].includes(v.current) && tileOrNull(v.drawnTile) &&
        (!v.lastDiscard || isTileId(v.lastDiscard.tile)) &&
        (!v.claim || (isTileId(v.claim.tile) && v.claim.offers && v.claim.answers && [0, 1, 2, 3].includes(v.claim.from))) &&
        (!v.winner || ([0, 1, 2, 3].includes(v.winner.idx) && tileOrNull(v.winner.tile) && Array.isArray(v.winner.yaku)));
    } catch (err) { return false; }
  },

  onMessage(from, data) {
    if (!data || typeof data !== 'object') return;
    if (this.hosting) this.hostMessage(from, data);
    else this.guestMessage(from, data);
  },

  // ---- drawing the start screen and the lobby ----
  nameField() {
    const saved = esc(cleanName(localStorage.getItem('mj-name')));
    return `<label class="field">Your name
      <input id="mp-name" maxlength="16" autocomplete="nickname" value="${saved}" placeholder="Player"></label>`;
  },

  render() {
    if (!this.el) return;
    let html;
    if (this.mode === 'menu') {
      html = `<form class="lobby-card lk-paper">
        <h1>Play a round</h1>
        <p>Play on your own against three computer players, or open a table and send your friends the link. Empty seats are filled by the computer.</p>
        ${this.nameField()}
        <div class="lobby-actions">
          <button type="submit" class="lk-btn primary">Play alone</button>
          <button type="button" class="lk-btn" data-mp="create">Open a table for friends</button>
        </div>
      </form>`;
    } else if (this.mode === 'join') {
      html = `<form class="lobby-card lk-paper">
        <h1>Join table ${this.code}</h1>
        <p>A friend has invited you to their table. Pick a name and take a seat.</p>
        ${this.nameField()}
        <div class="lobby-actions">
          <button type="submit" class="lk-btn primary">Join the table</button>
          <button type="button" class="lk-btn" data-mp="leave">Play alone instead</button>
        </div>
      </form>`;
    } else if (this.mode === 'lobby') {
      const hostSeat = this.seats.find(s => s.cid && s.cid === net.host);
      const seats = this.seats.map(s => {
        const tag = !s.cid ? 'computer' : s.cid === net.id ? 'you' : s.away ? 'away' : s.cid === net.host ? 'host' : '';
        return `<li class="${s.cid ? 'person' : 'bot'}"><span>${esc(s.name)}</span>${tag ? `<small>${tag}</small>` : ''}</li>`;
      }).join('');
      const body = !this.seats.length
        ? `<p>${net.peers.length ? 'Waiting for the host…' : 'Connecting…'}</p>`
        : `<ul class="seat-list">${seats}</ul>` + (this.hosting
          ? `<p class="hint">Send this link to your friends. They take a seat as soon as they open it.</p>
             <div class="share"><input readonly value="${esc(this.link())}" aria-label="Link to this table" onfocus="this.select()">
               <button type="button" class="lk-btn" data-mp="copy">Copy link</button></div>
             <p class="hint">The game runs in this tab, so keep it open and in front while you play.</p>
             <div class="lobby-actions">
               <button type="button" class="lk-btn primary" data-mp="start">Start the game</button>
               <button type="button" class="lk-btn" data-mp="leave">Close the table</button>
             </div>`
          : `<p class="hint">${this.started ? 'A round is in progress.' : `Waiting for ${esc(hostSeat ? hostSeat.name : 'the host')} to start the game.`}</p>
             <div class="lobby-actions"><button type="button" class="lk-btn" data-mp="leave">Leave the table</button></div>`);
      html = `<div class="lobby-card lk-paper"><h1>Table ${this.code}</h1>${body}</div>`;
    } else {
      html = '';
    }
    this.el.innerHTML = html;
  },
};
