// review.js — looks back at a finished game of hanafuda: the ridge, each turn on the table,
// and another try at the choices that cost the most. The sums are in analysis.js,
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
const mini = l => `<span class="hf-tag">${l.map(c => draw.card(c, { still: true })).join('')}</span>`;

const review = {
  games: [],
  item: null,       // the saved game, see analysis.js
  steps: null,      // everything that happened
  heights: [],      // for each step read so far, how good your chances were after it
  rated: [],        // the same: every choice there was, or null
  turns: [],        // those weighed against what was chosen
  names: [],        // what each choice is called, or null, see names.js
  at: null,         // the step on the table, or null for the summary
  shown: null,      // whose choice is marked: 'mine' or 'best'
  seen: null,       // steps whose better choice may be told
  attempt: null,    // a costly choice waits for another try: { t }
  table: { ...talk },

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-hanafuda-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(g => g && analysis.replay(g, true)).reverse();
    $('games').innerHTML = card.games(this.games, g => g.winner === null ? 'drew' : g.winner === g.me ? 'won' : 'lost');
    $('games').addEventListener('change', () => this.open(this.games[$('games').value]));
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do], [data-tap]');
      if (!b || b.disabled) return;
      if (b.dataset.do) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn)); else this.tap(Number(b.dataset.tap));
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
    Object.assign(this, { item, steps: item ? analysis.replay(item) : null, heights: [], rated: [], turns: [], names: [], at: null, shown: null, seen: new Set(), attempt: null });
    $('pick').hidden = !item;
    if (!item) {
      let seed = 7;
      const s = hana.start(() => (seed = seed * 48271 % 2147483647) / 2147483647, 0);
      $('table').innerHTML = this.table.draw(hana.view(s, 0), this.ui());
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
      this.heights[i] = analysis.outlook(s, item.me);
      this.rated[i] = rated;
      this.turns[i] = rated && analysis.weigh(s.a, rated);
      this.names[i] = names.one(this.turns[i]);
      if (i === steps.length - 1) this.keep();
      if (this.at === i) this.enter(); else if (performance.now() - drawn > 120 || i === steps.length - 1) { drawn = performance.now(); this.drawGraph(); if (!this.attempt) this.renderPanel(); }
    }
  },
  // The game is read afresh each time, but how accurate it was is kept, to set later games beside
  keep() {
    const all = { ...(store.get('ts-hanafuda-accuracy') || {}), [this.item.when]: names.accuracy(this.steps, this.turns, this.item.me) };
    store.set('ts-hanafuda-accuracy', Object.fromEntries(this.games.filter(g => g.when in all).map(g => [g.when, all[g.when]])));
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
    Object.assign(this, { shown: null, attempt: this.at !== null && this.mine(this.at) && analysis.bad(this.turns[this.at]) ? { t: null } : null });
    this.table.held = null;
    this.render();
  },
  moments() { return analysis.summary(this.steps, this.turns, this.item).worst; },
  next() { if (this.steps && this.at !== this.steps.length - 1) this.show(this.at === null ? 0 : this.at + 1, true); },
  back() { if (this.steps && this.at) this.show(this.at - 1); },
  overview() { Object.assign(this, { at: null, shown: null, attempt: null }); this.table.held = null; this.render(); },
  open_turn(i) { this.show(i); this.toTable(); },
  // On a phone the panel is below the table
  toTable() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },
  showBetter() { this.seen.add(this.at); this.raise('best', true); },
  // Mark the cards of one of the two choices, or put them back
  raise(which, stay) {
    Object.assign(this, { shown: this.shown !== which || stay ? which : null, attempt: { t: null } });
    this.table.held = null;
    sfx.play('cardlift');
    this.render();
    this.toTable();
  },
  playMine() { this.raise('mine'); },
  playBest() { this.raise('best'); },

  // ---- another try ----
  retry() { this.enter(); this.toTable(); },
  trying() { return Boolean(this.attempt) && !this.attempt.t; },
  tap(c) {
    if (!this.trying()) return;
    const v = this.steps[this.at].see, { table } = this;
    if (v.phase === 'pick') { if (v.pending.options.includes(c)) this.choose({ type: 'pick', take: c }); return; }
    if (v.phase !== 'play') return;
    if (table.held !== null && !this.shown && hana.matches(v.field, table.held).includes(c)) return this.choose({ type: 'play', card: table.held, take: c });
    if (!v.hands[v.me].includes(c)) return;
    this.shown = null;
    if (hana.matches(v.field, c).length !== 2) return this.choose({ type: 'play', card: c, take: undefined });
    table.held = table.held === c ? null : c; // it could take either of two
    sfx.play('cardlift');
    this.render();
  },
  choose(a) {
    const t = analysis.weigh(a, this.rated[this.at]);
    this.attempt.t = t;
    if (!analysis.bad(t)) this.seen.add(this.at);
    sfx.play(analysis.bad(t) ? 'card' : 'turn');
    this.render();
  },

  // ---- drawing ----
  render() { this.drawGraph(); this.drawTable(); this.renderPanel(); },

  // The cards a choice is about: the one played and what it takes, or the one taken
  cards(see, a) {
    if (a.type === 'pick') return [see.pending.card, a.take];
    if (a.type !== 'play') return [];
    const fits = hana.matches(see.field, a.card);
    return [a.card, ...(fits.length === 2 ? [a.take] : fits)];
  },
  // What the table needs to know to draw itself
  ui(more = {}) { return { told: [], ready: () => false, label: () => (this.item && this.item.friend ? this.them() : 'Computer'), them: () => this.item ? this.them(true) : 'The computer', ...more }; },
  drawTable() {
    const { at, attempt: a, shown, steps, item } = this, s = steps[at === null ? steps.length - 1 : at], t = this.turns[at];
    let ui = {};
    if (a) {
      const c = a.t ? a.t.a : shown && (shown === 'mine' ? s.a : t.best.a), cards = c ? this.cards(s.see, c) : [];
      if (c && c.type === 'play') this.table.held = c.card;
      ui = { ready: () => this.trying(), told: shown === 'best' || (a.t && !analysis.bad(a.t)) ? cards : [], ...(c && { takes: cards.slice(1) }) };
    } else ui = { just: s.line ? [s.line.put, ...(s.line.took || []), s.line.over, ...(s.line.last || [])] : [] };
    $('table').innerHTML = this.table.draw(a ? s.see : s.v, this.ui(ui));
    $('table').classList.toggle('hf-look', !this.trying());
    const { me, winner, scores } = item, held = this.trying() && !shown && this.table.held !== null;
    const again = { play: ' Tap a better card.', pick: ' Tap the other card.', call: '' };
    $('status').textContent = a ? (a.t ? this.verdict(a.t) : held ? 'It matches two cards. Tap the one you want.' : `${this.place(at)}: ${this.told(at)}${this.seen.has(at) || shown ? '' : again[s.kind]}`)
      : at === null ? `${winner === null ? `A tie, ${scores[0]} each` : `${winner === me ? 'You' : this.them(true)} won ${scores[winner]} to ${scores[1 - winner]}`}, in ${count(item.log.length, 'round')}.` : `${this.place(at)}: ${this.told(at)}`;
    $('actions').innerHTML = card.steps(at, 'turn', at, at !== steps.length - 1);
  },
  place(i) { return `Round ${this.steps[i].round}`; },
  // What happened at a step, in words
  told(i) {
    const s = this.steps[i], mine = this.mine(i), who = mine ? 'you' : this.them(), { result } = s.v;
    if (s.kind === 'play') return this.table.turn(who, s.line);
    if (s.kind === 'pick') return `${who} chose ${draw.name(s.a.take)}.`;
    if (s.kind === 'show') return `${who} showed ${this.table.lucky(hana.dealt(s.see.hands[s.seat]).kind)}.`;
    if (s.kind === 'call') { const had = hana.payout(s.see, s.seat); return s.a.type === 'koi' ? `${who} had ${points(had.base)} and said koi-koi.` : `${who} stopped, and scored ${had.points}.`; }
    return s.seat === null ? 'nobody scored.' : `${who} scored ${result.points}.`;
  },
  verdict(t) { return t.grade === 'best' ? 'You found it.' : !analysis.bad(t) ? 'That works too.' : analysis.same(t.a, this.steps[this.at].a) ? 'That is what you played.' : t.cost < this.turns[this.at].cost * .6 ? 'Better, but not there yet.' : 'Not that one.'; },

  drawGraph() {
    if (!this.item) return ridge.empty($('graph'), 'hill', $('panel'));
    const worst = this.moments(), bad = this.turns.map((t, i) => i).filter(i => this.mine(i) && analysis.bad(this.turns[i]));
    ridge.draw($('graph'), { heights: this.heights, total: this.steps.length, at: this.at, start: analysis.OPENING,
      tags: bad.filter(i => worst.includes(i)).map(i => [i, SYMBOL[this.turns[i].grade]]), dots: bad.filter(i => !worst.includes(i)), text: i => `${this.place(i)}, ${this.told(i)}${this.heights[i] === undefined ? '' : ` ${percent(this.heights[i])} to win`}` });
  },

  renderPanel() {
    $('panel').setAttribute('aria-busy', this.reading); // one announcement, not one per card
    $('panel').innerHTML = this.at === null ? this.summaryText() : this.turnText();
  },
  cost(t) { return `${Math.max(1, Math.round(t.cost * 100))} in 100`; },
  // A choice as a row says it
  short(i) { const s = this.steps[i]; return s.kind === 'call' ? s.a.type === 'koi' ? 'koi-koi' : 'stopped' : mini(this.cards(s.see, s.a)); },
  // How a round went on after you stopped or played on
  outcome(i) {
    const s = this.steps[i], had = hana.payout(s.see, s.seat), last = this.steps.findIndex(x => x.round === s.round + 1), { result } = (last < 0 ? this.steps[this.steps.length - 1] : this.steps[last - 1]).v;
    if (s.a.type === 'stop') return `Stopped, and scored ${had.points}`;
    return `Koi-koi with ${had.base}, then ${result.seat === null ? 'nobody scored' : `${this.mine(i) === (result.seat === this.item.me) ? 'you' : 'they'} scored ${result.points}`}`;
  },

  summaryText() {
    if (this.reading) return `<h2>Reading the game…</h2><p>${this.turns.length} of ${this.steps.length} turns. The ridge above the table shows how good your chances were, and it fills in as I go.</p>`;
    const s = analysis.summary(this.steps, this.turns, this.item), { mine, worst, calls } = s, them = this.them(), { me, winner } = this.item;
    const row = (name, v) => { const w = Math.min(50, Math.abs(v) * 50); return `<b>${name}</b><span class="bar"><i style="width:${w}%;left:${v < 0 ? 50 - w : 50}%"></i></span><span class="num">${Math.round(Math.abs(v) * 100)}</span>`; };
    const mark = i => gamecard.mark(this.names[i]), text = i => `<span>${this.place(i)}: ${this.short(i)}</span>`, trial = i => ({ turn: i, mark: mark(i), text: text(i), cost: this.cost(this.turns[i]) });
    const right = names.proudest(this.names, this.steps, this.turns, me), hardest = [...worst].sort((a, b) => this.turns[b].cost - this.turns[a].cost)[0], none = who => names.chose(this.steps, this.turns, who).filter(t => !names.one(t)).length;
    const lost = [['cards', 'playing cards'], ['calls', 'stopping or playing on']].filter(([k]) => mine.lost[k] >= .1).map(([k, word]) => `${points(mine.lost[k].toFixed(1))} by ${word}`);
    const called = calls.map(i => ({ turn: i, ...(this.names[i] ? { mark: mark(i) } : { symbol: '–' }), text: `<span>${this.place(i)}: ${this.outcome(i)}</span>`, cost: this.names[i] ? gamecard.NAMES[this.names[i]] : '' })), one = card.lessonFor(worst.map(i => ({ title: this.lesson(i), cost: this.turns[i].cost })));
    return gamecard.summary({ facts: this.facts(), headline: analysis.headline(s, winner, me, them), them: this.item.friend ? them : 'Computer',
      about: `<div class="rv-bars"><span class="ends"><span>Helped ${this.item.friend ? them : 'computer'}</span><span>Helped you</span></span><span></span>${row('Cards', s.cards)}${row('Choices', s.play)}</div>
        <p class="rv-note">The bars count games out of 100: how many more you would win, or lose, because of the cards and because of what each of you chose.</p>${lost.length ? `<p>On average your mistakes gave up ${list(lost)}.</p>` : ''}`,
      right: right !== undefined && { turn: right, mark: mark(right), text: text(right), cost: gamecard.NAMES[this.names[right]] },
      hardest: hardest !== undefined && trial(hardest), more: worst.filter(i => i !== hardest).map(trial),
      also: `${worst.length ? '<p class="rv-note">“3 in 100” means the better choice wins 3 more games in 100.</p>' : ''}${called.length ? `<h3>When you had a set</h3>${card.list(called)}` : ''}${one ? card.lesson('hanafuda', one.title, this.item.when, undefined, one.covers) : ''}`,
      mine: names.tally(this.names, this.steps, me), theirs: names.tally(this.names, this.steps, 1 - me), others: [none(me), none(1 - me)] });
  },

  // The lesson on a mistake of your own, if one fits
  lesson(i) { const t = this.turns[i]; return teach.lesson(this.steps[i].see, t.best.a, t.a); },

  // What the card about the whole game says
  facts() {
    const { item, steps, turns } = this, { me, winner, when, log } = item, own = this.names.filter((n, i) => turns[i] && this.mine(i)), old = store.get('ts-hanafuda-accuracy') || {};
    return gamecard.facts({ game: 'Hanafuda', bird: names.bird(own, steps, turns, me, winner, log.length), list: own, accuracy: names.accuracy(steps, turns, me), before: this.games.filter(g => g.when < when && old[g.when]).map(g => old[g.when]).slice(0, 10),
      won: winner === null ? null : winner === me, moves: log.length, word: 'round', thing: 'choice', them: this.them(true) });
  },
  share() { gamecard.picture(this.facts()).catch(() => { $('status').textContent = 'The picture could not be made on this device.'; }); },

  // What a choice does, in words that can begin a sentence
  named(see, a) { return a.type === 'stop' ? 'Stopping' : a.type === 'koi' ? 'Playing on' : a.type === 'pick' ? `Taking ${draw.name(a.take)}` : `Playing ${draw.name(a.card)}${a.take === undefined ? '' : ` to take ${draw.name(a.take)}`}`; },
  // The coach's reasons are about the best choice, so another one that is nearly as good is set beside it
  reason(i, t) {
    const { see } = this.steps[i], best = this.table.because(see, t.best, this.rated[i]);
    return t.a.type !== 'stop' && t.a.type !== 'koi' && t.grade === 'best' ? this.table.because(see, t.mine, this.rated[i]) : t.grade === 'best' ? best : `${this.named(see, t.best.a)} would have been a little better. ${best}`;
  },

  turnText() {
    const i = this.at, s = this.steps[i], t = this.turns[i], a = this.attempt, worst = this.moments(), { n, prev, next } = card.around(worst, i), call = s.kind === 'call';
    const to = turn => turn === undefined ? null : { do: 'open_turn', turn };
    const label = name => `${gamecard.mark(name)}${gamecard.NAMES[name]}`, name = this.names[i];
    const top = title => card.top(title, `${this.place(i)}, ${{ play: 'playing a card', pick: 'taking a card', call: 'stop or koi-koi', show: 'a hand that wins at once', end: 'the end of the round' }[s.kind]}${a && n && !this.reading ? `, ${n} of ${worst.length} to try` : ''}`, to(prev), to(next));
    if (t === undefined) return `${top('Still reading')}<p>I have not reached this turn yet.</p>`;

    if (!a) {
      const mine = this.mine(i), { me } = this.item, { scores } = s.v, r = s.v.result, ended = s.kind === 'show' || s.kind === 'end';
      const title = ended ? r.seat === null ? 'Nobody scores' : points(r.points) : !t ? 'Only one choice' : name ? label(name) : 'Nothing left to gain';
      const text = ended ? `You have ${scores[me]} and ${this.them()} has ${scores[1 - me]}.` : !t ? 'There was nothing to decide.' : !name ? 'The game was already decided, whatever was played here.'
        : mine ? this.reason(i, t) : analysis.bad(t) ? `${this.named(s.see, t.best.a)} would have been better for ${this.item.friend ? 'them' : 'the computer'}.` : name === 'slip' ? 'This was close to the best choice.' : `${this.them(true)} made the most of what they could see.`;
      return `${top(title)}<p>${text}</p><dl class="rv-path"><dt>Your chance of winning after this</dt><dd>${percent(this.heights[i])}</dd></dl>`;
    }

    const known = this.seen.has(i), tried = a.t, wrong = tried && analysis.bad(tried), show = x => x.type === 'stop' ? 'Stop' : x.type === 'koi' ? 'Koi-koi' : mini(this.cards(s.see, x));
    const two = card.two(wrong ? { do: 'retry', name: 'Try again', what: 'Put it back', ask: true } : { do: 'playMine', name: show(s.a), what: call ? 'You chose' : 'You played', stand: `${percent(t.after)} to win`, on: this.shown === 'mine' },
      known ? { do: 'playBest', name: show(t.best.a), what: call ? 'Better' : 'Better card', stand: `${percent(t.before)} to win`, on: this.shown === 'best' } : { do: 'showBetter', name: 'Show me', what: call ? 'What was better' : 'A better card', ask: true });
    const hint = () => this.table.advise(s.see, this.rated[i], 1).text;
    const said = tried ? `<strong>${this.verdict(tried)}</strong> ${wrong ? hint() : this.reason(i, tried)}` : known ? this.table.because(s.see, t.best, this.rated[i]) : `It cost you ${this.cost(t).replace(' in 100', ' more wins in 100')}. ${hint()}`;
    // Not before you have tried or looked: its name could give the answer away
    const learn = (known || tried) && this.lesson(i);
    return `${top(label(name))}${two}${name === 'blunder' ? gamecard.blunder(`${this.item.when}:${i}`, 'choice') : ''}<p>${said}</p>${learn ? card.lesson('hanafuda', learn, this.item.when, i) : ''}`;
  },
};

document.addEventListener('pointerdown', () => { sfx.wake().catch(() => {}); }, true);
review.start();
