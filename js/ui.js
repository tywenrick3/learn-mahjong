// ui.js — renders the table, the coach panel, and wires up interactions

const SEAT_POS = { 1: 'right', 2: 'top', 3: 'left' };

const ui = {
  engine: null,
  logEl: null,
  hints: true,

  init(logEl) {
    this.logEl = logEl;
    const board = document.getElementById('board');
    board.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      if (!el || !this.engine) return;
      const eng = this.engine;
      switch (el.dataset.act) {
        case 'discard': eng.humanDiscard(el.dataset.tile); break;
        case 'tsumo': eng.humanTsumo(); break;
        case 'ron': eng.humanRon(); break;
        case 'pon': eng.humanPon(); break;
        case 'kan': eng.humanKan(); break;
        case 'pass': eng.humanPass(); break;
        case 'next': eng.roundNum++; eng.newRound(); break;
      }
    });
    document.getElementById('coach').addEventListener('change', e => {
      if (e.target.id === 'hint-toggle') {
        this.hints = e.target.checked;
        this.renderBoard(this.engine);
      }
    });
  },

  startGame() {
    this.logEl.innerHTML = '';
    this.engine = new MahjongEngine(
      (engine) => { this.engine = engine; this.renderBoard(engine); },
      (msg) => this.addLog(msg)
    );
  },

  addLog(msg) {
    const line = document.createElement('div');
    line.className = 'log-line';
    line.textContent = msg;
    this.logEl.prepend(line);
    while (this.logEl.children.length > 60) this.logEl.lastChild.remove();
  },

  windOf(p) { return WINDS.find(w => w.key === p.seatWind); },

  // How many copies of a tile you cannot see yet
  unseen(engine, tileId) {
    let seen = engine.players[0].hand.filter(t => t === tileId).length;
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
    return `<div class="seat seat-${SEAT_POS[i]} ${active ? 'active' : ''}">
      <div class="plate">
        <span class="wind" title="${w.name} seat">${w.symbol}</span>
        <span class="who"><strong>${p.name}</strong><span class="pts">${engine.scores[i].toLocaleString()}</span></span>
      </div>
      <div class="backs" aria-label="${p.hand.length} hidden tiles">${tileBackHTML().repeat(p.hand.length)}</div>
      <div class="melds">${p.melds.map(m => this.renderMeld(m)).join('')}</div>
    </div>`;
  },

  renderPond(engine, i, pos) {
    const p = engine.players[i];
    const last = engine.lastDiscard && engine.lastDiscard.from === i ? p.discards.length - 1 : -1;
    return `<div class="pond pond-${pos}" aria-label="${p.name === 'You' ? 'Your' : p.name + "'s"} discards">` +
      p.discards.map((t, k) => tileHTML(t, { cls: k === last ? ['last'] : [] })).join('') + `</div>`;
  },

  renderCompass(engine) {
    const cur = engine.roundOver ? -1 : engine.current;
    const cell = (i, pos) => {
      const w = this.windOf(engine.players[i]);
      return `<span class="c-${pos} ${cur === i ? 'on' : ''}">${w.symbol}</span>`;
    };
    return `<div class="compass">
      ${cell(2, 'top')}${cell(3, 'left')}${cell(1, 'right')}${cell(0, 'bottom')}
      <div class="c-mid"><strong>${engine.wallLeft()}</strong><span>tiles left</span></div>
    </div>`;
  },

  renderBoard(engine) {
    const board = document.getElementById('board');
    if (!board || !engine) return;
    const you = engine.players[0];
    const myTurn = engine.phase === 'discard' && engine.current === 0 && !engine.roundOver && !engine.pendingClaim;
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
      if (engine.winner && engine.winner.idx === 0 && engine.winner.tile === t && isDrawn) cls.push('last');
      return myTurn
        ? tileHTML(t, { tag: 'button', cls, attrs: 'data-act="discard"' })
        : tileHTML(t, { cls });
    };
    // mark the suggestion on the drawn tile last, so the sorted hand gets priority only if it matches
    const handHTML = handTiles.map(t => handTile(t, false)).join('') + (drawn ? handTile(drawn, true) : '');

    // --- action bar ---
    let actions = '';
    const claim = engine.pendingClaim && engine.pendingClaim.by === 0 ? engine.pendingClaim : null;
    if (claim) {
      const from = engine.players[claim.from].name;
      const o = claim.options;
      actions = `<div class="prompt">
        <span class="prompt-text">${from} discarded ${tileHTML(claim.tile)} ${o.ron ? 'and it completes your hand.' : 'and you hold two of them.'}</span>
        ${o.ron ? `<button class="btn win" data-act="ron">Win with it (ron)</button>` : ''}
        ${o.pon ? `<button class="btn call" data-act="pon">Take it as a set (pon)</button>` : ''}
        ${o.kan ? `<button class="btn call" data-act="kan">Take it as four (kan)</button>` : ''}
        <button class="btn quiet" data-act="pass">Pass</button>
      </div>`;
    } else if (canTsumo) {
      actions = `<div class="prompt">
        <span class="prompt-text">The tile you drew completes your hand.</span>
        <button class="btn win" data-act="tsumo">Declare the win (tsumo)</button>
      </div>`;
    } else if (myTurn) {
      actions = `<div class="prompt"><span class="prompt-text">Your turn. Click a tile to discard it.</span></div>`;
    } else if (!engine.roundOver) {
      actions = `<div class="prompt waiting"><span class="prompt-text">${engine.players[engine.current].name} is playing…</span></div>`;
    }

    const w0 = this.windOf(you);
    board.innerHTML = `
      <div class="table">
        ${this.renderSeat(engine, 2)}
        ${this.renderSeat(engine, 3)}
        <div class="center">
          ${this.renderPond(engine, 2, 'top')}
          ${this.renderPond(engine, 3, 'left')}
          ${this.renderCompass(engine)}
          ${this.renderPond(engine, 1, 'right')}
          ${this.renderPond(engine, 0, 'bottom')}
        </div>
        ${this.renderSeat(engine, 1)}
        <div class="you ${engine.current === 0 && !engine.roundOver ? 'active' : ''}">
          <div class="you-top">
            <div class="plate">
              <span class="wind" title="${w0.name} seat">${w0.symbol}</span>
              <span class="who"><strong>You</strong><span class="pts">${engine.scores[0].toLocaleString()}</span></span>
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
    if (engine.roundOver) board.querySelector('[data-act="next"]')?.focus();
  },

  renderResult(engine) {
    const w = engine.winner;
    let body;
    if (!w) {
      body = `<h2>Round drawn</h2>
        <p>The wall ran out before anyone completed a hand. Nobody scores.</p>`;
    } else {
      const p = engine.players[w.idx];
      const name = w.idx === 0 ? 'You' : p.name;
      const how = w.type === 'tsumo'
        ? `${name} drew the winning tile (tsumo). Everyone else pays.`
        : `${name} won on ${w.from === 0 ? 'your' : engine.players[w.from].name + "'s"} discard (ron). The discarder pays.`;
      let marked = false;
      const tiles = sortHand(p.hand).map(t => {
        const isWin = !marked && t === w.tile;
        if (isWin) marked = true;
        return tileHTML(t, { cls: isWin ? ['last'] : [] });
      }).join('');
      body = `<h2>${w.idx === 0 ? 'You win the round' : name + ' wins the round'}</h2>
        <p>${how}</p>
        <div class="result-hand">${tiles}${p.melds.map(m => this.renderMeld(m)).join('')}</div>
        <table class="yaku">
          ${w.yaku.map(y => `<tr><td>${y.name}</td><td>${y.han} han</td></tr>`).join('')}
          <tr class="total"><td>Total: ${w.han} han</td><td>+${w.points.toLocaleString()}</td></tr>
        </table>`;
    }
    return `<div class="result" role="dialog" aria-label="Round result">
      <div class="result-card">${body}
        <button class="btn win" data-act="next">Deal the next round</button>
      </div></div>`;
  },

  renderCoach(engine, { myTurn, canTsumo, advice, claim }) {
    const el = document.getElementById('coach');
    const you = engine.players[0];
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
        : `<p>Pon gives you a finished set straight away, but your hand is no longer concealed, which scores one han less. It is usually worth it for dragons and your own wind (East).</p>`;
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
        <label class="switch"><input type="checkbox" id="hint-toggle" ${this.hints ? 'checked' : ''}> Hints</label>
      </div>${text}`;
  },
};
