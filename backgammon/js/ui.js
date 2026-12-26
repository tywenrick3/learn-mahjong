// ui.js — runs a game: taps, the computer's turns, the coach, and saving.
// Against the computer you are player 0. Against a friend you are `me`, and
// friends.js passes the moves back and forth.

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
const { points } = coach;

const ui = {
  game: null,
  selected: null,
  hint: null,       // steps the coach is pointing at
  nudged: null,     // the turn on which the coach has given its first hint
  asking: false,    // the coach is working on an answer
  last: [],         // the computer's last turn, in the person's numbering
  advice: null,     // { title, text, symbol } on the coach's sheet
  thinking: null,   // the engine's answer for the person's current roll
  opening: false,   // a new game is waiting for its first roll
  rolling: false,   // dice are in the air
  me: 0,            // which player is at this screen
  table: null,      // set while playing a friend (table.js)
  hold: false,      // the board is only a backdrop for an invitation
  keys: false,      // playing with the keyboard
  due: false,       // a game has just ended, and its last moment is still to play
  closing: null,    // that moment, while it plays (js/ending.js)
  run: 0,           // goes up with every new game, so an old computer turn stops

  start() {
    lake.picker($('light'));
    $('scene').innerHTML = lake.scene('lake');
    const prefs = store.get('ts-bg-prefs') || {};
    $('level').value = prefs.level === 'strong' ? 'strong' : 'easy';
    $('help').value = lake.help(prefs);
    $('cube').checked = prefs.cube === true;
    $('match').value = [3, 5, 7].includes(prefs.match) ? prefs.match : 0;
    this.pair($('match'), $('cube'));
    const keep = () => store.set('ts-bg-prefs', { level: $('level').value, coach: $('help').value, cube: $('cube').checked, match: Number($('match').value) });
    for (const id of ['match', 'cube', 'level']) $(id).addEventListener('change', keep);
    $('help').addEventListener('change', () => { keep(); this.nudged = this.hint = null; if (this.advice && !this.advice.news) this.advice = null; this.render(); });
    sfx.box($('sound'), 'place');
    const toBoard = e => { const r = $('over').getBoundingClientRect(), k = 1020 / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; };
    dice.mount($('over'), toBoard);
    drag.mount($('board'), $('drag-layer'), toBoard, {
      targets: i => this.ready() ? this.game.options().filter(o => o.from === i).map(o => o.to) : [],
      position: () => this.game.board(this.me),
      drop: (i, to, at) => this.move(i, to, at),
    });
    $('board').addEventListener('pointerdown', () => dice.skip());
    window.addEventListener('pointerdown', () => { this.keys = false; });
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

    // out of sight nothing is drawn, so do not wait for a throw to finish
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.rolling) dice.clear(); });
    lake.twin({ key: () => this.table || this.hold ? null : 'ts-bg-game', stop: () => { this.run++; }, reopen: () => this.solo(true) });
    if (friends.arrive()) return; // came by a friend's link
    this.solo(ending.back());
    if (net.meeting()) { friends.invite(); $('invite').querySelector('form').requestSubmit(); } // a friend was chosen, and the rest is as you play the computer
  },

  // Back to the game against the computer, where you left it. again: a finished one too, to go on reading its result
  solo(again) {
    Object.assign(this, { table: null, me: 0, hold: false });
    document.body.classList.remove('with-friend', 'inviting');
    if (!engine.worker) engine.start(); // it is a big file: begin at once
    const saved = store.get('ts-bg-game');
    const game = saved && BackgammonGame.fromJSON(saved);
    if (game && (again || game.phase !== 'over')) this.open(game, store.get('ts-bg-opening') === true && !game.record.length && !game.steps.length);
    else if (game && game.nextMatch()) { this.game = game; this.nextGame(); } // between two games of a match
    else this.newGame();
  },

  // A match is played with the cube as a rule, so choosing one ticks it. It can be unticked again
  pair(match, cube) {
    let was = match.value;
    match.addEventListener('change', () => { if (was === '0' && match.value !== '0') cube.checked = true; was = match.value; });
  },

  // New game beside the board: who you play, how long, and with the cube or without, on one card
  async startOver() {
    const g = this.game, left = [pipCount(g.board(0)), opponentPipCount(g.board(0))], on = g.phase !== 'over' && (g.record.length || g.steps.length);
    const got = await newgame.ask({ name: store.get('ts-name'), named: Boolean(net.account && net.account()), lost: on ? `You have ${left[0]} still to travel and the computer has ${left[1]}. ${g.match ? `The match will be lost. ${this.scoreText(g, g.match.score)}` : 'This game will be lost.'}`
      : g.nextMatch() ? `The match is not over, and it will be lost. ${this.scoreText(g, g.tally())}` : '' });
    if (!got) return;
    if (!got.friend) return this.newGame();
    friends.invite(); // the card that opens a table, already filled in
    if ($('friend-name')) $('friend-name').value = got.name;
    $('invite').querySelector('form').requestSubmit();
  },

  newGame() {
    const cubed = $('cube').checked, first = cubed && this.game && !this.game.cubed;
    counting.fresh();
    this.open(new BackgammonGame({ cubed, match: BackgammonGame.newMatch(Number($('match').value)) }), true);
    if (!first) return;
    this.advice = { news: true, title: 'The doubling cube', text: 'The cube beside the board shows what the game is worth. Before you roll, you can offer to double. The other side plays on for twice as much, or gives up the game. Whoever takes a double keeps the cube, and only they can double next.' + (this.game.match ? ` ${this.matchText(this.game)}` : '') };
    this.render();
  },

  // The next game of the match
  nextGame() {
    const { cubed } = this.game, match = this.game.nextMatch();
    if (!match) return;
    counting.fresh();
    this.open(new BackgammonGame({ cubed, match }), true);
  },

  // The match in words. score: by player
  scoreText(g, score) { return `You have ${points(score[this.me])} and ${this.them()} ${this.table ? 'has ' : ''}${score[1 - this.me]}.`; },
  matchText(g) {
    const { to, score, crawford } = g.match;
    return `${score[0] + score[1] ? `${this.scoreText(g, score)} The first to ${to} wins the match.` : `The first to ${to} points wins the match.`}${crawford && g.cubed ? ` ${score[this.me] === to - 1 ? 'You need' : `${this.them(true)} needs`} just one more, so this game is played without doubling. After it, doubling is allowed again.` : ''}`;
  },

  open(game, fresh) {
    this.run++;
    this.due = false;
    this.closing = null;
    ending.stop();
    dice.clear();
    $('drag-layer').innerHTML = '';
    Object.assign(this, { game, selected: null, hint: null, nudged: null, asking: false, last: [], advice: null, thinking: null, passed: false, opening: Boolean(fresh), rolling: false });
    if (fresh) this.advice = { title: 'Who goes first?', text: 'You each roll one die, and the higher number starts. Pick up the dark die and throw it, or press Roll.' };
    if (fresh && game.match) this.advice = { news: true, title: game.match.crawford && game.cubed ? 'A game without doubling' : this.advice.title, text: `${this.matchText(game)} ${this.advice.text}` };
    this.save();
    this.render();
    this.next();
  },

  save() { // a table keeps itself
    if (this.table || this.hold) return;
    store.set('ts-bg-game', this.game.toJSON());
    store.set('ts-bg-opening', this.opening);
  },

  // An empty board behind an invitation
  backdrop() {
    document.body.classList.add('with-friend', 'inviting');
    Object.assign(this, { table: null, me: 0, hold: true });
    this.open(new BackgammonGame(), true);
  },

  // Whatever should happen by itself now
  next() {
    const g = this.game;
    if (g.phase === 'over' || this.opening || this.table) return;
    if (g.phase === 'offer') { if (g.turn === 0) this.computerAnswers(); }
    else if (g.turn === 1) this.computerTurn();
    else if (g.phase === 'move') this.study();
  },

  // Every way to play the roll, best first: at this score, if there is a match
  analyze(g) { const match = g.matchFor(g.turn); return engine.analyze(g.start, g.dice).then(moves => cube.forMatch(moves, match)); },

  // Have the engine look at the person's roll while they think.
  study() {
    const g = this.game;
    const work = this.thinking = this.analyze(g);
    work.catch(() => {}); // handled where it is used
  },

  // ---- the person's turn ----
  mine() { return this.game.turn === this.me; },
  ready() { return this.mine() && this.game.phase === 'move' && !this.opening && !this.rolling && !this.hold; },

  // flick: how the dice were thrown, or nothing for the button. It changes how
  // they travel, never what they show: the game picks the numbers.
  async roll(flick) {
    const g = this.game;
    if (this.rolling || this.hold) return;
    if (this.table) { this.table.roll(flick); return; }
    if (this.opening) {
      const [a, b] = g.opening;
      if (!await this.throwDice([{ n: a, mine: true }, { n: b, mine: false }], flick)) return;
      this.opening = false;
      this.save();
      this.advice = { news: true, title: a > b ? 'You go first' : 'The computer goes first',
        text: `You rolled ${a} and the computer rolled ${b}. The higher roll starts and plays both dice. Your checkers are the dark ones, and they travel from the 24-point down to your home, bottom right.` };
      this.render();
      this.next();
      return;
    }
    const passedUp = this.canDouble() && $('help').value === 'comments' ? this.weighCube() : null;
    if (!this.mine() || !g.roll()) return;
    if (passedUp) this.passedUp(passedUp);
    this.advice = null;
    this.hint = null;
    this.save();
    this.study();
    if (await this.throwDice(g.dice.map(n => ({ n, mine: true })), flick)) this.render();
  },

  // ---- the doubling cube ----
  // Where the cube lies, for the drawing
  cubeAt() {
    const g = this.game, side = who => (who === null ? 0 : who === this.me ? 1 : -1);
    if (!g.cubed || (g.match && g.match.crawford)) return null;
    const offered = g.phase === 'offer';
    return { stake: g.stake, offered, side: side(offered ? 1 - g.turn : g.holder), ask: this.canDouble() };
  },
  canDouble() { return this.mine() && !this.opening && !this.rolling && !this.hold && !(this.table && this.table.asking) && this.game.canDouble(); },

  // Draw the table after a change to the cube, and slide it to its new place
  turnCube(was) {
    this.save();
    this.render();
    board.moveCube($('board').firstElementChild, was, PACE.slide && 450);
    sfx.play('place', { after: PACE.slide ? .35 : 0 });
  },

  double() {
    if (!this.canDouble()) return;
    const was = this.cubeAt();
    if (this.table ? !this.table.act('double') : !this.game.double()) return;
    dice.clear();
    this.advice = null;
    if (!this.table) counting.begun('solo');
    this.turnCube(was);
    if (!this.table) this.computerAnswers();
  },

  // What the engine makes of the offer the player on turn has made, or could make:
  // everything the coach needs to talk about it
  async weighCube() {
    const g = this.game, { position, stake } = g, holder = g.holder !== null, match = g.matchFor(g.turn), answer = await engine.evaluate(position);
    return { j: cube.judge(answer, position, holder ? cube.MINE : cube.MIDDLE, match), odds: answer.probabilities, position, stake, holder, match, them: 'the computer' };
  },

  // The computer's own judgement. Relaxed misjudges by up to about a third of the stake either way
  async computerWeighs() {
    const { j } = await this.weighCube(), slip = () => ($('level').value === 'strong' ? 0 : (Math.random() + Math.random() - 1) * .3);
    return cube.decide(j.hold + slip(), j.taken + slip());
  },

  // Ask the coach whether to double, or whether to take
  async askCube() {
    const g = this.game, run = this.run, { phase } = g, turns = g.record.length, taking = phase === 'offer';
    if (taking ? this.mine() : !this.canDouble()) return;
    let told;
    try { const about = await this.weighCube(); told = taking ? coach.answer(about) : coach.offer(about); }
    catch (err) { told = { title: 'The coach is not available', text: 'The engine did not load. Check your connection, then ask again. You can keep playing in the meantime.' }; }
    if (run !== this.run || g.phase !== phase || g.record.length !== turns || this.rolling) return;
    if ($('help').value === 'off') return;
    this.advice = { ...told, told: true };
    this.renderCoach();
  },

  // You rolled when you could have doubled: worth a word only if it was clearly time
  async passedUp(work) {
    const run = this.run, turns = this.game.record.length;
    let about;
    try { about = await work; } catch (err) { return; }
    const loss = cube.cost(about.j, 'wait');
    if (loss < .08 || $('help').value !== 'comments' || run !== this.run || this.game.record.length !== turns || this.advice || this.game.steps.length) return;
    const c = coach.judged('wait', loss, about);
    this.advice = { title: c.title, text: c.text, symbol: SYMBOL[c.grade] };
    this.renderCoach();
  },

  async computerAnswers() {
    const run = this.run, g = this.game;
    let take = true, about = null;
    try { [{ take }, about] = await Promise.all([this.computerWeighs(), this.weighCube(), wait(PACE.think * 3)]); } catch (err) { await wait(PACE.think); } // no engine: play on
    if (run !== this.run || g.phase !== 'offer') return;
    const was = this.cubeAt();
    g.answer(take);
    const c = about && $('help').value === 'comments' && coach.judged('double', cube.cost(about.j, 'double'), about);
    if (take) this.advice = { news: true, title: 'The computer takes it', text: `You are now playing for ${points(g.stake)}. ${g.canTurn(1) ? 'The computer has the cube, so only the computer can double next.' : 'There will be no more doubling in this game.'}${c ? ` <strong>${c.title}.</strong>${c.grade === 'best' || c.grade === 'fine' ? '' : ` ${c.text}`}` : ''}`, symbol: c && SYMBOL[c.grade] };
    else { if (c) this.advice = { title: c.title, text: c.text, symbol: SYMBOL[c.grade] }; this.ended(); }
    this.turnCube(was);
  },

  take() { this.reply(true); },
  giveUp() { this.reply(false); },
  reply(taken) {
    const g = this.game, was = this.cubeAt();
    if (this.mine() || g.phase !== 'offer') return;
    if (this.table) {
      if (!this.table.act(taken ? 'take' : 'drop')) return;
      if (!taken) this.ended();
      this.turnCube(was);
      return;
    }
    const work = $('help').value === 'comments' ? this.weighCube() : null; // before the answer changes the stake
    g.answer(taken);
    this.advice = null;
    if (work) this.judgeAnswer(work, taken);
    if (!taken) this.ended();
    this.turnCube(was);
    this.next();
  },

  async judgeAnswer(work, taken) {
    const run = this.run, turns = this.game.record.length;
    let about;
    try { about = await work; } catch (err) { return; }
    if (run !== this.run || $('help').value !== 'comments' || this.game.record.length !== turns) return;
    const choice = taken ? 'take' : 'drop', c = coach.judged(choice, cube.cost(about.j, choice), about);
    this.advice = { title: c.title, text: c.text, symbol: SYMBOL[c.grade] };
    this.renderCoach();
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
    const before = this.game.board(this.me);
    if (!(this.table ? this.table.act('play', { from, to }) : this.game.play(from, to))) return;
    if (!this.table) counting.begun('solo');
    else if (!net.isHost()) counting.joined(friends.code);
    this.selected = null;
    const told = this.hint ? this.hint.findIndex(s => s.from === from && s.to === to) : -1; // while you follow the coach, its other arrows stay
    this.hint = told < 0 || this.hint.length < 2 ? null : this.hint.filter((s, i) => i !== told);
    this.save();
    this.render();
    this.show({ from, to: to === 0 ? 'off' : to }, before, true, at);
    const run = this.run;
    if (checkersOff(this.game.board(this.me)) === 15) setTimeout(() => { if (run === this.run) this.finish(); }, PACE.slide + 260); // you have won: nothing left to confirm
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
    if (ms && !hit && !document.hidden) board.ripple(svg, board.topOf(this.game.board(this.me), to), ms * .75);
    sfx.play(hit ? 'hit' : 'place', { after: ms / 1000 * .7 });
    return hit;
  },

  undo() {
    if (!this.ready() || !(this.table ? this.table.act('undo') : this.game.undo())) return;
    this.selected = this.hint = null;
    this.save();
    this.render();
  },

  finish() {
    const g = this.game;
    if (!this.ready() || !g.canFinish()) return;
    const turn = { before: g.start, after: g.position, thinking: this.thinking };
    if (!(this.table ? this.table.act('finish') : g.finish())) return;
    lake.stir();
    this.selected = null;
    this.hint = null;
    this.last = [];
    this.advice = null;
    this.save();
    this.ended();
    this.render();
    if (!this.table && $('help').value === 'comments') this.comment(turn);
    this.next();
  },

  // Say how the turn just played compares with the engine's choice.
  async comment({ before, after, thinking }) {
    const run = this.run, turns = this.game.record.length;
    let moves;
    try { moves = await thinking; } catch (err) { return; }
    if (run !== this.run || $('help').value !== 'comments' || !moves || moves.length < 2 || this.game.record.length > turns + 1) return;
    const played = moves.find(m => same(m.position, after));
    if (!played) return;
    const c = coach.compare(before, moves[0].position, after, Math.max(0, moves[0].equity - played.equity), [moves[0].probabilities, played.probabilities]);
    this.advice = { title: c.label, text: c.text, symbol: c.grade === 'fine' ? '?!' : SYMBOL[c.grade] };
    this.renderCoach();
  },

  // The first time you ask on a turn you get a question, and the second time the move
  async ask() {
    const g = this.game, run = this.run, turns = g.record.length;
    if (!this.ready() || g.steps.length || this.asking) return;
    this.advice = engine.up ? { title: 'Thinking it over', text: 'Looking at every way to play this roll.' } : { title: 'The coach is getting ready', text: 'The first answer can take a little while.' };
    this.asking = true;
    this.renderCoach();
    let moves = null;
    try { moves = await (this.thinking || this.analyze(g)); } catch (err) { this.thinking = null; }
    if (run !== this.run) return;
    this.asking = false;
    if (turns !== g.record.length || $('help').value === 'off') return;
    if (!moves) this.advice = { title: 'The coach is not available', text: 'The engine did not load. Check your connection, then ask again. You can keep playing in the meantime.' };
    else if (g.steps.length) this.advice = null; // you moved before it had an answer
    else if (this.nudged !== turns && moves.length > 1) {
      this.nudged = turns;
      this.advice = coach.hint(g.start, moves[0].position);
    } else {
      this.hint = this.stepsTo(moves[0].position);
      this.advice = coach.explain(g.start, moves[0].position);
      if ($('board').getBoundingClientRect().top < 0) $('board').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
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
    if (g.canDouble()) {
      let wants = false;
      try { wants = (await engine.soon(this.computerWeighs())).double; } catch (err) { /* no engine: it just rolls */ }
      if (stopped()) return;
      if (wants && g.canDouble()) {
        const was = this.cubeAt();
        g.double();
        this.last = [];
        this.advice = { news: true, title: 'The computer doubles', text: `Take it, and you play on for ${points(g.stake * 2)}. ${g.canTurn(0, g.stake * 2) ? 'The cube becomes yours, so only you can double next. ' : ''}Give up, and you lose ${points(g.stake)} now. As a guide, take it if you would still win about one game in four from here.${g.match ? ' The match score can change that.' : ''}` };
        this.turnCube(was);
        return; // your answer carries on from here
      }
    }
    const rolled = g.phase === 'roll' && g.roll();
    this.save();
    let steps = g.steps.length ? null : [];
    const work = steps && g.options().length ? this.analyze(g) : null;
    if (work) work.catch(() => {}); // handled below
    if (rolled && !await this.throwDice(g.dice.map(n => ({ n, mine: false })))) return;
    this.render();
    if (work) {
      try {
        const [moves] = await Promise.all([engine.soon(work), wait(PACE.think)]);
        steps = this.stepsTo(this.choose(moves).position);
      } catch (err) { steps = quick.turn(g.start, g.dice); } // no engine yet: a simple move keeps the game going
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

  // ---- a friend's table: what friends.js asks for ----
  invite() { friends.invite(); },
  leaveTable() { friends.leave(); },
  letIn() { this.table.answer(true); },
  turnAway() { this.table.answer(false); },
  playAgain() { this.table.again(); },

  // The table is new, or caught up after a dropout: show it as it now is
  jump(table) {
    this.table = table;
    this.me = table.me;
    this.hold = false;
    this.run++;
    this.due = false;
    this.closing = null;
    ending.stop();
    dice.clear();
    $('drag-layer').innerHTML = '';
    document.body.classList.add('with-friend');
    document.body.classList.remove('inviting');
    Object.assign(this, { game: table.t.game, selected: null, hint: null, nudged: null, asking: false, last: [], advice: null, thinking: null, passed: false, opening: table.t.opening, rolling: false });
    this.render();
  },

  // Something happened at the table: a throw by either of you, or your friend's move
  async showAct({ what, by, dice: rolled, flick, from, to }, mine, before) {
    const g = this.game, run = this.run;
    const seen = flick && (mine ? flick : { x: -flick.x, y: -flick.y }); // they sit across from you
    if (what === 'open') {
      const list = [this.me, 1 - this.me].map(i => ({ n: g.opening[i], mine: i === this.me, flick: i === by ? seen : null }));
      if (!await this.throwDice(list, null)) return;
      this.opening = false;
      this.render();
      return;
    }
    if (what === 'roll') {
      if (await this.throwDice(rolled.map(n => ({ n, mine, flick: seen })), null)) this.render();
      return;
    }
    if (what === 'double') {
      dice.clear();
      this.last = [];
      this.turnCube({ ...this.cubeAt(), offered: false, side: g.holder === null ? 0 : -1 });
      return;
    }
    if (what === 'take' || what === 'drop') { // they answer ours: the cube leaves their side of the board
      if (what === 'drop') this.ended();
      this.turnCube({ stake: g.stake, offered: true, side: -1 });
      return;
    }
    if (what === 'play') {
      if (!g.steps.slice(0, -1).length) this.last = [];
      const m = { from: 25 - from, to: to === 0 ? 'off' : 25 - to };
      this.last.push(m);
      this.render();
      const hit = this.show(m, before, false);
      if (!document.hidden) await wait(PACE.slide + (hit && PACE.slide ? 200 : 0)); // browsers slow the clock of a hidden page
      if (run !== this.run) return;
    } else if (what === 'undo') {
      this.last.pop();
      this.render();
    } else if (what === 'finish') {
      this.passed = !g.record[g.record.length - 1].steps.length;
      if (this.passed) this.last = [];
      if (g.phase !== 'over') sfx.play('turn');
      this.ended();
      this.render();
    }
  },

  // Strong plays the engine's favourite. Relaxed usually picks a good move and
  // sometimes a weaker one, the way a friendly opponent would.
  choose(moves) {
    if ($('level').value === 'strong') return moves[0];
    const weights = moves.map(m => Math.exp((m.equity - moves[0].equity) / .07));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    return moves.find((m, i) => (r -= weights[i]) <= 0) || moves[0];
  },

  // Keep finished games for review.html.
  ended() {
    if (this.game.phase !== 'over') return;
    this.due = true;
    counting.played();
    if (this.table) net.friends('result', this.table.t.id, [[friends.other().cid, this.game.result.winner === this.me ? 'me' : 'them']]);
    if (!this.table) counting.ended('solo');
    else if (!net.isHost()) counting.stayed(friends.code);
    if (this.game.cubed && !this.game.match && !this.table) { // points add up from game to game
      const score = this.score();
      score[this.game.result.winner] += this.game.points();
      store.set('ts-bg-score', score);
    }
    sfx.play(this.game.result.winner === this.me ? 'win' : 'lose', { after: .4 });
    const done = store.get('ts-bg-finished');
    store.set('ts-bg-finished', [...(Array.isArray(done) ? done : []), { when: Date.now(), game: this.game.toJSON(), ...(this.table && { me: this.me, friend: this.them() }) }].slice(-20));
  },

  score() { const s = store.get('ts-bg-score'); return [0, 1].map(i => (Array.isArray(s) && Number.isSafeInteger(s[i]) ? s[i] : 0)); },

  // ---- drawing ----
  render() {
    friends.company();
    const g = this.game, pos = g.board(this.me), mine = this.mine(), moving = this.ready();
    const options = moving ? g.options() : [];
    const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.i : undefined;
    const left = g.diceLeft(), el = document.activeElement;
    if (el && el !== document.body) this.keys = ['board', 'actions', 'result', 'coach'].some(id => $(id).contains(el)) && el.matches(':focus-visible');
    const shown = g.dice ? (g.dice[0] === g.dice[1] ? Array(4).fill(g.dice[0]) : g.dice).map(n => {
      const i = left.indexOf(n);
      if (i >= 0) left.splice(i, 1);
      return { n, used: i < 0 };
    }) : [];
    if (g.dice && g.dice[0] === g.dice[1]) shown.reverse();
    lake.along(this.hold ? null : g.phase === 'over' ? 1 : g.record.length / 60);
    board.keep($('board'), () => { $('board').innerHTML = board.draw({
      position: pos,
      off: [checkersOff(pos), opponentOff(pos)],
      dice: g.phase === 'move' && !this.rolling && !this.opening ? shown : [], diceMine: mine,
      sources: [...new Set(options.map(o => o.from))],
      selected: this.selected,
      targets: options.filter(o => o.from === this.selected).map(o => o.to),
      last: this.last,
      hint: this.hint,
      cube: this.hold ? null : this.cubeAt(),
    }); });
    const toss = !this.hold && (this.opening || (mine && g.phase === 'roll'));
    if (toss && !this.rolling) dice.wait(this.opening ? [true, false].map(m => ({ ...board.dieSpot(m, 0, 1), mine: m }))
      : [0, 1].map(i => ({ ...board.dieSpot(true, i, 2), mine: true })), flick => this.roll(flick));
    if (focus !== undefined) { const el = $('board').querySelector(`.hit[data-i="${focus}"][role]`); if (el) el.focus(); }

    this.renderRace(pipCount(pos), opponentPipCount(pos));
    $('status').textContent = this.statusText(options);
    const btn = (what, label, primary, off) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-do="${what}" ${off ? 'disabled' : ''}>${label}</button>`;
    $('actions').innerHTML = this.rolling || this.hold || (this.table && this.table.asking) ? ''
      : this.opening ? btn('roll', 'Roll', true)
      : g.phase === 'offer' && !mine ? btn('giveUp', 'Give up') + btn('take', 'Take it', true)
      : !mine || g.phase === 'over' || g.phase === 'offer' ? ''
      : g.phase === 'roll' ? (this.canDouble() ? btn('double', 'Double') : '') + btn('roll', 'Roll the dice', true)
      : btn('undo', 'Undo', false, !g.steps.length) + btn('finish', 'Finish turn', true, !g.canFinish());
    this.renderCoach();
    this.renderResult();
    const yours = this.opening || (g.phase === 'offer' ? !mine : mine); // an offer waits for the other player
    lake.call('turn', this.table && !this.table.asking && !this.rolling && !this.hold && g.phase !== 'over' && yours ? 'Your turn' : '');
    strip.update({ mine: !this.rolling && (mine || g.phase === 'offer') && g.phase !== 'over', friend: !!this.table, away: this.hold || g.phase === 'over', off: this.off(), coach: !this.hold && !this.table && !this.off(), asked: !!this.advice && !this.advice.symbol, thinking: this.asking });
    if (this.keys && document.activeElement === document.body) { // what you were on is gone: go to what comes next
      const to = $('result').querySelector('button') || document.querySelector('#actions .primary:not(:disabled)') || (moving && $('board').querySelector('.hit[role]'));
      if (to) to.focus({ preventScroll: true });
    }
  },

  // Both sides start 167 points from home; a hit can send you further back than that
  renderRace(you, them) {
    [you, them].forEach((n, i) => {
      const lane = $('race').children[i];
      lane.querySelector('i').style.setProperty('--at', Math.min(1, Math.max(0, 1 - n / 167)));
      lane.querySelector('b').textContent = n;
    });
    $('race').querySelector('.p1 .who').textContent = this.table ? this.them() : this.hold ? 'Your friend' : 'Computer';
    this.renderScore();
    $('lead').textContent = this.hold || this.game.phase === 'over' ? '' : you === them ? 'Level race' : you < them ? `You lead by ${them - you}` : `${this.them(true)} leads by ${you - them}`;
  },

  // In a match, how many points each side has
  renderScore() {
    const { match } = this.game, s = match && !this.hold && this.game.tally();
    $('race').classList.toggle('scored', Boolean(s));
    [this.me, 1 - this.me].forEach((who, i) => { const el = $('race').children[i].querySelector('.pts'); el.textContent = s ? `${s[who]} of ${match.to}` : ''; el.title = s ? 'Points in the match' : ''; });
  },

  // Who is on the other side
  them(first) { return this.table ? friends.name() : first ? 'The computer' : 'the computer'; },

  statusText(options) {
    const g = this.game;
    if (g.phase === 'over' || this.hold) return '';
    if (this.table && this.table.down) return 'Your connection dropped. Trying again…';
    if (this.table && this.table.left) return `${friends.name()} left the table.`;
    const waiting = g.phase === 'offer' ? this.mine() : !this.mine(); // for the other side
    if (this.table && !this.table.here(1 - this.table.me) && !this.opening && waiting) return `${friends.name()} is away. The game waits for them.`;
    if (this.rolling || (this.table && this.table.asking)) return 'Rolling…';
    if (this.opening) return this.table ? 'Either of you can roll to see who goes first.' : 'Roll to see who goes first.';
    if (g.phase === 'offer') return this.mine() ? `${this.them(true)} is deciding…` : `${this.them(true)} offers to double.`;
    if (!this.mine()) return g.phase === 'move' && !g.steps.length && !g.options().length ? `${this.them(true)} has no legal move.` : `${this.them(true)} is ${this.table && g.phase === 'roll' ? 'about to roll' : 'playing'}…`;
    if (g.phase === 'roll') return this.passed ? `${this.them(true)} could not move. Throw the dice.` : 'Your turn. Throw the dice.';
    if (g.canFinish()) return g.steps.length ? 'Finish your turn, or undo it.' : 'You have no legal move this time.';
    if (this.selected !== null) return 'Choose where it goes.';
    return this.game.start[25] && options.every(o => o.from === 25) ? 'Bring your checker in from the bar.' : 'Choose a checker to move.';
  },

  // Why a roll cannot be played, or not in full
  why() {
    const g = this.game;
    if (!this.ready() || g.phase !== 'move' || !g.dice) return '';
    const [a, b] = g.dice, most = Math.max(0, ...legalSequences(g.start, a, b).map(t => t.steps.length));
    if (!most) return g.start[25] ? 'Your checker on the bar has to come in first, and the points you rolled are held by two or more of theirs. Your turn passes.' : 'Everywhere your checkers could land with this roll is held by two or more of theirs, or needs all your checkers home first. Your turn passes.';
    if (most === 1 && a !== b && !g.steps.length) return `Only one of your dice can be played this time. ${g.options().every(o => o.die === Math.max(a, b)) ? 'If either would do, the rule is to play the higher one.' : 'Play that one.'}`;
    return '';
  },

  // With the coach off, only news of the game is left
  off() { return !this.table && !this.hold && $('help').value === 'off'; },
  renderCoach() {
    $('coach').hidden = this.off() && !(this.advice && this.advice.news);
    reactions.update(!this.table || this.hold ? null : { me: 0, others: [{ cid: friends.other().cid, seat: 1, name: friends.name() }], over: this.game.phase === 'over' });
    if (this.table || this.hold) { $('coach').innerHTML = friends.panel(); return; }
    if (this.off()) { $('coach').innerHTML = $('coach').hidden ? '' : `<h2>${this.advice.title}</h2><p>${this.advice.text}</p>`; return; }
    const g = this.game, done = g.phase === 'over', a = this.advice;
    const canAsk = this.ready() && !g.steps.length && g.options().length && !this.hint;
    const taking = g.phase === 'offer' && !this.mine() && !this.hold, askCube = (taking || this.canDouble()) && !(a && a.told);
    $('coach').innerHTML = `<h2>${a && a.symbol ? `<span class="verdict" aria-hidden="true">${a.symbol}</span>` : ''}${a ? a.title : done ? 'Good game' : 'Your coach'}</h2>
      <p>${a ? a.text : canAsk ? this.why() || 'Try to find a good move yourself first. If you get stuck, ask me for a hint.' : done ? 'The review shows which moves mattered most.' : this.canDouble() ? 'Before you roll, think about doubling. Are you clearly ahead, and could one good roll settle it? Once you have rolled, you can ask me for a hint.' : this.why() || 'Once you have rolled, you can ask me for a hint.'}</p>
      ${canAsk && !this.asking ? `<button type="button" class="lk-btn" data-do="ask">${this.nudged === g.record.length ? 'Show me' : 'Give me a hint'}</button>` : ''}
      ${askCube ? `<button type="button" class="lk-btn" data-do="askCube">${taking ? 'Should I take it?' : 'Should I double?'}</button>` : ''}`;
  },

  // The last moment of a game, before the result card
  finale(won) {
    const show = this.closing = ending.begin();
    if (!show) return;
    board.home($('board').firstElementChild, won, show);
    show.end(won ? 2100 : 1300, won ? 3200 : 1300);
    show.over.then(() => {
      if (this.closing !== show) return;
      this.closing = null;
      this.renderResult(); // not the board: the water may still be moving
      const b = $('result').querySelector('button');
      if (this.keys && b) b.focus({ preventScroll: true });
    });
  },

  renderResult() {
    const r = this.game.result;
    if (r && this.due) { this.due = false; this.finale(r.winner === this.me); }
    if (!r || this.closing) { $('result').innerHTML = ''; return; }
    const won = r.winner === this.me, them = this.them(), Them = this.them(true), how = ['', '', ' a gammon', ' a backgammon'][r.value];
    const why = r.passed ? (won ? `${Them} gave up rather than play for ${points(this.game.stake * 2)}.` : `You gave up rather than play for ${points(this.game.stake * 2)}.`)
      : r.value === 1 ? (won ? 'You took all your checkers off first.' : `${Them} took all their checkers off first.`)
      : r.value === 2 ? `${won ? Them : 'You'} had not taken any checkers off yet, so the win counts double.`
      : `${won ? Them : 'You'} had taken none off and still had one on the bar or in ${won ? 'your' : `${them}’s`} home, so the win counts triple.`;
    const cubed = this.game.cubed || this.game.match, s = this.table ? [this.me, 1 - this.me].map(i => this.table.t.score[i]) : this.score(), tally = cubed && !this.game.match ? ` So far: you ${s[0]}, ${them} ${s[1]}.` : '';
    const worth = cubed ? `${r.value > 1 ? ',' : ''} ${points(this.game.points())}` : '';
    const { match } = this.game, ended = this.game.matchWon(), m = match && this.game.tally(), stands = m && `${m[this.me]} to ${m[1 - this.me]}`;
    const title = ended ? `${won ? 'You win' : `${Them} wins`} the match, ${won ? stands : `${m[1 - this.me]} to ${m[this.me]}`}` : `${won ? `You win${how}` : `${Them} wins${how}`}${worth}`;
    const rest = !match ? '' : ended ? ` This game was worth ${points(this.game.points())}.` : ` ${this.scoreText(this.game, m)} The first to ${match.to} wins the match.`;
    const again = this.table ? friends.again() : { note: '', button: match && !ended ? '<button type="button" class="lk-btn primary" data-do="nextGame">Next game</button>' : '<button type="button" class="lk-btn primary" data-do="newGame">Play again</button>' };
    const html = `<div class="lk-paper" role="dialog" aria-label="Game over">${closing.draw('backgammon', won ? 'win' : 'lose')}<h2>${again.next ? again.next.title : title}</h2>${again.next ? again.next.text && `<p>${again.next.text}</p>` : `<p>${why}${tally}${rest}</p>`}${this.table ? lasting.score() : ''}${again.note}
      <div class="bg-buttons">${again.button}${again.next && again.next.buttons !== null ? '' : `<a class="lk-btn" href="review.html" ${this.table ? 'target="_blank"' : ''}>Review this game</a>`}</div></div>`;
    if (this.resultHtml !== html || !$('result').firstChild) $('result').innerHTML = this.resultHtml = html; // left alone while nothing changes
  },
};

ui.start();
