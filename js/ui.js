// ui.js — renders the table, the coach panel, and wires up interactions

// Seats are drawn relative to yours: you at the bottom, then anticlockwise.
const REL_POS = ['bottom', 'right', 'top', 'left'];

// Names and table data can come from other people's browsers, so anything that
// ends up in HTML is cleaned first.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanName = n => String(n || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16);

const ui = {
  engine: null,   // the game, when it runs in this browser
  state: null,    // latest picture of the table (engine.view())
  seat: 0,        // which seat this browser is playing
  remote: null,   // set when the game runs in someone else's browser: sends them our actions
  inited: false,
  logEl: null,
  hints: true,

  init(logEl) {
    if (this.inited) return;
    this.inited = true;
    this.logEl = logEl;
    const board = document.getElementById('board');
    board.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      if (act === 'discard') motion.release(el);
      this.send(act === 'discard' ? { type: 'discard', tile: el.dataset.tile } : act);
    });
    motion.mount(board, tile => this.send({ type: 'discard', tile }));
    document.getElementById('coach').addEventListener('change', e => {
      if (e.target.id === 'sound-toggle') { sfx.prefs.on = e.target.checked; sfx.save(); }
      if (e.target.id === 'hint-toggle') {
        this.hints = e.target.checked;
        this.renderBoard(this.state);
      }
    });
  },

  // Run a game in this browser. opts: { seats, claimTimeoutMs, onState(view), onLogEntry(entry) }
  // The last two let a host pass everything on to the other players.
  startGame(opts = {}) {
    this.logEl.innerHTML = '';
    this.seat = 0;
    this.remote = null;
    this.shared = Boolean(opts.onState);
    motion.reset();
    this.engine = new MahjongEngine({
      seats: opts.seats,
      claimTimeoutMs: opts.claimTimeoutMs,
      dealMs: motion.DEAL_MS,
      onRender: engine => {
        const v = engine.view();
        if (opts.onState) opts.onState(v);
        this.renderBoard(v);
      },
      onLog: entry => {
        if (opts.onLogEntry) opts.onLogEntry(entry);
        this.addLog(entry);
      },
    });
  },

  // Everything the player does goes through here, as (seat, action).
  send(action) {
    if (this.remote) { this.remote(action); return true; }
    return this.engine ? this.engine.act(this.seat, action) : false;
  },

  // Log entries carry two wordings; show the one meant for this seat.
  addLog(entry) {
    const msg = entry && (entry.seat === this.seat ? entry.you : entry.other);
    if (typeof msg !== 'string') return;
    const line = document.createElement('div');
    line.className = 'log-line';
    line.textContent = msg;
    this.logEl.prepend(line);
    while (this.logEl.children.length > 60) this.logEl.lastChild.remove();
  },

  windOf(p) { return WINDS.find(w => w.key === p.seatWind); },
  posOf(i) { return REL_POS[(i - this.seat + 4) % 4]; },
  seatAt(rel) { return (this.seat + rel) % 4; },
  nameOf(s, i) { return i === this.seat ? 'You' : s.players[i].name; },

  // How many copies of a tile you cannot see yet
  unseen(engine, tileId) {
    let seen = engine.players[this.seat].hand.filter(t => t === tileId).length;
    for (const p of engine.players) {
      seen += p.discards.filter(t => t === tileId).length;
      seen += p.melds.reduce((a, m) => a + m.tiles.filter(t => t === tileId).length, 0);
    }
    return Math.max(0, 4 - seen);
  },

  renderMeld(m) {
    return `<span class="meld" title="${m.type === 'kan' ? 'Kan: four of a kind' : 'Pon: three of a kind'}">` +
      m.tiles.map(t => tileHTML(t)).join('') + `</span>`;
  },

  renderSeat(engine, i) {
    const p = engine.players[i];
    const w = this.windOf(p);
    const active = engine.current === i && !engine.roundOver;
    return `<div class="seat seat-${this.posOf(i)} ${active ? 'active' : ''}">
      <div class="plate">
        <span class="wind" title="${w.name} seat">${w.symbol}</span>
        <span class="who"><strong>${p.name}</strong>${active ? '<span class="sr">playing now</span>' : ''}<span class="pts">${Number(engine.scores[i]).toLocaleString()}</span></span>
      </div>
      <div class="backs" aria-label="${p.hand.length} hidden tiles">${tileBackHTML().repeat(p.hand.length)}</div>
      <div class="melds">${p.melds.map(m => this.renderMeld(m)).join('')}</div>
    </div>`;
  },

  renderPond(engine, i) {
    const p = engine.players[i];
    const pos = this.posOf(i);
    const last = engine.lastDiscard && engine.lastDiscard.from === i ? p.discards.length - 1 : -1;
    return `<div class="pond pond-${pos}" aria-label="${i === this.seat ? 'Your' : p.name + "'s"} discards">` +
      p.discards.map((t, k) => tileHTML(t, { cls: k === last ? ['last'] : [] })).join('') + `</div>`;
  },

  renderCompass(engine) {
    const cur = engine.roundOver ? -1 : engine.current;
    const cell = rel => {
      const i = this.seatAt(rel);
      const w = this.windOf(engine.players[i]);
      return `<span class="c-${REL_POS[rel]} ${cur === i ? 'on' : ''}">${w.symbol}</span>`;
    };
    return `<div class="compass">
      ${cell(2)}${cell(3)}${cell(1)}${cell(0)}
      <div class="c-mid"><strong>${Number(engine.wallLeft)}</strong><span>tiles left</span></div>
    </div>`;
  },

  renderBoard(engine) {
    const board = document.getElementById('board');
    if (!board || !engine) return;
    motion.before();
    this.state = engine;
    engine.players.forEach(p => { p.name = cleanName(p.name) || 'Player'; });
    const me = this.seat;
    const you = engine.players[me];
    const myTurn = engine.phase === 'discard' && engine.current === me && !engine.roundOver;
    const canTsumo = myTurn && engine.drawnTile && isWinningHand(you.hand);
    const advice = myTurn && !canTsumo ? discardAdvice(you.hand) : null;

    // --- your hand: sorted, with the tile you just drew set apart on the right ---
    let handTiles = sortHand(you.hand);
    let drawn = null;
    if (myTurn && engine.drawnTile) {
      drawn = engine.drawnTile;
      handTiles.splice(handTiles.indexOf(drawn), 1);
    }
    let suggestMarked = false;
    const handTile = (t, isDrawn) => {
      const cls = [];
      if (isDrawn) cls.push('drawn');
      if (this.hints && advice && advice.tile === t && !suggestMarked) { cls.push('suggest'); suggestMarked = true; }
      if (engine.winner && engine.winner.idx === me && engine.winner.tile === t && isDrawn) cls.push('last');
      return myTurn
        ? tileHTML(t, { tag: 'button', cls, attrs: 'data-act="discard"' })
        : tileHTML(t, { cls });
    };
    // mark the suggestion on the drawn tile last, so the sorted hand gets priority only if it matches
    const handHTML = handTiles.map(t => handTile(t, false)).join('') + (drawn ? handTile(drawn, true) : '');

    // --- action bar ---
    let actions = '';
    // the discard is offered to you, and you have not answered yet
    const c = engine.claim;
    const claim = c && c.offers[me] && !(me in c.answers)
      ? { tile: c.tile, from: c.from, options: c.offers[me] } : null;
    if (claim) {
      const from = engine.players[claim.from].name;
      const o = claim.options;
      actions = `<div class="prompt">
        <span class="prompt-text">${from} discarded ${tileHTML(claim.tile)} ${o.ron ? 'and it completes your hand.' : 'and you hold two of them.'}</span>
        ${o.ron ? `<button class="lk-btn primary" data-act="ron">Win with it (ron)</button>` : ''}
        ${o.pon ? `<button class="lk-btn call" data-act="pon">Take it as a set (pon)</button>` : ''}
        ${o.kan ? `<button class="lk-btn call" data-act="kan">Take it as four (kan)</button>` : ''}
        <button class="lk-btn" data-act="pass">Pass</button>
      </div>`;
    } else if (canTsumo) {
      actions = `<div class="prompt">
        <span class="prompt-text">The tile you drew completes your hand.</span>
        <button class="lk-btn primary" data-act="tsumo">Declare the win (tsumo)</button>
      </div>`;
    } else if (myTurn) {
      actions = `<div class="prompt"><span class="prompt-text">Your turn. Tap a tile to discard it, or flick it away.</span></div>`;
    } else if (c) {
      const deciding = Object.keys(c.offers).filter(q => !(q in c.answers)).map(q => engine.players[q].name);
      actions = `<div class="prompt waiting"><span class="prompt-text">${deciding.join(' and ')} ${deciding.length > 1 ? 'are' : 'is'} deciding whether to take that discard…</span></div>`;
    } else if (!engine.roundOver) {
      actions = `<div class="prompt waiting"><span class="prompt-text">${engine.players[engine.current].name} is playing…</span></div>`;
    }

    const w0 = this.windOf(you);
    board.innerHTML = `
      <div class="table">
        ${this.renderSeat(engine, this.seatAt(2))}
        ${this.renderSeat(engine, this.seatAt(3))}
        <div class="center">
          ${this.renderPond(engine, this.seatAt(2))}
          ${this.renderPond(engine, this.seatAt(3))}
          ${this.renderCompass(engine)}
          ${this.renderPond(engine, this.seatAt(1))}
          ${this.renderPond(engine, me)}
        </div>
        ${this.renderSeat(engine, this.seatAt(1))}
        <div class="you ${engine.current === me && !engine.roundOver ? 'active' : ''}">
          <div class="you-top">
            <div class="plate">
              <span class="wind" title="${w0.name} seat">${w0.symbol}</span>
              <span class="who"><strong>You</strong><span class="pts">${Number(engine.scores[me]).toLocaleString()}</span></span>
            </div>
            ${actions}
          </div>
          <div class="hand-row">
            <div class="hand">${handHTML}</div>
            ${you.melds.length ? `<div class="melds">${you.melds.map(m => this.renderMeld(m)).join('')}</div>` : ''}
          </div>
        </div>
        ${engine.roundOver ? this.renderResult(engine) : ''}
      </div>`;

    this.renderCoach(engine, { myTurn, canTsumo, advice, claim });
    const wait = motion.after(engine);
    if (engine.roundOver) this.showResult(wait);
  },

  // The winning call is heard first; then the card comes up
  showResult(wait) {
    const now = performance.now();
    if (wait) this.resultAt = now + wait;
    const left = Math.max(0, (this.resultAt || 0) - now), card = document.querySelector('#board .result');
    if (left) card.classList.add('waiting');
    setTimeout(() => { if (card.isConnected) { card.classList.remove('waiting'); card.querySelector('[data-act="next"]').focus({ preventScroll: true }); } }, left);
  },

  renderResult(engine) {
    const w = engine.winner;
    let body;
    if (!w) {
      body = `<h2>Round drawn</h2>
        <p>The wall ran out before anyone completed a hand. Nobody scores.</p>`;
    } else {
      const p = engine.players[w.idx];
      const mine = w.idx === this.seat;
      const name = mine ? 'You' : p.name;
      const how = w.type === 'tsumo'
        ? `${name} drew the winning tile (tsumo). Everyone else pays.`
        : `${name} won on ${w.from === this.seat ? 'your' : engine.players[w.from].name + "'s"} discard (ron). The discarder pays.`;
      let marked = false;
      const tiles = sortHand(p.hand).map(t => {
        const isWin = !marked && t === w.tile;
        if (isWin) marked = true;
        return tileHTML(t, { cls: isWin ? ['last'] : [] });
      }).join('');
      body = `<h2>${mine ? 'You win the round' : name + ' wins the round'}</h2>
        <p>${how}</p>
        <div class="result-hand">${tiles}${p.melds.map(m => this.renderMeld(m)).join('')}</div>
        <table class="yaku">
          ${w.yaku.map(y => `<tr><td>${esc(y.name)}</td><td>${Number(y.han)} han</td></tr>`).join('')}
          <tr class="total"><td>Total: ${Number(w.han)} han</td><td>+${Number(w.points).toLocaleString()}</td></tr>
        </table>`;
    }
    return `<div class="result" role="dialog" aria-label="Round result">
      <div class="result-card lk-paper">${body}
        <button class="lk-btn primary" data-act="next">Deal the next round</button>
      </div></div>`;
  },

  renderCoach(engine, { myTurn, canTsumo, advice, claim }) {
    const el = document.getElementById('coach');
    const you = engine.players[this.seat];
    const waitList = waits => waits.map(t =>
      `<span class="wait">${tileHTML(t)}<small>${this.unseen(engine, t)} left</small></span>`).join('');
    let text;
    if (engine.roundOver) {
      text = engine.winner
        ? `<p>Look at the winning hand: four sets and a pair. The table shows why it scored what it did.</p>`
        : `<p>A drawn round is common. Deal again and keep building sets.</p>`;
    } else if (!this.hints) {
      text = `<p>Hints are off. Turn them on if you get stuck.</p>`;
    } else if (claim) {
      text = claim.options.ron
        ? `<p><strong>Take the win.</strong> That discard gives you four sets and a pair.</p>`
        : `<p>Pon gives you a finished set straight away, but your hand is no longer concealed, which scores one han less. It is usually worth it for dragons and your own wind (${this.windOf(you).name}).</p>`;
    } else if (canTsumo) {
      text = `<p><strong>Your hand is complete.</strong> Declare the win.</p>`;
    } else if (myTurn && advice) {
      text = `<p>Try discarding <span class="inline-tile">${tileHTML(advice.tile)}</span> <strong>${tileName(advice.tile)}</strong>. ${advice.reason}</p>`;
      if (advice.waits.length) text += `<p>You would then win on:</p><div class="waits">${waitList(advice.waits)}</div>`;
    } else {
      const waits = waitsFor(you.hand);
      text = waits.length
        ? `<p><strong>You are one tile away.</strong> You win if you draw one of these, or if anyone discards one:</p><div class="waits">${waitList(waits)}</div>`
        : `<p>Watch what the others throw away. If someone discards a tile you hold two of, you can call pon.</p>`;
    }
    el.innerHTML = `<div class="panel-head"><h2>Coach</h2>
        <span class="switches"><label class="switch"><input type="checkbox" id="sound-toggle" ${sfx.prefs.on ? 'checked' : ''}> Sound</label>
        <label class="switch"><input type="checkbox" id="hint-toggle" ${this.hints ? 'checked' : ''}> Hints</label></span>
      </div>${text}`;
  },
};
