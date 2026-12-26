// shell.js — the screen around a card game for two: whose turn, the coach, the
// computer's moves, inviting a friend, and moving the cards about.
//
// shell.start(game) wants:
//   id, scene, rules, coach { choose(view, strong) }
//   draw(view, ui)      the table as HTML. Cards carry data-card, and buttons data-tap
//   tap(value, view)    a card or place was tapped
//   status(view)        one line on what is happening
//   actions(view)       [[label, function, primary]]
//   told(event, view)   { say, sound, pace } for one thing that happened, or null
//   from(card, event)   selector of the place a new card comes from
//   hint(view, level)   { title, text, cards, more } when the coach is asked
//   judge(view, action) { title, text, symbol } after a move, or null
//   intro(view)         what the coach says before being asked
//   news(view)          { title, text } worth knowing even with the coach off (optional)
//   result(view, them)  { title, text } at the end
// A game whose coach takes time to think may answer choose, hint and judge with a
// promise, and mark a hint that did not come with failed. It then also gives asks(view): is there anything to ask the coach now?
// Optional: study(view) at the start of a turn, lost(state) for the New game
// question, dealing(view): when a hand is new, the cards on the table in the order they
// are dealt, [{ el, turn }] (turn: 'now' face up as it lands, 'last' once all are out),
// moved(event, view): called once the table shows an event, for motion of the game's own,
// finale(view): stages the end of a game before the result card comes, and returns what
// ending.begin() gave it, or null for no such moment,
// along(view): how much of the game is behind us, 0 to 1, for the light,
// options(): what a new game is started with, note(view): a line for the panel while playing a friend,
// won(view): did you win, true, false or null for neither, where winner(view) does not say so,
// For more than one computer player: aside(view) says whose turn it is, speed(view) how
// long to linger over what happens (1 is usual, and a tap then hurries things along),
// extra(state): something a computer player does out of turn, [action, seat] or null,
// standing(view): buttons that stay while others play, [[label, function]], see wish() and skipAhead(),
// friendly: what the Play a friend panel says, finished(view) once when
// a game ends. result may add more: links to put beside Play again.
// The computer sits in every seat but 0, and each choice comes from what that seat may see.
// options(true) is asked when the game is for friends.
// A page with two games in one gives kind(state): what is played there, or without a state what is
// chosen for playing alone; '' is the usual one. Each is saved on its own. It also gives left(state):
// what to say about a game of the other kind that waits half way, and chose(friend) once the card is closed.
// hints(view): how many times the coach can be asked about one move, if not twice.
// A game for more than two friends has party: { bots, first, choose, beat, tallied(view, tally, name) } and uses
// beat(view, seat): did you win against that seat, true, false or null for neither.
// party.js: choose is the name of the setting for how many play, asked again on the invitation.

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] || '';
const wait = ms => new Promise(done => setTimeout(done, document.hidden ? 0 : ms));

// Redraw, and let every card travel from where it was to where it is now
function redraw(el, html, from = () => null) {
  const box = e => e.getBoundingClientRect(), old = new Map(), focused = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.tap : null;
  for (const c of el.querySelectorAll('[data-card]')) old.set(c.dataset.card, box(c));
  const places = new Map([...el.querySelectorAll('[data-place]')].map(p => [p.dataset.place, box(p)]));
  lake.keep(el, () => { el.innerHTML = html; });
  if (focused) { const next = el.querySelector(`[data-tap="${focused}"]`); if (next) next.focus({ preventScroll: true }); }
  if (calm || document.hidden || !old.size) return;
  for (const c of el.querySelectorAll('[data-card]')) {
    const a = old.get(c.dataset.card) || places.get(from(c.dataset.card)), b = box(c);
    if (!a || !b.width) continue;
    const x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2;
    if (Math.abs(x) + Math.abs(y) < 3) continue;
    c.style.zIndex = 2;
    c.animate([{ transform: `translate(${x}px, ${y}px) scale(${a.height / b.height > .4 ? a.height / b.height : 1})` }, {}], { duration: 260, easing: 'cubic-bezier(.2, .7, .3, 1)' }).onfinish = () => { c.style.zIndex = ''; };
  }
}

