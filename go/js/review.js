// review.js — looks back at a finished game of Go: the ridge, each move on the
// board, and another try at the moves that cost the most. The sums are in analysis.js.

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const SYMBOL = { best: '✓', good: '✓', mistake: '?', blunder: '??' };
const LABEL = { best: 'The best move', good: 'A good move', fine: 'Close to the best', mistake: 'That gave something away', blunder: 'That was costly', missed: 'The coach missed this too' };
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
  failed: false,
  at: null,         // the move on the board, or null for the summary
  better: false,    // the board shows the better move
  seen: null,       // moves whose better move may be told
  attempt: null,    // another go at a move: { held, p, busy, cost, look }
  spot: null,       // where the keyboard is
  touch: false,

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-go-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(s => s && s.result && analysis.replay(s)).reverse();
    $('games').innerHTML = this.games.map((s, i) => `<option value="${i}">${new Date(s.when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${s.result.winner === s.me ? 'beat' : 'lost to'} ${safe(s.friend || 'the computer')}</option>`).join('');
    $('games').addEventListener('change', () => this.open(this.games[$('games').value]));
    $('land').addEventListener('change', () => this.render());
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do], [data-tap]');
      if (!b || b.disabled) return;
      if (b.dataset.do) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn)); else this.tap(Number(b.dataset.tap));
    });
    document.addEventListener('keydown', e => {
      this.touch = false;
      if (e.target.closest('select') || e.altKey || e.metaKey || e.ctrlKey || this.attempt) return;
      if (e.key === 'ArrowLeft') this.back(); else if (e.key === 'ArrowRight') this.next(); else return;
      e.preventDefault();
    });
    document.addEventListener('pointerdown', e => { this.touch = e.pointerType === 'touch'; }, true);
    draw.arrows(p => { this.spot = p; });
    ridge.follow($('graph'), () => this.views ? this.views.length - 1 : 0, i => this.show(i));
    new ResizeObserver(() => this.drawGraph()).observe($('graph'));
    const wanted = Number(new URLSearchParams(location.search).get('game'));
    this.open(this.games.find(s => s.when === wanted) || this.games[0]);
  },

  open(item) {
    Object.assign(this, { item, views: item ? analysis.replay(item) : null, looks: [], turns: [], failed: false, at: null, better: false, seen: new Set(), attempt: null });
    $('pick').hidden = !item;
    if (!item) {
      $('table').innerHTML = `<div class="go-room"><span></span><div class="go-board">${draw.board(Array(81).fill(0), 9)}</div><span></span></div>`;
      this.drawGraph();
      return;
    }
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', `?game=${item.when}`);
    this.render();
    this.study();
  },

  them(first) { return safe(this.item.friend || (first ? 'The computer' : 'the computer')); },
  last() { return this.views[this.views.length - 1]; },
  mine(i) { return this.views[i].me === this.item.me; },

  // Put every position to KataGo in turn, or take the answers kept from last time
  async study() {
    kata.failed = 0;
    const { item, views } = this, kept = store.get('ts-go-reviews') || {}, had = kept[item.when];
    this.failed = false;
    if (Array.isArray(had) && had.length === views.length && had.every(l => 'after' in l)) { // older ones did not check passing
      this.looks = had;
      this.turns = analysis.turns(views, had);
      this.render();
      return;
    }
    this.renderPanel();
    try {
      for (let i = this.looks.length; i < views.length; i++) {
        const look = analysis.pack(await (i < views.length - 1 ? kata.read(views[i]) : kata.look(views[i].moves, views[i].size)));
        if (this.item !== item) return;
        this.looks.push(look);
        this.turns = analysis.turns(views, this.looks);
        this.drawGraph();
        if (!this.attempt && (this.at === null || this.at === i - 1)) this.renderPanel();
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
  retry() { Object.assign(this, { better: false, attempt: { held: null, p: null } }); this.render(); this.toBoard(); },
  trying() { return this.attempt && this.attempt.p === null; },
  tap(p) {
    const a = this.attempt, v = this.views[this.at];
    if (!this.trying() || v.board[p]) return;
    this.spot = p;
    if (v.shut.includes(p)) { a.held = null; a.note = `A stone cannot go at ${go.name(p, v.size)}.`; this.render(); return; }
    a.note = null;
    if (this.touch && a.held !== p) { a.held = p; this.render(); return; }
    this.place(p);
  },
  placeHeld() { if (this.trying() && this.attempt.held !== null) this.place(this.attempt.held); },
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
    const { item, at, attempt: a } = this, before = a || this.better, now = at === null ? this.last() : this.views[before ? at : at + 1], { size } = now;
    const focused = document.activeElement && document.activeElement.closest('.go-points');
    let { board } = now, last = now.moves.length ? now.moves[now.moves.length - 1] : -1, gone = [], colour = before ? go.colourOf(now, now.me) : 1, look = this.looks[at === null ? this.views.length - 1 : before ? at : at + 1];
    if (a && a.p !== null) {
      const r = go.put(board, a.p, colour, size);
      gone = r.took.map(p => [p, 3 - colour]);
      board = r.board;
      last = a.p;
      look = a.look;
    } else if (move && last >= 0) {
      const was = this.views[at];
      gone = was.board.map((c, p) => [p, c]).filter(([p, c]) => c && !board[p]);
      this.sound(gone.length);
    }
    const ended = at === null && item.result.why === 'count', dead = ended ? item.dead || [] : [];
    const owner = ended ? go.count(board, dead, size).owner : $('land').checked && look ? look.own.map(o => o > .55 ? 1 : o < -.55 ? 2 : 0) : null;
    const best = this.better ? this.turns[at].best : -1;
    if (this.spot === null || this.spot >= board.length) this.spot = Math.floor(board.length / 2);
    const pic = draw.board(board, size, { last, fresh: Boolean(gone.length || (move && last >= 0) || (a && a.p !== null)), gone, dead, owner, held: a ? a.held : null, heldColour: colour, told: best >= 0 ? [best] : [] });
    const who = seat => {
      const c = go.colourOf(item, seat), n = now.took[seat], me = seat === item.me;
      return `<div class="go-who ${me ? 'me' : ''}"><strong><i class="go-disc c${c}"></i>${me ? 'You' : safe(item.friend || 'Computer')}</strong><span class="go-pile">${n ? `${Array(Math.min(n, 14)).fill(`<i class="go-disc c${3 - c}"></i>`).join('')}<small>${n} taken</small>` : ''}</span></div>`;
    };
    $('table').innerHTML = `<div class="go-room">${who(1 - item.me)}<div class="go-board ${this.trying() ? 'open' : ''} c${colour}" style="--n:${size}">${pic}${draw.points(board, size, { can: p => this.trying() && !board[p] && !now.shut.includes(p), dead, spot: this.spot })}</div>${who(item.me)}</div>`;
    if (focused) $('table').querySelector(`[data-tap="${this.spot}"]`).focus({ preventScroll: true });

    const total = this.views.length - 1, r = item.result, won = r.winner === item.me, p = at !== null && this.last().moves[at];
    $('status').textContent = a ? (!this.trying() ? this.verdict(a) : a.note || (a.held !== null ? `Tap ${go.name(a.held, size)} again to place your stone.` : 'Find a better place for this stone.'))
      : at === null ? `${won ? 'You' : this.them(true)} won ${r.why === 'resign' ? `after ${count(total, 'move')}, when ${won ? this.them() : 'you'} gave up` : `by ${half(r.by)} points, in ${count(total, 'move')}`}.`
      : this.better ? (best < 0 ? 'The better choice was to pass.' : `The better move was ${go.name(best, size)}.`)
      : `Move ${at + 1}: ${this.mine(at) ? 'you' : this.them()} ${p < 0 ? 'passed' : `played ${go.name(p, size)}`}.`;
    $('actions').innerHTML = a ? (a.held !== null && this.trying() ? btn('placeHeld', 'Place it', true) : '')
      : at === null ? btn('next', 'Step through', true)
      : btn('back', 'Previous', false, !at) + btn('next', 'Next', true, at === total - 1);
  },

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
      tags: bad.filter(i => worst.includes(i)).map(i => [i, SYMBOL[this.turns[i].grade]]), dots: bad.filter(i => !worst.includes(i)), text: i => `Move ${i + 1}, ${this.standing(this.turns[i].lead)}` });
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
    const s = analysis.summary(this.turns, this.item.me), them = this.them(), Them = this.them(true);
    const tally = (who, x) => `${who} ${x.slips ? `made ${count(x.slips, 'mistake')}${x.costly ? `, ${x.costly === x.slips ? (x.slips === 1 ? 'and it was costly' : 'all of them costly') : `${x.costly} of them costly`}` : ''}` : 'made no real mistakes'}.`;
    return `<h2>${analysis.headline(this.turns, this.item, them)}</h2>
      <p>${tally('You', s.mine)} ${tally(Them, s.theirs)}</p>
      <dl class="rv-path"><dt>Points your mistakes gave away</dt><dd>${s.mine.points}</dd><dt>Points ${this.item.friend ? `${them} gave away` : 'the computer gave away'}</dt><dd>${s.theirs.points}</dd></dl>
      ${s.worst.length ? `<h3>${s.worst.length === 1 ? 'The move that cost you most' : 'The moves that cost you most'}</h3><ul class="rv-worst">${s.worst.map(i => {
        const t = this.turns[i];
        return `<li><button type="button" data-do="open_turn" data-turn="${i}"><span class="rv-verdict" aria-hidden="true">${SYMBOL[t.grade]}</span>Move ${i + 1}, ${t.p < 0 ? 'you passed' : `you played ${go.name(t.p, this.item.size)}`}<span class="cost">${Math.round(t.cost)}</span></button></li>`;
      }).join('')}</ul>` : '<p><strong>You made no mistakes worth going back to.</strong></p>'}`;
  },

  turnText() {
    const i = this.at, t = this.turns[i], a = this.attempt, v = this.views[i], home = btn('overview', 'Summary');
    if (!t) return `<h2>Move ${i + 1}</h2><p>Still reading this move.</p>${buttons(home)}`;
    const title = (grade, text) => `<h2>${SYMBOL[grade] ? `<span class="rv-verdict" aria-hidden="true">${SYMBOL[grade]}</span>` : ''}${text}</h2>`;
    const why = p => { const r = p < 0 ? '' : coach.reasons(v, coach.facts(v, p)); return r ? `${go.name(p, v.size)} ${r}.` : ''; };

    if (a) {
      if (a.failed) return `<h2>The coach has stopped</h2><p>Something went wrong on this device.</p>${buttons(btn('retry', 'Try again', true), home)}`;
      if (a.p === null) return `<h2>Another try</h2><p>The board is back to before your move. Where would you play now?</p>${buttons(btn('showBetter', 'Show me'), btn('showPlayed', 'Stop'))}`;
      if (a.busy) return '<h2>Another try</h2><p>Checking your move…</p>';
      if (!analysis.bad(a)) return `${title(a.grade === 'fine' ? 'good' : a.grade, a.grade === 'best' ? 'You found it' : 'That works too')}<p>${why(a.p)} ${a.grade === 'best' ? '' : a.cost < .8 ? 'It is as good as the best move.' : `It is within ${count(Math.ceil(a.cost), 'point')} of the best move.`}</p>${buttons(btn('showPlayed', 'See what you played'), home)}`;
      return `${title(a.grade, a.p === t.p ? 'That is the move you played' : a.cost < t.cost - 1 ? 'Better, but not there yet' : 'Not that one')}<p>${coach.trouble(v, a.p, this.looks[i], a.look)} It would cost ${about(a.cost)}${a.p === t.p ? '' : `. The move you played cost ${about(t.cost)}`}.</p>${buttons(btn('retry', 'Try again', true), btn('showBetter', 'Show me'), home)}`;
    }

    const mine = this.mine(i), bad = analysis.bad(t);
    const path = `<dl class="rv-path"><dt>You before this move</dt><dd>${this.standing(t.before)}</dd><dt>You after it</dt><dd>${this.standing(t.lead)}</dd></dl>`;
    if (t.grade === 'missed') return `${title(t.grade, LABEL.missed)}<p>It would have made the same choice, but the move lost ${about(t.cost)}.</p>${path}${buttons(home)}`;
    if (!mine) return `${title(t.grade, LABEL[t.grade])}<p>${bad ? `${this.them(true)} gave up ${about(t.cost)} here.` : t.p < 0 ? 'There was nothing important left to gain.' : `${this.them(true)} played this well.`}</p>${path}${buttons(home)}`;
    if (!bad) return `${title(t.grade, LABEL[t.grade])}<p>${t.p < 0 ? 'There was nothing important left to gain.' : why(t.p) || (t.grade === 'fine' ? `It was within ${count(Math.ceil(t.cost), 'point')} of the best move.` : 'Nothing else on the board was worth more.')}</p>${path}${buttons(home)}`;
    const cost = t.p < 0 ? `Passing gave up ${about(t.cost)}.` : `${coach.trouble(v, t.p, this.looks[i], this.looks[i + 1])} It cost you ${about(t.cost)}.`;
    if (this.better) { const h = coach.hint(v, this.looks[i], 2); return `<h2>${h.title}</h2><p>${h.text}</p><dl class="rv-path"><dt>Your move</dt><dd>${this.standing(t.lead)}</dd><dt>The better one</dt><dd>${this.standing(t.before)}</dd></dl>${buttons(btn('showPlayed', 'See what you played'), btn('retry', 'Try it yourself'), home)}`; }
    return `${title(t.grade, LABEL[t.grade])}<p>${cost}${this.seen.has(i) ? '' : ' Can you find a better one?'}</p>${path}${buttons(btn('retry', 'Try it again', true), btn('showBetter', this.seen.has(i) ? 'See the better move' : 'Show me'), home)}`;
  },
};

review.start();
