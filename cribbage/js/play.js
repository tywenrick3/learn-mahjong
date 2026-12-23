// play.js — cribbage at the table: what you see, tap and hear

const KIND = { fifteen: 'Fifteen', thirtyone: 'Thirty-one', pair: 'Pair', three: 'Three of a kind', four: 'Four of a kind', run: 'Run', flush: 'Flush', nobs: 'Matching jack' };
const NOUN = { fifteen: 'a fifteen', thirtyone: 'thirty-one', pair: 'a pair', three: 'three of a kind', four: 'four of a kind', run: 'a run' };
const points = n => `${n} ${n === 1 ? 'point' : 'points'}`;
const short = c => draw.NAMES[crib.rank(c)].toLowerCase();
const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
const pairOf = ([a, b]) => crib.rank(a) === crib.rank(b) ? `the two ${short(a)}${short(a) === 'six' ? 'es' : 's'}` : `the ${short(a)} and the ${short(b)}`;

const cribbage = {
  id: 'cribbage',
  scene: lake.scene('pier'),
  rules: crib,
  coach: { choose: (v, strong) => strong && v.phase !== 'show' ? brain.rate(v).then(rated => rated[0].a) : coach.choose(v, false) },
  picked: [],     // two cards for the crib
  guess: null,    // while you count your own hand: a number
  counted: null,  // which hand you have already counted
  lit: null,      // a scoring line you are pointing at

  reset() { Object.assign(this, { picked: [], guess: null, counted: null, lit: null }); },
  mineToCount(v, ui) { return v.show && v.show.seat === v.me && ui.pref('count') && this.counted !== `${v.round}-${v.show.at}`; },
  covering(v) { return this.mineToCount(v, shell); },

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
    const sheet = ending.sheet(show, document.querySelector('.dl-table')), box = sheet.getBoundingClientRect(), lamp = document.querySelector('.lk-lamp').getBoundingClientRect(), long = Math.hypot(box.width, box.height);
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

  // ---- drawing ----
  draw(v, ui) {
    const me = v.me, them = 1 - me, name = ui.label(), hiding = this.mineToCount(v, ui);
    const score = [me, them].map(i => hiding && i === me && crib.total(v.show.items) ? v.back[i] : v.scores[i]), back = [me, them].map((i, k) => hiding && i === me ? v.back[i] : v.back[i]);
    const top = `${draw.board(score, back, ['You', name])}<div class="cb-who"><span><i></i>You<b>${score[0]}</b>${v.dealer === me ? ' <small>dealer</small>' : ''}</span><span>${v.dealer === them ? '<small>dealer</small> ' : ''}<i></i>${name}<b>${score[1]}</b></span></div>`;
    if (v.show) return top + this.drawShow(v, ui, hiding);
    const playable = c => v.phase === 'play' && v.turn === me && crib.sum(v.pile.map(p => crib.value(p.card))) + crib.value(c) <= 31;
    const theirs = `<div class="row mid cb-them" data-place="them">${v.hands[them].map(() => draw.card(null)).join('')}</div>`;
    const cribAt = `<div class="cb-spot"><div class="cb-stack" data-place="crib">${v.crib.map(() => draw.card(null)).join('')}</div>${v.dealer === me ? 'Your crib' : 'Their crib'}</div>`;
    const starter = `<div class="cb-spot"><div class="cb-stack" data-place="deck">${v.starter === null ? draw.card(null) : draw.card(v.starter)}</div>${v.starter === null ? 'Deck' : 'Starter'}</div>`;
    const n = crib.sum(v.pile.map(p => crib.value(p.card)));
    const pile = `<div><div class="cb-pile">${v.pile.map(p => draw.card(p.card, { more: p.seat === me ? 'p0' : 'p1' })).join('')}</div><p class="cb-count">${v.pile.length ? `<b>${n}</b> of 31` : ''}</p></div>`;
    const hand = `<div class="row mid cb-hand" data-place="me">${v.hands[me].map(c => draw.card(c, { tap: true, off: v.phase === 'play' && ui.ready() && !playable(c),
      more: `${this.picked.includes(c) ? 'up' : ''} ${ui.told.includes(c) ? 'told' : ''} ${v.phase === 'play' && ui.ready() && !playable(c) ? 'dim' : ''}` })).join('')}</div>`;
    return `${top}${theirs}<div class="cb-mid">${starter}${pile}${cribAt}</div>${hand}`;
  },
  drawShow(v, ui, hiding) {
    const { seat, at, cards, items } = v.show, whose = at === 2 ? (seat === v.me ? 'Your crib' : `${ui.them()}’s crib`) : seat === v.me ? 'Your hand' : `${ui.them()}’s hand`;
    const lit = this.lit !== null && items[this.lit] ? items[this.lit].cards : [];
    const row = `<div class="row">${cards.map(c => draw.card(c, { more: lit.includes(c) ? 'up' : '' })).join('')}<span class="cut">${draw.card(v.starter, { more: lit.includes(v.starter) ? 'up' : '' })}</span></div>`;
    const lines = hiding ? `<div><p>How many points are here? The card on the right is the starter, and it counts too.</p><div class="cb-guess"><button type="button" class="lk-btn" data-tap="less" aria-label="One less">−</button><output>${this.guess || 0}</output><button type="button" class="lk-btn" data-tap="more" aria-label="One more">+</button></div></div>`
      : `<div>${items.length ? `<ul class="cb-items">${items.map((i, k) => `<li><button type="button" data-tap="line${k}" class="${this.lit === k ? 'on' : ''}"><span>${KIND[i.kind] || ''}</span><span>${i.points}</span></button></li>`).join('')}</ul>` : '<p>Nothing scores here.</p>'}<p class="cb-total">${points(crib.total(items))} in all${at === 2 || items.length < 2 ? '' : '. Tap a line to see its cards.'}</p></div>`;
    return `<div class="cb-show"><h2>${whose}</h2>${row}${lines}</div>`;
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
    if (v.phase === 'over' && !shell.duel.net) store.set('ts-cribbage-game', null); // nothing left to come back to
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
  need: (v, seat = v.me) => crib.GOAL - v.scores[seat],
  first: v => v.dealer !== v.me, // the player who did not deal counts first
  canPlay: v => v.hands[v.me].filter(c => crib.sum(v.pile.map(p => crib.value(p.card))) + crib.value(c) <= 31),
  asks(v) { return v.phase === 'discard' ? v.hands[v.me].length === 6 : v.phase === 'play' && v.turn === v.me && this.canPlay(v).length > 1; },
  study(v) { if (!shell.duel.net && this.asks(v)) brain.rate(v); }, // ready before you ask
  hint(v, level) { return this.asks(v) ? brain.rate(v).then(rated => this.advise(v, rated, level)) : null; },
  advise(v, rated, level) {
    const best = rated[0], close = this.close(rated), stage = close ? this.stage(v) : '';
    if (v.phase === 'discard') {
      if (level > 1) return { title: `Throw ${pairOf(best.a.cards)}`, text: this.whyThrow(v, best, rated), cards: best.a.cards };
      const kinds = this.strengths(best.keep);
      return { title: 'What to look for', text: stage ? `${stage} Which four cards give you the best chance from there?` : kinds.length ? `There are four cards here with ${list(kinds)}. Which two are not part of it?` : 'Nothing much goes together. Keep low cards and cards next to each other, which a good starter could help.' };
    }
    if (level > 1) return { title: `Play the ${short(best.a.card)}`, text: this.whyPlay(v, best, rated), cards: [best.a.card] };
    const all = coach.plays(v), scoring = all.some(p => p.now), n = crib.sum(v.pile.map(p => crib.value(p.card)));
    return { title: 'What to look for', text: stage ? `${stage} ${scoring ? 'One of your cards scores now. Is that what you need most?' : 'Which card helps most with that?'}`
      : all.find(p => p.card === best.a.card).now ? 'One of your cards scores right now.' : scoring ? 'One of your cards scores now, but look at what they could do next.'
      : n ? `The count is ${n}. Which of your cards leaves them the least to work with? Leaving 5 or 21 helps them, because so many cards are worth ten.` : 'You lead. Which card is hardest for them to turn into fifteen or a pair?' };
  },
  close: rated => rated.some(m => m.now + m.lose > .3), // the game may well end in this deal
  // What the score asks for, when the end is near
  stage(v) {
    const mine = this.need(v), theirs = this.need(v, 1 - v.me), first = this.first(v);
    return `You need ${mine} and they need ${theirs}, and ${first ? 'you count' : 'they count'} first.`;
  },
  strengths(keep) { // what four cards have between them, before the starter
    const items = crib.count(keep.slice(0, 3), keep[3]).filter(i => i.kind !== 'nobs' && i.kind !== 'flush'), out = [], f = items.filter(i => i.kind === 'fifteen').length;
    if (keep.every(c => crib.suit(c) === crib.suit(keep[0]))) out.push('a flush');
    if (f) out.push(f > 1 ? `${['two', 'three', 'four'][f - 2] || 'several'} fifteens` : 'a fifteen');
    if (items.some(i => i.kind === 'run')) out.push('a run');
    if (items.some(i => ['pair', 'three', 'four'].includes(i.kind))) out.push('a pair');
    return out;
  },
  // The score is the reason when what is best is not what brings the most points
  byScore(v, best, other) {
    const wins = Math.round(best.now * 100), loses = Math.round(best.lose * 100), more = wins - Math.round(other.now * 100), fewer = Math.round(other.lose * 100) - loses;
    if (Math.max(more, fewer) < 3) return '';
    const often = n => n < 1 ? 'hardly ever' : `about ${n} ${n === 1 ? 'time' : 'times'} in 100`;
    return more >= fewer ? `It wins the game in this deal ${often(wins)}, against ${wins - more}.` : `They win in this deal ${often(loses)}, against ${loses + fewer}.`;
  },
  whyThrow(v, t, rated) {
    const kinds = this.strengths(t.keep), most = [...rated].sort((a, b) => b.worth - a.worth)[0], gap = most.worth - t.worth, score = t === rated[0] && gap >= .1 ? this.byScore(v, t, most) : '';
    if (score) return `${this.stage(v)} Throwing ${pairOf(most.a.cards)} brings more points on average, but this gives you the better chance here. ${score}`;
    return `What you keep has ${kinds.length ? list(kinds) : 'room to improve'}, and comes to about ${t.own.toFixed(1)} points once the starter is turned. In ${v.dealer === v.me ? 'your' : 'their'} crib those two are worth about ${t.crib.toFixed(1)}.${t === rated[0] && gap >= .1 ? ' Another throw brings a little more on average, but this one keeps better cards for the playing.' : ''}`;
  },
  whyPlay(v, m, rated) {
    const all = coach.plays(v), p = all.find(x => x.card === m.a.card), n = crib.sum(v.pile.map(x => crib.value(x.card))) + crib.value(p.card), hand = v.hands[v.me], theirs = v.hands[1 - v.me].length;
    if (p.now >= this.need(v)) return `It scores ${points(p.now)}, and that takes you to 121.`;
    const most = [...rated].sort((a, b) => b.net - a.net)[0], score = m === rated[0] && most.net - m.net > .15 ? this.byScore(v, m, most) : '';
    if (score) return `${this.stage(v)} The ${short(most.a.card)} brings more points on average, but this gives you the better chance here. ${score}`;
    const same = hand.filter(c => crib.rank(c) === crib.rank(p.card)).length > 1 && n + 2 * crib.value(p.card) <= 31, reach = hand.find(c => c !== p.card && n + crib.value(c) === 31), least = all.every(x => p.risk <= x.risk + .001);
    const passed = all.find(x => x.now > p.now), but = passed && passed.risk > p.risk + .1 ? 'gives them more in return' : 'is worth keeping for later', extra = same && theirs ? ` If they pair it, you have another ${short(p.card)} to make three of a kind.` : reach !== undefined && theirs ? ` If they cannot play, your ${short(reach)} makes thirty-one.` : '';
    if (p.now) return `It scores ${points(p.now)} now${passed ? `. The ${short(passed.card)} scores more, but ${but}` : p.risk > 1.2 ? ', though it does give them a chance to answer' : ''}.${extra}`;
    if (!theirs) return `They have no cards left, so only the order of your own matters. It makes ${n}.`;
    if (passed) return `It makes ${n}. The ${short(passed.card)} would score ${points(passed.now)}, but it ${but}.`;
    if (!v.pile.length && n < 5) return `They cannot make fifteen after a card this small.${extra}`;
    if (n > 21) return `It makes ${n}. Little is left before 31, so they may have to say “go”.${extra}`;
    return `It makes ${n}. ${least ? 'Of the cards you can play, it gives them the least chance to score.' : extra ? '' : m === most ? 'It gives them a little more to work with, but comes out ahead over the rest of the cards.' : 'There is little between your cards here.'}${extra}`.replace(/ {2,}/g, ' ');
  },
  judge(v, a) { return this.asks(v) ? brain.rate(v).then(rated => this.verdict(v, a, rated)) : null; },
  verdict(v, a, rated) {
    const best = rated[0], throwing = v.phase === 'discard', mine = rated.find(m => throwing ? m.a.cards.every(c => a.cards.includes(c)) : m.a.card === a.card);
    if (!mine || rated.length < 2) return null;
    const lost = best.score - mine.score, fewer = best.worth - mine.worth, out = `would win about ${Math.round(lost * 100)} more games out of 100`;
    if (throwing) {
      if (lost < .005) return { symbol: '✓', title: 'The best throw', text: this.whyThrow(v, mine, rated) };
      if (lost < .02) return { symbol: '✓', title: 'A good throw', text: `${this.whyThrow(v, mine, rated)}${fewer >= .1 && fewer < 1 && !this.close(rated) ? ` Throwing ${pairOf(best.a.cards)} is a touch better, by ${fewer.toFixed(1)} on average.` : ''}` };
      const points = fewer >= .3 && !this.close(rated); // early on, points say it best
      return { symbol: lost < .06 ? '?' : '??', title: 'There was a better throw', text: `Throwing ${pairOf(best.a.cards)} instead ${points ? `is worth about ${fewer.toFixed(1)} points more` : out}. ${this.whyThrow(v, best, rated)}` };
    }
    if (best.score < .02 || rated[rated.length - 1].score > .98) return null; // the game is decided
    const now = coach.plays(v).find(p => p.card === mine.a.card).now, then = coach.plays(v).find(p => p.card === best.a.card).now;
    if (lost < .01) return now ? { symbol: '✓', title: 'Well played', text: this.whyPlay(v, mine, rated) } : null;
    if (lost < .025) return null;
    return { symbol: lost < .06 ? '?' : '??', title: then > now ? 'You could have scored' : 'There was a better card', text: `The ${short(best.a.card)} ${out}. ${this.whyPlay(v, best, rated)}` };
  },
  result(v, them) {
    const won = v.winner === v.me, other = v.scores[won ? 1 - v.me : v.me], skunk = other < 91;
    return won ? { title: 'You win', text: `You reached 121 with ${them === 'The computer' ? 'the computer' : them} on ${other}.${skunk ? ' More than thirty clear: that is called a skunk, and it counts as two games.' : ''}` }
      : { title: `${them} wins`, text: `You finished on ${other}.${skunk ? ' Below 91 is called being skunked.' : other > 110 ? ' That was close.' : ''}` };
  },
};
shell.start(cribbage);