// Send cards out from the deck, one after another. Resolves when they lie still;
// skip() puts them all in place at once.
function dealOut(cards, deck, gap) {
  const shuffle = sfx.lasts('cardshuffle') * 1000, each = Math.max(1, Math.round(80 / gap)); // a sound for each card, or for every other one if they fly fast
  const d = deck.getBoundingClientRect(), timers = [], FLY = 300, at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const turn = el => { // over on its long side: edge on, then the face
    el.animate([{ transform: 'none' }, { transform: 'scaleX(.04)' }], { duration: 90, easing: 'ease-in' }).onfinish = () => {
      el.classList.remove('down');
      el.animate([{ transform: 'scaleX(.04)' }, { transform: 'none' }], { duration: 130, easing: 'ease-out' });
    };
  };
  for (const { el } of cards) el.getAnimations().forEach(a => a.cancel()); // redraw() may be moving the same cards from the last hand
  let done, mix = null;
  const over = new Promise(r => { done = r; });
  cards.forEach(({ el, turn: when }, i) => {
    const b = el.getBoundingClientRect(), start = shuffle + i * gap;
    if (when) el.classList.add('down');
    el.style.zIndex = 3;
    el.animate([{ transform: `translate(${d.left + d.width / 2 - b.left - b.width / 2}px, ${d.top + d.height / 2 - b.top - b.height / 2}px) scale(${d.height / b.height})`, opacity: 0 }, { opacity: 1, offset: .05 }, { transform: 'none', opacity: 1 }],
      { duration: FLY, delay: start, fill: 'backwards', easing: 'cubic-bezier(.2, .7, .3, 1)' });
    if (i % each === 0) at(start + FLY * .55, () => sfx.play('card', { strength: .45 * (1 - .8 * i / cards.length) })); // fading away
    if (when === 'now') at(start + FLY, () => turn(el));
  });
  if (shuffle) { // the deck passes from hand to hand while it is heard
    sfx.play('cardshuffle');
    mix = deck.animate([{ transform: 'none' }, { transform: 'translateX(9px) rotate(2deg)', offset: .45 }, { transform: 'none' }], { duration: shuffle / 5, iterations: 5, easing: 'ease-in-out' });
  }
  const out = shuffle + (cards.length - 1) * gap + FLY, last = cards.filter(c => c.turn === 'last');
  last.forEach(({ el }, i) => at(out + 60 + i * 35, () => turn(el)));
  const skip = () => {
    timers.forEach(clearTimeout);
    sfx.hush();
    if (mix) mix.cancel();
    for (const { el } of cards) { el.getAnimations().forEach(a => a.cancel()); el.classList.remove('down'); el.style.zIndex = ''; }
    done();
  };
  at(out + 60 + last.length * 35 + 230, skip);
  return { over, skip };
}

