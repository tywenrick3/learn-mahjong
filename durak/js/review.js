// review.js — looks back at a finished game of Durak: the ridge, each card on the table,
// and another try at the choices that cost the most. The sums are in analysis.js,
// the names of the choices in names.js, and the table is the same as in play (talk.js).

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const SYMBOL = { best: '✓', fine: '✓', mistake: '?', blunder: '??' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const safe = text => String(text).replace(/[<>&"]/g, '');
const percent = n => `${Math.round(n * 100)}%`;
const tag = c => `<i class="cb-tag" style="color:${faces.hue(c)}" role="img" aria-label="${faces.name(c)}">${faces.RANKS[faces.rank(c)]}<svg viewBox="-11 -12 22 24" aria-hidden="true"><path d="${faces.SUITS[faces.suit(c)]}"/></svg></i>`;
const cardsOf = a => a.cards || (a.card === undefined ? [] : [a.card]);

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
  table: {
    ...talk,
    person: (v, seat) => coach.several(v) ? safe(coach.called(v, seat)) : review.them(true),
    moves: v => review.attempt ? durak.moves(v) : [],
    play: a => review.choose(a),
    redraw: () => review.render(),
  },

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-durak-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(g => g && analysis.replay(g, true)).reverse();
    $('games').innerHTML = card.games(this.games, g => this.how(g));
    $('games').addEventListener('change', () => this.open(this.games[$('games').value]));
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do], [data-tap], [data-act]');
      if (!b || b.disabled) return;
      if (b.dataset.do) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn)); else if (b.dataset.act) this.buttons[Number(b.dataset.act)][1](); else this.tap(b.dataset.tap);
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
  // How a game ended, for the list of them
  how(g) {
    const won = analysis.result(g), { names, me, log } = g, n = log.hands.length;
    if (!analysis.many(g)) return won === .5 ? 'drew' : won ? 'won' : 'lost';
    if (log.teams) return won === .5 ? 'a draw' : won ? 'your team won' : 'your team lost';
    return g.fool === null ? 'nobody was the fool' : won ? `${(names || coach.PEOPLE)[(g.fool - me + n) % n - 1]} was the fool` : 'you were the fool';
  },

  open(item, at = null) {
    Object.assign(this, { item, steps: item ? analysis.replay(item) : null, heights: [], rated: [], turns: [], names: [], at: null, shown: null, seen: new Set(), attempt: null });
    coach.sit(item && Array.isArray(item.names) ? item.names.map(safe) : null);
    $('pick').hidden = !item;
    if (!item) {
      let seed = 7;
      $('table').innerHTML = this.table.draw(durak.view(durak.start(() => (seed = seed * 48271 % 2147483647) / 2147483647, 0), 0), this.ui());
      this.drawGraph();
      return;
    }
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', `?game=${item.when}`);
    if (at in this.steps) this.at = at;
    this.render();
    this.study();
  },
  get many() { return analysis.many(this.item); },
  // The other player, where there is only one
  them(first) { return this.item && this.item.friend ? safe(this.item.friend) : first ? 'The computer' : 'the computer'; },
  mine(i) { return this.steps[i].seat === this.item.me; },

  // Judge every choice in turn: both players' between two, and only your own with more
  async study() {
    const { item, steps } = this;
    let drawn = 0;
    for (let i = this.turns.length; i < steps.length; i++) {
      const s = steps[i], judged = analysis.choice(s) && (!this.many || this.mine(i)), height = brain.outlook(s.s, item.me);
      let rated = judged ? await brain.rate(s.see, analysis.DEALS) : null, t = judged && analysis.weigh(s.see, s.a, rated);
      if (analysis.doubtful(t)) { rated = await brain.rate(s.see, analysis.AGAIN); t = analysis.weigh(s.see, s.a, rated); }
      const h = await height;
      if (this.item !== item) return;
      this.heights[i] = h;
      this.rated[i] = rated;
      this.turns[i] = t || null;
      this.names[i] = names.one(this.turns[i]);
      if (i === steps.length - 1) this.keep();
      if (this.at === i) this.enter(); else if (performance.now() - drawn > 120 || i === steps.length - 1) { drawn = performance.now(); this.drawGraph(); if (!this.attempt) this.renderPanel(); }
    }
  },
  // The game is read afresh each time, but how accurate it was is kept, to set later games beside
  keep() {
    const all = { ...(store.get('ts-durak-accuracy') || {}), [this.item.when]: names.accuracy(this.steps, this.turns, this.item.me) };
    store.set('ts-durak-accuracy', Object.fromEntries(this.games.filter(g => g.when in all).map(g => [g.when, all[g.when]])));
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
    this.table.picked = [];
    this.render();
  },
  moments() { return analysis.summary(this.steps, this.turns, this.item).worst; },
  next() { if (this.steps && this.at !== this.steps.length - 1) this.show(this.at === null ? 0 : this.at + 1, true); },
  back() { if (this.steps && this.at) this.show(this.at - 1); },
  overview() { Object.assign(this, { at: null, shown: null, attempt: null }); this.table.picked = []; this.render(); },
  open_turn(i) { this.show(i); this.toTable(); },
  // On a phone the panel is below the table
  toTable() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },
  showBetter() { this.seen.add(this.at); this.raise('best', true); },
  // Lift the cards of one of the two choices, or put them back
  raise(which, stay) {
    Object.assign(this, { shown: this.shown !== which || stay ? which : null, attempt: { t: null } });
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
    if (this.shown) { this.shown = null; this.table.picked = []; }
    this.table.tap(c, this.steps[this.at].see);
  },
  choose(a) {
    const s = this.steps[this.at], t = analysis.weigh(s.see, a, this.rated[this.at]);
    this.shown = null;
    this.attempt.t = t;
    if (!analysis.bad(t)) this.seen.add(this.at);
    sfx.play(analysis.bad(t) ? 'card' : 'turn');
    this.render();
  },

  // ---- drawing ----
  render() { this.drawGraph(); this.drawTable(); this.renderPanel(); },

  // What the table needs to know to draw itself
  ui(more = {}) { return { told: [], ready: () => false, label: () => this.item && this.item.friend ? this.them() : 'Computer', ...more }; },
  drawTable() {
    const { at, attempt: a, shown, steps, table } = this, s = steps[at === null ? steps.length - 1 : at], t = this.turns[at];
    let told = [];
    if (a && (a.t || shown)) {
      table.picked = cardsOf(a.t ? a.t.a : shown === 'mine' ? s.a : t.best.a);
      if (shown === 'best' || (a.t && !analysis.bad(a.t))) told = table.picked;
    } else if (!a) table.picked = [];
    const v = a ? s.see : at === null ? analysis.end(steps) : s.v, trying = this.trying();
    this.buttons = trying && !shown ? table.actions(v) : [];
    $('table').innerHTML = table.draw(v, this.ui({ ready: () => trying, told })) + (a ? `<div class="dl-buttons rv-choose">${this.buttons.map(([label, , primary], i) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-act="${i}">${label}</button>`).join('')}</div>` : '');
    $('table').classList.toggle('dk-look', !trying);
    $('status').textContent = a ? (a.t ? this.verdict(a.t) : table.picked.length && !shown ? table.status(v) : `${this.place(at)}: ${this.told(at)}${this.seen.has(at) || shown ? '' : ' What would have been better?'}`)
      : at === null ? this.ended() : `${this.place(at)}: ${this.told(at)}`;
    $('actions').innerHTML = card.steps(at, 'card', at, at !== steps.length - 1);
  },
  place(i) { return `Attack ${this.steps[i].bout}`; },
  // How the whole game ended, in a sentence
  ended() {
    const { item, steps } = this, v = analysis.end(steps), won = analysis.result(item), after = `after ${coach.count(steps[steps.length - 1].bout, 'attack')}`;
    if (item.log.teams) return won === .5 ? `A draw between the teams ${after}.` : `${won ? 'Your team' : 'The other team'} won ${after}.`;
    if (item.fool === null) return `${this.many ? 'Nobody was the fool' : 'A draw'} ${after}.`;
    return `${coach.upper(this.table.who(v, item.fool))} ${won ? 'was' : 'were'} the fool ${after}.`;
  },
  // What happened at a step, in words. At the table the next thing to happen speaks for itself, so taking and stopping are said here
  told(i) {
    const s = this.steps[i], who = coach.upper(this.table.who(s.v, s.seat)), all = s.told.map(({ e, v }) => (this.table.told(e, v) || {}).say).filter(Boolean), own = this.mine(i);
    if (s.kind === 'done') all.unshift(`${who} ${s.v.phase === 'taking' ? `add${own ? '' : 's'} nothing more` : `stop${own ? '' : 's'} there`}.`);
    return all.join(' ');
  },
  verdict(t) { return t.grade === 'best' ? 'You found it.' : !analysis.bad(t) ? 'That works too.' : coach.same(t.a, this.steps[this.at].a) ? 'That is what you played.' : t.cost < this.turns[this.at].cost * .6 ? 'Better, but not there yet.' : 'Not that one.'; },

  // What a good result is called here. Between two you win, and with more you only have to get out
  get aim() { return this.many && !this.item.log.teams ? 'to get out' : 'to win'; },
  drawGraph() {
    if (!this.item) return ridge.empty($('graph'), 'birch', $('panel'));
    const worst = this.moments(), bad = this.turns.map((t, i) => i).filter(i => this.mine(i) && analysis.bad(this.turns[i]));
    ridge.draw($('graph'), { heights: this.heights, total: this.steps.length, at: this.at, start: analysis.opening(this.item), middle: this.many && !this.item.log.teams ? 'Half' : 'Even',
      tags: bad.filter(i => worst.includes(i)).map(i => [i, SYMBOL[this.turns[i].grade]]), dots: bad.filter(i => !worst.includes(i)), text: i => `${this.place(i)}, ${this.told(i)}${this.heights[i] === undefined ? '' : ` ${percent(this.heights[i])} ${this.aim}`}` });
  },

  renderPanel() {
    $('panel').setAttribute('aria-busy', this.reading); // one announcement, not one per card
    $('panel').innerHTML = this.at === null ? this.summaryText() : this.turnText();
  },
  // What a choice gave away. Once the ending can be worked out it is a sure thing, not so many games in a hundred
  cost(t) { return !t.sure ? `${Math.max(1, Math.round(t.cost * 100))} in 100` : t.before < 1 ? 'a sure draw' : this.aim === 'to win' ? 'a sure win' : 'a sure escape'; },
  gave(t) {
    if (t.sure) return `It gave away ${this.cost(t)}.`;
    const n = Math.max(1, Math.round(t.cost * 100));
    return this.aim === 'to win' ? `It cost you ${n} more win${n === 1 ? '' : 's'} in 100.` : `It leaves you as the fool in ${n} more game${n === 1 ? '' : 's'} out of 100.`;
  },
  // A choice as a row says it
  short(i) {
    const { a, see } = this.steps[i], cards = cardsOf(a).map(tag).join('');
    return a.type === 'take' ? 'took the cards' : a.type === 'done' ? 'stopped there' : a.type === 'beat' ? `beat ${tag(a.on)} with ${cards}` : a.type === 'transfer' ? `passed it on with ${cards}` : `${see.table.length ? 'added' : 'attacked with'} ${cards}`;
  },

  summaryText() {
    if (this.reading) return `<h2>Reading the game…</h2><p>${this.turns.length} of ${this.steps.length} cards. The ridge above the table shows how good your chances were, and it fills in as I go.</p>`;
    const { item, many } = this, s = analysis.summary(this.steps, this.turns, item), { mine, worst } = s, them = this.them(), { me } = item, six = analysis.unswapped(this.steps, me);
    const row = (name, v) => { const w = Math.min(50, Math.abs(v) * 50); return `<b>${name}</b><span class="bar"><i style="width:${w}%;left:${v < 0 ? 50 - w : 50}%"></i></span><span></span>`; };
    const mark = i => gamecard.mark(this.names[i]), text = i => `<span>${this.place(i)}: ${this.short(i)}</span>`, trial = i => ({ turn: i, mark: mark(i), text: text(i), cost: this.cost(this.turns[i]) });
    const right = names.proudest(this.names, this.steps, this.turns, me), hardest = [...worst].sort((a, b) => this.turns[b].cost - this.turns[a].cost)[0], none = who => names.chose(this.steps, this.turns, who).filter(t => !names.one(t)).length;
    const one = card.lessonFor(worst.map(i => ({ title: this.lesson(i), cost: this.turns[i].cost }))), guess = worst.some(i => !this.turns[i].sure), sure = worst.some(i => this.turns[i].sure);
    return gamecard.summary({ facts: this.facts(), headline: analysis.headline(s, item, them), them: item.friend ? them : 'Computer',
      about: many ? '' : `<div class="rv-bars"><span class="ends"><span>Helped ${item.friend ? them : 'computer'}</span><span>Helped you</span></span><span></span>${row('Cards', s.cards)}${row('Choices', s.play)}</div>
        <p class="rv-note">The longer a bar, the more the cards, or what each of you chose, helped that side.</p>`,
      right: right !== undefined && { turn: right, mark: mark(right), text: text(right), cost: gamecard.NAMES[this.names[right]] },
      hardest: hardest !== undefined && trial(hardest), more: worst.filter(i => i !== hardest).map(trial),
      also: `${guess ? `<p class="rv-note">“12 in 100” means the better choice ${this.aim === 'to win' ? 'wins 12 more games in 100' : 'saves you from being the fool in 12 more games out of 100'}.</p>` : ''}${sure ? `<p class="rv-note">“${coach.upper(this.cost(this.turns[worst.find(i => this.turns[i].sure)]))}” means the deck was gone, and the better choice would have worked whatever anyone else did.</p>` : ''}${six === null ? '' : `<p>You held the six of trumps, and never changed it for ${coach.name(six)} under the deck.</p>`}${one ? card.lesson('durak', one.title, item.when, undefined, one.covers) : ''}`,
      mine: names.tally(this.names, this.steps, me), theirs: many ? null : names.tally(this.names, this.steps, 1 - me), others: [none(me), many ? 0 : none(1 - me)] });
  },

  // The lesson on a mistake of your own, if one fits
  lesson(i) { const t = this.turns[i]; return teach.lesson(this.steps[i].see, t.best.a, t.a, t.sure); },

  // What the card about the whole game says
  facts() {
    const { item, steps, turns } = this, { me, when } = item, won = analysis.result(item), own = this.names.filter((n, i) => turns[i] && this.mine(i)), old = store.get('ts-durak-accuracy') || {}, moves = steps[steps.length - 1].bout, after = `after ${moves} attacks`;
    return gamecard.facts({ game: 'Durak', bird: names.bird(own, steps, turns, me, won === 1), list: own, accuracy: names.accuracy(steps, turns, me), before: this.games.filter(g => g.when < when && old[g.when]).map(g => old[g.when]).slice(0, 10),
      won: won === .5 ? null : won === 1, moves, word: 'attack', thing: 'choice', them: this.them(true),
      ...(this.many && { ended: item.log.teams ? won === .5 ? `A draw ${after}` : `${won ? 'Your' : 'The other'} team won ${after}` : item.fool === null ? `Nobody was the fool ${after}` : won ? `You got out, ${after}` : `You were the fool ${after}` }) });
  },
  share() { gamecard.picture(this.facts()).catch(() => { $('status').textContent = 'The picture could not be made on this device.'; }); },

  // What a choice does, in words that can begin a sentence
  named(see, a) {
    if (a.type === 'take') return 'Taking the cards';
    if (a.type === 'done') return see.phase === 'taking' ? 'Adding nothing' : 'Stopping there';
    if (a.type === 'transfer') return `Passing it ${this.many ? 'on' : 'back'} with ${coach.name(a.card)}`;
    if (a.type === 'beat') return `Beating ${see.table.filter(p => p.by === null).length > 1 ? coach.name(a.on) : 'it'} with ${coach.name(a.card)}`;
    return `${see.table.length ? 'Adding' : 'Attacking with'} ${coach.names(a.cards)}`;
  },
  // The coach's reasons are about the best choice, so another one that is nearly as good is set beside it
  reason(i, t) {
    const { see } = this.steps[i];
    return t.grade === 'best' ? coach.why(see, coach.same(t.a, t.best.a) ? t.best : t.mine) : `${this.named(see, t.best.a)} would have been a little better. ${coach.why(see, t.best)}`;
  },

  turnText() {
    const i = this.at, s = this.steps[i], t = this.turns[i], a = this.attempt, worst = this.moments(), { n, prev, next } = card.around(worst, i), mine = this.mine(i);
    const to = turn => turn === undefined ? null : { do: 'open_turn', turn };
    const label = name => `${gamecard.mark(name)}${gamecard.NAMES[name]}`, name = this.names[i], { see } = s;
    const what = { attack: see.table.length ? 'adding a card' : 'attacking', beat: 'defending', transfer: 'defending', take: 'defending', done: 'adding a card', swap: 'swapping the six' }[s.kind];
    const top = title => card.top(title, `${this.place(i)}, ${what}${a && n && !this.reading ? `, ${n} of ${worst.length} to try` : ''}`, to(prev), to(next));
    if (t === undefined) return `${top('Still reading')}<p>I have not reached this card yet.</p>`;

    if (!a) {
      const other = this.many && !mine, them = this.table.who(s.v, s.seat);
      const title = s.kind === 'swap' ? 'A swap' : other ? coach.upper(them) : !t ? 'Only one choice' : name ? label(name) : 'Nothing left to gain';
      const text = s.kind === 'swap' ? 'Swapping never uses up a turn.' : other ? 'With more than two players I only look at your own choices.' : !t ? 'There was nothing to decide.' : !name ? 'The game was already decided, whatever was played here.'
        : mine ? this.reason(i, t) : analysis.bad(t) ? `${this.named(see, t.best.a)} would have been better for ${this.item.friend ? 'them' : 'the computer'}.` : name === 'slip' ? 'This was close to the best choice.' : `${this.them(true)} made the most of what they could see.`;
      return `${top(title)}<p>${text}</p><dl class="rv-path"><dt>Your chance ${this.aim === 'to win' ? 'of winning' : 'of getting out'} after this</dt><dd>${percent(this.heights[i])}</dd></dl>`;
    }

    const known = this.seen.has(i), tried = a.t, wrong = tried && analysis.bad(tried), show = x => x.type === 'take' ? 'Take' : x.type === 'done' ? 'Stop' : `<span class="rv-tags">${x.type === 'transfer' ? 'Pass ' : ''}${cardsOf(x).map(tag).join('')}</span>`;
    const two = card.two(wrong ? { do: 'retry', name: 'Try again', what: 'Put it back', ask: true } : { do: 'playMine', name: show(s.a), what: 'You chose', stand: `${percent(t.after)} ${this.aim}`, on: this.shown === 'mine' },
      known ? { do: 'playBest', name: show(t.best.a), what: 'Better', stand: `${percent(t.before)} ${this.aim}`, on: this.shown === 'best' } : { do: 'showBetter', name: 'Show me', what: 'What was better', ask: true });
    const hint = () => coach.hint({ ...see, six: null }, this.rated[i], 1).text; // swapping the six is not the question here
    const said = tried ? `<strong>${this.verdict(tried)}</strong> ${wrong ? hint() : this.reason(i, tried)}` : known ? `${this.named(see, t.best.a)} was better. ${coach.why(see, t.best)}` : `${this.gave(t)} ${hint()}`;
    // Not before you have tried or looked: its name could give the answer away
    const learn = (known || tried) && this.lesson(i);
    return `${top(label(name))}${two}${name === 'blunder' ? gamecard.blunder(`${this.item.when}:${i}`, 'choice') : ''}<p>${said}</p>${learn ? card.lesson('durak', learn, this.item.when, i) : ''}`;
  },
};

document.addEventListener('pointerdown', () => { sfx.wake().catch(() => {}); }, true);
review.start();
