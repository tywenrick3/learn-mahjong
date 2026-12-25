// learn-board.js — the lesson steps on a real backgammon board

const $ = id => document.getElementById(id);
const stage = {
  step: null,
  say: null,
  game: null,      // a turn being tried
  selected: null,

  start() {
    lake.picker($('light'));
    $('scene').innerHTML = lake.scene('lake');
    const toBoard = e => { const r = $('over').getBoundingClientRect(), k = 1020 / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; };
    drag.mount($('board'), $('drag-layer'), toBoard, {
      targets: i => this.game ? this.game.options().filter(o => o.from === i).map(o => o.to) : [],
      position: () => this.game.board(0),
      drop: (i, to, at) => this.move(i, to, at),
    });
    $('board').addEventListener('click', e => this.tap(e.target.closest('.hit[role], .grab')));
    $('board').addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      this.tap(e.target.closest('.hit[role]'));
    });
    learn.start({
      key: 'ts-learn-backgammon', lessons: LESSONS, draw: (step, say) => this.show(step, say),
      ready: { title: 'You are ready to play', text: 'Your first game is against the computer, playing relaxed, with the coach beside you. Afterwards, the review shows which of your moves cost the most.', links: [['Play a game', './']] },
      further: { heading: 'After your first games', count: 'Later lesson', ready: { title: 'That is every lesson', text: 'Play a few games and look for one of these ideas in each. The review shows you the moves that mattered most.', links: [['Play a game', './'], ['Review a game', 'review.html']] } },
    });
  },

  show(step, say) {
    Object.assign(this, { step: step || {}, say, game: null, selected: null });
    if (this.step.move) {
      const g = this.game = new BackgammonGame();
      g.turn = 0;
      g.waitForRoll(this.step.position || START_POSITION);
      g.startMove(this.step.dice);
    }
    this.render();
  },

  render() {
    const s = this.step, g = this.game, position = g ? g.board(0) : s.position || START_POSITION;
    const all = !s.dice ? [] : s.dice[0] === s.dice[1] ? Array(4).fill(s.dice[0]) : s.dice, left = g ? g.diceLeft() : [...all];
    const options = g ? g.options() : [];
    const focus = document.activeElement && document.activeElement.closest('#board') ? document.activeElement.dataset.i : undefined;
    $('board').innerHTML = board.draw({
      position, off: s.tray ? [checkersOff(position), opponentOff(position)] : [0, 0],
      dice: all.map(n => { const k = left.indexOf(n); if (k >= 0) left.splice(k, 1); return { n, used: k < 0 }; }), diceMine: true,
      sources: [...new Set(options.map(o => o.from))], selected: this.selected,
      targets: options.filter(o => o.from === this.selected).map(o => o.to), hint: s.arrows, cube: s.cube || null,
    });
    if (s.tap) $('board').querySelectorAll('.hit').forEach(el => {
      if (el.dataset.i % 25) for (const [k, v] of [['role', 'button'], ['tabindex', 0], ['aria-label', `The ${el.dataset.i}-point`]]) el.setAttribute(k, v);
    });
    if (focus !== undefined) { const el = $('board').querySelector(`.hit[data-i="${focus}"][role]`); if (el) el.focus(); }
  },

  tap(el) {
    if (!el) return;
    const i = Number(el.dataset.i), s = this.step;
    if (s.tap) { sfx.play('lift'); if (s.tap.includes(i)) this.say.right(s.ok); else this.say.hint(s.no); return; }
    const options = this.game ? this.game.options() : [];
    if (this.selected !== null && this.selected !== i && options.some(o => o.from === this.selected && o.to === i)) { this.move(this.selected, i); return; }
    this.selected = this.selected === i || !options.some(o => o.from === i) ? null : i;
    if (this.selected !== null) sfx.play('lift');
    this.render();
  },

  move(from, to, at) {
    const g = this.game, before = g.board(0), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!g.play(from, to)) return;
    this.selected = null;
    this.render();
    const svg = $('board').firstElementChild, a = at || board.topOf(before, from), ms = at ? 110 : 320, hit = to && before[to] < 0;
    if (!calm) {
      if (to === 0) board.bearOff(svg, a, true, ms);
      else { if (hit) board.knock(svg, 0, to, ms * .7); board.slide(svg, to, a, ms); }
    }
    sfx.play(to === 0 ? 'off' : hit ? 'hit' : 'place', { after: calm ? 0 : ms / 1000 * .7 });
    if (!g.canFinish()) return;
    const m = this.step.move;
    if (m.goal(g.position, g.start)) this.say.right(m.ok); else this.say.wrong(m.no);
  },
};

stage.start();

lake.early(['engine/wildbg_wasm_bg.wasm?h=d12298b30f']);