const shell = {
  game: null,
  duel: null,
  shown: null,     // the view on screen; it may trail the game while things play out
  queue: [],
  busy: false,
  hold: false,     // only a backdrop for an invitation
  advice: null,    // what the coach last said
  asked: 0,        // how far the coach has been asked about this decision
  said: '',        // the last thing that happened
  told: [],        // cards the coach points at
  keys: false,     // playing with the keyboard
  run: 0,
  turn: 0,         // counts the times we looked whose turn it is, so only the last look counts
  deal: null,      // cards on their way out, or the end of a game playing out: { over, skip }
  due: false,      // a game has just ended, and its last moment is still to play
  sung: false,     // the sound of winning or losing has been heard
  noted: false,    // the end of this game has been counted
  skipped: false,  // the press that ended a deal should do nothing else, nor a second one straight after it
  skipAt: 0,
  wished: null,    // something the person may do out of turn, waiting for a pause
  rush: false,     // the person is out and wants to see the end
  hurry: false,    // a tap while the others play
  pressed: false,  // a button under or beside the table is being pressed, so nothing there may change or move
  cut: null,       // ends the wait there is now
  acts: 0,         // the person's moves, so that a late comment knows it is too late

  start(game) {
    this.game = game;
    this.key = `ts-${game.id}`;
    lake.picker($('light'));
    $('scene').innerHTML = game.scene;
    const prefs = store.get(`${this.key}-prefs`) || {}, boxes = [...document.querySelectorAll('[data-pref]')];
    prefs.coach = lake.help(prefs);
    $('level').value = prefs.level;
    if (!$('level').value) $('level').selectedIndex = 0;
    for (const b of boxes) if (b.type !== 'checkbox') { if ([...b.options].some(o => o.value === prefs[b.dataset.pref])) b.value = prefs[b.dataset.pref]; } else b.checked = 'off' in b.dataset ? prefs[b.dataset.pref] === true : prefs[b.dataset.pref] !== false; // data-off: off until chosen
    const keep = () => { store.set(`${this.key}-prefs`, Object.fromEntries([['level', $('level').value], ...boxes.map(b => [b.dataset.pref, this.pref(b.dataset.pref)])])); this.render(); };
    document.querySelector('[data-pref="coach"]').addEventListener('change', () => { this.acts++; Object.assign(this, { advice: null, asked: 0, told: [] }); }); // it starts afresh, and an answer on its way comes too late
    [$('level'), ...boxes].forEach(b => b.addEventListener('change', keep));
    sfx.box($('sound'), game.sample || 'place');
    window.addEventListener('pointerdown', e => { this.pressed = Boolean(e.target.closest && e.target.closest('#actions button, .dl-side button')); }, true); // before anything is redrawn
    window.addEventListener('pointerdown', () => { this.keys = false; if (!this.pressed && game.speed && !this.ready()) { this.hurry = true; if (this.cut) this.cut(); } });
    // It is over after the click. On a phone that comes a moment after the finger is lifted, and Safari
    // drops it if anything is redrawn in between. No click comes if the finger slid off the button
    const done = ms => { clearTimeout(this.lifting); if (this.pressed) this.lifting = setTimeout(() => { this.pressed = false; this.render(); }, ms); };
    window.addEventListener('pointerdown', () => clearTimeout(this.lifting), true);
    window.addEventListener('pointerup', () => done(400));
    for (const e of ['click', 'pointercancel']) window.addEventListener(e, () => done(0), true);
    for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => { this.skipped = Boolean(this.deal) || Date.now() - this.skipAt < 400; if (this.deal) { this.skipAt = Date.now(); this.deal.skip(); } }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && ['invite', 'join'].includes(this.cardKind)) this.leaveTable(); });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-tap], [data-do], [data-act]'), { skipped } = this;
      this.skipped = false;
      if (!b || b.disabled || (skipped && !b.dataset.do)) return;
      if (b.dataset.do) this[b.dataset.do]();
      else if (b.dataset.act) { const a = this.buttons[Number(b.dataset.act)]; if (a) a[1](); }
      else if (this.ready()) game.tap(b.dataset.tap, this.shown);
    });
    lake.twin({ key: () => this.hold || !this.duel || this.duel.net ? null : this.slot(this.kind(this.duel.t.s)), stop: () => { this.run++; }, reopen: () => this.solo(false, true) });
    const { code, saved } = net.table(`${this.key}-table`);
    if (code) {
      this.code = code;
      this.backdrop();
      const together = lasting.arriving(code); // from another game, with the friend you played there
      if (saved) this.sit(saved.name, saved.table, saved.host);
      else if (together) { this.two = true; this.sit(together.name, null, together.host); }
      else if (net.joining(code)) this.sit(net.account().name);
      else net.back(`${this.key}-table`, code).then(old => { if (old) this.sit(old.name, old.table, old.host); else { this.linked = true; counting.invited(); this.invitation('join'); } });
    } else { this.solo(false, ending.back()); if (net.meeting()) this.invite(); }
  },
  pref(name) { const b = document.querySelector(`[data-pref="${name}"]`); return !b ? false : b.type === 'checkbox' ? b.checked : b.value; },

  // ---- alone ----
  kind(s) { return this.game.kind ? this.game.kind(s) : ''; },
  slot(kind) { return `${this.key}${kind}-game`; },
  // again: go back to the result of a finished game, after a reload
  solo(fresh = false, again = false) {
    document.body.classList.remove('with-friend', 'inviting');
    this.hold = false;
    this.open(new Duel({ id: this.game.id, rules: this.game.rules, options: this.game.options, saved: fresh ? null : this.saved(again), keep: t => { store.set(this.slot(this.kind(t.s)), t); if (this.game.rules.over(t.s)) counting.ended('solo', undefined, this.kind(t.s)); }, show: f => this.take(f), change: () => this.render() }));
    if (fresh) { this.duel.keep(this.duel.t); counting.fresh(this.kind(this.duel.t.s)); }
  },
  // Otherwise a finished game is not carried on, unless you still have your last cards to count
  saved(again) {
    const t = store.get(this.slot(this.kind())), { game } = this;
    if (!t || !t.s || again || !game.rules.over(t.s)) return t;
    try { return game.covering && t.counted !== t.n && game.covering(game.rules.view(t.s, 0)) ? t : null; } catch (err) { return null; }
  },
  // New game beside the table: who you play and by what rules, on one card
  async newGame() {
    const { t } = this.duel, { game } = this, on = t.n && !game.rules.over(t.s);
    const now = this.kind(t.s), lose = !on ? '' : game.lost ? game.lost(t.s) : `You have ${t.s.scores[0]} and the computer has ${t.s.scores[1]}. This game will be lost.`;
    // The other kind of game may have been left half way: then you carry on with that one
    const waiting = () => { const old = this.kind() !== now && this.saved(); return old && old.n ? old : null; };
    const lost = !game.kind ? lose : () => { const old = waiting(); return old ? { text: game.left(old.s), yes: 'Carry on' } : { text: this.kind() === now ? lose : '' }; };
    const got = await newgame.ask({ many: Boolean(game.party), name: store.get('ts-name'), named: Boolean(net.account && net.account()), lost });
    if (!got) return;
    if (!got.friend) return this.solo(!waiting());
    if (game.chose) game.chose(now);
    this.invite(); // the card that opens a table, already filled in
    if ($('friend-name')) $('friend-name').value = got.name;
    const form = $('invite').querySelector('form'); // none when you are signed in and there is nothing to choose: the table is open
    if (form) form.requestSubmit();
  },
  open(duel) {
    this.run++;
    this.acts++; // what the coach is still working out was about the old game
    if (this.deal) this.deal.skip();
    if (this.duel) this.duel.stop();
    Object.assign(this, { deal: null, due: false, sung: false, duel, queue: [], busy: false, advice: null, asked: 0, said: '', told: [], shown: null, wished: null, rush: false, hurry: false });
    if (this.game.reset) this.game.reset();
    if (duel.t && this.game.recall) this.game.recall(duel.t);
    if (duel.playing) this.sung = duel.view.phase === 'over' && !(this.game.covering && this.game.covering(duel.view)); // heard before the reload
    if (duel.playing) this.take([{ e: null, v: duel.view }]);
  },
  // two: you came from another game with one friend, so nobody else is expected
  forTwo() { const { options } = this.game, { two } = this; return options && (() => two ? { ...options(true), ...(this.game.party && { players: 2, teams: false }) } : options(true)); },
  backdrop() {
    document.body.classList.add('with-friend', 'inviting');
    this.hold = true;
    this.open(new Duel({ id: this.game.id, rules: this.game.rules, options: this.forTwo(), other: 'Your friend', show: f => this.take(f) }));
  },

  // ---- what happens, one thing at a time ----
  ready() { return !this.busy && !this.hold && this.shown && this.duel.playing && this.duel.open && this.shown.waiting.includes(this.shown.me); },
  // Wait, unless the person hurries things along
  async pause(ms) {
    const { speed } = this.game, factor = this.rush ? 0 : !speed ? 1 : this.hurry ? .2 : speed(this.shown);
    if (!speed) return wait(ms);
    if (!factor) return;
    await Promise.race([wait(ms * factor), new Promise(done => { this.cut = done; })]);
    this.cut = null;
  },
  // Something done out of turn, by the person or a computer player. True if it happened
  between() {
    const { game, duel, wished } = this;
    if (this.hold || !duel.playing) return false;
    this.wished = null;
    if (wished && duel.act(wished)) return this.queue.length > 0;
    const x = duel.hosting && game.extra && game.extra(duel.t.s);
    return Boolean(x) && duel.minds(x[1]) && duel.answer(...x) && this.queue.length > 0;
  },
  wish(action) { if (this.ready()) this.act(action); else { this.wished = action; if (!this.busy) this.next(); } },
  skipAhead() { this.rush = true; if (this.cut) this.cut(); this.render(); },
  take(frames) { this.queue.push(...frames); if (!this.busy) this.next(); },
  async next() {
    const run = this.run, turn = ++this.turn;
    this.busy = true;
    while (this.queue.length || this.between()) {
      if (this.deal) { this.deal.skip(); this.deal = null; } // your friend wants another game already
      const { e, v } = this.queue.shift(), t = e && this.game.told(e, v);
      if (e || !this.shown) this.told = [];
      this.shown = v;
      if (t && t.say !== undefined) this.said = t.say;
      if (!e) this.said = '';
      if (v.phase !== 'over') this.due = this.sung = this.noted = false;
      else if (e && !this.sung) this.due = true;
      if (e && v.phase === 'over' && !this.noted) { this.noted = true; counting.played(); if (!this.duel.hosting) counting.stayed(this.code); this.report(v); }
      if (e && v.phase === 'over' && this.game.finished) this.game.finished(v);
      this.render(e);
      if (e && this.game.moved) this.game.moved(e, v);
      this.deal = this.dealing(e, v);
      if (this.deal) {
        $('status').textContent = this.said;
        await this.deal.over;
        if (run !== this.run) return;
        this.deal = null;
        continue;
      }
      if (t && t.sound && !this.rush) sfx.play(t.sound, { option: t.clip });
      if (t && t.pegs) sfx.play('peg', { after: t.sound ? .4 : 0 });
      if (t && t.pace && !this.hold) await this.pause(calm ? t.pace * .7 : t.pace);
      if (run !== this.run) return;
    }
    this.busy = false;
    this.render();
    if (this.ready()) { this.hurry = false; if (this.game.study && this.pref('coach') !== 'off') this.game.study(this.shown); }
    const seat = this.shown.waiting.find(i => this.duel.minds(i)); // a computer player
    if (this.hold || seat === undefined) return;
    await this.pause(this.shown.phase === 'show' ? 0 : 650);
    if (run !== this.run || turn !== this.turn || this.busy || !this.duel.minds(seat)) return;
    const { rules, coach } = this.game, { n } = this.duel.t;
    const slow = setTimeout(() => { if (run === this.run && !this.busy && this.duel.t.n === n) $('status').textContent = this.game.slow ? this.game.slow() : 'The computer is thinking…'; }, 1200);
    const choice = await coach.choose(rules.view(this.duel.t.s, seat), $('level').value === 'strong');
    clearTimeout(slow);
    if (run === this.run && this.duel.t.n === n) this.duel.answer(choice, seat);
  },
  // Tell the server how a game with friends ended
  report(v) {
    const { duel, game } = this;
    if (!duel.net) return;
    const won = duel.many ? i => game.party.beat(v, i) : () => (v.winner === null ? null : v.winner === v.me);
    net.friends('result', duel.round, duel.others.map(({ i, cid }) => { const w = won(i); return [cid, w === null ? '' : w ? 'me' : 'them']; }));
  },
  // A new hand goes out card by card. Null if there is nothing to deal.
  dealing(e, v) {
    const { game, duel } = this, fresh = e ? e.type === 'deal' : !(duel.t || duel.seen).n; // not a game picked up again
    if (!game.dealing || calm || document.hidden || this.hold || !fresh) return null;
    const deck = $('table').querySelector('[data-place="deck"] .card'), cards = game.dealing(v);
    return deck && cards ? dealOut(cards, deck, game.gap) : null;
  },
  // Go back to an earlier state of a game against the computer
  rewind(s) {
    const { duel } = this;
    this.run++;
    this.acts++;
    duel.t.s = s;
    duel.t.n++;
    duel.keep(duel.t);
    Object.assign(this, { queue: [], busy: false, advice: null, asked: 0, said: '', told: [] });
    this.take([{ e: null, v: duel.view }]);
  },

  // The person's move
  act(action) {
    if (!this.ready()) return;
    const verdict = !this.duel.net && this.pref('coach') === 'comments' && action.type !== 'ready' ? this.game.judge(this.shown, action) : null, was = this.advice, late = verdict && verdict.then, now = ++this.acts;
    this.advice = late ? null : verdict;
    this.asked = 0;
    this.told = [];
    if (!this.duel.net) counting.begun('solo', undefined, this.kind(this.duel.t.s));
    const done = this.duel.act(action);
    if (done && !this.duel.hosting) counting.joined(this.code);
    if (done && action.type !== 'ready') lake.stir();
    if (!done) this.advice = was;
    else if (late) verdict.then(a => { if (a && now === this.acts && !this.advice) { this.advice = a; this.render(); } });
  },
  playAgain() { this.acts++; this.rush = this.hurry = false; if (this.game.reset) this.game.reset(); this.advice = null; if (!this.duel.net) counting.fresh(this.kind(this.duel.t.s)); this.duel.act({ type: 'again' }); this.render(); },

  // ---- drawing ----
  render(event = null) {
    const { game, duel, shown: v } = this;
    if (!v || this.deal) return; // a deal is drawn once, and again when it is over
    this.whereKeys();
    redraw($('table'), game.draw(v, this), card => event ? game.from(card, event, v) : null);
    if (game.along) lake.along(this.hold ? null : v.phase === 'over' ? 1 : game.along(v));
    const mine = this.ready(), still = mine || (!this.busy && game.covering && game.covering(v)); // you may have something to finish after the last card
    const theirs = Array.isArray(v.waiting) && v.waiting.length && !v.waiting.includes(v.me);
    const stall = this.hold || !duel.net || v.phase === 'over' ? '' : duel.down ? 'Your connection dropped. Trying again…' : duel.left ? duel.many ? `${this.them()} closed the table, so this game has ended.` : `${this.them()} left the table.` : !duel.here && (theirs || !duel.hosting) ? `${this.them()} is away. The game waits for them.` : '';
    $('status').textContent = this.hold ? '' : stall || (still || !this.said ? [this.said, theirs ? (game.aside && game.aside(v)) || `${this.them()} to play.` : game.status(v, this)].filter(Boolean).join(' ') : this.said);
    if (!this.pressed) {
      let buttons = still ? game.actions(v, this) : theirs && !this.busy && game.anytime && duel.net && duel.open ? game.anytime(v) : [];
      if (game.standing && !this.hold && v.phase !== 'over') buttons = [...buttons, ...game.standing(v)];
      const html = buttons.map(([label, , primary, off, wide], i) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}${wide ? ' wide' : ''}" data-act="${i}" ${off ? 'disabled' : ''}>${label}</button>`).join('');
      this.buttons = buttons;
      if ($('actions').dataset.html !== html) { $('actions').innerHTML = html; $('actions').dataset.html = html; }
    }
    this.company(v);
    this.renderOver();
    const off = !this.hold && !duel.net && this.pref('coach') === 'off', news = off && game.news ? game.news(v) : null;
    if (!this.pressed) {
      $('coach').hidden = off && !news;
      $('coach').innerHTML = this.hold || duel.net ? this.friendPanel() : off ? (news ? `<h2>${news.title}</h2><p>${news.text}</p>` : '') : this.coachPanel(v, mine);
    }
    reactions.update(this.hold || !duel.net ? null : { me: v.me, others: duel.others.map(({ i, cid }) => ({ cid, seat: i, name: duel.many ? duel.nameOf(i) : this.them() })), over: v.phase === 'over' });
    lake.call('turn', mine && duel.net ? 'Your turn' : '');
    strip.update({ mine, friend: !!duel.net, away: this.hold || !!this.overHtml, off, coach: !this.hold && !duel.net && !off, asked: this.asked > 0, thinking: this.thinking });
    this.refocus(mine);
  },
  // Playing with the keyboard: when what you were on is gone, go to what comes next
  whereKeys() {
    const el = document.activeElement;
    if (el && el !== document.body) this.keys = ['table', 'actions', 'over', 'coach'].some(id => $(id).contains(el)) && el.matches(':focus-visible');
  },
  refocus(mine) {
    if (!this.keys || document.activeElement !== document.body) return;
    const to = $('over').querySelector('button') || (mine && (document.querySelector('#actions .primary:not(:disabled)') || $('table').querySelector('[data-tap]:not(:disabled)')));
    if (to) to.focus({ preventScroll: true });
  },
  // One friend at the table: how the two of you stand, and whether you may go on to another game
  company(v) {
    const { duel } = this, [o] = duel.net ? duel.others : [];
    lasting.update(this.hold || !o || duel.many ? null : { cid: o.cid, name: this.them(), mine: duel.name, key: `${this.key}-table`, over: v.phase === 'over', won: { win: true, lose: false, draw: null }[v.phase === 'over' ? this.how(v) : 'draw'] });
  },
  renderOver() {
    const { game, duel, shown: v } = this, done = v.phase === 'over' && !this.busy && !this.hold && !(game.covering && game.covering(v));
    let html = '';
    if (done && this.due) {
      this.due = false;
      if (this.finale(v)) return;
    }
    if (done) {
      const r = game.result(v, this.them()), { mine, yes, no } = duel.net ? duel.votes : {}, closed = duel.many && duel.left, add = duel.net ? net.friends('after', duel.others.map(o => o.cid)) + reactions.thanks() : '';
      const next = lasting.card();
      html = `<div class="lk-paper" role="dialog" aria-label="The game is over">${closing.draw(game.id, this.how(v))}<h2>${next ? next.title : r.title}</h2>${next && !next.text ? '' : `<p>${next ? next.text : r.text}</p>`}${lasting.score()}${!duel.net || closed || next ? '' : mine ? `<p>Waiting for ${listed(no)} to say yes…</p>` : yes.length ? `<p><strong>${listed(yes)} want${yes.length > 1 ? '' : 's'} to play again.</strong></p>` : ''}
        ${next && next.buttons !== null ? next.buttons && `<div class="dl-buttons">${next.buttons}</div>` : (closed || (duel.net && mine)) && !r.more && !add && !lasting.button() ? '' : `<div class="dl-buttons">${closed || (duel.net && mine) ? '' : '<button type="button" class="lk-btn primary" data-do="playAgain">Play again</button>'}${lasting.button()}${add}${r.more || ''}</div>`}</div>`;
      this.sing(v);
    }
    if ($('over').innerHTML !== html && this.overHtml !== html) {
      $('over').innerHTML = html;
      if (html && this.overHtml !== undefined) $('over').scrollIntoView({ block: 'nearest', behavior: lake.calm.matches ? 'auto' : 'smooth' }); // a small screen may end above its buttons
    }
    this.overHtml = html;
  },
  // The last moment of a game. The table stays as it is until it is over.
  // 'win', 'lose' or 'draw', for the picture beside the result
  how(v) {
    const winner = this.game.winner ? this.game.winner(v) : v.winner, won = this.game.won ? this.game.won(v) : winner === null ? null : winner === v.me;
    return won === null ? 'draw' : won ? 'win' : 'lose';
  },
  finale(v) {
    const show = this.game.finale && this.game.finale(v);
    if (!show) return false;
    this.deal = show;
    show.over.then(() => {
      if (this.deal !== show) return;
      this.deal = null;
      this.render();
    });
    return true;
  },
  sing(v) {
    if (this.sung) return;
    this.sung = true;
    const won = this.game.won ? this.game.won(v) : v.winner === null ? null : v.winner === v.me;
    sfx.play(won === null ? 'turn' : won ? 'win' : 'lose');
  },
  them() { return this.duel.net ? this.duel.them || 'Your friend' : 'The computer'; },
  label() { return this.duel.net ? this.them() : this.hold ? 'Your friend' : 'Computer'; }, // beside a score

  // The coach waits to be asked: first a nudge, then the answer
  coachPanel(v, mine) {
    const steps = this.game.hints ? this.game.hints(v) : 2;
    const a = this.advice || this.game.intro(v, this), can = mine && !this.thinking && (this.game.asks ? this.game.asks(v) : this.game.hint(v, 1));
    return `<h2>${a.symbol ? `<span class="verdict">${a.symbol}</span>` : ''}${a.title}</h2>${[].concat(a.text).map(t => `<p>${t}</p>`).join('')}
      ${can && this.asked < steps ? `<div class="dl-buttons"><button type="button" class="lk-btn" data-do="ask">${!this.asked ? 'Give me a hint' : this.asked === steps - 1 ? 'Show me' : 'Another hint'}</button></div>` : ''}`;
  },
  async ask() {
    const v = this.shown, { acts } = this;
    let h = this.ready() && !this.thinking && this.asked < (this.game.hints ? this.game.hints(v) : 2) && this.game.hint(v, this.asked + 1);
    if (h && h.then) {
      this.thinking = true;
      const slow = setTimeout(() => { if (acts === this.acts) { this.advice = { title: 'Looking at the board…', text: '' }; this.render(); } }, 250);
      h = await h;
      clearTimeout(slow);
      this.thinking = false;
      if (acts !== this.acts || v !== this.shown) return this.render();
    }
    if (!h) return;
    if (!h.failed) this.asked++; // no answer came, so the next one is still the first
    this.advice = h;
    this.told = h.cards || [];
    this.render();
  },

  // ---- a friend ----
  link() { return `${location.origin}${location.pathname}?room=${this.code}`; },
  friendPanel() {
    const d = this.duel, name = d.them || 'your friend';
    this.offer = d.offer; // who the buttons below let in, and where
    if (this.hold || !d.playing) return `<h2>${this.game.party ? 'Play with friends' : 'Play a friend'}</h2><p>${this.game.friendly || 'You each see your own cards, and the table between you.'}</p>`;
    const knock = d.knock ? `<p><strong>${d.knock.name} would like to take ${name}’s place.</strong> If ${name} opened the link again on another device, this may be them.</p>
      <div class="dl-buttons"><button type="button" class="lk-btn primary" data-do="letIn">Let them in</button><button type="button" class="lk-btn" data-do="turnAway">No</button></div>` : '';
    if (d.many) return this.tablePanel();
    const place = d.down ? '<p><strong>Your connection dropped.</strong> Trying to get back to the table…</p>'
      : d.left ? `<p><strong>${name} left the table.</strong> ${d.hosting ? 'They can take their place again with the same link.' : 'Ask them for a new link to play again.'}</p>`
      : !d.here ? `<p><strong>${name} is away.</strong> Their place is kept. They can come back with the same link:</p><p><input readonly value="${this.link()}" aria-label="Link to this table" onfocus="this.select()"></p>` : '';
    return `<h2>Playing ${name}</h2>${net.friends('face', (d.others[0] || {}).cid)}${knock || place}<p>${lasting.line() || (d.wins[0] + d.wins[1] ? `Games won: you ${d.wins[0]}, ${name} ${d.wins[1]}.` : 'First game.')} ${this.game.note ? `${this.game.note(this.shown)} ` : ''}There is no coach when you play a friend.</p>`;
  },
  // Three or four at the table: who is there, and how the games have gone
  tablePanel() {
    const d = this.duel, v = this.shown, [k] = d.hosting ? d.knocks : [], away = d.everyone.filter(p => p.is === 'away'), left = d.everyone.filter(p => p.is === 'left');
    const link = `<p><input readonly value="${this.link()}" aria-label="Link to this table" onfocus="this.select()"></p>`, are = l => l.length > 1 ? 'are' : 'is', names = l => listed(l.map(p => p.name));
    const spare = k && d.everyone[d.spare()];
    const news = k ? `<p><strong>${k.name} would like to join.</strong> ${spare.is === 'computer' ? `They would play on with ${spare.name}’s cards, which the computer has now.` : `They would take ${spare.name}’s place. If ${spare.name} opened the link again on another device, this may be them.`}</p>
      <div class="dl-buttons"><button type="button" class="lk-btn primary" data-do="letIn">Let them in</button><button type="button" class="lk-btn" data-do="turnAway">No</button></div>`
      : d.down ? '<p><strong>Your connection dropped.</strong> Trying to get back to the table…</p>'
      : d.left ? `<p><strong>${d.them} closed the table.</strong> Ask them for a new link to play again.</p>`
      : !d.here ? `<p><strong>${d.them} is away.</strong> The game runs in their browser, so it waits until they are back.</p>`
      : away.length ? `<p><strong>${names(away)} ${are(away)} away.</strong> The computer plays for them until they are back. They can use the same link:</p>${link}`
      : left.length ? `<p><strong>${names(left)} left.</strong> The computer plays on for them.</p>` : '';
    const rows = d.everyone.map((p, i) => ({ p, i })).map(({ p, i }) => `<li><span>${i === d.me ? 'You' : p.name}${net.friends('mark', p.cid)}</span><small>${[this.game.party.side(v, i), i === d.me ? '' : { computer: 'computer', away: 'away', left: 'left' }[p.is] || ''].filter(Boolean).join(', ')}</small></li>`).join('');
    return `<h2>At the table</h2>${news}<ul class="dl-people">${rows}</ul><p>${this.game.party.tallied(v, d.tally, i => i === d.me ? 'you' : d.nameOf(i))} ${this.game.note ? `${this.game.note(v)} ` : ''}There is no coach when you play with friends.</p>`;
  },
  startTable() { this.friend.start(); },
  shiftSeats() { this.friend.shift(); this.invitation('wait'); },
  letIn() { this.duel.letIn(true, this.offer); },
  turnAway() { this.duel.letIn(false, this.offer); },
  invite() {
    this.linked = false;
    this.backdrop();
    if (net.account() && (net.wanted || !this.game.party)) this.openTable(net.account().name); else this.invitation('invite'); // nothing to choose, or a friend was chosen and the rest is as you play the computer
  },
  openTable(name) {
    this.two = false;
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => letters[b % letters.length]).join('');
    history.replaceState(null, '', `?room=${this.code}`);
    if (this.game.party) this.backdrop(); // as many places as were chosen
    this.sit(name);
  },
  sit(name, saved = null, host = null) {
    const keep = (table, host = null) => {
      net.keep(`${this.key}-table`, { code: this.code, name, table, host });
      if (table && table.s && table.n) counting[this.game.rules.over(table.s) ? 'ended' : 'begun']('friend', this.code, this.kind(table.s)); // the host counts for both
    };
    keep(saved, host);
    const { party } = this.game, duel = new (party ? Party : Duel)({ ...party, id: this.game.id, rules: this.game.rules, options: this.forTwo(), net, name, saved, keep, change: () => { if (duel === this.duel) { this.render(); if (!this.busy && this.shown && this.shown.waiting.some(i => duel.minds(i))) this.next(); } if (duel === this.friend && !this.shownFriend) this.invitation('wait'); },
      show: frames => {
        if (!this.shownFriend) { // the game begins: clear the invitation away
          this.shownFriend = true;
          this.invitation(null);
          this.hold = false;
          document.body.classList.remove('inviting');
          this.open(duel);
        } else this.take(frames);
      } });
    this.friend = duel;
    this.shownFriend = false;
    this.invitation('wait');
    net.join(this.code, duel.handlers(), host);
  },
  async leaveTable() {
    const d = this.friend, playing = d && this.shownFriend && d.playing && !d.left;
    if (playing && !this.game.rules.over(d.hosting ? d.t.s : d.view) && !await lake.ask({ title: 'Leave the table?', text: !d.many ? `This ends your game with ${d.them}.` : d.hosting ? 'You opened this table, so the game ends for everyone.' : 'The computer will play your cards from here.', yes: 'Leave the table', no: 'Keep playing' })) return;
    if (playing) await d.leave();
    if (d !== this.friend) return;
    if (this.friend) this.friend.stop();
    net.leave();
    net.wanted = null;
    this.two = false;
    lasting.alone();
    this.friend = this.code = null;
    net.keep(`${this.key}-table`, null);
    history.replaceState(null, '', location.pathname);
    this.invitation(null);
    this.solo();
    const again = document.querySelector('.ctl-new');
    if (again && document.activeElement === document.body) again.focus({ preventScroll: true });
  },

  // Before a game for three or four: who has come, and the link for the others
  seating(d, cancel) {
    const here = d.everyone.filter(p => p.is !== 'computer').length, { side } = this.game.party, { teams, me } = d;
    const rows = d.everyone.map((p, i) => `<li><span>${p.name}${i === d.me ? '' : net.friends('mark', p.cid)}</span><small>${[i === d.me ? 'you' : p.is === 'computer' ? 'computer' : '', side({ teams, me }, i)].filter(Boolean).join(', ')}</small></li>`).join('');
    return d.hosting ? `<h2>Your table</h2><p>${net.account() ? 'Invite friends who are here, or send them the link' : 'Send your friends the link'}. The computer plays in any place that is still empty.</p><div data-friends></div>${bring.ways()}
        <ul class="dl-people">${rows}</ul>
        <div class="dl-buttons">${bring.buttons(here < 2)}<button type="button" class="lk-btn ${here > 1 ? 'primary' : ''}" data-do="startTable" ${here > 1 ? '' : 'disabled'}>Start the game</button>${teams && here > 1 ? '<button type="button" class="lk-btn" data-do="shiftSeats">Change partners</button>' : ''}${cancel('Cancel')}</div><p>The game runs in this tab, so keep it open.</p>`
      : `<h2>You are at the table</h2><p>${d.them} starts the game when everyone is here.</p><ul class="dl-people">${rows}</ul><div class="dl-buttons">${cancel('Leave the table')}</div>`;
  },

  // The card over the table
  invitation(card) {
    this.cardKind = card;
    const el = $('invite'), d = this.friend, cancel = label => `<button type="button" class="lk-btn" data-do="leaveTable">${label}</button>`;
    const name = net.account() ? '' : '<label>Your name <input id="friend-name" maxlength="16" autocomplete="nickname" placeholder="Player"></label>';
    const { party } = this.game, setting = party && document.querySelector(`[data-pref="${party.choose}"]`), friends = party ? 'your friends' : 'your friend';
    let html = '';
    if (card === 'invite') html = `<h2>${party ? 'Play with friends' : 'Play a friend'}</h2><p>Open a table and send ${friends} the link. Your game against the computer is kept for later.</p><form>${name}${setting ? `<label>Players <select id="friend-count">${setting.innerHTML}</select></label>` : ''}<div class="dl-buttons"><button class="lk-btn primary">Open a table</button>${cancel('Cancel')}</div></form>`;
    if (card === 'join') html = `<h2>A friend has invited you</h2><p>${net.account() ? 'T' : 'Pick a name and t'}ake your place at the table.</p><form>${name}<div class="dl-buttons"><button class="lk-btn primary">Join the game</button>${cancel('Play the computer')}</div></form>`;
    if (card === 'wait') html = d.full ? `<h2>This table is full</h2><p>${party ? 'There is no free place here' : 'Two people are already playing here'}. Ask your friend for a new link, or open a table of your own.</p><div class="dl-buttons">${cancel('Play the computer')}</div>`
      : lasting.coming && !d.left ? `<h2>Waiting for ${lasting.coming}</h2><p>They are on their way from the other game.</p><div class="dl-buttons">${cancel('Cancel')}</div>`
      : d.waiting ? `<h2>Asking to join…</h2><p>A game is under way and ${party ? 'the person who opened the table has to let you in' : 'one player has dropped out. The other player can let you take their place'}.</p><div class="dl-buttons">${cancel('Cancel')}</div>`
      : d.many && !d.down && d.here && !d.left ? this.seating(d, cancel)
      : d.left ? `<h2>The table is closed</h2><p>Ask your friend for a new link, or play the computer.</p><div class="dl-buttons">${cancel('Play the computer')}</div>`
      : d.t && !d.down && this.linked ? `<h2>Nobody else is here yet</h2><p>The game starts when your friend is back at the table. If they have closed it, ask them for a new link.</p><div class="dl-buttons">${cancel('Play the computer')}</div>`
      : d.t && !d.down ? `<h2>Waiting for your friend</h2><p>${net.account() ? 'Invite a friend who is here, or send them the link' : 'Send them the link'}. The game starts as soon as they join, and it runs in this tab, so keep it open.</p><div data-friends></div>${bring.ways()}
        <div class="dl-buttons">${bring.buttons()}${cancel('Cancel')}</div>`
        : net.host && !d.down && !d.here ? `<h2>Your friend is away</h2><p>The game carries on when they come back to the table.</p><div class="dl-buttons">${cancel('Leave the table')}</div>`
        : `<h2>Finding the table…</h2><p>This takes a moment.</p><div class="dl-buttons">${cancel('Cancel')}</div>`;
    if (!card) { net.friends('over'); bring.over(); }
    if (html === this.cardHtml) { net.friends('fill'); bring.fill(); return; } // leave it alone while someone is using it
    this.cardHtml = html;
    el.innerHTML = html && `<div class="lk-paper" role="dialog" aria-label="Play a friend">${html}</div>`;
    net.friends('fill');
    bring.fill();
    const count = $('friend-count');
    if (count) { count.value = setting.value; count.addEventListener('change', () => { setting.value = count.value; setting.dispatchEvent(new Event('change')); }); }
    const input = $('friend-name'), form = el.querySelector('form');
    if (input) { input.value = store.get('ts-name') || ''; input.focus({ preventScroll: true }); }
    if (form) form.addEventListener('submit', e => {
      e.preventDefault();
      const mine = input ? cleanName(input.value) || 'Player' : net.account().name;
      if (input) store.set('ts-name', mine);
      if (card === 'invite') {
        this.openTable(mine);
      } else this.sit(mine);
    });
  },
};
