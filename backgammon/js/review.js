// review.js — looks back at a finished game: the graph, each turn on the board,
// and another try at the moves that cost the most. The sums are in analysis.js.

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const SYMBOL = { best: '✓', fine: '✓', mistake: '?', blunder: '??' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(done => setTimeout(done, ms));
const same = (a, b) => a.join() === b.join();
const safe = text => String(text).replace(/[<>&"]/g, '');
const percent = n => `${Math.round(n * 100)}%`;
const points = n => `${Math.max(.01, n).toFixed(2)} points`;
const count = (n, word) => `${n || 'no'} ${word}${n === 1 ? '' : 's'}`;

const review = {
  games: [],
  item: null,       // the saved game: { when, game, me, friend }
  game: null,
  me: 0,
  weighed: [],      // the engine's answers so far
  turns: [],        // the same with luck, cost and grade
  failed: false,
  at: null,         // the turn on the board, or null for the summary
  better: false,    // the board shows the better move
  seen: null,       // turns whose better move may be told
  attempt: null,    // another go at a turn: { game, selected, result }
  known: null,      // full move lists for the turns tried again
  run: 0,           // goes up when the board is redrawn, so older motion stops

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-bg-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(s => s && s.game).reverse();
    $('games').innerHTML = this.games.map((s, i) => {
      const r = s.game.result, won = r && r.winner === (s.me || 0);
      return `<option value="${i}">${new Date(s.when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${won ? 'beat' : 'lost to'} ${safe(s.friend || 'the computer')}</option>`;
    }).join('');
    $('games').addEventListener('change', () => this.open(this.games[$('games').value]));
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do]');
      if (b) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn));
    });
    document.addEventListener('keydown', e => {
      if (e.target.closest('select') || e.altKey || e.metaKey || e.ctrlKey || this.attempt) return;
      if (e.key === 'ArrowLeft') this.back(); else if (e.key === 'ArrowRight') this.next(); else return;
      e.preventDefault();
    });
    const pick = e => {
      if (e.type === 'pointermove' && !e.buttons) return;
      const r = $('graph').getBoundingClientRect(), n = this.game ? this.game.record.length : 0;
      if (n) this.show(Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left) / r.width * n) - 1)));
    };
    $('graph').addEventListener('pointerdown', pick);
    $('graph').addEventListener('pointermove', pick);
    new ResizeObserver(() => this.drawGraph()).observe($('graph'));

    const toBoard = e => { const r = $('over').getBoundingClientRect(), k = 1020 / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; };
    drag.mount($('board'), $('drag-layer'), toBoard, {
      targets: i => this.trying() ? this.attempt.game.options().filter(o => o.from === i).map(o => o.to) : [],
      position: () => this.attempt.game.board(0),
      drop: (i, to, at) => this.move(i, to, at),
    });
    $('board').addEventListener('click', e => this.tap(e.target.closest('.hit[role], .grab')));
    $('board').addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      this.tap(e.target.closest('.hit[role]'));
    });

    const wanted = Number(new URLSearchParams(location.search).get('game'));
    this.open(this.games.find(s => s.when === wanted) || this.games[0]);
  },

  open(item) {
    const game = item && BackgammonGame.fromJSON(item.game);
    this.run++;
    Object.assign(this, { item, game, me: (item && item.me) || 0, weighed: [], turns: [], failed: false, at: null, better: false, seen: new Set(), known: new Map(), attempt: null });
    $('pick').hidden = !this.games.length;
    if (!game) {
      $('board').innerHTML = board.draw({ position: START_POSITION, off: [0, 0], sources: [], targets: [] });
      $('panel').innerHTML = item ? '<h2>This game cannot be opened</h2><p>Its saved copy is damaged. Pick another game below.</p>'
        : '<h2>No finished games yet</h2><p>Finish a game against the computer or a friend, and it will be here to look back on.</p>';
      $('status').textContent = $('actions').innerHTML = '';
      this.drawGraph();
      return;
    }
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', `?game=${item.when}`);
    this.render();
    this.study();
  },

  them(first) { return safe(this.item.friend || (first ? 'The computer' : 'the computer')); },

  // Put every turn to the engine, or take the answers kept from last time
  async study() {
    const item = this.item, record = this.game.record, kept = store.get('ts-bg-reviews') || {};
    this.failed = false;
    if (Array.isArray(kept[item.when]) && kept[item.when].length === record.length) {
      this.weighed = kept[item.when];
      this.turns = analysis.turns(record, this.weighed);
      this.render();
      return;
    }
    const helpers = Array.from({ length: Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) },
      () => Object.assign(Object.create(engine), { worker: null, waiting: new Map(), nextId: 0 }));
    const stop = () => helpers.forEach(h => { if (h.worker) h.worker.terminate(); });
    try {
      const done = await analysis.weighAll(record, helpers.map(h => (p, d) => {
        if (this.item !== item) throw new Error('another game was opened');
        return h.analyze(p, d);
      }), sofar => {
        if (this.item !== item) return;
        this.weighed = sofar;
        this.turns = analysis.turns(record, sofar);
        this.drawGraph();
        if (this.at === null || !this.attempt) this.renderPanel();
      });
      stop();
      if (this.item !== item) return;
      const all = { ...kept, ...(store.get('ts-bg-reviews') || {}), [item.when]: done };
      store.set('ts-bg-reviews', Object.fromEntries(this.games.filter(s => all[s.when]).map(s => [s.when, all[s.when]])));
      this.render();
    } catch (err) {
      stop();
      if (this.item !== item) return;
      this.failed = true;
      this.renderPanel();
    }
  },

  // ---- moving through the game ----
  show(i, move) {
    if (!this.game || (i === this.at && !this.attempt && !this.better)) return;
    Object.assign(this, { at: i, better: false, attempt: null });
    this.render(move && !calm);
  },
  next() { if (this.game && this.at !== this.game.record.length - 1) this.show(this.at === null ? 0 : this.at + 1, true); },
  back() { if (this.game && this.at) this.show(this.at - 1); },
  overview() { Object.assign(this, { at: null, better: false, attempt: null }); this.render(); },
  open_turn(i) { this.show(i); this.toBoard(); },
  // On a phone the panel is below the board
  toBoard() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },

  showBetter() { this.seen.add(this.at); Object.assign(this, { better: true, attempt: null }); this.render(); this.toBoard(); },
  showPlayed() { Object.assign(this, { better: false, attempt: null }); this.render(); this.toBoard(); },

  // ---- another try ----
  retry() {
    const t = this.game.record[this.at], game = new BackgammonGame();
    game.turn = 0;
    game.waitForRoll(t.before);
    game.startMove(t.dice);
    Object.assign(this, { better: false, attempt: { game, selected: null, result: null } });
    this.render();
    this.toBoard();
  },
  trying() { return this.attempt && !this.attempt.result && !this.attempt.busy; },

  tap(el) {
    if (!el || !this.trying()) return;
    const a = this.attempt, i = Number(el.dataset.i), options = a.game.options();
    if (a.selected !== null && a.selected !== i && options.some(o => o.from === a.selected && o.to === i)) { this.move(a.selected, i); return; }
    a.selected = a.selected === i || !options.some(o => o.from === i) ? null : i;
    if (a.selected !== null) sfx.play('lift');
    this.render();
  },

  move(from, to, at) {
    const a = this.attempt, before = a.game.board(0);
    if (!this.trying() || !a.game.play(from, to)) return;
    a.selected = null;
    this.render();
    this.slide(before, { from, to }, true, at);
  },
  undo() { if (this.trying() && this.attempt.game.undo()) { this.attempt.selected = null; this.render(); } },

  async check() {
    const a = this.attempt, i = this.at, t = this.game.record[i];
    if (!this.trying() || !a.game.canFinish()) return;
    a.busy = true;
    this.render();
    try {
      if (!this.known.has(i)) this.known.set(i, await engine.analyze(t.before, t.dice));
      const moves = this.known.get(i), mine = moves.find(m => same(m.position, a.game.position));
      const cost = Math.max(0, moves[0].equity - mine.equity);
      a.result = { cost, ...coach.compare(t.before, moves[0].position, a.game.position, cost, [moves[0].probabilities, mine.probabilities]) };
      if (a.result.grade === 'best' || a.result.grade === 'fine') { this.seen.add(i); sfx.play('win'); }
    } catch (err) {
      a.result = { failed: true };
    }
    a.busy = false;
    if (this.attempt === a) this.render();
  },

  // ---- drawing ----
  // A position from the record, as the person sees it
  view(turn, which) { return turn.player === this.me ? turn[which] : flip(turn[which]); },

  render(move) {
    const run = ++this.run;
    this.drawGraph();
    this.drawBoard(move);
    this.renderPanel();
    if (move) this.replay(run);
  },

  drawBoard(before) {
    const focus = document.activeElement && document.activeElement.closest('#board') ? document.activeElement.dataset.i : undefined;
    const { record, result } = this.game, a = this.attempt, i = this.at === null ? record.length - 1 : this.at, t = record[i], mine = t.player === this.me;
    const all = t.dice[0] === t.dice[1] ? Array(4).fill(t.dice[0]) : t.dice;
    let table = { dice: this.at === null ? [] : all.map(n => ({ n })), diceMine: mine, sources: [], targets: [], selected: null };
    if (a) {
      const left = a.game.diceLeft(), options = this.trying() ? a.game.options() : [];
      table = { ...table, position: a.game.board(0), selected: a.selected, sources: [...new Set(options.map(o => o.from))],
        targets: options.filter(o => o.from === a.selected).map(o => o.to),
        dice: all.map(n => { const k = left.indexOf(n); if (k >= 0) left.splice(k, 1); return { n, used: k < 0 }; }).reverse() };
      if (t.dice[0] !== t.dice[1]) table.dice.reverse();
    } else if (this.better) {
      const best = legalSequences(t.before, ...t.dice).find(s => same(s.position, this.turns[i].position));
      table = { ...table, position: t.before, hint: best ? best.steps : [] };
    } else {
      table.position = this.view(t, before ? 'before' : 'after');
      if (this.at !== null && !before) table = { ...table, last: this.steps(t), lastMine: mine };
    }
    table.off = [checkersOff(table.position), opponentOff(table.position)];
    $('board').innerHTML = board.draw(table);
    if (focus !== undefined) { const el = $('board').querySelector(`.hit[data-i="${focus}"][role]`); if (el) el.focus(); }

    const btn = (what, label, primary, off) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-do="${what}" ${off ? 'disabled' : ''}>${label}</button>`;
    const won = result.winner === this.me;
    $('status').textContent = a ? (this.trying() ? (a.game.canFinish() ? 'Happy with that?' : 'Find a better way to play this roll.') : '')
      : this.at === null ? `${won ? 'You' : this.them(true)} won${['', '', ' a gammon', ' a backgammon'][result.value]} in ${record.length} turns.`
      : this.better ? 'The better move, shown by the arrows.'
      : `${mine ? 'You' : this.them(true)} rolled ${t.dice.join('-')}${t.steps.length ? '' : ' and could not move'}.`;
    $('actions').innerHTML = a ? (this.trying() ? btn('undo', 'Undo', false, !a.game.steps.length) + btn('check', 'Check it', true, !a.game.canFinish()) : '')
      : this.at === null ? btn('next', 'Step through', true)
      : btn('back', 'Previous', false, !this.at) + btn('next', 'Next', true, this.at === record.length - 1);
  },

  // Steps in the person's numbering
  steps(t) { return t.steps.map(s => t.player === this.me ? { from: s.from, to: s.to } : { from: 25 - s.from, to: s.to === 0 ? 'off' : 25 - s.to }); },

  slide(before, { from, to }, mine, at) {
    if (!calm) {
      const svg = $('board').firstElementChild, a = at || board.topOf(before, from), ms = at ? 110 : 320;
      if (to === 'off' || (mine && to === 0)) board.bearOff(svg, a, mine, ms);
      else {
        if (mine ? before[to] < 0 : before[to] > 0) board.knock(svg, mine ? 0 : 25, to, ms * .7);
        board.slide(svg, to, a, ms);
      }
    }
    sfx.play('place', { after: calm ? 0 : .22 });
  },

  // Play the turn on the board, one checker at a time
  async replay(run) {
    const t = this.game.record[this.at], mine = t.player === this.me, steps = this.steps(t);
    await wait(420);
    let p = t.before;
    for (let i = 0; i < steps.length; i++) {
      if (run !== this.run) return;
      const before = mine ? p : flip(p);
      p = applyStep(p, t.steps[i]);
      const now = mine ? p : flip(p);
      $('board').innerHTML = board.draw({ position: now, off: [checkersOff(now), opponentOff(now)], sources: [], targets: [], last: steps.slice(0, i + 1), lastMine: mine,
        dice: (t.dice[0] === t.dice[1] ? Array(4).fill(t.dice[0]) : t.dice).map(n => ({ n })), diceMine: mine });
      this.slide(before, steps[i], mine);
      await wait(430);
    }
  },

  // The landscape above the board: the ridge is the person's chance of winning
  drawGraph() {
    const el = $('graph'), W = el.clientWidth, H = el.clientHeight, n = this.game ? this.game.record.length : 1;
    if (!W) return;
    const top = 16, foot = 12, x = i => i / n * W, y = win => top + (1 - win) * (H - top - foot);
    const mine = this.turns.map(t => t.player === this.me ? t.played.win : 1 - t.played.win);
    const ridge = [.5, ...mine].map((w, i) => [x(i), y(w)]), end = ridge[ridge.length - 1];
    const line = ridge.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
    const tag = (cx, cy, text) => {
      const w = 12 + text.length * 8;
      return `<g transform="translate(${Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, cx)).toFixed(1)} ${cy.toFixed(1)})"><rect x="${-w / 2}" y="-10" width="${w}" height="20" rx="3" fill="#f5eedf" stroke="#22304a" stroke-width="1.5"/><text class="tag" y="5">${text}</text></g>`;
    };
    const worst = analysis.summary(this.turns, this.me).worst, bad = (t, i) => t.player === this.me && (t.grade === 'mistake' || t.grade === 'blunder') && !worst.includes(i);
    const dots = this.turns.map((t, i) => (bad(t, i) ? `<circle cx="${ridge[i + 1][0].toFixed(1)}" cy="${ridge[i + 1][1].toFixed(1)}" r="4" fill="#f5eedf" stroke="#22304a" stroke-width="1.5"/>` : '')).join('');
    const marks = this.turns.map((t, i) => {
      if (!worst.includes(i)) return '';
      const [cx, cy] = ridge[i + 1];
      return tag(cx, cy < 40 ? cy + 18 : cy - 18, SYMBOL[t.grade]);
    }).join('');
    const now = this.at !== null && ridge[this.at + 1];
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs><linearGradient id="rv-sky" x1="0" x2="0" y1="0" y2="1"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#rv-sky)"/>
      <path d="M${line}L${end[0].toFixed(1)} ${H}H0Z" style="fill:var(--near)"/>
      <path d="M0 ${y(.5)}H${W}" style="stroke:var(--snow)" stroke-width="1.5" stroke-dasharray="3 7" opacity=".8"/>
      <path d="M${line}" fill="none" style="stroke:var(--snow)" stroke-width="3" stroke-linejoin="round"/>
      ${now ? `<path d="M${now[0].toFixed(1)} 0V${H}" style="stroke:var(--snow)" stroke-width="2"/>` : ''}${tag(W, y(.5), 'Even')}${dots}${marks}
      ${now ? `<circle cx="${now[0].toFixed(1)}" cy="${now[1].toFixed(1)}" r="7" fill="#22304a" stroke="#f5eedf" stroke-width="3"/>` : ''}</svg>`;
    el.setAttribute('aria-valuemin', 0);
    el.setAttribute('aria-valuemax', n);
    el.setAttribute('aria-valuenow', this.at === null ? 0 : this.at + 1);
    el.setAttribute('aria-valuetext', now ? `Turn ${this.at + 1}, ${percent(mine[this.at])} chance of winning` : 'Summary');
  },

  renderPanel() {
    $('panel').setAttribute('aria-busy', !this.failed && this.turns.length < this.game.record.length); // one announcement, not one per turn
    $('panel').innerHTML = this.failed && !this.turns[this.at] ? `<h2>The engine did not load</h2><p>You can still step through the game. Check your connection, then try again.</p><div class="bg-buttons"><button type="button" class="lk-btn primary" data-do="study">Try again</button></div>`
      : this.at === null ? this.summaryText() : this.turnText();
  },

  summaryText() {
    const n = this.game.record.length;
    if (this.turns.length < n) {
      return `<h2>Reading the game…</h2><p>${this.weighed.filter(Boolean).length} of ${n} turns. The ridge above the board is your chance of winning, and it fills in as I go.</p>`;
    }
    const s = analysis.summary(this.turns, this.me), them = this.them(), Them = this.them(true);
    const most = Math.max(1, Math.abs(s.dice), Math.abs(s.play));
    const row = (name, v) => `<b>${name}</b><span class="bar"><i style="${v < 0 ? 'right' : 'left'}:50%;width:${(Math.abs(v) / most * 50).toFixed(1)}%"></i></span><span class="num">${Math.abs(v).toFixed(1)}</span>`;
    const tally = p => `${count(p.blunders, 'blunder')} and ${count(p.mistakes, 'mistake')} in ${count(p.choices, 'choice')}`;
    return `<h2>${analysis.headline(s, this.game.result.winner === this.me, them)}</h2>
      <div class="rv-bars"><span class="ends"><span>Helped ${this.item.friend ? them : 'computer'}</span><span>Helped you</span></span><span></span>${row('Dice', s.dice)}${row('Moves', s.play)}</div>
      <p>These are points: a plain win is worth 1, and a gammon 2.</p>
      <p>You made ${tally(s.mine)}. ${Them} made ${tally(s.theirs)}.</p>
      ${s.worst.length ? `<h3>${s.worst.length === 1 ? 'The move that cost you most' : 'The moves that cost you most'}</h3><ul class="rv-worst">${s.worst.map(i => {
        const t = this.turns[i];
        return `<li><button type="button" data-do="open_turn" data-turn="${i}"><span class="rv-verdict" aria-hidden="true">${SYMBOL[t.grade]}</span>Turn ${i + 1}, you rolled ${this.game.record[i].dice.join('-')}<span class="cost">${t.cost.toFixed(2)}</span></button></li>`;
      }).join('')}</ul>` : '<p><strong>You made no mistakes worth going back to.</strong></p>'}`;
  },

  turnText() {
    const i = this.at, t = this.turns[i], r = this.game.record[i], a = this.attempt;
    const btn = (what, label, primary) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-do="${what}">${label}</button>`;
    const buttons = (...list) => `<div class="bg-buttons">${list.join('')}</div>`;
    const home = btn('overview', 'Summary');
    if (!t) return `<h2>Turn ${i + 1}</h2><p>Still reading this turn.</p>${buttons(home)}`;
    const mine = r.player === this.me, bad = t.grade === 'mistake' || t.grade === 'blunder';
    const title = (grade, text) => `<h2>${SYMBOL[grade] ? `<span class="rv-verdict" aria-hidden="true">${SYMBOL[grade]}</span>` : ''}${text}</h2>`;

    if (a) {
      const res = a.result;
      if (!res) return `<h2>Another try</h2><p>${a.busy ? 'Checking your move…' : `The board is back to before your move. You rolled ${r.dice.join('-')}.`}</p>${a.busy ? '' : buttons(btn('showBetter', 'Show me'), btn('showPlayed', 'Stop'))}`;
      if (res.failed) return `<h2>The engine did not load</h2><p>Check your connection, then try again.</p>${buttons(btn('retry', 'Try again', true), home)}`;
      if (res.grade === 'best' || res.grade === 'fine') return `${title(res.grade, res.grade === 'best' ? 'You found it' : 'Nearly as good as the best')}<p>${coach.explain(r.before, a.game.position).text}</p>${buttons(btn('showPlayed', 'See what you played'), home)}`;
      return `${title(res.grade, res.cost < t.cost - .02 ? 'Better, but not there yet' : 'Not that one')}<p>This would cost ${points(res.cost)}. The move you played cost ${points(t.cost)}.</p>${buttons(btn('retry', 'Try again', true), btn('showBetter', 'Show me'), home)}`;
    }

    const odds = [t.best, t.played].map(c => ({ win: c.win, win_gammon: c.gammon, lose_gammon: c.risk }));
    const who = mine ? 'your' : 'their', flipTo = w => mine ? w : 1 - w;
    const path = `<dl class="rv-path"><dt>Your chances before the roll</dt><dd>${percent(flipTo(t.before.win))}</dd><dt>With the best play of this roll</dt><dd>${percent(flipTo(t.best.win))}</dd><dt>After ${who} move</dt><dd>${percent(flipTo(t.played.win))}</dd></dl>`;
    if (t.grade === 'forced') return `<h2>${r.steps.length ? 'Only one way to play it' : 'No legal move'}</h2><p>${mine ? 'There was nothing to choose here.' : `${this.them(true)} had nothing to choose here.`}</p>${path}${buttons(home)}`;
    const cost = `${mine ? 'This move cost you' : 'It cost them'} ${points(t.cost)}.${bad && t.best.win - t.played.win < .01 ? ' The chance of winning hardly changed. The cost is in gammons, the wins that count double.' : ''}`;
    if (!mine) return `${title(t.grade, coach.LABELS[t.grade])}<p>${bad ? cost : `${this.them(true)} played this well.`}</p>${path}${buttons(home)}`;
    if (!bad) return `${title(t.grade, coach.LABELS[t.grade])}<p>${coach.compare(r.before, t.position, r.after, t.cost, odds).text}</p>${path}${buttons(home)}`;
    if (!this.seen.has(i)) return `${title(t.grade, coach.LABELS[t.grade])}<p>${cost} Can you find a better one?</p>${path}${buttons(btn('retry', 'Try it again', true), btn('showBetter', 'Show me'), home)}`;
    return `${title(this.better ? '' : t.grade, this.better ? coach.explain(r.before, t.position).title : coach.LABELS[t.grade])}
      <p>${this.better ? coach.explain(r.before, t.position).text : `${coach.compare(r.before, t.position, r.after, t.cost, odds).text} ${cost}`}</p>${path}
      ${buttons(this.better ? btn('showPlayed', 'See what you played') : btn('showBetter', 'See the better move'), btn('retry', 'Try it yourself'), home)}`;
  },
};

review.start();
