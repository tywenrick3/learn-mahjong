// ui.js — runs a game against the computer: taps, the computer's turns, the
// coach, and saving. Player 0 is the person, player 1 the computer.

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const SYMBOL = { best: '✓', fine: '✓', mistake: '?', blunder: '??' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PACE = calm ? { slide: 0, step: 500, think: 300 } : { slide: 320, step: 620, think: 500 };
const wait = ms => new Promise(done => setTimeout(done, ms));
const same = (a, b) => a.join() === b.join();

const ui = {
  game: null,
  selected: null,
  hint: null,       // steps the coach is pointing at
  last: [],         // the computer's last turn, in the person's numbering
  advice: null,     // { title, text, symbol } on the coach's sheet
  thinking: null,   // the engine's answer for the person's current roll
  opening: false,   // a new game is waiting for its first roll
  rolling: false,   // dice are in the air
  run: 0,           // goes up with every new game, so an old computer turn stops

  start() {
    lake.picker($('light'));
    $('scene').innerHTML = lake.scene('lake');
    const prefs = store.get('ts-bg-prefs') || {};
    $('level').value = prefs.level === 'strong' ? 'strong' : 'easy';
    $('comments').checked = prefs.comments !== false;
    const keep = () => store.set('ts-bg-prefs', { level: $('level').value, comments: $('comments').checked });
    $('level').addEventListener('change', keep);
    $('comments').addEventListener('change', keep);
    $('sound').checked = sfx.prefs.on;
    $('sound').addEventListener('change', () => { sfx.prefs.on = $('sound').checked; sfx.save(); });
    const toBoard = e => { const r = $('over').getBoundingClientRect(), k = 1020 / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; };
    dice.mount($('over'), toBoard);
    drag.mount($('board'), $('drag-layer'), toBoard, {
      targets: i => this.ready() ? this.game.options().filter(o => o.from === i).map(o => o.to) : [],
      position: () => this.game.board(),
      drop: (i, to, at) => this.move(i, to, at),
    });
    $('board').addEventListener('pointerdown', () => dice.skip());
    $('new-game').addEventListener('click', () => this.newGame());
    $('board').addEventListener('click', e => this.tap(e.target.closest('.hit[role], .grab')));
    $('board').addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      this.tap(e.target.closest('.hit[role]'));
    });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do]');
      if (b) this[b.dataset.do]();
    });

    const saved = store.get('ts-bg-game');
    const game = saved && BackgammonGame.fromJSON(saved);
    if (game && game.phase !== 'over') this.open(game); else this.newGame();
  },

  newGame() { this.open(new BackgammonGame(), true); },

  open(game, fresh) {
    this.run++;
    dice.clear();
    $('drag-layer').innerHTML = '';
    Object.assign(this, { game, selected: null, hint: null, last: [], advice: null, thinking: null, passed: false, opening: Boolean(fresh), rolling: false });
    if (fresh) this.advice = { title: 'Who goes first?', text: 'You each roll one die, and the higher number starts. Pick up the dark die and throw it, or press Roll.' };
    this.save();
    this.render();
    this.next();
  },

  save() { store.set('ts-bg-game', this.game.toJSON()); },

  // Whatever should happen by itself now
  next() {
    const g = this.game;
    if (g.phase === 'over' || this.opening) return;
    if (g.turn === 1) this.computerTurn();
    else if (g.phase === 'move') this.study();
  },

  // Have the engine look at the person's roll while they think.
  study() {
    const g = this.game;
    const work = this.thinking = engine.analyze(g.start, g.dice);
    work.catch(() => {}); // handled where it is used
  },

  // ---- the person's turn ----
  mine() { return this.game.turn === 0; },
  ready() { return this.mine() && this.game.phase === 'move' && !this.opening && !this.rolling; },

  // flick: how the dice were thrown, or nothing for the button. It changes how
  // they travel, never what they show: the game picks the numbers.
  async roll(flick) {
    const g = this.game;
    if (this.rolling) return;
    if (this.opening) {
      const [a, b] = g.opening;
      if (!await this.throwDice([{ n: a, mine: true }, { n: b, mine: false }], flick)) return;
      this.opening = false;
      this.advice = { title: a > b ? 'You go first' : 'The computer goes first',
        text: `You rolled ${a} and the computer rolled ${b}. The higher roll starts and plays both dice. Your checkers are the dark ones, and they travel from the 24-point down to your home, bottom right.` };
      this.render();
      this.next();
      return;
    }
    if (!this.mine() || !g.roll()) return;
    this.advice = null;
    this.hint = null;
    this.save();
    this.study();
    if (await this.throwDice(g.dice.map(n => ({ n, mine: true })), flick)) this.render();
  },

  // Resolves to false if another game was started meanwhile.
  async throwDice(list, flick) {
    const run = this.run, both = list.every(d => d.mine === list[0].mine), twice = both && list[0].n === list[1].n;
    const homes = !both ? list.map(d => [board.dieSpot(d.mine, 0, 1)])
      : twice ? [[1, 0], [2, 3]].map(p => p.map(i => board.dieSpot(list[0].mine, i, 4)))
      : list.map((d, i) => [board.dieSpot(d.mine, i, 2)]);
    this.rolling = true;
    const landed = dice.roll(list, flick, homes, calm); // before drawing: it takes over the dice in hand
    this.render();
    await landed;
    if (run !== this.run) return false;
    this.rolling = false;
    if (!both && !calm) { this.showOpening(list); await wait(700); if (run !== this.run) return false; }
    return true;
  },

  // Both first dice stay for a moment, so you can compare them
  showOpening(list) {
    this.rolling = true;
    this.render();
    $('board').firstElementChild.insertAdjacentHTML('beforeend', list.map(d => board.die(d.n, board.dieSpot(d.mine, 0, 1).x, d.mine)).join(''));
    this.rolling = false;
  },

  tap(el) {
    if (!el || !this.ready()) return;
    const i = Number(el.dataset.i), from = this.selected;
    if (from !== null && from !== i && this.game.options().some(o => o.from === from && o.to === i)) {
      this.move(from, i);
      return;
    }
    const can = this.game.options().some(o => o.from === i);
    this.selected = from === i || !can ? null : i;
    if (this.selected !== null) sfx.play('lift');
    this.render();
  },

  // at: where a carried checker was let go
  move(from, to, at) {
    const before = this.game.board();
    this.game.play(from, to);
    this.selected = null;
    this.hint = null;
    this.save();
    this.render();
    this.show({ from, to: to === 0 ? 'off' : to }, before, true, at);
  },

  // Show and sound a step that has just been played. Numbered as the person sees it.
  show({ from, to }, before, mine, at) {
    const svg = $('board').firstElementChild, a = at || board.topOf(before, from), ms = PACE.slide && (at ? 110 : PACE.slide);
    if (to === 'off') {
      if (ms) board.bearOff(svg, a, mine, ms);
      sfx.play('off', { after: ms / 1000 * .8 });
      return false;
    }
    const hit = mine ? before[to] < 0 : before[to] > 0;
    if (hit && ms) board.knock(svg, mine ? 0 : 25, to, ms * .7);
    board.slide(svg, to, a, ms);
    sfx.play(hit ? 'hit' : 'place', { after: ms / 1000 * .7 });
    return hit;
  },

  undo() {
    if (!this.ready() || !this.game.undo()) return;
    this.selected = null;
    this.save();
    this.render();
  },

  finish() {
    const g = this.game;
    if (!this.ready() || !g.canFinish()) return;
    const turn = { before: g.start, after: g.position, thinking: this.thinking };
    if (!g.finish()) return;
    this.selected = null;
    this.hint = null;
    this.last = [];
    this.advice = null;
    this.save();
    this.ended();
    this.render();
    if ($('comments').checked) this.comment(turn);
    this.next();
  },

  // Say how the turn just played compares with the engine's choice.
  async comment({ before, after, thinking }) {
    const run = this.run, turns = this.game.record.length;
    let moves;
    try { moves = await thinking; } catch (err) { return; }
    if (run !== this.run || !moves || moves.length < 2 || this.game.record.length > turns + 1) return;
    const played = moves.find(m => same(m.position, after));
    if (!played) return;
    const c = coach.compare(before, moves[0].position, after, Math.max(0, moves[0].equity - played.equity));
    this.advice = { title: c.label, text: c.text, symbol: SYMBOL[c.grade] };
    this.renderCoach();
  },

  async ask() {
    const g = this.game, run = this.run, turns = g.record.length;
    if (!this.ready() || g.steps.length) return;
    this.advice = { title: 'Thinking it over', text: 'Looking at every way to play this roll.' };
    this.renderCoach();
    try {
      const moves = await (this.thinking || engine.analyze(g.start, g.dice));
      if (run !== this.run || turns !== g.record.length || g.steps.length) return;
      this.hint = this.stepsTo(moves[0].position);
      this.advice = coach.explain(g.start, moves[0].position);
    } catch (err) {
      this.thinking = null;
      this.advice = { title: 'The coach is not available', text: 'The engine did not load. Check your connection, then ask again. You can keep playing in the meantime.' };
    }
    this.render();
  },

  // Our own steps for reaching a position the engine named
  stepsTo(position) {
    const g = this.game;
    const t = legalSequences(g.start, g.dice[0], g.dice[1]).find(s => same(s.position, position));
    return t ? t.steps : [];
  },

  // ---- the computer's turn ----
  async computerTurn() {
    const g = this.game, run = this.run;
    const stopped = () => run !== this.run;
    await wait(PACE.think);
    if (stopped()) return;
    const rolled = g.phase === 'roll' && g.roll();
    this.save();
    let steps = g.steps.length ? null : [];
    const work = steps && g.options().length ? engine.analyze(g.start, g.dice) : null;
    if (work) work.catch(() => {}); // handled below
    if (rolled && !await this.throwDice(g.dice.map(n => ({ n, mine: false })))) return;
    this.render();
    if (work) {
      try {
        const [moves] = await Promise.all([work, wait(PACE.think)]);
        steps = this.stepsTo(this.choose(moves).position);
      } catch (err) { steps = null; } // no engine: any legal move keeps the game going
    }
    if (stopped()) return;
    this.last = [];
    while (g.options().length) {
      const s = (steps && steps[g.steps.length]) || g.options()[0];
      const before = g.board();
      g.play(s.from, s.to);
      const m = { from: 25 - s.from, to: s.to === 0 ? 'off' : 25 - s.to };
      this.last.push(m);
      this.render();
      const hit = this.show(m, before, false);
      await wait(PACE.step + (hit && PACE.slide ? 300 : 0));
      if (stopped()) return;
    }
    if (!this.last.length) { await wait(1100); if (stopped()) return; }
    this.passed = !this.last.length;
    g.finish();
    if (g.phase !== 'over') sfx.play('turn');
    this.save();
    this.ended();
    this.render();
  },

  // Strong plays the engine's favourite. Relaxed usually picks a good move and
  // sometimes a weaker one, the way a friendly opponent would.
  choose(moves) {
    if ($('level').value === 'strong') return moves[0];
    const weights = moves.map(m => Math.exp((m.equity - moves[0].equity) / .07));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    return moves.find((m, i) => (r -= weights[i]) <= 0) || moves[0];
  },

  // Keep finished games for the review to come.
  ended() {
    if (this.game.phase !== 'over') return;
    sfx.play(this.game.result.winner === 0 ? 'win' : 'lose', { after: .4 });
    const done = store.get('ts-bg-finished');
    store.set('ts-bg-finished', [...(Array.isArray(done) ? done : []), { when: Date.now(), game: this.game.toJSON() }].slice(-20));
  },

  // ---- drawing ----
  render() {
    const g = this.game, pos = g.board(), mine = this.mine(), moving = this.ready();
    const options = moving ? g.options() : [];
    const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.i : undefined;
    const left = g.diceLeft();
    const shown = g.dice ? (g.dice[0] === g.dice[1] ? Array(4).fill(g.dice[0]) : g.dice).map(n => {
      const i = left.indexOf(n);
      if (i >= 0) left.splice(i, 1);
      return { n, used: i < 0 };
    }) : [];
    if (g.dice && g.dice[0] === g.dice[1]) shown.reverse();
    $('board').innerHTML = board.draw({
      position: pos,
      off: [checkersOff(pos), opponentOff(pos)],
      dice: g.phase === 'move' && !this.rolling && !this.opening ? shown : [], diceMine: mine,
      sources: [...new Set(options.map(o => o.from))],
      selected: this.selected,
      targets: options.filter(o => o.from === this.selected).map(o => o.to),
      last: this.last,
      hint: this.hint,
    });
    const toss = this.opening || (mine && g.phase === 'roll');
    if (toss && !this.rolling) dice.wait(this.opening ? [true, false].map(m => ({ ...board.dieSpot(m, 0, 1), mine: m }))
      : [0, 1].map(i => ({ ...board.dieSpot(true, i, 2), mine: true })), flick => this.roll(flick));
    if (focus !== undefined) { const el = $('board').querySelector(`.hit[data-i="${focus}"][role]`); if (el) el.focus(); }

    $('players').innerHTML = `<span class="p0"><i></i>You: ${pipCount(pos)} to go</span><span class="p1"><i></i>Computer: ${opponentPipCount(pos)} to go</span>`;
    $('players').title = 'How far all of a side\'s checkers still have to travel, counted in points';
    $('status').textContent = this.statusText(options);
    const btn = (what, label, primary, off) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-do="${what}" ${off ? 'disabled' : ''}>${label}</button>`;
    $('actions').innerHTML = this.rolling ? ''
      : this.opening ? btn('roll', 'Roll', true)
      : !mine || g.phase === 'over' ? ''
      : g.phase === 'roll' ? btn('roll', 'Roll the dice', true)
      : btn('undo', 'Undo', false, !g.steps.length) + btn('finish', 'Finish turn', true, !g.canFinish());
    this.renderCoach();
    this.renderResult();
  },

  statusText(options) {
    const g = this.game;
    if (g.phase === 'over') return '';
    if (this.rolling) return 'Rolling…';
    if (this.opening) return 'Roll to see who goes first.';
    if (g.turn === 1) return g.phase === 'move' && !g.steps.length && !g.options().length ? 'The computer has no legal move.' : 'The computer is playing…';
    if (g.phase === 'roll') return this.passed ? 'The computer could not move. Throw the dice.' : 'Your turn. Throw the dice.';
    if (g.canFinish()) return g.steps.length ? 'Happy with that?' : 'You have no legal move this time.';
    if (this.selected !== null) return 'Choose where it goes.';
    return this.game.start[25] && options.every(o => o.from === 25) ? 'Bring your checker in from the bar.' : 'Choose a checker to move.';
  },

  renderCoach() {
    const g = this.game, a = this.advice;
    const canAsk = this.ready() && !g.steps.length && g.options().length && !this.hint;
    $('coach').innerHTML = `<h2>${a && a.symbol ? `<span class="verdict" aria-hidden="true">${a.symbol}</span>` : ''}${a ? a.title : 'Your coach'}</h2>
      <p>${a ? a.text : canAsk ? 'Try to find a good move yourself first. If you get stuck, I can show you one and explain it.' : 'I will look at each roll with you.'}</p>
      ${canAsk ? '<button type="button" class="lk-btn primary" data-do="ask">Show me a good move</button>' : ''}`;
  },

  renderResult() {
    const r = this.game.result;
    if (!r) { $('result').innerHTML = ''; return; }
    const won = r.winner === 0, how = ['', '', ' a gammon', ' a backgammon'][r.value];
    const why = r.value === 1 ? (won ? 'You took all your checkers off first.' : 'The computer took all its checkers off first.')
      : r.value === 2 ? `${won ? 'The computer' : 'You'} had not taken any checkers off yet, so the win counts double.`
      : `${won ? 'The computer' : 'You'} had taken none off and still had one on the bar or in ${won ? 'your' : 'the computer\'s'} home, so the win counts triple.`;
    $('result').innerHTML = `<div class="lk-paper" role="dialog" aria-label="Game over"><h2>${won ? `You win${how}` : `The computer wins${how}`}</h2><p>${why}</p>
      <button type="button" class="lk-btn primary" data-do="newGame">Play again</button></div>`;
  },
};

ui.start();
