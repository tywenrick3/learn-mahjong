// review.js — looks back at a finished game of chess: the ridge, each move on the board,
// and another try at the moves that cost the most. Practice walks through those moves from
// all your games. The sums are in analysis.js.

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const SYMBOL = { best: '✓', good: '✓', mistake: '?', blunder: '??' };
const LABEL = { best: 'The best move', good: 'A good move', fine: 'Close to the best', mistake: 'Something slipped', blunder: 'This one was costly', missed: 'The coach missed this too' };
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
  failed: false,
  at: null,         // the move on the board, or null for the summary
  better: false,    // the board shows the better move
  seen: null,       // moves whose better move may be told
  attempt: null,    // another go at a move: { held, m, busy, cost, look }
  queue: null,      // while practicing: moves still to come, [{ item, i }]
  spot: 52,         // where the keyboard is

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-chess-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(s => analysis.replay(s)).reverse();
    $('games').innerHTML = this.games.map((s, i) => `<option value="${i}">${day(s.when)}, ${s.result.winner === null ? 'drew with' : s.result.winner === s.me ? 'beat' : 'lost to'} ${safe(s.friend || 'the computer')}</option>`).join('');
    $('games').addEventListener('change', () => { this.queue = null; this.wants = false; this.open(this.games[$('games').value]); });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do], [data-tap]');
      if (!b || b.disabled) return;
      if (b.dataset.do) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn)); else this.tap(Number(b.dataset.tap));
    });
    document.addEventListener('keydown', e => {
      if (e.target.closest('select') || e.altKey || e.metaKey || e.ctrlKey || this.attempt) return;
      if (e.key === 'ArrowLeft') this.back(); else if (e.key === 'ArrowRight') this.next(); else return;
      e.preventDefault();
    });
    draw.arrows(s => { this.spot = s; });
    carry({ ready: () => this.trying(), flip: () => this.flip(), lift: s => { this.attempt.held = s; this.drawBoard(false, false); }, drop: (a, z) => { if (this.to(a).includes(z)) this.place(a, z); else { if (a !== z) this.attempt.held = null; this.drawBoard(); } } });
    ridge.follow($('graph'), () => this.views ? this.views.length - 1 : 0, i => { this.queue = null; this.show(i); });
    new ResizeObserver(() => this.drawGraph()).observe($('graph'));
    const asked = new URLSearchParams(location.search), wanted = Number(asked.get('game'));
    if (asked.has('practice') && this.moments().length) this.practice();
    else {
      this.wants = asked.has('practice') && this.games.length > 0; // start practising once a game has been read
      this.open(this.games.find(s => s.when === wanted) || this.games[0]);
      if (this.wants && this.turns.length) { this.wants = false; $('panel').insertAdjacentHTML('afterbegin', '<p>There are no mistakes left to practise just now. New ones come from the games you review here.</p>'); }
    }
  },

  open(item, at = null) {
    Object.assign(this, { item, views: item ? analysis.replay(item) : null, looks: [], turns: [], failed: false, at, better: false, seen: new Set(), attempt: at === null ? null : { held: null, m: null } });
    $('pick').hidden = !item;
    if (!item) {
      $('table').innerHTML = `<div class="ch-room"><span></span><div class="ch-board">${draw.view(draw.plain(new board.Position().squares()))}</div><span></span></div>`;
      this.drawGraph();
      return;
    }
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', this.queue ? '?practice' : `?game=${item.when}`);
    const had = this.kept(item);
    if (had) { this.looks = had; this.turns = analysis.turns(this.views, had); }
    this.render();
    if (!had) this.study();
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
        const look = analysis.pack(await brain.look(views[i], LOOK));
        if (this.item !== item) return;
        this.looks.push(look);
        this.turns = analysis.turns(views, this.looks);
        this.drawGraph();
        if (!this.attempt && (this.at === null || this.at === i - 1)) this.renderPanel();
      }
      const all = { ...(store.get('ts-chess-reviews') || {}), [item.when]: this.looks };
      store.set('ts-chess-reviews', Object.fromEntries(this.games.filter(s => all[s.when]).map(s => [s.when, all[s.when]])));
      if (this.wants) { this.wants = false; if (this.at === null && this.moments().length) return this.practice(); }
      this.drawGraph();
      this.renderPanel();
    } catch (err) {
      if (this.item !== item) return;
      this.failed = true;
      this.renderPanel();
    }
  },

  // ---- practice: your own costly moves, from every game that has been read ----
  moments() {
    const done = store.get('ts-chess-solved') || [];
    return this.games.flatMap(item => {
      const looks = this.kept(item);
      return looks ? analysis.summary(analysis.turns(analysis.replay(item), looks), item.me).worst.map(i => ({ item, i })) : [];
    }).filter(({ item, i }) => !done.includes(`${item.when}:${i}`));
  },
  practice() { this.queue = this.moments(); this.following(); },
  following() {
    const next = this.queue.shift();
    if (next) { this.open(next.item, next.i); return this.toBoard(); }
    this.queue = null;
    this.overview();
    $('panel').innerHTML = `<h2>That is all of them</h2><p>${this.moments().length ? 'The ones you did not solve will come round again.' : 'You have found a better move for every costly one. New ones come from the games you review.'}</p>${buttons(btn('overview', 'Summary'))}`;
  },
  stop() { this.queue = null; this.overview(); },
  solved() {
    const done = store.get('ts-chess-solved') || [], id = `${this.item.when}:${this.at}`;
    if (!done.includes(id)) store.set('ts-chess-solved', [...done, id].slice(-200));
  },

  // ---- moving through the game ----
  show(i, move) {
    if (!this.views || (i === this.at && !this.attempt && !this.better)) return;
    Object.assign(this, { at: i, better: false, attempt: null });
    this.render(move);
  },
  next() { if (this.views && this.at !== this.views.length - 2) this.show(this.at === null ? 0 : this.at + 1, true); },
  back() { if (this.views && this.at) this.show(this.at - 1); },
  overview() { Object.assign(this, { at: null, better: false, attempt: null }); this.render(); },
  open_turn(i) { this.show(i); this.toBoard(); },
  // On a phone the panel is below the board
  toBoard() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },
  showBetter() { this.seen.add(this.at); Object.assign(this, { better: true, attempt: null }); this.render(); this.toBoard(); },
  showPlayed() { Object.assign(this, { better: false, attempt: null }); this.render(); this.toBoard(); },

  // ---- another try ----
  retry() { Object.assign(this, { better: false, attempt: { held: null, m: null } }); this.render(); this.toBoard(); },
  trying() { return Boolean(this.attempt) && this.attempt.m === null; },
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
    const { item, at, attempt: a, spot } = this, all = item.moves, before = a || this.better, moves = at === null ? all : before ? [...all.slice(0, at), ...(a && a.m ? [a.m] : [])] : all.slice(0, at + 1), flip = this.flip();
    const { on, taken } = chess.pieces({ from: board.START, moves }), p = new board.Position();
    for (const m of moves) p.make(p.read(m));
    const last = moves[moves.length - 1], squares = p.squares(), k = p.check() ? board.narrow(p.kings[p.turn > 0 ? 0 : 1]) : -1, best = this.better ? this.turns[at].best : '', goes = a && a.held !== null && this.trying() ? this.to(a.held) : [];
    if (move) this.sound(taken.some(x => x.at === at));
    const pic = draw.view([...on], { flip, last: last ? [board.at(last), board.at(last.slice(2))] : [], held: a ? a.held : null, can: goes, check: k, told: best ? [board.at(best), board.at(best.slice(2))] : [], fell: at === null && item.result.why === 'mate' ? k : -1 });
    const who = seat => {
      const c = seat === item.white ? 1 : -1, me = seat === item.me, got = taken.filter(x => x.piece * c < 0).sort((x, y) => Math.abs(x.piece) - Math.abs(y.piece));
      return `<div class="ch-who ${me ? 'me' : ''}"><strong>${draw.piece(6 * c)}${me ? 'You' : safe(item.friend || 'Computer')}</strong><span class="ch-taken" aria-hidden="true">${got.map((x, i) => `<i data-card="${x.id}" class="${i && Math.abs(got[i - 1].piece) !== Math.abs(x.piece) ? 'new' : ''}">${draw.piece(x.piece)}</i>`).join('')}</span></div>`;
    };
    draw.swap($('table'), `<div class="ch-room">${who(1 - item.me)}<div class="ch-board">${pic}${draw.points(squares, { flip, spot, mine: s => this.trying() && this.to(s).length > 0, can: s => goes.includes(s) })}</div>${who(item.me)}</div>`, slide);

    const total = all.length, { winner, why } = item.result, won = winner === item.me, turns = count(Math.ceil(total / 2), 'move');
    $('status').textContent = a ? (this.trying() ? 'Find a better move.' : this.verdict(a))
      : at === null ? (winner === null ? `A draw after ${turns}.` : `${won ? 'You' : this.them(true)} won ${why === 'resign' ? `after ${turns}, when ${won ? this.them() : 'you'} gave up` : `by checkmate in ${turns}`}.`)
      : this.better ? `The better move was ${this.san(at, best)}.`
      : `${this.number(at)}: ${this.mine(at) ? 'you' : this.them()} played ${this.san(at)}.`;
    $('actions').innerHTML = a ? '' : at === null ? btn('next', 'Step through', true) : btn('back', 'Previous', false, !at) + btn('next', 'Next', true, at === total - 1);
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
      tags: bad.filter(i => worst.includes(i)).map(i => [i, SYMBOL[this.turns[i].grade]]), dots: bad.filter(i => !worst.includes(i)), text: i => `${this.number(i)}, ${analysis.standing(this.high(this.turns[i]))}` });
  },

  renderPanel() {
    const waiting = !this.failed && this.turns.length < this.views.length - 1;
    $('practice').hidden = Boolean(this.queue) || waiting || !this.moments().length;
    $('panel').setAttribute('aria-busy', waiting); // one announcement, not one per move
    $('panel').innerHTML = this.failed && !this.turns[this.at] ? `<h2>The coach has stopped</h2><p>You can still step through the game. Check your connection, then try again.</p>${buttons(btn('study', 'Try again', true))}`
      : this.at === null ? this.summaryText() : this.turnText();
  },

  summaryText() {
    const n = this.views.length - 1;
    if (this.turns.length < n) return `<h2>Reading the game…</h2><p>${this.turns.length} of ${n} turns. The ridge above the board shows how good your chances were, and it fills in as I go.</p>${this.wants ? '<p>Practice uses the mistakes from games I have read. It starts when I have finished this one.</p>' : ''}`;
    const s = analysis.summary(this.turns, this.item.me), Them = this.them(true);
    const tally = (who, x) => `${who} ${x.slips ? `made ${count(x.slips, 'mistake')}${x.costly ? `, ${x.costly === x.slips ? (x.slips === 1 ? 'and it was costly' : 'all of them costly') : `${x.costly} of them costly`}` : ''}` : 'made no real mistakes'}.`;
    return `<h2>${analysis.headline(this.turns, this.item, this.them())}</h2>
      <p>${tally('You', s.mine)} ${tally(Them, s.theirs)}</p>
      ${s.worst.length ? `<h3>${s.worst.length === 1 ? 'The move that cost you most' : 'The moves that cost you most'}</h3><ul class="rv-worst">${s.worst.map(i => {
        const t = this.turns[i], [a, z] = [t.before, t.after].map(analysis.standing);
        return `<li><button type="button" data-do="open_turn" data-turn="${i}"><span class="rv-verdict" aria-hidden="true">${SYMBOL[t.grade]}</span>${this.number(i)}, ${this.san(i)}<span class="cost">${a === z ? `Still ${z.toLowerCase()}` : `${a} to ${z.toLowerCase()}`}</span></button></li>`;
      }).join('')}</ul>` : '<p><strong>You made no mistakes worth going back to.</strong></p>'}`;
  },

  turnText() {
    const i = this.at, t = this.turns[i], a = this.attempt, v = this.views[i], home = this.queue ? btn('following', this.queue.length ? 'Next one' : 'Finish') : btn('overview', 'Summary');
    if (!t) return `<h2>${this.number(i)}</h2><p>Still reading this move.</p>${buttons(home)}`;
    const title = (grade, text) => `<h2>${SYMBOL[grade] ? `<span class="rv-verdict" aria-hidden="true">${SYMBOL[grade]}</span>` : ''}${text}</h2>`;
    const why = m => { const p = new board.Position(v.fen), r = coach.reasons(p, coach.facts(p, m)); return r ? `${this.san(i, m)} ${r}.` : ''; };

    if (a) {
      const from = this.queue ? `This is from your game on ${day(this.item.when)}. You played ${this.san(i)}.` : 'The board is back to before your move.';
      if (a.failed) return `<h2>The coach has stopped</h2><p>Something went wrong on this device.</p>${buttons(btn('retry', 'Try again', true), home)}`;
      if (a.m === null) return `<h2>${this.queue ? 'One of your own games' : 'Another try'}</h2><p>${from} What would you play now?</p>${buttons(btn('showBetter', 'Show me'), this.queue ? btn('stop', 'Stop') : btn('showPlayed', 'Stop'))}`;
      if (a.busy) return '<h2>Another try</h2><p>Checking your move…</p>';
      if (!analysis.bad(a)) return `${title(a.grade === 'fine' ? 'good' : a.grade, a.grade === 'best' ? 'You found it' : 'That works too')}<p>${why(a.m)} ${a.grade === 'best' ? '' : a.cost < .04 ? 'It is as good as the best move.' : 'It is close to the best move.'}</p>${buttons(home, btn('showPlayed', 'See what you played'))}`;
      return `${title(a.grade, a.m === t.m ? 'That is the move you played' : a.cost < t.cost * .6 ? 'Better, but not there yet' : 'Not that one')}<p>${coach.trouble(v, a.m, this.looks[i], a.look)}</p>${buttons(btn('retry', 'Try again', true), btn('showBetter', 'Show me'), home)}`;
    }

    const mine = this.mine(i), bad = analysis.bad(t), stand = c => analysis.standing(mine ? c : 1 - c);
    const path = `<dl class="rv-path"><dt>You before this move</dt><dd>${stand(t.before)}</dd><dt>You after it</dt><dd>${stand(t.after)}</dd></dl>`;
    if (t.grade === 'missed') return `${title(t.grade, LABEL.missed)}<p>It would have made the same choice, and only saw the trouble afterwards.</p>${path}${buttons(home)}`;
    if (!mine) return `${title(t.grade, LABEL[t.grade])}<p>${bad ? `${this.them(true)} gave you a chance here.` : `${this.them(true)} played this well.`}</p>${path}${buttons(home)}`;
    if (!bad) return `${title(t.grade, LABEL[t.grade])}<p>${why(t.m) || (t.grade === 'fine' ? 'There was a slightly better move.' : 'It kept your position in good order.')}</p>${path}${buttons(home)}`;
    if (this.better) { const h = coach.hint(v, this.looks[i], 2); return `<h2>${h.title}</h2><p>${h.text}</p><dl class="rv-path"><dt>Your move</dt><dd>${stand(t.after)}</dd><dt>The better one</dt><dd>${stand(t.before)}</dd></dl>${buttons(btn('showPlayed', 'See what you played'), btn('retry', 'Try it yourself'), home)}`; }
    return `${title(t.grade, LABEL[t.grade])}<p>${coach.trouble(v, t.m, this.looks[i], this.looks[i + 1])}${this.seen.has(i) ? '' : ' Can you find a better move?'}</p>${path}${buttons(btn('retry', 'Try it again', true), btn('showBetter', this.seen.has(i) ? 'See the better move' : 'Show me'), home)}`;
  },
};

document.addEventListener('pointerdown', () => { sfx.wake().catch(() => {}); }, true);
review.start();
