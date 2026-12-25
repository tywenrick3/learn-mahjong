// review.js — looks back at a finished game of cribbage: the ridge, each throw and card on
// the table, and another try at the ones that cost the most. The sums are in analysis.js,
// the names of the choices in names.js, and the table and the coach's words are the same as in play (talk.js).

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const SYMBOL = { best: '✓', fine: '✓', mistake: '?', blunder: '??' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const safe = text => String(text).replace(/[<>&"]/g, '');
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const percent = n => `${Math.round(n * 100)}%`;
const day = when => new Date(when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const btn = (what, label, primary, off) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-do="${what}" ${off ? 'disabled' : ''}>${label}</button>`;
const buttons = (...list) => `<div class="dl-buttons">${list.join('')}</div>`;
const tag = c => `<i class="cb-tag" style="color:${faces.hue(c)}" role="img" aria-label="${faces.name(c)}">${faces.RANKS[faces.rank(c)]}<svg viewBox="-11 -12 22 24" aria-hidden="true"><path d="${faces.SUITS[faces.suit(c)]}"/></svg></i>`;
const cardsOf = a => a.type === 'discard' ? [...a.cards].sort(crib.byRank) : [a.card];

const review = {
  games: [],
  item: null,       // the saved game, see analysis.js
  steps: null,      // everything that happened
  rated: [],        // for each step read so far, every choice there was, or null
  turns: [],        // the same, weighed against what was chosen
  names: [],        // what each choice is called, or null, see names.js
  at: null,         // the step on the table, or null for the summary
  shown: null,      // whose cards are raised: 'mine' or 'best'
  seen: null,       // steps whose better choice may be told
  attempt: null,    // a costly choice waits for another try: { picked, t }
  table: { ...talk, picked: [], lit: null, mineToCount: () => false },

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-cribbage-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(g => g && analysis.replay(g)).reverse();
    $('games').innerHTML = card.games(this.games, g => g.winner === g.me ? 'won' : 'lost');
    $('games').addEventListener('change', () => this.open(this.games[$('games').value]));
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do], [data-tap]');
      if (!b || b.disabled) return;
      if (b.dataset.do) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn)); else this.tap(b.dataset.tap);
    });
    document.addEventListener('keydown', e => {
      if (e.target.closest('select') || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowLeft') this.back(); else if (e.key === 'ArrowRight') this.next(); else return;
      e.preventDefault();
    });
    ridge.follow($('graph'), () => this.steps ? this.steps.length : 0, i => this.show(i));
    new ResizeObserver(() => this.drawGraph()).observe($('graph'));
    const asked = new URLSearchParams(location.search), wanted = Number(asked.get('game')), item = this.games.find(g => g.when === wanted);
    this.open(item || this.games[0], item && asked.has('at') ? Number(asked.get('at')) : null); // back from a lesson
  },

  open(item, at = null) {
    Object.assign(this, { item, steps: item ? analysis.replay(item) : null, rated: [], turns: [], names: [], at: null, shown: null, seen: new Set(), attempt: null });
    $('pick').hidden = !item;
    if (!item) {
      this.table.picked = [];
      const s = crib.start(() => .5, 0);
      $('table').innerHTML = this.table.draw(crib.view(s, 0), this.ui());
      this.drawGraph();
      return;
    }
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', `?game=${item.when}`);
    if (at in this.steps) this.at = at;
    this.render();
    this.study();
  },
  them(first) { return safe(this.item.friend || (first ? 'The computer' : 'the computer')); },
  mine(i) { return this.steps[i].seat === this.item.me; },

  // Judge every choice in turn. It is the same work the coach does at the table
  async study() {
    const { item, steps } = this;
    let drawn = 0;
    for (let i = this.turns.length; i < steps.length; i++) {
      const s = steps[i], rated = analysis.choice(s) ? await brain.rate(s.see) : null;
      if (this.item !== item) return;
      this.rated[i] = rated;
      this.turns[i] = rated && analysis.weigh(s, s.a, rated);
      this.names[i] = names.one(this.turns[i]);
      if (i === steps.length - 1) this.keep();
      if (this.at === i) this.enter(); else if (performance.now() - drawn > 120 || i === steps.length - 1) { drawn = performance.now(); this.drawGraph(); if (!this.attempt) this.renderPanel(); }
    }
  },
  // The game is read afresh each time, but how accurate it was is kept, to set later games beside
  keep() {
    const all = { ...(store.get('ts-cribbage-accuracy') || {}), [this.item.when]: names.accuracy(this.steps, this.turns, this.item.me) };
    store.set('ts-cribbage-accuracy', Object.fromEntries(this.games.filter(g => g.when in all).map(g => [g.when, all[g.when]])));
  },
  get reading() { return this.turns.length < this.steps.length; },

  // ---- moving through the game ----
  show(i, sound) {
    if (!this.steps || (i === this.at && !this.shown && !(this.attempt && this.attempt.t))) return;
    this.at = i;
    if (sound) sfx.play('card');
    this.enter();
  },
  // A costly choice of your own shows the table as it was before it, ready for another try
  enter() {
    Object.assign(this, { shown: null, attempt: this.at !== null && this.mine(this.at) && analysis.bad(this.turns[this.at]) ? { picked: [], t: null } : null });
    this.render();
  },
  moments() { return analysis.summary(this.steps, this.turns, this.item).worst; },
  next() { if (this.steps && this.at !== this.steps.length - 1) this.show(this.at === null ? 0 : this.at + 1, true); },
  back() { if (this.steps && this.at) this.show(this.at - 1); },
  overview() { Object.assign(this, { at: null, shown: null, attempt: null }); this.render(); },
  open_turn(i) { this.show(i); this.toTable(); },
  // On a phone the panel is below the table
  toTable() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },
  showBetter() { this.seen.add(this.at); this.raise('best', true); },
  // Raise the cards of one of the two choices, or put them back
  raise(which, stay) {
    Object.assign(this, { shown: this.shown !== which || stay ? which : null, attempt: { picked: [], t: null } });
    sfx.play('cardlift');
    this.render();
    this.toTable();
  },
  playMine() { this.raise('mine'); },
  playBest() { this.raise('best'); },

  // ---- another try ----
  retry() { this.enter(); this.toTable(); },
  trying() { return Boolean(this.attempt) && !this.attempt.t; },
  tap(what) {
    if (String(what).startsWith('line')) { const k = Number(what.slice(4)); this.table.lit = this.table.lit === k ? null : k; this.drawTable(true); return; }
    if (!this.trying()) return;
    const c = Number(what), a = this.attempt, s = this.steps[this.at];
    this.shown = null;
    if (s.kind === 'play') return this.choose({ type: 'play', card: c });
    a.picked = a.picked.includes(c) ? a.picked.filter(x => x !== c) : [...a.picked, c];
    if (a.picked.length === 2) return this.choose({ type: 'discard', cards: a.picked });
    sfx.play('cardlift');
    this.render();
  },
  choose(a) {
    const t = analysis.weigh(this.steps[this.at], a, this.rated[this.at]);
    this.attempt.t = t;
    this.attempt.picked = cardsOf(a);
    if (!analysis.bad(t)) this.seen.add(this.at);
    sfx.play(analysis.bad(t) ? 'card' : 'turn');
    this.render();
  },

  // ---- drawing ----
  render() { this.table.lit = null; this.drawGraph(); this.drawTable(); this.renderPanel(); },

  // What the table needs to know to draw itself
  ui(told = [], live = false) { return { told, still: !live, ready: () => live, pref: () => false, label: () => (this.item && this.item.friend ? this.them() : 'Computer'), them: () => this.item ? this.them(true) : 'The computer' }; },
  drawTable(keep) {
    const { at, attempt: a, shown, steps } = this, s = steps[at === null ? steps.length - 1 : at], t = this.turns[at];
    this.table.picked = !a ? [] : shown ? cardsOf(shown === 'mine' ? s.a : t.best.a) : a.picked;
    const told = a && this.seen.has(at) && (shown === 'best' || !a.t) ? t.best.a : null;
    $('table').innerHTML = this.table.draw(a ? s.see : s.v, this.ui(told ? cardsOf(told) : [], this.trying()));
    if (keep) return;
    const { item } = this, won = item.winner === item.me, n = item.scores;
    $('status').textContent = a ? (a.t ? this.verdict(a.t) : `${this.place(at)}: ${this.told(at)}${this.seen.has(at) || shown ? '' : s.kind === 'throw' ? ' Tap two other cards to throw.' : ' Tap a better card.'}`)
      : at === null ? `${won ? 'You' : this.them(true)} won ${n[item.winner]} to ${n[1 - item.winner]}, in ${count(item.log.length, 'deal')}.` : `${this.place(at)}: ${this.told(at)}`;
    $('actions').innerHTML = card.steps(at, 'card', at, at !== steps.length - 1);
  },
  place(i) { return `Deal ${this.steps[i].deal}`; },
  // What happened at a step, in words
  told(i) {
    const s = this.steps[i], mine = this.mine(i), who = mine ? 'you' : this.them(), v = s.v;
    if (s.kind === 'throw') return `${who} threw ${mine ? pairOf(cardsOf(s.a)) : 'two cards'}.`;
    if (s.kind === 'show') return `${mine ? 'your' : `${who}’s`} ${s.at === 2 ? 'crib' : 'hand'} was worth ${points(s.points)}.`;
    const got = v.scores[s.seat] - s.see.scores[s.seat];
    return `${who} played the ${short(s.a.card)}, making ${crib.sum(v.pile.map(p => crib.value(p.card)))}${got ? `, for ${points(got)}` : ''}.`;
  },
  verdict(t) { return t.grade === 'best' ? 'You found it.' : !analysis.bad(t) ? 'That works too.' : analysis.same(t.a, this.steps[this.at].a) ? `That is what you ${t.a.type === 'discard' ? 'threw' : 'played'}.` : t.cost < this.turns[this.at].cost * .6 ? 'Better, but not there yet.' : 'Not that one.'; },

  // How good your chances were after a step. After your own throw nothing is known but your cards
  high(i) {
    const s = this.steps[i];
    if (s.chance !== undefined) return s.chance;
    return this.turns[i] ? this.turns[i].after : i ? this.high(i - 1) : analysis.opening(this.item);
  },
  drawGraph() {
    if (!this.item) return ridge.empty($('graph'), 'pier', $('panel'));
    const worst = this.moments(), bad = this.turns.map((t, i) => i).filter(i => this.mine(i) && analysis.bad(this.turns[i]));
    ridge.draw($('graph'), { heights: this.turns.map((t, i) => this.high(i)), total: this.steps.length, at: this.at, start: analysis.opening(this.item),
      tags: bad.filter(i => worst.includes(i)).map(i => [i, SYMBOL[this.turns[i].grade]]), dots: bad.filter(i => !worst.includes(i)), text: i => `${this.place(i)}, ${this.told(i)} ${percent(this.high(i))} to win` });
  },

  renderPanel() {
    $('panel').setAttribute('aria-busy', this.reading); // one announcement, not one per card
    $('panel').innerHTML = this.at === null ? this.summaryText() : this.turnText();
  },

  // Points say it best, unless the score was what mattered
  cost(i, t = this.turns[i]) { return this.steps[i].kind === 'throw' && t.points >= .3 && !this.table.close(this.rated[i]) ? points(t.points.toFixed(1)) : `${Math.max(1, Math.round(t.cost * 100))} in 100`; },

  summaryText() {
    if (this.reading) return `<h2>Reading the game…</h2><p>${this.turns.length} of ${this.steps.length} cards and counts. The ridge above the table shows how good your chances were, and it fills in as I go.</p>`;
    const s = analysis.summary(this.steps, this.turns, this.item), { mine, theirs, worst } = s, them = this.them(), won = this.item.winner === this.item.me;
    const row = (name, v) => { const w = Math.min(50, Math.abs(v) * 50); return `<b>${name}</b><span class="bar"><i style="width:${w}%;left:${v < 0 ? 50 - w : 50}%"></i></span><span class="num">${Math.round(Math.abs(v) * 100)}</span>`; };
    const { me } = this.item, mark = i => gamecard.mark(this.names[i]), text = i => `<span>${this.place(i)}: ${cardsOf(this.steps[i].a).map(tag).join('')}</span>`, trial = i => ({ turn: i, mark: mark(i), text: text(i), cost: this.cost(i) });
    const right = names.proudest(this.names, this.steps, this.turns, me), hardest = [...worst].sort((a, b) => this.turns[b].cost - this.turns[a].cost)[0], none = who => names.chose(this.steps, this.turns, who).filter(t => !names.one(t)).length;
    const lost = [['throw', 'throwing'], ['play', 'playing']].filter(([k]) => mine.lost[k] >= .1).map(([k, word]) => `${points(mine.lost[k].toFixed(1))} by ${word}`);
    const hundred = worst.some(i => this.cost(i).endsWith('100')), one = card.lessonFor(worst.map(i => ({ title: this.lesson(i), cost: this.turns[i].cost })));
    return gamecard.summary({ facts: this.facts(), headline: analysis.headline(s, won, them), them: this.item.friend ? them : 'Computer',
      about: `<div class="rv-bars"><span class="ends"><span>Helped ${this.item.friend ? them : 'computer'}</span><span>Helped you</span></span><span></span>${row('Cards', s.cards)}${row('Choices', s.play)}</div>
        <p class="rv-note">The bars count games out of 100: how many more you would win, or lose, because of the cards and because of what each of you chose.</p>${lost.length ? `<p>On average your mistakes gave up ${list(lost)}.</p>` : ''}`,
      right: right !== undefined && { turn: right, mark: mark(right), text: text(right), cost: gamecard.NAMES[this.names[right]] },
      hardest: hardest !== undefined && trial(hardest), more: worst.filter(i => i !== hardest).map(trial), also: `${hundred ? '<p class="rv-note">“3 in 100” means the better choice wins 3 more games in 100.</p>' : ''}${one ? card.lesson('cribbage', one.title, this.item.when, undefined, one.covers) : ''}`,
      mine: names.tally(this.names, this.steps, me), theirs: names.tally(this.names, this.steps, 1 - me), others: [none(me), none(1 - me)] });
  },

  // The lesson on a mistake of your own, if one fits
  lesson(i) { return teach.lesson(this.steps[i].see, this.turns[i], this.rated[i], this.table); },

  // What the card about the whole game says
  facts() {
    const { item, steps, turns } = this, { me, winner, when, log } = item, own = this.names.filter((n, i) => turns[i] && this.mine(i)), old = store.get('ts-cribbage-accuracy') || {};
    return gamecard.facts({ game: 'Cribbage', bird: names.bird(own, steps, turns, me, winner), list: own, accuracy: names.accuracy(steps, turns, me), before: this.games.filter(g => g.when < when && old[g.when]).map(g => old[g.when]).slice(0, 10),
      won: winner === me, moves: log.length, word: 'deal', thing: 'choice', them: this.them(true) });
  },
  share() { gamecard.picture(this.facts()).catch(() => { $('status').textContent = 'The picture could not be made on this device.'; }); },

  turnText() {
    const i = this.at, s = this.steps[i], t = this.turns[i], a = this.attempt, worst = this.moments(), { n, prev, next } = card.around(worst, i), throwing = s.kind === 'throw';
    const to = turn => turn === undefined ? null : { do: 'open_turn', turn };
    const label = name => `${gamecard.mark(name)}${gamecard.NAMES[name]}`, called = this.names[i];
    const top = title => card.top(title, `${this.place(i)}, ${throwing ? 'throwing two cards' : s.kind === 'play' ? 'playing to 31' : 'counting up'}${a && n && !this.reading ? `, ${n} of ${worst.length} to try` : ''}`, to(prev), to(next));
    if (t === undefined) return `${top('Still reading')}<p>I have not reached this card yet.</p>`;
    const why = m => throwing ? this.table.whyThrow(s.see, m, this.rated[i]) : this.table.whyPlay(s.see, m, this.rated[i]);

    if (!a) {
      const mine = this.mine(i), title = s.kind === 'show' ? points(s.points) : !t ? 'Only one card fitted' : called ? label(called) : 'Nothing left to gain';
      const text = s.kind === 'show' ? 'Tap a line on the table to see its cards.' : !t ? 'There was nothing to decide.' : !mine ? (analysis.bad(t) ? `${this.them(true)} had a better ${throwing ? 'throw' : 'card'}.` : called === 'slip' ? 'This was close to the best choice.' : `${this.them(true)} made the most of what they could see.`) : `${why(t.mine)}${called === 'slip' ? ` ${throwing ? `Throwing ${pairOf(cardsOf(t.best.a))}` : `The ${short(t.best.a.card)}`} would have been a little better.` : ''}`;
      return `${top(title)}<p>${s.kind === 'show' && !s.points ? 'Nothing scored here.' : text}</p><dl class="rv-path"><dt>Your chance of winning after this</dt><dd>${percent(this.high(i))}</dd></dl>`;
    }

    const known = this.seen.has(i), tried = a.t, wrong = tried && analysis.bad(tried), name = x => cardsOf(x).map(tag).join(''), did = throwing ? 'You threw' : 'You played';
    const two = card.two(wrong ? { do: 'retry', name: 'Try again', what: 'Put it back', ask: true } : { do: 'playMine', name: name(s.a), what: did, stand: `${percent(t.after)} to win`, on: this.shown === 'mine' },
      known ? { do: 'playBest', name: name(t.best.a), what: throwing ? 'Better throw' : 'Better card', stand: `${percent(t.before)} to win`, on: this.shown === 'best' } : { do: 'showBetter', name: 'Show me', what: throwing ? 'A better throw' : 'A better card', ask: true });
    const said = tried ? `<strong>${this.verdict(tried)}</strong> ${wrong ? this.table.advise(s.see, this.rated[i], 1).text : why(tried.mine)}` : known ? why(t.best) : `It cost you ${this.cost(i).replace(' in 100', ' more wins in 100')}. ${this.table.advise(s.see, this.rated[i], 1).text}`;
    const learn = (known || tried) && this.lesson(i); // not before you have tried or looked: its name could give the answer away
    return `${top(label(called))}${two}${called === 'blunder' ? gamecard.blunder(`${this.item.when}:${i}`, 'choice') : ''}<p>${said}</p>${learn ? card.lesson('cribbage', learn, this.item.when, i) : ''}`;
  },
};

document.addEventListener('pointerdown', () => { sfx.wake().catch(() => {}); }, true);
review.start();
