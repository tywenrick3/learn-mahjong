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
  shared: false,  // other people are at this table, and the game runs here
  friends: false, // the same, wherever the game runs: the coach then waits to be asked
  asked: { key: '', step: 0 }, // how far you have gone with hints this turn
  keys: null,     // your place in the hand, when you play with the keyboard
  said: null,     // the coach's comment on your last discard: { kind, text, back, turn }

  init(logEl) {
    if (this.inited) return;
    this.inited = true;
    this.logEl = logEl;
    const board = document.getElementById('board');
    board.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      if (act === 'riichi' || act === 'notyet') { table.aiming = act === 'riichi'; this.renderBoard(this.state); return; }
      if (act === 'discard') motion.release(el);
      this.send(act === 'discard' ? { type: 'discard', tile: el.dataset.tile } : act === 'chi' ? { type: 'chi', tiles: el.dataset.tiles.split(',') } : act === 'ownkan' ? { type: 'kan', tile: el.dataset.tile } : act);
    });
    window.addEventListener('pointerdown', () => { this.keys = null; });
    motion.mount(board, tile => this.send({ type: 'discard', tile }));
    const sound = document.getElementById('sound-toggle'), help = document.getElementById('help');
    sfx.box(sound, 'discard');
    help.value = coach.prefs.coach;
    help.addEventListener('change', () => {
      coach.setHelp(help.value);
      this.asked = { key: '', step: 0 };
      this.said = null;
      if (this.state) this.renderBoard(this.state);
    });
    const panel = document.getElementById('coach');
    panel.addEventListener('scroll', () => this.coachMore(), { passive: true });
    window.addEventListener('resize', () => this.coachMore());
    document.getElementById('coach-more').addEventListener('click', () => panel.scrollBy({ top: panel.clientHeight - 60, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
    document.getElementById('coach-says').addEventListener('click', e => {
      const b = e.target.closest('[data-coach]');
      if (!b) return;
      if (b.dataset.coach === 'back') { this.takeBack(); return; }
      this.asked.step++;
      this.renderBoard(this.state);
      (document.querySelector('#coach-says [data-coach="hint"]') || document.querySelector('#board .hand .suggest'))?.focus({ preventScroll: true });
    });
  },

  // With friends there is no coach, as in every game. Your own choice is kept for when you play alone.
  company(on) { this.friends = on; },
  help() { return this.friends ? 'off' : coach.prefs.coach; },

  // Run a game in this browser. opts: { seats, claimTimeoutMs, rounds, saved, keep(engine), onState(view), onLogEntry(entry) }
  // saved carries on with a table from before; keep is told after every change.
  // The last two let a host pass everything on to the other players.
  startGame(opts = {}) {
    this.putAway(); // or the last game would go on playing underneath
    this.logEl.innerHTML = '';
    this.seat = 0;
    this.remote = null;
    this.shared = Boolean(opts.onState);
    this.said = null;
    table.aiming = false;
    motion.reset();
    let back = Boolean(opts.saved);
    let made = false;
    const full = opts.riichi; // { winds, red }: play full riichi
    this.engine = new (full ? RiichiEngine : MahjongEngine)({
      ...full,
      autoMs: 900,
      rounds: opts.rounds,
      saved: opts.saved,
      seats: opts.seats,
      claimTimeoutMs: opts.claimTimeoutMs,
      readyMs: opts.readyMs,
      dealMs: motion.DEAL_MS,
      onRender: engine => {
        if (!made) this.engine = engine; // the first picture comes while it is still being made, and the coach asks it
        const v = engine.view();
        if (back) { back = false; motion.jump(v); }
        if (opts.keep) opts.keep(engine);
        if (opts.onState) opts.onState(v);
        this.renderBoard(v);
      },
      onLog: entry => {
        if (opts.onLogEntry) opts.onLogEntry(entry);
        this.addLog(entry);
      },
    });
    made = true;
    if (opts.saved) {
      if (!this.engine.gameOver) this.addLog({ seat: null, other: `You are back in ${full ? this.engine.roundName() : `round ${this.engine.roundNum}`}.` });
      this.engine.resume();
    }
  },

  // Stop playing without losing the game: it has been kept all along
  putAway() {
    if (this.engine) this.engine.gen++; // its timers no longer count
    this.engine = null;
    motion.reset();
  },

  // Everything the player does goes through here, as (seat, action).
  send(action) {
    const before = this.said;
    if (action.type === 'discard' && table.aiming) action.riichi = true;
    if (table.on(this.state || {}) ? action !== 'pass' : action.type === 'discard') this.said = this.review(action);
    else if (action === 'next') this.said = null;
    if (this.remote) { table.aiming = false; this.remote(action); if (action.type === 'discard') { lake.stir(); counting.joined(mp.code); } return true; }
    const ok = this.engine ? this.engine.act(this.seat, action) : false;
    if (!ok) this.said = before;
    else if (action.type === 'discard') lake.stir();
    if (ok) table.aiming = false;
    return ok;
  },

  // ---- the coach's view of your turn ----
  myTurn(v) { return v.phase === 'discard' && v.current === this.seat && !v.roundOver; },

  // What everyone can see of the table, for the coach
  around(v) {
    const set = m => m.tiles[0], you = v.players[this.seat];
    return { wind: you.seatWind, melds: you.melds.map(set), turns: Math.floor(v.wallLeft / 4), others: v.players.filter((p, i) => i !== this.seat).map(p => ({ name: p.name, melds: p.melds.map(set), discards: p.discards, wind: p.seatWind })) };
  },

  // Your choices this turn, best first. Worked out once per hand.
  choices(v) {
    const you = v.players[this.seat], key = [v.roundNum, v.wallLeft, you.discards.length, you.melds.length, ...you.hand].join();
    if (this.asked.key !== key) this.asked = { key, step: 0, list: coach.judge(you.hand, t => this.unseen(v, t), you.seatWind, this.around(v)) };
    return this.asked.list;
  },

  review(action) {
    const v = this.state, { tile } = action;
    if (!v || this.help() !== 'comments') return null;
    if (table.on(v)) {
      const said = table.review(v, action);
      if (!said || (said.kind === 'good' && this.asked.step > 2)) return null;
      return { ...said, back: said.kind === 'costly' ? { table: this.engine.save(), tile } : null, turn: v.players[this.seat].discards.length, round: v.roundNum, melds: v.players[this.seat].melds.length + (tile ? 0 : 1) };
    }
    if (action.type !== 'discard' || !this.myTurn(v)) return null;
    const you = v.players[this.seat], list = this.choices(v), mine = list.find(c => c.tile === tile);
    if (!mine) return null;
    const said = coach.review(list, tile, you.hand, t => this.unseen(v, t), this.around(v));
    if (said && said.kind === 'good' && this.asked.step > 2) return null; // no praise for taking the answer
    if (!said) return null;
    const back = said.kind === 'costly' && this.engine && !this.shared ? { table: this.engine.save(), tile } : null;
    return { ...said, back, turn: you.discards.length, round: v.roundNum };
  },

  takeBack() {
    const back = this.said && this.said.back;
    if (!back || !this.engine || this.engine.roundOver) return;
    this.said = null;
    motion.jump({ ...this.state, ...JSON.parse(back.table) });
    if (this.engine.restore(back.table)) this.engine.say(this.seat, back.tile ? `You take back ${tileName(back.tile)}.` : 'You take back the call.', null);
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
    const same = t => plain(t) === tileId;
    let seen = engine.players[this.seat].hand.filter(same).length + (engine.signs || []).filter(same).length;
    for (const p of engine.players) {
      seen += p.discards.filter(same).length;
      seen += p.melds.reduce((a, m) => a + m.tiles.filter(same).length, 0);
    }
    return Math.max(0, 4 - seen);
  },

  renderMeld(m, v = this.state) {
    if (table.on(v)) return table.meld(v, m);
    return `<span class="meld" title="${m.type === 'kan' ? 'Kan: four of a kind' : 'Pon: three of a kind'}">` +
      m.tiles.map(t => tileHTML(t)).join('') + `</span>`;
  },

  renderSeat(engine, i) {
    const p = engine.players[i];
    const w = this.windOf(p);
    const active = engine.current === i && !engine.roundOver;
    return `<div class="seat seat-${this.posOf(i)} ${active ? 'active' : ''}">
      <div class="plate" data-duck="${i}">
        <span class="wind" title="${w.name} seat">${w.symbol}<i>${w.key}</i></span>
        <span class="who"><strong>${p.name}${table.on(engine) ? `<span class="r-wind"> ${w.key}</span>` : ''}</strong>${active ? '<span class="sr">playing now</span>' : ''}<span class="pts">${Number(engine.scores[i]).toLocaleString()}</span></span>
      </div>
      <div class="backs" aria-label="${p.hand.length} hidden tiles">${tileBackHTML().repeat(p.hand.length)}</div>
      <div class="melds">${p.melds.map(m => this.renderMeld(m)).join('')}</div>
    </div>`;
  },

  renderPond(engine, i) {
    const p = engine.players[i];
    const pos = this.posOf(i);
    const last = engine.lastDiscard && engine.lastDiscard.from === i ? p.discards.length - 1 : -1;
    return `<div class="pond pond-${pos}${p.discards.length > 18 ? ' full' : p.discards.length > 15 ? ' many' : ''}" aria-label="${i === this.seat ? 'Your' : p.name + "'s"} discards">` +
      p.discards.map((t, k) => tileHTML(t, { cls: [...(k === last ? ['last'] : []), ...(table.on(engine) ? [...(k === p.turned ? ['lay'] : []), ...table.dora(engine, t)] : [])] })).join('') + `</div>`;
  },

  renderCompass(engine) {
    if (table.on(engine)) return table.compass(engine);
    const cur = engine.roundOver ? -1 : engine.current;
    const cell = rel => {
      const i = this.seatAt(rel);
      const w = this.windOf(engine.players[i]);
      return `<span class="c-${REL_POS[rel]} ${cur === i ? 'on' : ''}">${w.symbol}</span>`;
    };
    return `<div class="compass">
      ${cell(2)}${cell(3)}${cell(1)}${cell(0)}
      <div class="c-mid"><strong>${Number(engine.wallLeft)}</strong><span><i>tiles </i>left</span></div>
    </div>`;
  },

  renderBoard(engine) {
    const board = document.getElementById('board');
    if (!board || !engine) return;
    motion.before();
    const focus = document.activeElement;
    this.whereKeys(board);
    if (this.state && !this.state.gameOver && engine.gameOver) { counting.played(); if (this.remote) counting.stayed(mp.code); mp.report(engine); }
    this.state = engine;
    engine.players.forEach(p => { p.name = cleanName(p.name) || 'Player'; });
    if (this.friends) mp.pair(engine); else lasting.update(null);
    const me = this.seat;
    const you = engine.players[me];
    const myTurn = engine.phase === 'discard' && engine.current === me && !engine.roundOver;
    const rich = table.on(engine), free = rich && myTurn ? table.free(engine) : () => true;
    if (!myTurn) table.aiming = false;
    const canTsumo = rich ? myTurn && engine.options.tsumo : myTurn && engine.drawnTile && isWinningHand(you.hand);
    const list = myTurn && !canTsumo && this.help() !== 'off' ? (rich ? table : this).choices(engine) : null;
    const step = list ? this.asked.step : 0;
    const marked = step > 2 ? [list[0].tile] : step === 2 ? (rich ? table.few(list) : list.slice(0, 3)).map(c => c.tile) : [];

    // --- your hand: sorted, with the tile you just drew set apart on the right ---
    let handTiles = sortHand(you.hand);
    let drawn = null;
    if (myTurn && engine.drawnTile) {
      drawn = engine.drawnTile;
      handTiles.splice(handTiles.indexOf(drawn), 1);
    }
    const handTile = (t, isDrawn) => {
      const cls = rich ? table.dora(engine, t) : [];
      if (isDrawn) cls.push('drawn');
      if (!free(t)) cls.push('shut');
      if (marked.includes(t)) { // one copy of each
        marked.splice(marked.indexOf(t), 1);
        cls.push(step > 2 ? 'suggest' : 'maybe');
      }
      if (engine.winner && engine.winner.idx === me && engine.winner.tile === t && isDrawn) cls.push('last');
      return myTurn && free(t)
        ? tileHTML(t, { tag: 'button', cls, attrs: 'data-act="discard"' })
        : tileHTML(t, { cls });
    };
    const handHTML = handTiles.map(t => handTile(t, false)).join('') + (drawn ? handTile(drawn, true) : '');

    // --- action bar ---
    let actions = '';
    // the discard is offered to you, and you have not answered yet
    const c = engine.claim;
    const claim = c && c.offers[me] && !(me in c.answers)
      ? { tile: c.tile, from: c.from, options: c.offers[me] } : null;
    if (rich) actions = table.prompt(engine, claim, myTurn);
    if (actions) { /* full riichi has said it */ } else if (claim) {
      const from = engine.players[claim.from].name;
      const o = claim.options;
      actions = `<div class="prompt">
        <span class="prompt-text">${from} discarded ${tileHTML(claim.tile)} ${o.ron ? 'and it completes your hand.' : `and you hold ${you.hand.filter(t => t === claim.tile).length > 2 ? 'three' : 'two'} of them.`}</span>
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
      actions = `<div class="prompt"><span class="prompt-text">Your turn. <span class="also">Tap a tile to discard it, or flick it away.</span><span class="brief">Discard a tile.</span></span></div>`;
    } else if (c) {
      const deciding = rich ? ['Somebody'] : Object.keys(c.offers).filter(q => !(q in c.answers)).map(q => engine.players[q].name);
      actions = `<div class="prompt waiting"><span class="prompt-text">${deciding.join(' and ')} ${deciding.length > 1 ? 'are' : 'is'} deciding whether to take that discard…</span></div>`;
    } else if (!engine.roundOver) {
      actions = `<div class="prompt waiting"><span class="prompt-text">${engine.players[engine.current].name} is playing…</span></div>`;
    }

    // the same in words, for a screen reader
    const last = engine.lastDiscard, heard = engine.roundOver ? '' : [last && last.from !== me && `${engine.players[last.from].name} discarded ${tileName(last.tile)}.`,
      claim ? `You can take it${claim.options.ron ? ' and win' : ''}, or pass.` : canTsumo ? 'The tile you drew completes your hand.' : myTurn && `Your turn.${drawn ? ` You drew ${tileName(drawn)}.` : ''}`].filter(Boolean).join(' '), says = document.getElementById('turn-says');
    if (says && heard && says.textContent !== heard) says.textContent = heard;

    const reading = board.querySelector('.result:not(.waiting) .result-card'), at = reading && reading.scrollTop; // leave a result in place while others get ready
    const w0 = this.windOf(you);
    lake.along(rich ? table.along(engine) : (engine.roundNum - (engine.roundOver ? 0 : Number(engine.wallLeft) / 70)) / engine.rounds);
    lake.keep(board, () => { board.innerHTML = `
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
          <div class="you-top strip">
            <div class="plate" data-duck="${me}">
              <span class="wind" title="${w0.name} seat">${w0.symbol}<i>${w0.key}</i></span>
              <span class="who"><strong>You</strong><span class="pts">${Number(engine.scores[me]).toLocaleString()}</span></span>
            </div>
            ${actions}
          </div>
          <div class="hand-row strip-over" data-hand="${me}">
            <div class="hand ${drawn ? '' : ['', 'short', 'open'][handTiles.length % 3]}">${handHTML}</div>
            ${you.melds.length ? `<div class="melds">${you.melds.map(m => this.renderMeld(m)).join('')}</div>` : ''}
          </div>
        </div>
        ${engine.roundOver ? this.renderResult(engine) : ''}
      </div>`; });

    reactions.update(this.friends ? { me, others: mp.seats.map((s, seat) => ({ ...s, seat })).filter(s => s.cid && s.cid !== net.id).map(s => ({ cid: s.cid, seat: s.seat, name: net.called(s.cid, s.name) })), over: engine.gameOver } : null);
    strip.place(focus);
    this.renderCoach(engine, { canTsumo, list, step, claim });
    lake.call('turn', this.friends && (myTurn || claim) ? 'Your turn' : '');
    strip.update({ mine: !!(myTurn || claim), friend: false, away: false, off: this.help() === 'off', coach: this.help() !== 'off', asked: !!(list ? step : claim && this.asked.step), tell: Boolean(myTurn && !step && this.greet(engine)) });
    const wait = motion.after(engine);
    this.refocus();
    if (engine.roundOver && reading) { const card = board.querySelector('.result'); card.classList.add('read'); card.firstElementChild.scrollTop = at; }
    if (engine.roundOver) this.showResult(wait);
  },

  // Playing with the keyboard: the table is redrawn after every move, so
  // remember your place in the hand and go back to it when it is your turn.
  whereKeys(board) {
    const el = document.activeElement;
    if (el === document.body || !el) return;
    this.keys = board.contains(el) && el.matches(':focus-visible') ? Math.max(0, [...board.querySelectorAll('.hand button')].indexOf(el)) : null;
  },
  refocus() {
    if (this.keys === null || document.activeElement !== document.body) return;
    const hand = document.querySelectorAll('#board .hand button'), to = document.querySelector('#board .prompt button') || hand[Math.min(this.keys, hand.length - 1)];
    if (to) to.focus({ preventScroll: true });
  },

  // The winning call is heard first; then the card comes up
  showResult(wait) {
    const now = performance.now();
    if (wait) this.resultAt = now + wait;
    const left = Math.max(0, (this.resultAt || 0) - now), card = document.querySelector('#board .result');
    if (left) card.classList.add('waiting');
    setTimeout(() => { if (card.isConnected && (!left || card.classList.contains('waiting'))) { card.classList.remove('waiting'); card.querySelector('[data-act="next"], .ready, [data-lasting]')?.focus({ preventScroll: true }); } }, left);
  },

  // A press ended the last moment early
  reveal() {
    const card = document.querySelector('#board .result.waiting');
    this.resultAt = 0;
    if (card) this.showResult(0);
  },

  renderResult(engine) {
    const w = engine.winner;
    let body;
    if (table.on(engine)) body = table.result(engine);
    else if (!w) {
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
      const tiles = (splitHand(p.hand) || [sortHand(p.hand)]).map(set => `<span class="group">${set.map(t => {
        const isWin = !marked && t === w.tile;
        if (isWin) marked = true;
        return tileHTML(t, { cls: isWin ? ['last'] : [] });
      }).join('')}</span>`).join('');
      body = `<h2>${mine ? 'You win the round' : name + ' wins the round'}</h2>
        <p>${how}</p>
        <div class="result-hand">${tiles}${p.melds.map(m => this.renderMeld(m)).join('')}</div>
        <table class="yaku">
          ${w.yaku.map(y => `<tr><td>${esc(y.name)}</td><td>${Number(y.han)} han</td></tr>`).join('')}
          <tr class="total"><td>Total: ${Number(w.han)} han</td><td>+${Number(w.points).toLocaleString()}</td></tr>
        </table>`;
    }
    return `<div class="result" role="dialog" aria-label="Round result">
      <div class="result-card lk-paper">${engine.gameOver ? this.renderClosing(engine) : ''}${body}
${engine.gameOver ? this.renderFinal(engine) : ''}
        ${this.renderReady(engine)}${engine.gameOver && !table.on(engine) && !this.friends ? '<p class="r-try">This is the simple game. Full riichi adds calling runs, riichi, scoring patterns and bonus tiles. <button type="button" class="lk-btn" data-mp="riichi">Try full riichi</button> <a href="learn.html#more">Lessons on full riichi</a></p>' : ''}
      </div></div>`;
  },

  // Friends each say when they have read the result, and nobody deals before that
  renderReady(engine) {
    const ready = Array.isArray(engine.ready) ? engine.ready : [], over = engine.gameOver;
    const others = said => engine.players.filter((p, i) => i !== this.seat && p.human && Boolean(ready[i]) === said).map(p => p.name);
    const list = names => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0], are = names => names.length > 1 ? 'are' : 'is';
    const slow = others(false), quick = others(true), next = over && this.friends ? lasting.card() : null;
    if (next) return `<div class="lt-next"><h3>${next.title}</h3>${next.text ? `<p>${next.text}</p>` : ''}</div>${lasting.score()}<div class="next">${next.buttons === null ? this.renderAfter(ready) : next.buttons}</div>`;
    if (ready[this.seat]) return `${over && this.friends ? lasting.score() : ''}<p class="ready" tabindex="-1" role="status">Waiting for ${list(slow) || 'the others'}.${over ? '' : ' The next round is dealt when everyone is ready, or within a minute.'}</p>${over && this.friends && lasting.button() ? `<div class="next">${lasting.button()}</div>` : ''}`;
    const note = !quick.length ? '' : `<span>${list(quick)} ${over ? 'would like to play again.' : `${are(quick)} ready. The next round is dealt within a minute.`}</span>`;
    if (over && this.friends) return `${lasting.score()}<div class="next">${this.renderAfter(ready)}${note}</div>`;
    return `<div class="next"><button class="lk-btn primary" data-act="next">${over ? 'Play again' : slow.length || quick.length ? 'Ready for the next round' : 'Deal the next round'}</button>${note}</div>`;
  },
  // The buttons once a game with friends is over
  renderAfter(ready) {
    return `${ready[this.seat] ? '' : '<button class="lk-btn primary" data-act="next">Play again</button>'}${lasting.button()}${net.friends('after', mp.seats.map(s => s.cid).filter(c => c && c !== net.id))}${reactions.thanks()}`;
  },

  renderClosing(engine) {
    const best = Math.max(...engine.scores);
    return closing.draw('mahjong', engine.scores[this.seat] < best ? 'lose' : engine.scores.filter(s => s === best).length > 1 ? 'draw' : 'win');
  },

  // After the last round: who came where
  renderFinal(engine) {
    const order = [0, 1, 2, 3].sort((a, b) => engine.scores[b] - engine.scores[a]), top = order.filter(i => engine.scores[i] === engine.scores[order[0]]);
    const line = top.length > 1 ? 'It ends in a tie for first.' : top[0] === this.seat ? 'You win the game.' : `${engine.players[top[0]].name} wins the game.`;
    return `<h3>That was the last round. ${line}</h3>
      <ol class="final">${order.map(i => `<li class="${i === this.seat ? 'me' : ''}"><span>${this.nameOf(engine, i)}</span><span>${Number(engine.scores[i]).toLocaleString()}</span></li>`).join('')}</ol>`;
  },

  // On a phone held sideways the coach has a small panel: say so when there is more below
  coachMore() {
    const el = document.getElementById('coach'), more = document.getElementById('coach-more');
    more.hidden = true;
    more.hidden = el.scrollHeight - el.clientHeight - el.scrollTop < 6;
  },

  // Until your first discard ever, the coach says what the game is about
  greet(engine) {
    let met = table.on(engine);
    if (met) return false;
    try { met = Boolean(localStorage.getItem('ts-mahjong-met')); } catch (err) { /* off: say nothing extra */ }
    if (met || this.help() === 'off') return false;
    if (engine.roundNum === 1 && !engine.players[this.seat].discards.length) return true;
    try { localStorage.setItem('ts-mahjong-met', '1'); } catch (err) { /* full */ }
    return false;
  },

  renderCoach(engine, { canTsumo, list, step, claim }) {
    const el = document.getElementById('coach-says');
    const you = engine.players[this.seat], off = this.help() === 'off';
    document.getElementById('coach').hidden = off;
    const waitList = waits => `<div class="waits">${waits.map(t =>
      `<span class="wait">${tileHTML(t)}<small>${this.unseen(engine, t)} left</small></span>`).join('')}</div>`;
    const button = label => `<button type="button" class="lk-btn" data-coach="hint">${label}</button>`;

    // What it said about your last discard stays until your next turn, or
    // until your next discard if you can still take that one back
    let said = this.said;
    if (said && (said.round !== engine.roundNum || engine.roundOver || (list && !said.back) || (engine.phase !== 'claim' && you.melds.length < said.melds))) said = this.said = null; // or somebody else took the tile
    const comment = said ? `<div class="said ${said.kind === 'good' ? 'good' : ''}"><p>${said.text}</p>${said.back ? '<button type="button" class="lk-btn" data-coach="back">Take it back</button>' : ''}</div>` : '';

    let text;
    if (off) {
      text = '';
    } else if (table.on(engine)) {
      text = table.coach(engine, { list, step, claim, button, comment });
    } else if (engine.roundOver) {
      text = engine.winner
        ? `<p>Look at the winning hand: four sets and a pair. The table shows why it scored what it did.</p>`
        : `<p>A drawn round is common. ${engine.gameOver ? 'Play again' : 'Deal again'} and keep building sets.</p>`;
    } else if (canTsumo || (claim && claim.options.ron)) {
      text = `<p><strong>Your hand is complete:</strong> four sets and a pair.</p>`;
    } else if (claim) {
      const key = `claim ${engine.roundNum} ${engine.wallLeft} ${claim.from} ${claim.tile}`;
      if (this.asked.key !== key) this.asked = { key, step: 0 };
      const three = you.hand.filter(t => t === claim.tile).length > 2;
      text = `<p>${three ? 'You already have this set in your hand. A kan shows it as a set of four and lets you draw an extra tile, but it still counts as one set.' : you.melds.length ? 'Taking it gives you another finished set. Your hand is already open, so calling again costs no han.' : 'Taking it gives you a finished set, but everyone sees it, and a concealed hand scores one han more.'}</p>` + (this.asked.step
        ? `<p><strong>${coach.claimAdvice(you.hand, claim.tile, t => this.unseen(engine, t), you.seatWind, this.around(engine))}</strong></p>`
        : button('Should I take it?'));
    } else if (this.greet(engine) && !step) {
      text = `<p><strong>Collect four sets and a pair</strong> before the others do. A set is three tiles the same, or three in a row in one suit.</p><p><a href="learn.html">New here? See the lessons</a></p>${list ? button('Give me a hint') : ''}`;
    } else if (list) {
      const best = list[0];
      if (step > 2) {
        text = `<p>Try discarding <span class="inline-tile">${tileHTML(best.tile)}</span> <strong>${tileName(best.tile)}</strong>. ${coach.reason(list, you.hand, t => this.unseen(engine, t), this.around(engine))}</p>` +
          (best.away === 0 ? `<p>You would then win on:</p>${waitList(best.helps.map(h => h.tile))}` : '');
      } else if (step === 2) {
        text = `<p>It’s one of the ${Math.min(3, list.length) === 3 ? 'three' : 'two'} marked tiles. Which does your hand need least?</p>${button('Show me')}`;
      } else if (step === 1) {
        text = `<p>${coach.nudge(list, you.hand, t => this.unseen(engine, t), this.around(engine))}</p>${button('Narrow it down')}`;
      } else {
        text = `<p>${coach.describe(you.hand, you.melds.length)}</p>${button('Give me a hint')}`;
      }
    } else {
      const waits = waitsFor(you.hand);
      text = waits.length && !waits.some(t => this.unseen(engine, t))
        ? '<p><strong>You are one tile away,</strong> but every tile that would finish your hand has already been played or called. When you draw something useful, change what you are waiting for.</p>'
        : waits.length ? `<p><strong>You are one tile away.</strong> You win if you draw one of these, or if anyone discards one:</p>${waitList(waits)}`
        : comment ? '' : `<p>Watch what the others throw away. If someone discards a tile you hold two of, you can call pon.</p>`;
    }
    const html = comment + text;
    if (this.coachHTML !== html) { el.innerHTML = html; this.coachHTML = html; el.parentElement.scrollTop = 0; this.coachMore(); } // leave it alone while nothing changes
  },
};
