// review.js — looks back at a finished game of chess: the ridge, each move on the board,
// and another try at the moves that cost the most. Practice walks through those moves from
// all your games. The sums are in analysis.js, the names of the moves in names.js.

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const SYMBOL = { mistake: '?', blunder: '??' }, SHINE = { brilliant: '!!', great: '!' };
const LOOK = { nodes: 110000, lines: 2 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const safe = text => String(text).replace(/[<>&"]/g, '');
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const day = when => new Date(when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const btn = (what, label, primary, off) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-do="${what}" ${off ? 'disabled' : ''}>${label}</button>`;
const buttons = (...list) => `<div class="dl-buttons">${list.join('')}</div>`;

const review = {
  games: [],
  item: null,       // the saved game, see analysis.js
  views: null,      // every position
  looks: [],        // the search's answers so far
  turns: [],        // the same as costs and grades
  names: [],        // what each move is called, or null, see names.js
  failed: false,
  at: null,         // the move on the board, or null for the summary
  shown: null,      // which of the two moves is played out on the board: 'mine' or 'best'
  seen: null,       // moves whose better move may be told
  attempt: null,    // a costly move waits for another try: { held, m, busy, cost, look }
  queue: null,      // while practicing: moves still to come, [{ item, i }]
  spot: 52,         // where the keyboard is

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-chess-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(s => analysis.replay(s)).reverse();
    $('games').innerHTML = card.games(this.games, s => s.result.winner === null ? 'drew' : s.result.winner === s.me ? 'won' : 'lost');
    $('games').addEventListener('change', () => { this.queue = null; this.wants = false; this.open(this.games[$('games').value]); });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do], [data-tap]');
      if (!b || b.disabled) return;
      if (b.dataset.do) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn)); else this.tap(Number(b.dataset.tap));
    });
    document.addEventListener('keydown', e => {
      if (e.target.closest('select') || e.altKey || e.metaKey || e.ctrlKey || e.target.closest('.ch-points')) return;
      if (e.key === 'ArrowLeft') this.back(); else if (e.key === 'ArrowRight') this.next(); else return;
      e.preventDefault();
    });
    draw.arrows(s => { this.spot = s; });
    carry({ ready: () => this.trying(), flip: () => this.flip(), lift: s => { this.attempt.held = s; this.drawBoard(false, false); }, drop: (a, z) => { if (this.to(a).includes(z)) this.place(a, z); else { if (a !== z) this.attempt.held = null; this.drawBoard(); } } });
    ridge.follow($('graph'), () => this.views ? this.views.length - 1 : 0, i => { this.queue = null; this.show(i); });
    new ResizeObserver(() => this.drawGraph()).observe($('graph'));
    const asked = new URLSearchParams(location.search), wanted = Number(asked.get('game'));
    if (asked.has('practice') && this.unsolved().length) this.practice();
    else {
      this.wants = asked.has('practice') && this.games.length > 0; // start practising once a game has been read
      this.open(this.games.find(s => s.when === wanted) || this.games[0]);
      if (this.wants && this.turns.length) { this.wants = false; $('panel').insertAdjacentHTML('afterbegin', '<p>There are no mistakes left to practice just now. New ones come from the games you review here.</p>'); }
    }
  },

  open(item, at = null) {
    Object.assign(this, { item, views: item ? analysis.replay(item) : null, looks: [], turns: [], names: [], failed: false, at, shown: null, seen: new Set(), attempt: null });
    $('pick').hidden = !item;
    if (!item) {
      $('table').innerHTML = `<div class="ch-room"><span></span><div class="ch-board">${draw.view(draw.plain(new board.Position().squares()))}</div><span></span></div>`;
      this.drawGraph();
      return;
    }
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', this.queue ? '?practice' : `?game=${item.when}`);
    const had = this.kept(item);
    if (had) { this.looks = had; this.count(); }
    this.enter();
    if (!had) this.study();
  },
  count() {
    this.turns = analysis.turns(this.views, this.looks);
    for (let i = this.names.length; i < this.turns.length; i++) this.names.push(names.one(this.views, this.looks, this.turns, i));
  },
  kept(item) { const l = (store.get('ts-chess-reviews') || {})[item.when]; return Array.isArray(l) && l.length === item.moves.length + 1 ? l : null; },

  them(first) { return safe(this.item.friend || (first ? 'The computer' : 'the computer')); },
  mine(i) { return this.views[i].me === this.item.me; },
  flip() { return this.item.me !== this.item.white; },

  // Look at every position in turn, and keep the answers with the game
  async study() {
    const { item, views } = this;
    this.failed = false;
    this.renderPanel();
    try {
      for (let i = this.looks.length; i < views.length; i++) {
        const look = await names.look(views[i], x => brain.look(x, x.options));
        if (this.item !== item) return;
        this.looks.push(look);
        this.count();
        this.drawGraph();
        if (this.at === i - 1) this.enter(); else if (!this.attempt) this.renderPanel();
      }
      const all = { ...(store.get('ts-chess-reviews') || {}), [item.when]: this.looks };
      store.set('ts-chess-reviews', Object.fromEntries(this.games.filter(s => all[s.when]).map(s => [s.when, all[s.when]])));
      if (this.wants) { this.wants = false; if (this.at === null && this.unsolved().length) return this.practice(); }
      this.drawGraph();
      this.renderPanel();
    } catch (err) {
      if (this.item !== item) return;
      this.failed = true;
      this.renderPanel();
    }
  },

  // ---- practice: your own costly moves, from every game that has been read ----
  unsolved() {
    const done = store.get('ts-chess-solved') || [];
    return this.games.flatMap(item => {
      const looks = this.kept(item);
      return looks ? analysis.summary(analysis.turns(analysis.replay(item), looks), item.me).worst.map(i => ({ item, i })) : [];
    }).filter(({ item, i }) => !done.includes(`${item.when}:${i}`));
  },
  practice() { this.queue = this.unsolved(); this.following(); },
  following() {
    const next = this.queue.shift();
    if (next) { this.open(next.item, next.i); return this.toBoard(); }
    this.queue = null;
    this.overview();
    $('panel').innerHTML = `<h2>That is all of them</h2><p>${this.unsolved().length ? 'The ones you did not solve will come round again.' : 'You have found a better move for every costly one. New ones come from the games you review.'}</p>${buttons(btn('overview', 'Summary'))}`;
  },
  stop() { this.queue = null; this.overview(); },
  solved() {
    const done = store.get('ts-chess-solved') || [], id = `${this.item.when}:${this.at}`;
    if (!done.includes(id)) store.set('ts-chess-solved', [...done, id].slice(-200));
  },

  // ---- moving through the game ----
  show(i, move) {
    if (!this.views || (i === this.at && !this.shown && !(this.attempt && this.attempt.m))) return;
    this.at = i;
    this.enter(move);
  },
  // A costly move of your own shows the board as it was before it, ready for another try
  enter(move) {
    const t = this.turns[this.at];
    Object.assign(this, { shown: null, attempt: t && this.mine(this.at) && analysis.bad(t) ? { held: null, m: null } : null });
    this.render(move);
  },
  moments() { return analysis.summary(this.turns, this.item.me).worst; },
  next() { if (this.views && this.at !== this.views.length - 2) this.show(this.at === null ? 0 : this.at + 1, true); },
  back() { if (this.views && this.at) this.show(this.at - 1); },
  overview() { Object.assign(this, { at: null, shown: null, attempt: null }); this.render(); },
  open_turn(i) { this.show(i); this.toBoard(); },
  // On a phone the panel is below the board
  toBoard() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },
  showBetter() { this.seen.add(this.at); Object.assign(this, { shown: null, attempt: { held: null, m: null } }); this.render(); this.toBoard(); },
  // Play one of the two moves out on the board, or put it back
  play(which) {
    const on = this.shown !== which, m = which === 'mine' ? this.turns[this.at].m : this.turns[this.at].best, z = board.at(m.slice(2));
    Object.assign(this, { shown: on ? which : null, attempt: { held: null, m: null } });
    if (on) this.sound(this.views[this.at].board[z]);
    this.render();
    this.toBoard();
  },
  playMine() { this.play('mine'); },
  playBest() { this.play('best'); },

  // ---- another try ----
  retry() { this.enter(); this.toBoard(); },
  trying() { return Boolean(this.attempt) && this.attempt.m === null && !this.shown; },
  to(s) { return [...new Set(this.views[this.at].can.filter(m => m.slice(0, 2) === board.square(s)).map(m => board.at(m.slice(2, 4))))]; },
  tap(s) {
    this.spot = s;
    if (!this.trying()) return;
    const a = this.attempt;
    if (a.held !== null && a.held !== s && this.to(a.held).includes(s)) return this.place(a.held, s);
    a.held = a.held === s || !this.to(s).length ? null : s;
    if (a.held !== null) sfx.play('lift', { option: 'chess', strength: .7 });
    this.drawBoard();
  },
  async place(from, to) {
    const a = this.attempt, i = this.at, v = this.views[i], t = this.turns[i], high = s => v.me === v.white ? coach.chance(s) : 1 - coach.chance(s), at = board.square(from) + board.square(to), m = v.can.includes(at) ? at : `${at}q`;
    Object.assign(a, { m, held: null, busy: true });
    this.sound(v.board[to]);
    this.render();
    try {
      if (m === t.best) a.cost = 0;
      else if (m === t.m) { a.look = this.looks[i + 1]; a.cost = t.cost; } else {
        a.look = await brain.look({ from: v.from, moves: [...v.moves, m] }, LOOK);
        a.cost = Math.max(0, high(this.looks[i].score) - high(a.look.score));
      }
      a.grade = m === t.best ? 'best' : coach.grade(a.cost, a.look ? coach.drop(this.looks[i].score, a.look.score, v.me === v.white ? 1 : -1) : 0, t.before);
      if (!analysis.bad(a)) { this.seen.add(i); this.solved(); }
    } catch (err) { a.failed = true; }
    a.busy = false;
    if (this.attempt === a) { if (!a.failed && !analysis.bad(a)) sfx.play('turn'); this.render(); }
  },
  sound(took) { sfx.play(took ? 'hit' : 'place', { option: took ? 'capture' : 'chess' }); },

  // ---- drawing ----
  render(move) { this.drawGraph(); this.drawBoard(move); this.renderPanel(); },

  drawBoard(move, slide = true) {
    const { item, at, attempt: a, shown, spot } = this, all = item.moves, t = this.turns[at], tried = a && (a.m || (shown === 'best' ? t.best : shown && t.m)), moves = at === null ? all : a ? [...all.slice(0, at), ...(tried ? [tried] : [])] : all.slice(0, at + 1), flip = this.flip();
    const { on, taken } = chess.pieces({ from: board.START, moves }), p = new board.Position();
    for (const m of moves) p.make(p.read(m));
    const last = moves[moves.length - 1], squares = p.squares(), k = p.check() ? board.narrow(p.kings[p.turn > 0 ? 0 : 1]) : -1, ends = m => [board.at(m), board.at(m.slice(2))], goes = a && a.held !== null && this.trying() ? this.to(a.held) : [];
    if (move) this.sound(taken.some(x => x.at === at));
    const pic = draw.view([...on], { flip, last: last ? ends(last) : [], held: a ? a.held : null, can: goes, check: k, played: a && !tried ? ends(t.m) : [], told: a && !tried && this.seen.has(at) ? ends(t.best) : [], fell: at === null && item.result.why === 'mate' ? k : -1 });
    const who = seat => {
      const c = seat === item.white ? 1 : -1, me = seat === item.me, got = taken.filter(x => x.piece * c < 0).sort((x, y) => Math.abs(x.piece) - Math.abs(y.piece));
      return `<div class="ch-who ${me ? 'me' : ''}"><strong>${draw.piece(6 * c)}${me ? 'You' : safe(item.friend || 'Computer')}</strong><span class="ch-taken" aria-hidden="true">${got.map((x, i) => `<i data-card="${x.id}" class="${i && Math.abs(got[i - 1].piece) !== Math.abs(x.piece) ? 'new' : ''}">${draw.piece(x.piece)}</i>`).join('')}</span></div>`;
    };
    draw.swap($('table'), `<div class="ch-room">${who(1 - item.me)}<div class="ch-board">${pic}${draw.points(squares, { flip, spot, mine: s => this.trying() && this.to(s).length > 0, can: s => goes.includes(s) })}</div>${who(item.me)}</div>`, slide);

    const total = all.length, { winner, why } = item.result, won = winner === item.me, turns = count(Math.ceil(total / 2), 'move');
    $('status').textContent = a ? (a.m ? this.verdict(a) : `${this.number(at)}: ${shown === 'best' ? `the better move was ${this.san(at, t.best)}` : `you played ${this.san(at)}`}.${this.seen.has(at) || shown ? '' : ' Can you find a better move?'}`)
      : at === null ? (winner === null ? `A draw after ${turns}.` : `${won ? 'You' : this.them(true)} won ${why === 'resign' ? `after ${turns}, when ${won ? this.them() : 'you'} gave up` : `by checkmate in ${turns}`}.`)
      : `${this.number(at)}: ${this.mine(at) ? 'you' : this.them()} played ${this.san(at)}.`;
    $('actions').innerHTML = this.queue ? btn('stop', 'Stop practicing') : card.steps(at, 'move', at, at !== total - 1);
    if (this.queue) document.body.classList.add('rv-moving');
  },
  // Said beside the board too: on a phone the panel is out of sight below it
  verdict(a) { return a.failed ? '' : a.busy ? 'Checking your move…' : a.grade === 'best' ? 'You found it.' : !analysis.bad(a) ? 'That works too.' : a.m === this.turns[this.at].m ? 'That is the move you played.' : a.cost < this.turns[this.at].cost * .6 ? 'Better, but not there yet.' : 'Not that one.'; },

  number: i => `Move ${Math.floor(i / 2) + 1}`,
  san(i, m = this.item.moves[i]) { const p = new board.Position(this.views[i].fen); return p.san(p.read(m)); },

  high(t) { return this.item.me === this.item.white ? t.white : 1 - t.white; },

  // The landscape above the board: the ridge is how good the person's chances were
  drawGraph() {
    if (!this.item) return ridge.empty($('graph'), 'keep', $('panel'));
    const { worst } = analysis.summary(this.turns, this.item.me), bad = this.turns.map((t, i) => i).filter(i => this.mine(i) && analysis.bad(this.turns[i]));
    ridge.draw($('graph'), { heights: this.turns.map(t => this.high(t)), total: this.views.length - 1, at: this.at,
      tags: [...bad.filter(i => worst.includes(i)).map(i => [i, SYMBOL[this.turns[i].grade]]), ...this.names.flatMap((n, i) => SHINE[n] && this.mine(i) && (n === 'brilliant' || $('graph').clientWidth > 600) ? [[i, SHINE[n]]] : [])], dots: bad.filter(i => !worst.includes(i)), text: i => `${this.number(i)}, ${analysis.standing(this.high(this.turns[i]))}` });
  },

  renderPanel() {
    const waiting = !this.failed && this.turns.length < this.views.length - 1;
    $('practice').hidden = Boolean(this.queue) || waiting || !this.unsolved().length;
    $('panel').setAttribute('aria-busy', waiting); // one announcement, not one per move
    $('panel').innerHTML = this.failed && !this.turns[this.at] ? `<h2>The coach has stopped</h2><p>You can still step through the game. Check your connection, then try again.</p>${buttons(btn('study', 'Try again', true))}`
      : this.at === null ? this.summaryText() : this.turnText();
  },

  summaryText() {
    const n = this.views.length - 1;
    if (this.turns.length < n) return `<h2>Reading the game…</h2><p>${this.turns.length} of ${n} turns. The ridge above the board shows how good your chances were, and it fills in as I go.</p>${this.wants ? '<p>Practice uses the mistakes from games I have read. It starts when I have finished this one.</p>' : ''}`;
    const { me, result } = this.item, { worst } = analysis.summary(this.turns, me), them = this.item.friend ? this.them() : 'Computer', move = i => `${this.number(i)}, ${this.san(i)}`, mark = i => gamecard.mark(this.names[i]);
    const row = i => { const t = this.turns[i], [a, z] = [t.before, t.after].map(analysis.standing); return { turn: i, mark: mark(i), text: move(i), cost: a === z ? analysis.left(t) : `${a} to ${z.toLowerCase()}` }; };
    const right = names.proudest(this.names, this.looks, this.turns, me), hardest = [...worst].sort((a, b) => this.turns[b].cost - this.turns[a].cost)[0], more = worst.filter(i => i !== hardest), all = who => names.tally(this.names, this.turns, who), none = who => this.turns.filter((t, i) => t.player === who && !this.names[i]).length;
    const facts = this.facts();
    return `${gamecard.card(facts)}<h2>${analysis.headline(this.turns, this.item, this.them())}</h2>${facts.bird ? '' : '<p>This game was too short to give you an accuracy or a bird.</p>'}
      ${right === undefined ? '' : `<h3>A move you got right</h3>${card.list([{ turn: right, mark: mark(right), text: move(right), cost: gamecard.NAMES[this.names[right]] }])}`}
      ${hardest === undefined ? '<p>You made no mistakes in this game.</p>' : `<h3>A move to try again</h3>${card.list([row(hardest)])}${buttons(btn('hardest', 'Try it again', true))}`}
      ${more.length ? `<details class="gc-more"><summary>${more.length} more to try</summary>${card.list(more.map(row))}</details>` : ''}
      ${gamecard.table(all(me), all(1 - me), them, [none(me), none(1 - me)])}`;
  },
  hardest() { const { worst } = analysis.summary(this.turns, this.item.me); this.open_turn(worst.sort((a, b) => this.turns[b].cost - this.turns[a].cost)[0]); },

  // What the card about the whole game says
  facts() {
    const { me, white, result, friend } = this.item, own = this.turns.map((t, i) => i).filter(i => this.mine(i)), all = names.tally(this.names, this.turns, me), won = result.winner === me, n = Math.ceil(this.item.moves.length / 2);
    const said = ['brilliant', 'great', 'mistake', 'blunder'].filter(x => all[x]).map(x => x === 'mistake' || x === 'blunder' ? count(all[x], x) : `${count(all[x], `${x} move`)}`), list = said.length < 2 ? said.join('') : `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}`;
    const line = them => `${list ? `${list[0].toUpperCase()}${list.slice(1)}. ` : ''}${result.winner === null ? `A draw after ${count(n, 'move')}` : `${won ? 'You' : them} won in ${count(n, 'move')}`}.`;
    const older = this.games.filter(g => g.when < this.item.when).flatMap(g => { const looks = this.kept(g), views = looks && analysis.replay(g), a = looks && names.accuracy(views, analysis.turns(views, looks), g.me); return a ? [a] : []; }).slice(0, 10);
    return { game: 'Chess', bird: names.bird(this.names, this.turns, me, result), list: own.map(i => this.names[i]), accuracy: names.accuracy(this.views, this.turns, me), before: older,
      line: line(this.them(true)), sent: line('The other player') }; // a picture that is sent does not name a friend
  },
  share() { gamecard.picture(this.facts()).catch(() => { $('status').textContent = 'The picture could not be made on this device.'; }); },

  turnText() {
    const i = this.at, t = this.turns[i], a = this.attempt, v = this.views[i], list = this.moments(), { n, prev, next } = card.around(list, i), waiting = this.turns.length < this.views.length - 1;
    const to = turn => turn === undefined ? null : { do: 'open_turn', turn };
    const top = title => this.queue ? card.top(title, `${day(this.item.when)}, ${this.number(i).toLowerCase()}`, null, { do: 'following', label: this.queue.length ? 'Next mistake' : 'Finish' }) : card.top(title, `${this.number(i)}${n && !waiting ? `, ${n} of ${list.length} to try` : ''}`, to(prev), to(next));
    if (!t) return `${top('Still reading')}<p>I have not reached this move yet.</p>`;
    const why = m => { const p = new board.Position(v.fen), r = coach.reasons(p, coach.facts(p, m)); return r ? `${this.san(i, m)} ${r}.` : ''; };

    if (!a) {
      const mine = this.mine(i), stand = c => analysis.standing(mine ? c : 1 - c), bad = analysis.bad(t);
      const text = t.grade === 'missed' ? 'It would have made the same choice, and only saw the trouble afterwards.'
        : !mine ? (bad ? `${this.them(true)} gave you a chance here.` : `${this.them(true)} played this well.`)
        : why(t.m) || (t.grade === 'fine' ? 'There was a better move.' : 'It kept your position in good order.');
      const name = this.names[i], label = name ? `${gamecard.mark(name)}${gamecard.NAMES[name]}` : v.can.length < 2 ? 'The only move there was' : 'The coach missed this too';
      const gave = name === 'brilliant' && (p => names.given(p, p.read(t.m)) >= 2)(new board.Position(v.fen)), who = mine ? 'You' : this.them(true);
      const said = name !== 'brilliant' ? `${name === 'great' ? 'This was the only good move. ' : ''}${text}` : `${gave ? `${who} let a piece be taken on purpose, and it works.` : `${who} found the best move, and it was hard to see.`}${this.looks[i].hidden ? ' The coach missed it at first.' : ''}`;
      return `${top(label)}<p>${said}</p><dl class="rv-path"><dt>You before this move</dt><dd>${stand(t.before)}</dd><dt>You after it</dt><dd>${stand(t.after)}</dd></dl>`;
    }

    const title = `${gamecard.mark(this.names[i])}${gamecard.NAMES[this.names[i]]}`;
    if (a.failed) return `${top(title)}<p>The coach has stopped. Something went wrong on this device.</p>${buttons(btn('retry', 'Try again', true))}`;
    const key = c => `<svg viewBox="0 0 18 10" class="${c}" aria-hidden="true"><path d="M0 3.6H11V.5L18 5L11 9.5V6.4H0Z"/></svg>`;
    const known = this.seen.has(i), wrong = a.m && !a.busy && analysis.bad(a);
    const best = known ? { do: 'playBest', name: this.san(i, t.best), what: 'Better move', stand: analysis.standing(t.before), key: key('told'), on: this.shown === 'best' } : { do: 'showBetter', name: 'Show me', what: 'A better move', ask: true };
    const two = card.two(wrong ? { do: 'retry', name: 'Try again', what: 'Put it back', ask: true } : { do: 'playMine', name: this.san(i), what: 'You played this', stand: analysis.left(t), key: key('mine'), on: this.shown === 'mine' }, best);
    const lead = this.verdict(a), h = known && coach.hint(v, this.looks[i], 2);
    const said = a.busy ? '' : wrong ? coach.trouble(v, a.m, this.looks[i], a.look)
      : a.m ? `${why(a.m)} ${a.grade === 'best' ? '' : a.cost < .04 ? 'It is as good as the best move.' : 'It is close to the best move.'}`
      : `${coach.trouble(v, t.m, this.looks[i], this.looks[i + 1])} ${known ? h.text.replace(/^It /, `${this.san(i, t.best)} `).replace(/^Your (\w+) has more to do there/, `${this.san(i, t.best)} gives your $1 more to do`) : 'Move a piece to try something better.'}`;
    // The first blunder anyone sees here comes with what the word means
    const id = `${this.item.when}:${i}`, first = this.names[i] === 'blunder' && (store.get('ts-chess-blunder') || id) === id;
    if (first) store.set('ts-chess-blunder', id);
    return `${top(title)}${two}${first ? '<p>A blunder is a move that gives away a lot at once.</p>' : ''}<p>${a.m ? `<strong>${lead}</strong> ` : ''}${said}</p>`;
  },
};

document.addEventListener('pointerdown', () => { sfx.wake().catch(() => {}); }, true);
review.start();
