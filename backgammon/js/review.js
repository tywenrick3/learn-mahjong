// review.js — looks back at a finished game of backgammon: the ridge, each turn on the
// board, and another try at the moves that cost the most. The sums are in analysis.js,
// the names of the moves in names.js.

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
const SHINE = { brilliant: '!!', great: '!' };
const btn = (what, label, primary, off) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-do="${what}" ${off ? 'disabled' : ''}>${label}</button>`;
const buttons = (...list) => `<div class="dl-buttons">${list.join('')}</div>`;

// A move in the numbers printed on the board: one part for each checker
// that moved, and one more where it hit something on the way
function parts(steps, before) {
  const runs = [], seen = new Map();
  for (const { from, to } of steps) {
    const on = runs.find(r => r.to === from && before[from] !== (to !== 'off' && from > to ? -1 : 1));
    if (on) on.to = to; else runs.push({ from, to });
  }
  for (const { from, to } of runs) { const name = `${from % 25 ? from : 'bar'} ${to === 0 || to === 'off' ? 'off' : `to ${to}`}`; seen.set(name, (seen.get(name) || 0) + 1); }
  return [...seen].map(([name, n]) => name + (n > 1 ? ` ×${n}` : ''));
}
const move = (steps, before) => parts(steps, before).join(', ');

const review = {
  games: [],
  item: null,       // the saved game: { when, game, me, friend }
  game: null,
  me: 0,
  weighed: [],      // the engine's answers so far
  turns: [],        // the same with luck, cost and grade
  names: [],        // what each turn is called, or null, see names.js
  failed: false,
  at: null,         // the turn on the board, or null for the summary
  cubing: false,    // looking at the double before that turn was rolled (at may then be one past the last turn)
  doubles: [],      // every chance to double, by turn (analysis.js)
  shown: null,      // which of the two moves is played out on the board: 'mine' or 'best'
  seen: null,       // turns whose better move may be told
  attempt: null,    // a costly turn waits for another try: { game, selected, done, busy, cost, grade, odds, failed }
  known: null,      // full move lists for the turns tried again
  run: 0,           // goes up when the board is redrawn, so older motion stops

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-bg-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(s => s && s.game).reverse();
    $('games').innerHTML = card.games(this.games, s => s.game.result && s.game.result.winner === (s.me || 0) ? 'won' : 'lost');
    $('games').addEventListener('change', () => this.open(this.games[$('games').value]));
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do]');
      if (b && !b.disabled) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn));
    });
    document.addEventListener('keydown', e => {
      if (e.target.closest('select') || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowLeft') this.back(); else if (e.key === 'ArrowRight') this.next(); else return;
      e.preventDefault();
    });
    ridge.follow($('graph'), () => this.game ? this.game.record.length : 0, i => this.show(i));
    new ResizeObserver(() => this.drawGraph()).observe($('graph'));

    const toBoard = e => { const r = $('carry').getBoundingClientRect(), k = 1020 / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; };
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

    const asked = new URLSearchParams(location.search), wanted = Number(asked.get('game')), item = this.games.find(s => s.when === wanted);
    this.open(item || this.games[0], item && asked.has('at') ? Number(asked.get('at')) : null); // back from a lesson
  },

  open(item, at = null) {
    const game = item && BackgammonGame.fromJSON(item.game);
    this.run++;
    Object.assign(this, { item, game, me: (item && item.me) || 0, weighed: [], turns: [], names: [], failed: false, at: null, cubing: false, doubles: [], shown: null, seen: new Set(), known: new Map(), attempt: null });
    $('pick').hidden = !this.games.length;
    if (!game) {
      $('board').innerHTML = board.draw({ position: START_POSITION, off: [0, 0], sources: [], targets: [] });
      if (item) $('panel').innerHTML = '<h2>This game cannot be opened</h2><p>Its saved copy is damaged. Pick another under Past games.</p>';
      $('status').textContent = $('actions').innerHTML = '';
      this.drawGraph();
      return;
    }
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', `?game=${item.when}`);
    if (at in game.record) this.at = at;
    this.render();
    this.study();
    this.studyDoubles();
  },

  async studyDoubles() {
    const item = this.item;
    if (!this.game.cubed) return;
    try {
      const doubles = await analysis.weighDoubles(this.game, p => engine.evaluate(p), this.them());
      if (this.item !== item) return;
      this.doubles = doubles;
      if (this.cubing || !this.attempt) { this.drawFoot(); this.renderPanel(); }
    } catch (err) { /* the review says so if the engine is missing */ }
  },
  // Is there a double to look at before turn i: one that was offered, or one you clearly missed?
  stop(i) { return this.game.doubles.some(d => d.at === i) || this.missed(i); },
  missed(i) { const d = this.doubles[i]; return Boolean(d) && d.player === this.me && d.choice === 'wait' && analysis.slipped(d); },
  // Your own mistakes with the cube
  slips() { return this.doubles.flatMap((d, i) => (d && analysis.slipped(analysis.ownChoice(d, this.me)) ? [i] : [])); },

  them(first) { return safe(this.item.friend || (first ? 'The computer' : 'the computer')); },

  // In a match every turn is judged by the score
  scoreAt(game) { return game.match ? i => game.matchAt(i) : null; },

  count() {
    this.turns = analysis.turns(this.game.record, this.weighed, this.scoreAt(this.game));
    for (let i = this.names.length; i < this.turns.length; i++) this.names.push(names.one(this.game.record[i], this.turns[i]));
  },
  // The answers kept from last time, if they are all there. Older ones did not look at the next best move
  kept(item, record) { const l = (store.get('ts-bg-reviews') || {})[item.when]; return Array.isArray(l) && l.length === record.length && l.every(w => 'gap' in w) ? l : null; },

  // Put every turn to the engine, unless that was done before
  async study() {
    const { item, game } = this, { record } = game, had = this.kept(item, record);
    this.failed = false;
    if (had) {
      this.weighed = had;
      this.count();
      this.enter();
      return;
    }
    const helpers = Array.from({ length: Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) },
      () => Object.assign(Object.create(engine), { worker: null, waiting: new Map(), nextId: 0 }));
    const stop = () => helpers.forEach(h => { if (h.worker) h.worker.terminate(); });
    try {
      const done = await analysis.weighAll(record, helpers.map(h => (p, d, i) => {
        if (this.item !== item) throw new Error('another game was opened');
        return h.analyze(p, d).then(moves => cube.forMatch(moves, game.match && game.matchAt(i)));
      }), sofar => {
        if (this.item !== item) return;
        const had = this.turns.length;
        this.weighed = sofar;
        this.count();
        this.drawGraph();
        if (!this.cubing && this.at !== null && this.at >= had && this.costly(this.at)) this.enter(); else if (!this.attempt) this.renderPanel();
      });
      stop();
      if (this.item !== item) return;
      const all = { ...(store.get('ts-bg-reviews') || {}), [item.when]: done };
      store.set('ts-bg-reviews', Object.fromEntries(this.games.filter(s => all[s.when]).map(s => [s.when, all[s.when]])));
      this.drawGraph();
      this.renderPanel();
    } catch (err) {
      stop();
      if (this.item !== item) return;
      this.failed = true;
      this.renderPanel();
    }
  },

  // ---- moving through the game ----
  show(i, move, cubing = false) {
    if (!this.game || (i === this.at && cubing === this.cubing && !this.shown && !(this.attempt && (this.attempt.done || this.attempt.game.steps.length)))) return;
    this.at = i;
    this.cubing = cubing;
    this.enter(move && !cubing);
  },
  mine(i) { return this.game.record[i].player === this.me; },
  costly(i) { return Boolean(this.turns[i]) && this.mine(i) && analysis.bad(this.turns[i]); },
  // A costly turn of your own shows the board as it was before it, ready for another try
  enter(move) {
    Object.assign(this, { shown: null, attempt: !this.cubing && this.costly(this.at) ? this.fresh() : null });
    this.render(move && !this.attempt && !calm);
  },
  fresh() {
    const t = this.game.record[this.at], game = new BackgammonGame();
    game.turn = 0;
    game.waitForRoll(t.before);
    game.startMove(t.dice);
    return { game, selected: null };
  },
  moments() { return analysis.summary(this.turns, this.me).worst; },
  // The turns in order, with a stop at a double before the roll it came before
  after() { const { at, cubing } = this, n = this.game.record.length, i = at === null ? 0 : cubing ? at : at + 1; return !cubing && this.stop(i) ? [i, true] : i < n ? [i, false] : null; },
  before() { const { at, cubing } = this; return !cubing && this.stop(at) ? [at, true] : at ? [at - 1, false] : null; },
  next() { const to = this.game && this.after(); if (to) this.show(to[0], true, to[1]); },
  back() { const to = this.game && this.at !== null && this.before(); if (to) this.show(to[0], false, to[1]); },
  open_double(i) { this.show(i, false, true); this.toBoard(); },
  overview() { Object.assign(this, { at: null, cubing: false, shown: null, attempt: null }); this.render(); },
  open_turn(i) { this.show(i); this.toBoard(); },
  // On a phone the panel is below the board
  toBoard() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },

  showBetter() { this.seen.add(this.at); Object.assign(this, { shown: null, attempt: this.fresh() }); this.render(); this.toBoard(); },
  // Play one of the two moves out on the board, or put it back
  play(which) {
    const on = this.shown !== which;
    Object.assign(this, { shown: on ? which : null, attempt: this.fresh() });
    this.render(on && !calm);
    this.toBoard();
  },
  playMine() { this.play('mine'); },
  playBest() { this.play('best'); },

  // ---- another try ----
  retry() { this.enter(); this.toBoard(); },
  trying() { return Boolean(this.attempt) && !this.attempt.done && !this.shown; },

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
    if (a.game.canFinish()) Object.assign(a, { done: true, busy: true }); // the roll is used up
    this.render();
    this.slide(before, { from, to }, true, at);
    if (a.done) this.check();
  },
  undo() { if (this.trying() && this.attempt.game.undo()) { this.attempt.selected = null; this.render(); } },

  async check() {
    const a = this.attempt, i = this.at, t = this.turns[i], r = this.game.record[i], tried = a.game.position;
    try {
      if (same(tried, t.position)) Object.assign(a, { cost: 0, grade: 'best' });
      else if (same(tried, r.after)) Object.assign(a, { cost: t.cost, grade: t.grade, odds: t.played });
      else {
        if (!this.known.has(i)) this.known.set(i, cube.forMatch(await engine.analyze(r.before, r.dice), this.game.match && this.game.matchAt(i)));
        const moves = this.known.get(i), found = moves.find(m => same(m.position, tried));
        a.cost = Math.max(0, moves[0].equity - found.equity);
        a.odds = found.probabilities;
        a.grade = analysis.bad({ grade: coach.gradeOf(a.cost) }) ? coach.gradeOf(a.cost) : 'fine';
      }
      if (!analysis.bad(a)) this.seen.add(i);
    } catch (err) { a.failed = true; }
    a.busy = false;
    if (this.attempt !== a) return;
    if (!a.failed && !analysis.bad(a)) sfx.play('turn');
    // the words only: the last checker may still be on its way
    this.drawFoot();
    this.renderPanel();
  },

  // ---- drawing ----
  // A position from the record, as the person sees it
  view(turn, which) { return turn.player === this.me ? turn[which] : flip(turn[which]); },

  render(move) {
    const run = ++this.run;
    this.drawGraph();
    this.drawBoard(move);
    this.drawFoot();
    this.renderPanel();
    if (move) this.replay(run);
  },

  // The turn to look at, as the person sees it: what was there, the steps, and what came of them
  scene() {
    const i = this.at === null ? this.game.record.length - 1 : this.at, r = this.game.record[i], best = this.shown === 'best';
    return { r, mine: r.player === this.me, before: this.view(r, 'before'), after: best ? this.turns[i].position : this.view(r, 'after'), steps: best ? this.best(i) : this.steps(r) };
  },
  best(i) {
    const { before, dice } = this.game.record[i], found = legalSequences(before, ...dice).find(s => same(s.position, this.turns[i].position));
    return found ? found.steps : [];
  },

  // The cube as it lay before turn i, or in the middle of the double made there
  cubeAt(i, offered) {
    if (!this.game.cubed || (this.game.match && this.game.match.crawford)) return null;
    const { stake, holder, offer } = this.game.cubeBefore(i), side = who => (who === null ? 0 : who === this.me ? 1 : -1);
    if (offered && offer) return { stake, offered: true, side: side(1 - offer.player) };
    return offer && offer.taken && !offered ? { stake: stake * 2, side: side(1 - offer.player) } : { stake, side: side(holder) };
  },
  drawDouble() {
    const last = this.game.record[this.at - 1], pos = this.view(last, 'after');
    $('board').innerHTML = board.draw({ position: pos, off: [checkersOff(pos), opponentOff(pos)], sources: [], targets: [], cube: this.cubeAt(this.at, true) });
  },

  drawBoard(before) {
    if (this.cubing) { this.drawDouble(); return; }
    const focus = document.activeElement && document.activeElement.closest('#board') ? document.activeElement.dataset.i : undefined;
    const a = this.shown ? null : this.attempt, { r, mine, ...scene } = this.scene(), all = r.dice[0] === r.dice[1] ? Array(4).fill(r.dice[0]) : r.dice;
    let table = { dice: this.at === null ? [] : all.map(n => ({ n })), diceMine: mine, sources: [], targets: [], selected: null };
    if (a) {
      const left = a.game.diceLeft(), options = this.trying() ? a.game.options() : [], untouched = !a.game.steps.length;
      table = { ...table, position: a.game.board(0), selected: a.selected, sources: [...new Set(options.map(o => o.from))],
        targets: options.filter(o => o.from === a.selected).map(o => o.to),
        dice: all.map(n => { const k = left.indexOf(n); if (k >= 0) left.splice(k, 1); return { n, used: k < 0 }; }),
        ...(a.done ? { last: a.game.steps, lastMine: true } : {}) };
      if (untouched && a.selected === null) {
        table.hint = this.seen.has(this.at) ? this.best(this.at) : [];
        table.played = scene.steps.filter(s => !table.hint.some(h => h.from === s.from && (h.to || 'off') === (s.to || 'off'))); // a step in both is drawn once, in red
      }
    } else {
      table.position = before ? scene.before : scene.after;
      if (this.at !== null && !before) table = { ...table, last: scene.steps, lastMine: mine };
    }
    table.off = [checkersOff(table.position), opponentOff(table.position)];
    table.cube = this.cubeAt(this.at === null ? this.game.record.length : this.at, this.at === null);
    $('board').innerHTML = board.draw(table);
    if (focus !== undefined) { const el = $('board').querySelector(`.hit[data-i="${focus}"][role]`); if (el) el.focus(); }
  },

  // What happened with the double on the board, in one line
  doubleLine() {
    const { offer } = this.game.cubeBefore(this.at), mine = offer ? offer.player === this.me : true, them = this.them();
    return !offer ? 'You could have doubled here, before you rolled.'
      : mine ? `You offered to double, and ${them} ${offer.taken ? 'took it' : 'gave up'}.` : `${this.them(true)} offered to double, and you ${offer.taken ? 'took it' : 'gave up'}.`;
  },

  // How this game left the match it was part of
  matchLine() {
    const { match } = this.game;
    if (!match) return '';
    const s = this.game.tally(), [mine, theirs] = [s[this.me], s[1 - this.me]], them = this.them();
    return this.game.matchWon() ? ` That decided the match, ${mine} to ${theirs}.` : ` The match stood at ${mine} for you and ${theirs} for ${them}, playing to ${match.to}.`;
  },

  drawFoot() {
    const steps = () => card.steps(this.at, 'turn', this.before() && (this.stop(this.at) && !this.cubing ? 'Back to the double' : true), this.after() && (this.after()[1] ? 'Next: a double' : true));
    if (this.cubing) { $('status').textContent = this.doubleLine(); $('actions').innerHTML = steps(); return; }
    const { record, result } = this.game, { at, attempt: a, shown } = this, t = record[at], won = result.winner === this.me;
    const who = at === null ? '' : this.mine(at) ? 'You' : this.them(true), rolled = at === null ? '' : `${who} rolled ${t.dice.join('-')}`;
    $('status').textContent = at === null ? `${won ? 'You' : this.them(true)} won${['', '', ' a gammon', ' a backgammon'][result.value]}${this.game.cubed ? `${result.value > 1 ? ',' : ''} ${coach.points(this.game.points())}` : ''} in ${record.length} turns.${this.matchLine()}`
      : a && a.done ? this.verdict(a)
      : shown === 'best' ? `${rolled}. The better move was ${move(this.best(at), t.before)}.`
      : `${rolled} and ${t.steps.length ? `played ${move(this.steps(t), this.view(t, 'before'))}` : 'could not move'}.${a && !shown && !this.seen.has(at) ? ' Can you find a better move?' : ''}`;
    $('actions').innerHTML = steps();
  },
  // Said beside the board too: on a phone the panel is out of sight below it
  verdict(a) { const t = this.turns[this.at]; return a.failed ? '' : a.busy ? 'Checking your move…' : a.grade === 'best' ? 'You found it.' : !analysis.bad(a) ? 'That works too.' : same(a.game.position, this.game.record[this.at].after) ? 'That is the move you played.' : a.cost < t.cost * .6 ? 'Better, but not there yet.' : 'Not that one.'; },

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
    const lies = this.cubeAt(this.at, false), { r, mine, before, steps } = this.scene(), dice = (r.dice[0] === r.dice[1] ? Array(4).fill(r.dice[0]) : r.dice).map(n => ({ n }));
    await wait(420);
    let now = before;
    for (let i = 0; i < steps.length; i++) {
      if (run !== this.run) return;
      const was = now, { from, to } = steps[i];
      now = mine ? applyStep(was, steps[i]) : flip(applyStep(flip(was), { from: 25 - from, to: to === 'off' ? 0 : 25 - to }));
      $('board').innerHTML = board.draw({ position: now, off: [checkersOff(now), opponentOff(now)], sources: [], targets: [], last: steps.slice(0, i + 1), lastMine: mine, dice, diceMine: mine, cube: lies });
      this.slide(was, steps[i], mine);
      await wait(430);
    }
  },

  // The landscape above the board: the ridge is the person's chance of winning
  drawGraph() {
    if (!this.item) return ridge.empty($('graph'), 'lake', $('panel'));
    const heights = this.turns.map(t => t.player === this.me ? t.played.win : 1 - t.played.win), { worst } = analysis.summary(this.turns, this.me);
    const bad = this.turns.map((t, i) => i).filter(i => this.costly(i));
    ridge.draw($('graph'), { heights, total: this.game ? this.game.record.length : 1, at: this.cubing ? this.at - 1 : this.at, tags: [...bad.filter(i => worst.includes(i)).map(i => [i, SYMBOL[this.turns[i].grade]]), ...this.names.flatMap((n, i) => SHINE[n] && this.mine(i) && (n === 'brilliant' || $('graph').clientWidth > 600) ? [[i, SHINE[n]]] : [])], dots: bad.filter(i => !worst.includes(i)),
      text: i => `Turn ${i + 1}, ${percent(heights[i])} chance of winning` });
  },

  renderPanel() {
    $('panel').setAttribute('aria-busy', !this.failed && this.turns.length < this.game.record.length); // one announcement, not one per turn
    if (this.cubing) { $('panel').innerHTML = this.doubleText(); return; }
    $('panel').innerHTML = this.failed && !this.turns[this.at] ? `<h2>The engine did not load</h2><p>You can still step through the game. Check your connection, then try again.</p>${buttons(btn('study', 'Try again', true))}`
      : this.at === null ? this.summaryText() : this.turnText();
  },

  doubleText() {
    const i = this.at, d = this.doubles[i], slips = this.slips(), { n, prev, next } = card.around(slips, i), to = turn => turn === undefined ? null : { do: 'open_double', turn, label: 'Another double' };
    const top = title => card.top(title, `${n && slips.length > 1 ? `Doubling, ${n} of ${slips.length}` : 'Doubling'}, before turn ${i + 1}`, to(prev), to(next));
    if (!d) return `${top('A double')}<p>I have not reached this one yet.</p>`;
    const own = analysis.ownChoice(d, this.me), c = coach.judged(own.choice, own.cost, d.about), theirs = d.player === this.me ? d.reply && [d.reply, d.replyCost] : ['double', d.cost], Them = this.them(true);
    const other = !theirs ? '' : theirs[1] < .05 ? '' : theirs[0] === 'double' ? (d.about.j.tooGood ? `${Them} would have done better to play on for a gammon.` : `It was too early for ${this.them()} to double.`)
      : theirs[0] === 'take' ? `${Them} would have done better to give up.` : `${Them} gave up too soon, and should have taken it.`;
    const wins = d.player === this.me ? d.about.odds.win : 1 - d.about.odds.win;
    return `${top(c.title)}<p>${c.text}${other ? ` ${other}` : ''}</p><dl class="rv-path"><dt>Your chance of winning then</dt><dd>${percent(wins)}</dd><dt>What the game was worth</dt><dd>${coach.points(d.about.stake)}</dd></dl>${n ? card.lesson('backgammon', 'Doubling', this.item.when) : ''}`;
  },

  summaryText() {
    const n = this.game.record.length;
    if (this.turns.length < n) {
      return `<h2>Reading the game…</h2><p>${this.weighed.filter(Boolean).length} of ${n} turns. The ridge above the board is your chance of winning, and it fills in as I go.</p>`;
    }
    const s = analysis.summary(this.turns, this.me), them = this.them();
    const most = Math.max(1, Math.abs(s.dice), Math.abs(s.play));
    const row = (name, v) => `<b>${name}</b><span class="bar"><i style="${v < 0 ? 'right' : 'left'}:50%;width:${(Math.abs(v) / most * 50).toFixed(1)}%"></i></span><span class="num">${Math.abs(v).toFixed(1)}</span>`;
    const { worst } = s, { record } = this.game, mark = i => gamecard.mark(this.names[i]), text = i => `<span>Turn ${i + 1}, <u>rolled ${record[i].dice.join('-')}</u></span>`;
    const trial = i => { const t = this.turns[i], [a, z] = [t.best.win, t.played.win].map(percent); return { turn: i, mark: mark(i), text: text(i), cost: a === z ? 'Gammons' : `${a} to ${z}` }; };
    const won = this.game.result.winner === this.me, slips = this.slips(), NAMES = { double: 'Doubled too early', wait: 'Could have doubled', take: 'Better to give up', drop: 'Better to take it' };
    const doubling = card.list(slips.map(i => {
      const d = this.doubles[i], { choice, cost } = analysis.ownChoice(d, this.me);
      return { do: 'open_double', turn: i, symbol: SYMBOL[coach.gradeOf(cost)], text: `<span>Turn ${i + 1}</span>`, cost: choice === 'double' && d.about.j.tooGood ? 'Better to play on' : NAMES[choice] };
    }));
    // A game given up too soon was not decided by the dice or the moves
    const end = this.doubles[n], early = this.game.result.passed && end && end.replyCost >= .05;
    const right = names.proudest(this.names, this.turns, this.me), hardest = [...worst].sort((a, b) => this.turns[b].cost - this.turns[a].cost)[0], all = who => gamecard.tally(this.names, i => this.turns[i].player === who), none = who => this.turns.filter((t, i) => t.player === who && !this.names[i]).length;
    const one = card.lessonFor(worst.map(i => ({ title: this.lesson(i), cost: this.turns[i].cost }))), learn = one ? card.lesson('backgammon', one.title, this.item.when, undefined, one.covers) : '';
    return gamecard.summary({ facts: this.facts(), headline: early ? `${won ? this.them(true) : 'You'} gave up too soon` : analysis.headline(s, won, them), them: this.item.friend ? them : 'Computer',
      about: `<div class="rv-bars"><span class="ends"><span>Helped ${this.item.friend ? them : 'computer'}</span><span>Helped you</span></span><span></span>${row('Dice', s.dice)}${row('Moves', s.play)}</div>
        <p class="rv-note">The bars count points${this.game.stake > 1 ? ' before any doubling' : ''}: ${this.game.match ? 'a plain win is worth 1, and gammons count for what they do at this match score.' : 'a plain win is worth 1, and a gammon 2.'}</p>`,
      right: right !== undefined && { turn: right, mark: mark(right), text: text(right), cost: gamecard.NAMES[this.names[right]] },
      hardest: hardest !== undefined && trial(hardest), more: worst.filter(i => i !== hardest).map(trial),
      ...(this.game.cubed && this.doubles.length ? { none: 'You made no mistakes with your checkers.', also: `<h3>Doubling</h3>${slips.length ? doubling : '<p>You made no clear mistakes with the cube.</p>'}${learn}` } : { also: learn }),
      mine: all(this.me), theirs: all(1 - this.me), others: [none(this.me), none(1 - this.me)] });
  },

  // The lesson on a mistake of your own, if one fits
  lesson(i) { const r = this.game.record[i]; return teach.lesson(r.before, this.turns[i].position, r.after); },

  // What the card about the whole game says
  facts() {
    const { me, item, turns, game } = this;
    const before = this.games.filter(g => g.when < item.when).flatMap(g => { const old = BackgammonGame.fromJSON(g.game), had = old && this.kept(g, old.record), a = had && names.accuracy(analysis.turns(old.record, had, this.scoreAt(old)), g.me || 0); return a ? [a] : []; }).slice(0, 10);
    return gamecard.facts({ game: 'Backgammon', bird: names.bird(this.names, turns, me, game.result), list: this.names.filter((n, i) => this.mine(i)), accuracy: names.accuracy(turns, me), before, won: game.result.winner === me, moves: turns.length, word: 'turn', them: this.them(true) });
  },
  share() { gamecard.picture(this.facts()).catch(() => { $('status').textContent = 'The picture could not be made on this device.'; }); },

  turnText() {
    const i = this.at, t = this.turns[i], r = this.game.record[i], a = this.attempt, list = this.moments(), { n, prev, next } = card.around(list, i), waiting = this.turns.length < this.game.record.length;
    const to = turn => turn === undefined ? null : { do: 'open_turn', turn };
    const label = name => `${gamecard.mark(name)}${gamecard.NAMES[name]}`, name = this.names[i];
    const top = title => card.top(title, `Turn ${i + 1}, ${this.mine(i) ? 'you' : this.them()} rolled ${r.dice.join('-')}${a && n && !waiting ? `, ${n} of ${list.length} to try` : ''}`, to(prev), to(next));
    if (!t) return `${top('Still reading')}<p>I have not reached this turn yet.</p>`;
    const odds = [t.best, t.played].map(c => ({ win: c.win, win_gammon: c.gammon, lose_gammon: c.risk, win_backgammon: c.triple, lose_backgammon: c.disaster }));

    if (!a) {
      const mine = this.mine(i), yours = w => percent(mine ? w : 1 - w);
      const text = t.grade === 'forced' ? (mine ? 'There was nothing to choose here.' : `${this.them(true)} had nothing to choose here.`)
        : !mine ? (analysis.bad(t) ? `${this.them(true)} gave you a chance here.` : t.grade === 'fine' ? 'This was close to the best move.' : `${this.them(true)} played this well.`)
        : t.grade === 'best' ? coach.explain(r.before, r.after).text : coach.compare(r.before, t.position, r.after, t.cost, odds).text;
      const said = name === 'brilliant' ? `${mine ? 'You' : this.them(true)} left a checker where it could be hit on purpose, and it was the best move. ` : name === 'great' ? 'This was the only good move. ' : '';
      return `${top(t.grade === 'forced' ? (r.steps.length ? 'Only one way to play it' : 'No legal move') : label(name))}<p>${said}${text}</p><dl class="rv-path"><dt>Your chances before the roll</dt><dd>${yours(t.before.win)}</dd><dt>After the move</dt><dd>${yours(t.played.win)}</dd></dl>`;
    }

    const title = label(name), told = name === 'blunder' ? gamecard.blunder(`${this.item.when}:${i}`) : '';
    if (a.failed) return `${top(title)}<p>The engine did not load. Check your connection, then try again.</p>${buttons(btn('retry', 'Try again', true))}`;
    const key = c => `<svg viewBox="0 0 18 10" class="${c}" aria-hidden="true"><path d="M0 3.6H11V.5L18 5L11 9.5V6.4H0Z"/></svg>`, says = steps => `<i>${parts(steps, r.before).map(p => `<u>${p}</u>`).join(', ')}</i>`, wins = c => `${percent(c.win)} to win`;
    const known = this.seen.has(i), wrong = a.done && !a.busy && analysis.bad(a), begun = this.trying() && a.game.steps.length;
    const mine = wrong ? { do: 'retry', name: 'Try again', what: 'Put it back', ask: true } : begun ? { do: 'undo', name: 'Undo', what: 'Put it back', ask: true }
      : { do: 'playMine', name: says(this.steps(r)), what: 'You played this', stand: wins(t.played), key: key('mine'), on: this.shown === 'mine' };
    const best = known ? { do: 'playBest', name: says(this.best(i)), what: 'Better move', stand: wins(t.best), key: key('told'), on: this.shown === 'best' } : { do: 'showBetter', name: 'Show me', what: 'A better move', ask: true };
    const idea = after => {
      const { title, text } = coach.explain(r.before, after);
      return title === 'Make a quiet move' ? (same(after, t.position) ? coach.compare(r.before, t.position, r.after, t.cost, odds).text : '') : `The idea is to ${title[0].toLowerCase()}${title.slice(1)}. ${text}`;
    };
    const said = a.busy ? '' : wrong ? coach.trouble(r.before, t.position, a.game.position, [t.best, a.odds])
      : a.done ? `${idea(a.game.position)} ${a.grade === 'best' ? '' : a.cost < .02 ? 'It is as good as the best move.' : 'It is close to the best move.'}`
      : known ? idea(t.position)
      : `${coach.trouble(r.before, t.position, r.after, [t.best, t.played]).replace(/^This (\w+)s /, 'Your move $1s ')} Move a checker to try something better.`;
    // Not before you have tried or looked: its name could give the answer away
    const learn = (known || a.done) && !a.busy && this.lesson(i);
    return `${top(title)}${card.two(mine, best)}${told}<p>${a.done ? `<strong>${this.verdict(a)}</strong> ` : ''}${said}</p>${learn ? card.lesson('backgammon', learn, this.item.when, i) : ''}`;
  },
};

review.start();
