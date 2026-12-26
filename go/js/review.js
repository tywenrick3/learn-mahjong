// review.js — looks back at a finished game of Go: the ridge, each move on the
// board, and another try at the moves that cost the most. The sums are in analysis.js,
// the names of the moves in names.js.

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const SYMBOL = { mistake: '?', blunder: '??' }, SHINE = { brilliant: '!!', great: '!' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const safe = text => String(text).replace(/[<>&"]/g, '');
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const about = n => `about ${count(Math.max(1, Math.round(n)), 'point')}`;
const half = n => Number.isInteger(n) ? String(n) : n.toFixed(1);
const btn = (what, label, primary, off) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-do="${what}" ${off ? 'disabled' : ''}>${label}</button>`;
const buttons = (...list) => `<div class="dl-buttons">${list.join('')}</div>`;

const review = {
  games: [],
  item: null,       // the saved game, see analysis.js
  views: null,      // every position
  looks: [],        // KataGo's answers so far
  turns: [],        // the same as costs and grades
  names: [],        // what each move is called, or null, see names.js
  failed: false,
  at: null,         // the move on the board, or null for the summary
  shown: null,      // which of the two moves is played out on the board: 'mine' or 'best'
  seen: null,       // moves whose better move may be told
  stakes: {},       // what the coach needs to say why the better move is better, by move
  attempt: null,    // a costly move waits for another try: { held, p, busy, cost, look }
  spot: null,       // where the keyboard is
  touch: false,

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-go-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(s => s && s.result && analysis.replay(s)).reverse();
    $('games').innerHTML = card.games(this.games, s => s.result.winner === s.me ? 'won' : 'lost');
    $('games').addEventListener('change', () => this.open(this.games[$('games').value]));
    $('land').addEventListener('change', () => this.render());
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do], [data-tap]');
      if (!b || b.disabled) return;
      if (b.dataset.do) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn)); else this.tap(Number(b.dataset.tap));
    });
    document.addEventListener('keydown', e => {
      this.touch = false;
      if (e.target.closest('select') || e.altKey || e.metaKey || e.ctrlKey || e.target.closest('.go-points')) return;
      if (e.key === 'ArrowLeft') this.back(); else if (e.key === 'ArrowRight') this.next(); else return;
      e.preventDefault();
    });
    document.addEventListener('pointerdown', e => { this.touch = e.pointerType === 'touch'; }, true);
    draw.arrows(p => { this.spot = p; });
    ridge.follow($('graph'), () => this.views ? this.views.length - 1 : 0, i => this.show(i));
    new ResizeObserver(() => this.drawGraph()).observe($('graph'));
    const asked = new URLSearchParams(location.search), wanted = Number(asked.get('game')), item = this.games.find(s => s.when === wanted);
    this.open(item || this.games[0], item && asked.has('at') ? Number(asked.get('at')) : null); // back from a lesson
  },

  open(item, at = null) {
    Object.assign(this, { item, views: item ? analysis.replay(item) : null, looks: [], turns: [], names: [], stakes: {}, failed: false, at: null, shown: null, seen: new Set(), attempt: null });
    $('pick').hidden = !item;
    if (!item) {
      $('table').innerHTML = `<div class="go-room"><span></span><div class="go-board">${draw.board(Array(81).fill(0), 9)}</div><span></span></div>`;
      this.drawGraph();
      return;
    }
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', `?game=${item.when}`);
    if (at in item.moves) this.at = at;
    this.render();
    this.study();
  },

  them(first) { return safe(this.item.friend || (first ? 'The computer' : 'the computer')); },
  last() { return this.views[this.views.length - 1]; },
  mine(i) { return this.views[i].me === this.item.me; },

  count() {
    this.turns = analysis.turns(this.views, this.looks);
    for (let i = this.names.length; i < this.turns.length; i++) this.names.push(names.one(this.views, this.looks, this.turns, i));
  },
  // The answers kept from last time, if they are all there. Older ones did not check passing
  kept(item) { const l = (store.get('ts-go-reviews') || {})[item.when]; return Array.isArray(l) && l.length === item.moves.length + 1 && l.every(x => 'after' in x) ? l : null; },

  // Put every position to KataGo in turn, unless that was done before
  async study() {
    kata.failed = 0;
    const { item, views } = this, had = this.kept(item);
    this.failed = false;
    if (had) {
      this.looks = had;
      this.count();
      this.enter();
      return;
    }
    this.renderPanel();
    try {
      for (let i = this.looks.length; i < views.length; i++) {
        const v = views[i], look = analysis.pack(await (i < views.length - 1 ? kata.read(v) : kata.look(v.moves, v.size)));
        if (i < views.length - 1 && await names.hides(v, look, (...x) => kata.look(...x))) look.hidden = true;
        if (this.item !== item) return;
        this.looks.push(look);
        this.count();
        this.drawGraph();
        if (this.at === i - 1) this.enter(); else if (!this.attempt) this.renderPanel();
      }
      const all = { ...(store.get('ts-go-reviews') || {}), [item.when]: this.looks };
      store.set('ts-go-reviews', Object.fromEntries(this.games.filter(s => all[s.when]).slice(0, 10).map(s => [s.when, all[s.when]])));
      this.drawGraph();
      this.renderPanel();
    } catch (err) {
      if (this.item !== item) return;
      this.failed = true;
      this.renderPanel();
    }
  },

  // ---- moving through the game ----
  show(i, move) {
    if (!this.views || (i === this.at && !this.shown && !(this.attempt && this.attempt.p !== null))) return;
    this.at = i;
    this.enter(move);
  },
  // A costly move of your own shows the board as it was before it, ready for another try
  enter(move) {
    const t = this.turns[this.at];
    Object.assign(this, { shown: null, attempt: t && this.mine(this.at) && analysis.bad(t) ? { held: null, p: null } : null });
    this.render(move);
  },
  moments() { return analysis.summary(this.turns, this.item.me).worst; },
  next() { if (this.views && this.at !== this.views.length - 2) this.show(this.at === null ? 0 : this.at + 1, true); },
  back() { if (this.views && this.at) this.show(this.at - 1); },
  overview() { Object.assign(this, { at: null, shown: null, attempt: null }); this.render(); },
  open_turn(i) { this.show(i); this.toBoard(); },
  // On a phone the panel is below the board
  toBoard() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },
  showBetter() { this.seen.add(this.at); Object.assign(this, { shown: null, attempt: { held: null, p: null } }); this.render(); this.toBoard(); },
  // Play one of the two moves out on the board, or put it back
  play(which) {
    const on = this.shown !== which, v = this.views[this.at], p = which === 'mine' ? this.turns[this.at].p : this.turns[this.at].best;
    Object.assign(this, { shown: on ? which : null, attempt: { held: null, p: null } });
    if (on && p >= 0) this.sound(go.put(v.board, p, go.colourOf(v, v.me), v.size).took.length);
    this.render();
    this.toBoard();
  },
  playMine() { this.play('mine'); },
  playBest() { this.play('best'); },

  // ---- another try ----
  retry() { this.enter(); this.toBoard(); },
  trying() { return Boolean(this.attempt) && this.attempt.p === null && !this.shown; },
  tap(p) {
    const a = this.attempt, v = this.views[this.at];
    if (!this.trying() || v.board[p]) return;
    this.spot = p;
    if (v.shut.includes(p)) { a.held = null; a.note = `A stone cannot go at ${go.name(p, v.size)}.`; this.render(); return; }
    a.note = null;
    if (this.touch && a.held !== p) { a.held = p; this.render(); return; }
    this.place(p);
  },
  async place(p) {
    const a = this.attempt, i = this.at, v = this.views[i], t = this.turns[i], k = go.colourOf(v, v.me) === 1 ? 1 : -1;
    Object.assign(a, { p, busy: true });
    this.sound(go.put(v.board, p, go.colourOf(v, v.me), v.size).took.length);
    this.render();
    try {
      if (p === t.best) a.cost = 0;
      else if (p === t.p) { a.look = this.looks[i + 1]; a.cost = t.cost; } else {
        a.look = await kata.look([...v.moves, p], v.size);
        a.cost = Math.max(0, k * (this.looks[i].lead - a.look.lead));
      }
      a.grade = p === t.best ? 'best' : coach.grade(a.cost);
      if (!analysis.bad(a)) this.seen.add(i);
    } catch (err) { a.failed = true; }
    a.busy = false;
    if (this.attempt === a) { if (!a.failed && !analysis.bad(a)) sfx.play('turn'); this.render(); }
  },
  sound(took) { sfx.play(took ? 'hit' : 'place', { option: 'go' }); },

  // ---- drawing ----
  render(move) { this.drawGraph(); this.drawBoard(move); this.renderPanel(); },

  drawBoard(move) {
    const { item, at, attempt: a, shown } = this, t = this.turns[at], before = Boolean(a), tried = !a ? null : a.p !== null ? a.p : shown === 'best' ? t.best : shown ? t.p : null, now = at === null ? this.last() : this.views[before ? at : at + 1], { size } = now;
    const focused = document.activeElement && document.activeElement.closest('.go-points');
    let { board } = now, last = now.moves.length ? now.moves[now.moves.length - 1] : -1, gone = [], colour = before ? go.colourOf(now, now.me) : 1, look = this.looks[at === null ? this.views.length - 1 : before ? at : at + 1];
    if (tried !== null && tried >= 0) {
      const r = go.put(board, tried, colour, size);
      gone = r.took.map(p => [p, 3 - colour]);
      board = r.board;
      last = tried;
      look = a.p !== null ? a.look : shown === 'mine' ? this.looks[at + 1] : null;
    } else if (move && !a && last >= 0) {
      const was = this.views[at];
      gone = was.board.map((c, p) => [p, c]).filter(([p, c]) => c && !board[p]);
      this.sound(gone.length);
    }
    const ended = at === null && item.result.why === 'count', dead = ended ? item.dead || [] : [];
    const owner = ended ? go.count(board, dead, size).owner : $('land').checked && look ? look.own.map(o => o > .55 ? 1 : o < -.55 ? 2 : 0) : null;
    if (this.spot === null || this.spot >= board.length) this.spot = Math.floor(board.length / 2);
    const pic = draw.board(board, size, { last, fresh: Boolean(gone.length || (move && !a && last >= 0) || (tried !== null && tried >= 0)), gone, dead, owner, held: a ? a.held : null, heldColour: colour, told: a && tried === null && this.seen.has(at) ? [t.best] : [], played: a && tried === null ? t.p : -1 });
    const who = seat => {
      const c = go.colourOf(item, seat), n = now.took[seat], me = seat === item.me;
      return `<div class="go-who ${me ? 'me' : ''}"><strong><i class="go-disc c${c}"></i>${me ? 'You' : safe(item.friend || 'Computer')}</strong><span class="go-pile">${n ? `${Array(Math.min(n, 14)).fill(`<i class="go-disc c${3 - c}"></i>`).join('')}<small>${n} taken</small>` : ''}</span></div>`;
    };
    $('table').innerHTML = `<div class="go-room">${who(1 - item.me)}<div class="go-board ${this.trying() ? 'open' : ''} c${colour}" style="--n:${size}">${pic}${draw.points(board, size, { can: p => this.trying() && !board[p] && !now.shut.includes(p), dead, spot: this.spot })}</div>${who(item.me)}</div>`;
    if (focused) $('table').querySelector(`[data-tap="${this.spot}"]`).focus({ preventScroll: true });

    const total = this.views.length - 1, r = item.result, won = r.winner === item.me, p = at !== null && this.last().moves[at];
    $('status').textContent = a ? (a.p !== null ? this.verdict(a) : this.prompt(a) || `Move ${at + 1}: ${shown === 'best' ? (t.best < 0 ? 'the better choice was to pass' : `the better move was ${go.name(t.best, size)}`) : `you ${p < 0 ? 'passed' : `played ${go.name(p, size)}`}`}.${this.seen.has(at) || shown ? '' : ' Can you find a better one?'}`)
      : at === null ? `${won ? 'You' : this.them(true)} won ${r.why === 'resign' ? `after ${count(total, 'move')}, when ${won ? this.them() : 'you'} gave up` : `by ${half(r.by)} points, in ${count(total, 'move')}`}.`
      : `Move ${at + 1}: ${this.mine(at) ? 'you' : this.them()} ${p < 0 ? 'passed' : `played ${go.name(p, size)}`}.`;
    $('actions').innerHTML = card.steps(at, 'move', at, at !== total - 1);
  },
  prompt(a) { return a.note || (a.held !== null ? `Tap ${go.name(a.held, this.item.size)} again to place your stone.` : ''); },

  // Said beside the board too: on a phone the panel is out of sight below it
  verdict(a) { return a.failed ? '' : a.busy ? 'Checking your move…' : a.grade === 'best' ? 'You found it.' : !analysis.bad(a) ? 'That works too.' : a.p === this.turns[this.at].p ? 'That is the move you played.' : a.cost < this.turns[this.at].cost - 1 ? 'Better, but not there yet.' : 'Not that one.'; },

  // How far ahead the person was, in points
  lead(black) { return this.item.black === this.item.me ? black : -black; },
  standing(black) { const n = Math.round(this.lead(black)); return n ? `${n > 0 ? 'Ahead' : 'Behind'} by ${Math.abs(n)}` : 'Even'; },

  // The landscape above the board: the ridge is how many points the person leads by
  drawGraph() {
    if (!this.item) return ridge.empty($('graph'), 'isles', $('panel'));
    const leads = this.turns.map(t => this.lead(t.lead)), most = Math.max(10, ...leads.map(Math.abs)), height = n => .5 + n / most / 2;
    const { worst } = analysis.summary(this.turns, this.item.me), bad = this.turns.map((t, i) => i).filter(i => this.mine(i) && analysis.bad(this.turns[i]));
    ridge.draw($('graph'), { heights: leads.map(height), start: this.looks[0] ? height(this.lead(this.looks[0].lead)) : .5, total: this.views.length - 1, at: this.at,
      tags: [...bad.filter(i => worst.includes(i)).map(i => [i, SYMBOL[this.turns[i].grade]]), ...this.names.flatMap((n, i) => SHINE[n] && this.mine(i) && (n === 'brilliant' || $('graph').clientWidth > 600) ? [[i, SHINE[n]]] : [])], dots: bad.filter(i => !worst.includes(i)), text: i => `Move ${i + 1}, ${this.standing(this.turns[i].lead)}` });
  },

  renderPanel() {
    const waiting = !this.failed && this.turns.length < this.views.length - 1;
    $('panel').setAttribute('aria-busy', waiting); // one announcement, not one per move
    $('panel').innerHTML = this.failed && !this.turns[this.at] ? (kata.broken
      ? '<h2>The coach cannot start here</h2><p>This browser cannot run it. You can still step through the game.</p>'
      : `<h2>The coach has stopped</h2><p>You can still step through the game. Check your connection, then try again.</p>${buttons(btn('study', 'Try again', true))}`)
      : this.at === null ? this.summaryText() : this.turnText();
  },

  summaryText() {
    const n = this.views.length - 1;
    if (this.turns.length < n) return `<h2>Reading the game…</h2><p>${this.turns.length} of ${n} moves. The ridge above the board shows how many points you were ahead or behind, and it fills in as I go.</p>`;
    const { me } = this.item, { worst } = analysis.summary(this.turns, me), mark = i => gamecard.mark(this.names[i]), move = i => `Move ${i + 1}, ${this.turns[i].p < 0 ? 'a pass' : go.name(this.turns[i].p, this.item.size)}`;
    const row = i => ({ turn: i, mark: mark(i), text: move(i), cost: `Cost ${count(Math.round(this.turns[i].cost), 'point')}` });
    const right = names.proudest(this.names, this.views, this.looks, this.turns, me), hardest = [...worst].sort((a, b) => this.turns[b].cost - this.turns[a].cost)[0], all = who => gamecard.tally(this.names, i => this.turns[i].player === who), none = who => this.turns.filter((t, i) => t.player === who && !this.names[i]).length, one = card.lessonFor(worst.map(i => ({ title: this.lesson(i), cost: this.turns[i].cost })));
    return gamecard.summary({ facts: this.facts(), headline: analysis.headline(this.turns, this.item, this.them()), them: this.item.friend ? this.them() : 'Computer',
      right: right !== undefined && { turn: right, mark: mark(right), text: move(right), cost: gamecard.NAMES[this.names[right]] },
      hardest: hardest !== undefined && row(hardest), more: worst.filter(i => i !== hardest).map(row), also: one ? card.lesson('go', one.title, this.item.when, undefined, one.covers) : '', mine: all(me), theirs: all(1 - me), others: [none(me), none(1 - me)] });
  },

  // The lesson on a mistake of your own, if one fits
  lesson(i) { const t = this.turns[i]; return teach.lesson(this.views[i], t.p, t.best, this.looks[i], this.looks[i + 1]); },

  // What the card about the whole game says
  facts() {
    const { me, result, when, moves } = this.item;
    const before = this.games.filter(g => g.when < when).flatMap(g => { const looks = this.kept(g), views = looks && analysis.replay(g), a = looks && names.accuracy(views, analysis.turns(views, looks), g.me); return a ? [a] : []; }).slice(0, 10);
    return gamecard.facts({ game: 'Go', bird: names.bird(this.names, this.views, this.looks, this.turns, me, result), list: this.names.filter((n, i) => this.mine(i)), accuracy: names.accuracy(this.views, this.turns, me), before, won: result.winner === me, moves: moves.length, them: this.them(true) });
  },
  share() { gamecard.picture(this.facts()).catch(() => { $('status').textContent = 'The picture could not be made on this device.'; }); },

  turnText() {
    const i = this.at, t = this.turns[i], a = this.attempt, v = this.views[i], list = this.moments(), { n, prev, next } = card.around(list, i), waiting = this.turns.length < this.views.length - 1;
    const to = turn => turn === undefined ? null : { do: 'open_turn', turn }, top = title => card.top(title, `Move ${i + 1}${a && n && !waiting ? `, ${n} of ${list.length} to try` : ''}`, to(prev), to(next));
    if (!t) return `${top('Still reading')}<p>I have not reached this move yet.</p>`;
    const name = p => p < 0 ? 'Pass' : go.name(p, v.size), why = p => { const r = p < 0 ? '' : coach.reasons(v, coach.facts(v, p)); return r ? `${name(p)} ${r}.` : ''; };

    if (!a) {
      const mine = this.mine(i), passed = t.best >= 0 && t.grade === 'fine' ? `A move was still worth ${about(t.cost)}.` : 'There was nothing important left to gain.';
      const text = t.grade === 'missed' ? `It would have made the same choice, but the move lost ${about(t.cost)}.`
        : !mine ? (analysis.bad(t) ? `${this.them(true)} gave up ${about(t.cost)} here.` : t.p < 0 ? passed : t.grade === 'fine' ? 'This was close to the best move.' : `${this.them(true)} played this well.`)
        : t.p < 0 ? passed : why(t.p) || (t.grade === 'fine' ? `It was within ${count(Math.ceil(t.cost), 'point')} of the best move.` : 'Nothing else on the board was worth more.');
      const name = this.names[i], label = name ? `${gamecard.mark(name)}${gamecard.NAMES[name]}` : t.grade === 'missed' ? 'The coach missed this too' : t.p < 0 ? 'A pass' : 'Nothing left to gain';
      const who = mine ? 'You' : this.them(true), gave = name === 'brilliant' ? names.given(v, t.p) : 0;
      const said = name !== 'brilliant' ? `${name === 'great' ? 'This was the only good move. ' : ''}${text}` : `${gave ? `${who} let ${gave === 1 ? 'a stone' : `${coach.count(gave)}`} be taken on purpose, and it works.` : `${who} found the best move, and it was hard to see.`}${this.looks[i].hidden ? ' The coach missed it at first.' : ''} ${why(t.p)}`.trim();
      return `${top(label)}<p>${said}</p><dl class="rv-path"><dt>You before this move</dt><dd>${this.standing(t.before)}</dd><dt>You after it</dt><dd>${this.standing(t.lead)}</dd></dl>`;
    }

    const title = `${gamecard.mark(this.names[i])}${gamecard.NAMES[this.names[i]]}`;
    if (a.failed) return `${top(title)}<p>The coach has stopped. Something went wrong on this device.</p>${buttons(btn('retry', 'Try again', true))}`;
    const known = this.seen.has(i), wrong = a.p !== null && !a.busy && analysis.bad(a), key = `<i class="go-disc c${go.colourOf(v, v.me)}"></i>`;
    if (!waiting && t.best >= 0 && !(i in this.stakes)) {
      const { stakes } = this;
      stakes[i] = null; // until it is here, usually before anyone asks
      kata.stakes(v, this.looks[i]).then(more => { stakes[i] = more; if (more && this.stakes === stakes && this.at === i && this.seen.has(i)) this.renderPanel(); });
    }
    const best = known ? { do: 'playBest', name: name(t.best), what: 'Better move', stand: this.standing(t.before), key: '<i class="rv-dot"></i>', on: this.shown === 'best' } : { do: 'showBetter', name: 'Show me', what: 'A better move', ask: true };
    const two = card.two(wrong ? { do: 'retry', name: 'Try again', what: 'Put it back', ask: true } : { do: 'playMine', name: name(t.p), what: 'You played this', stand: this.standing(t.lead), key, on: this.shown === 'mine' }, best);
    // the coach's answer, told afterwards: name the move, and leave out the cost, which is already here
    const better = () => {
      const said = coach.hint(v, this.looks[i], 2, this.stakes[i]).text.replace(/ ?(That|Playing elsewhere) would cost you about .*$/, '').replace(/^It /, `${name(t.best)} `).replace(/^After this/, `After ${name(t.best)}`);
      return said.includes(name(t.best)) || t.best < 0 ? said : `${name(t.best)} was worth more. ${said}`.trim();
    };
    const wasted = t.p < 0 ? `Passing gave up ${about(t.cost)}.` : coach.trouble(v, t.p, this.looks[i], this.looks[i + 1]);
    const said = a.busy ? '' : wrong ? `${coach.trouble(v, a.p, this.looks[i], a.look)} It would cost ${about(a.cost)}.`
      : a.p !== null ? `${a.p === t.best ? better() : why(a.p)} ${a.grade === 'best' ? '' : a.cost < .8 ? 'It is as good as the best move.' : `It is within ${count(Math.ceil(a.cost), 'point')} of the best move.`}`
      : this.prompt(a) || `${wasted} ${known ? better() : 'Tap the board to try something better.'}`;
    const told = this.names[i] === 'blunder' ? gamecard.blunder(`${this.item.when}:${i}`) : '';
    // Not before you have tried or looked: its name could give the answer away
    const learn = (known || a.p !== null) && !a.busy && this.lesson(i);
    return `${top(title)}${two}${told}<p>${a.p !== null ? `<strong>${this.verdict(a)}</strong> ` : ''}${said}</p>${learn ? card.lesson('go', learn, this.item.when, i) : ''}`;
  },
};

review.start();
