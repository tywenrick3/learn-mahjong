// play.js — cribbage at the table: what you see, tap and hear

const cribbage = {
  ...talk,
  id: 'cribbage',
  scene: lake.scene('pier'),
  rules: crib,
  coach: { choose: (v, strong) => strong && v.phase !== 'show' ? brain.rate(v).then(rated => rated[0].a) : coach.choose(v, false) },
  picked: [],     // two cards for the crib
  guess: null,    // while you count your own hand: a number
  counted: null,  // which hand you have already counted
  lit: null,      // a scoring line you are pointing at
  kept: null,     // when the game that has just ended was put away for review.html

  reset() { Object.assign(this, { picked: [], guess: null, counted: null, lit: null, kept: null }); },
  // Keep the last games for review.html
  finished(v) {
    if (!v.log) return;
    const kept = store.get('ts-cribbage-finished'), list = Array.isArray(kept) ? kept : [];
    this.kept = Date.now();
    store.set('ts-cribbage-finished', [...list, { when: this.kept, me: v.me, winner: v.winner, scores: v.scores, log: v.log, ...(shell.duel.net && { friend: shell.them() }) }].slice(-20));
  },
  mineToCount(v, ui) { return v.show && v.show.seat === v.me && ui.pref('count') && this.counted !== `${v.round}-${v.show.at}`; },
  covering(v) { return this.mineToCount(v, shell); },
  // After a reload: the last hand of a finished game is not counted twice
  recall(t) { const { round, show } = crib.view(t.s, 0); if (show && t.counted === t.n) this.counted = `${round}-${show.at}`; },

  along: v => Math.max(...v.scores) / 121,
  moved(e) { if (e.type === 'play') lake.ripple(() => document.querySelector(`.cb-pile [data-card="${Number(e.card)}"]`), '#table', 270); },

  // The winning peg walks its last holes home. If it is yours, the lighthouse sweeps the table
  finale(v) {
    const show = ending.begin(), won = v.winner === v.me, pegs = document.querySelectorAll('.cb-board .front'), peg = pegs[won ? 0 : 1];
    if (!show) return null;
    const from = Math.max(v.back[v.winner], 121 - 12), steps = 121 - from, walk = steps * 115, spot = n => { const [x, y] = draw.hole(n, won ? 0 : 1); return `translate(${x}px, ${y}px)`; };
    const frames = [];
    for (let n = from; n < 121; n++) frames.push({ transform: `${spot(n)} scale(1)` }, { transform: `${spot(n + .5 > 120 ? 121 : n)} scale(1.5)` });
    show.move(peg, [...frames, { transform: `${spot(121)} scale(1)` }], { duration: walk, delay: 200 });
    for (let i = 1; i <= steps; i++) show.at(200 + i * 115 - 25, () => sfx.play('peg', { strength: i === steps ? 1 : .5 }));
    show.move(peg, [{ transform: spot(121) }, { transform: `${spot(121)} scale(1.9)` }, { transform: spot(121) }], { duration: 420, delay: 200 + walk, fill: 'none', easing: 'ease-in-out' });
    show.at(200 + walk, () => shell.sing(v));
    if (won) show.at(300 + walk, () => this.beam(show));
    show.end(walk + (won ? 2150 : 900));
    return show;
  },
  beam(show) {
    const sheet = ending.sheet(show, document.querySelector('.dl-table')), box = sheet.getBoundingClientRect(), lamp = ([...document.querySelectorAll('.dl-scene .lk-lamp')].map(x => x.getBoundingClientRect()).find(r => r.width) || { width: 0 }), long = Math.hypot(box.width, box.height);
    const el = document.createElement('i');
    el.className = 'cb-beam';
    el.style.cssText = `left:${lamp.width ? lamp.left + lamp.width / 2 - box.left : 0}px;top:${lamp.width ? lamp.top + lamp.height / 2 - box.top : 0}px;width:${long}px;height:${long * .3}px;margin-top:${long * -.15}px`;
    sheet.append(el);
    const at = deg => `rotate(${deg}deg)`;
    show.move(el, [{ transform: at(-12), opacity: 0 }, { opacity: .45, offset: .18 }, { opacity: .45, offset: .8 }, { transform: at(150), opacity: 0 }], { duration: 1900, fill: 'both', easing: 'cubic-bezier(.4, 0, .6, 1)' });
  },

  // One card at a time, and whoever is not dealing gets the first
  gap: 75,
  sample: 'card',
  dealing(v) {
    if (v.phase !== 'discard' || v.crib.length || v.hands.some(h => h.length !== 6)) return null;
    const of = row => [...document.querySelectorAll(`#table ${row} .card`)], mine = of('.cb-hand').map(el => ({ el, turn: 'last' })), theirs = of('.cb-them').map(el => ({ el }));
    const [a, b] = v.dealer === v.me ? [theirs, mine] : [mine, theirs];
    return a.flatMap((c, i) => [c, b[i]]);
  },

  // ---- tapping ----
  tap(what, v) {
    if (what === 'more' || what === 'less') { this.guess = Math.max(0, Math.min(29, (this.guess || 0) + (what === 'more' ? 1 : -1))); shell.render(); return; }
    if (what.startsWith('line')) { const k = Number(what.slice(4)); this.lit = this.lit === k ? null : k; shell.render(); return; }
    const c = Number(what);
    if (v.phase === 'play') { shell.act({ type: 'play', card: c }); return; }
    if (v.phase !== 'discard') return;
    this.picked = this.picked.includes(c) ? this.picked.filter(x => x !== c) : [...this.picked.slice(-1), c];
    sfx.play('cardlift');
    shell.render();
  },

  status(v, ui) {
    if (v.phase === 'discard') return `Choose two cards for ${v.dealer === v.me ? 'your' : 'their'} crib.`;
    if (v.phase === 'play') return 'Your turn: play a card.';
    if (this.mineToCount(v, ui)) return 'Count your cards.'; // also when these points win the game
    return '';
  },
  actions(v, ui) {
    if (v.phase === 'discard') return [[v.dealer === v.me ? 'Throw to my crib' : 'Throw to their crib', () => { const cards = this.picked; this.picked = []; shell.act({ type: 'discard', cards }); }, true, this.picked.length !== 2]];
    if (this.mineToCount(v, ui)) return [['That’s my count', () => this.check(v), true]];
    if (v.phase !== 'show') return [];
    return [[v.show.at === 2 ? 'Next deal' : `On to ${v.dealer === v.me ? 'my' : 'their'} ${v.show.at ? 'crib' : 'hand'}`, () => { this.lit = null; this.guess = null; shell.act({ type: 'ready' }); }, true]];
  },
  check(v) {
    const right = crib.total(v.show.items), n = this.guess || 0;
    this.counted = `${v.round}-${v.show.at}`;
    if (v.phase === 'over' && !shell.duel.net) { const { t } = shell.duel; t.counted = t.n; shell.duel.keep(t); }
    const missed = v.show.items.map(i => (KIND[i.kind] || '').toLowerCase());
    shell.advice = n === right ? { symbol: '✓', title: 'You counted it exactly', text: right ? `${points(right)}, all found.` : 'Right, it scores nothing.' }
      : { title: `It is worth ${right}`, text: n < right ? `You found ${n}. Go down the list and tap each line to see its cards: ${list([...new Set(missed)])}. Going in the same order every time, fifteens, then runs, then pairs, stops you missing any.` : !right ? `You counted ${n}, but nothing here makes a score.` : `You counted ${n}. Something was counted twice, or a set does not quite add up. Tap a line to see its cards.` };
    sfx.play('peg');
    shell.render();
  },

  // ---- what happened ----
  told(e, v) {
    const mine = e.seat === v.me, who = mine ? 'You' : shell.them(), s = mine ? '' : 's';
    const got = e.items && e.items.length ? ` and score${s} ${Number(e.points) || 0} for ${list(e.items.map(i => NOUN[i.kind] || ''))}` : '';
    switch (e.type) {
      case 'discard': return { say: mine ? 'You threw two cards.' : `${who} threw two cards.`, sound: 'card', pace: 450 };
      case 'cut': return { say: e.points ? `The starter is a jack: ${mine ? 'you get' : `${who} gets`} 2 for dealing.` : '', sound: 'cardturn', pegs: e.points > 0, pace: e.points ? 1500 : 700 };
      case 'play': return { say: `${mine ? 'You make' : `${who} makes`} ${Number(e.count) || 0}${got}.`, sound: 'card', pegs: e.points > 0, pace: e.points ? 1200 : 650 };
      case 'go': return { say: mine ? 'You cannot play without passing 31, so you say “go”.' : `${who} say${s} “go”: nothing fits under 31.`, pace: 1300 };
      case 'last': return { say: `${mine ? 'You take' : `${who} takes`} 1 for the last card.`, pegs: true, pace: 1300 };
      case 'fresh': return { say: 'The count starts again from nothing.', pace: 500 };
      case 'show': return { say: '', sound: 'card', pegs: e.points > 0 && !this.covering(v), pace: 300 };
      case 'ready': return { say: mine ? `Waiting for ${shell.them()}.` : '' };
      case 'deal': this.reset(); return { say: mine ? 'Your deal.' : `${who} deal${s}.`, sound: 'cardshuffle', pace: 300 };
    }
    return null;
  },
  from(card, e, v) { return e.type === 'cut' || e.type === 'deal' ? 'deck' : e.type === 'play' && e.seat !== v.me ? 'them' : e.type === 'show' && e.at === 2 ? 'crib' : null; },

  // ---- the coach ----
  intro(v, ui) {
    if (v.phase === 'over' && !this.mineToCount(v, shell)) return { title: 'Good game', text: 'Counting and throwing both get faster with practice.' };
    if (v.phase === 'discard') return { title: v.dealer === v.me ? 'This crib is yours' : 'This crib is theirs', text: v.dealer === v.me ? 'The four cards thrown away come back to you at the end, so throw something that might score.' : 'Whatever you throw, they get to count. Keep your best four, and do not throw fives or pairs if you can help it.' };
    if (v.phase === 'play') return { title: 'Playing to 31', text: 'Fifteen, thirty-one, pairs and runs all score as the cards go down. Try a move yourself first.' };
    return this.mineToCount(v, ui) ? { title: 'Count it yourself', text: 'Look for fifteens first, then runs, then pairs. You get the points either way. This is only practice.' } : { title: 'Counting up', text: 'The player who did not deal counts first. Near the end that order can decide the game.' };
  },
  study(v) { if (!shell.duel.net && this.asks(v)) brain.rate(v); }, // ready before you ask
  hint(v, level) { return this.asks(v) ? brain.rate(v).then(rated => this.advise(v, rated, level)) : null; },
  judge(v, a) { return this.asks(v) ? brain.rate(v).then(rated => this.verdict(v, a, rated)) : null; },
  result(v, them) {
    const won = v.winner === v.me, other = v.scores[won ? 1 - v.me : v.me], skunk = other < 91;
    const more = v.log && `<a class="lk-btn" href="review.html${this.kept ? `?game=${this.kept}` : ''}" ${shell.duel.net ? 'target="_blank"' : ''}>Review this game</a>`; // a game begun before games were kept has no log
    return won ? { title: 'You win', text: `You reached 121 with ${them === 'The computer' ? 'the computer' : them} on ${other}.${skunk ? ' More than thirty clear: that is called a skunk, and it counts as two games.' : ''}`, more }
      : { title: `${them} wins`, text: `You finished on ${other}.${skunk ? ' Below 91 is called being skunked.' : other > 110 ? ' That was close.' : ''}`, more };
  },
};
shell.start(cribbage);
