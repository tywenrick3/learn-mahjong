// talk.js — the cribbage table as you see it, and the coach's words about a throw or a
// card. Shared by the game (play.js) and by looking back at one (review.js).

const KIND = { fifteen: 'Fifteen', thirtyone: 'Thirty-one', pair: 'Pair', three: 'Three of a kind', four: 'Four of a kind', run: 'Run', flush: 'Flush', nobs: 'Matching jack' };
const NOUN = { fifteen: 'a fifteen', thirtyone: 'thirty-one', pair: 'a pair', three: 'three of a kind', four: 'four of a kind', run: 'a run' };
const points = n => `${n} ${n === 1 ? 'point' : 'points'}`;
const short = c => draw.NAMES[crib.rank(c)].toLowerCase();
const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
const plural = c => `${short(c)}${short(c) === 'six' ? 'es' : 's'}`;
const pairOf = ([a, b]) => crib.rank(a) === crib.rank(b) ? `the two ${plural(a)}` : `the ${short(a)} and the ${short(b)}`;

const talk = {
  // ---- drawing ----
  draw(v, ui) {
    const me = v.me, them = 1 - me, name = ui.label(), hiding = this.mineToCount(v, ui);
    const score = [me, them].map(i => hiding && i === me && crib.total(v.show.items) ? v.back[i] : v.scores[i]), back = [me, them].map((i, k) => hiding && i === me ? v.back[i] : v.back[i]);
    const top = `${draw.board(score, back, ['You', name])}<div class="cb-who"><span data-duck="${me}"><i></i>You<b>${score[0]}</b>${v.dealer === me ? ' <small>dealer</small>' : ''}</span><span data-duck="${them}">${v.dealer === them ? '<small>dealer</small> ' : ''}<i></i>${name}<b>${score[1]}</b></span></div>`;
    if (v.show) return top + this.drawShow(v, ui, hiding);
    const playable = c => v.phase === 'play' && v.turn === me && crib.sum(v.pile.map(p => crib.value(p.card))) + crib.value(c) <= 31;
    const theirs = `<div class="row mid cb-them" data-place="them">${v.hands[them].map(() => draw.card(null)).join('')}</div>`;
    const cribAt = `<div class="cb-spot"><div class="cb-stack" data-place="crib">${v.crib.map(() => draw.card(null)).join('')}</div>${v.dealer === me ? 'Your crib' : 'Their crib'}</div>`;
    const starter = `<div class="cb-spot"><div class="cb-stack deep" data-place="deck">${v.starter === null ? draw.card(null) : draw.card(v.starter)}</div>${v.starter === null ? 'Deck' : 'Starter'}</div>`;
    const n = crib.sum(v.pile.map(p => crib.value(p.card)));
    const pile = `<div><div class="cb-pile">${v.pile.map(p => draw.card(p.card, { more: p.seat === me ? 'p0' : 'p1' })).join('')}</div><p class="cb-count">${v.pile.length ? `<b>${n}</b> of 31` : ''}</p></div>`;
    const hand = `<div class="row mid cb-hand" data-place="me">${v.hands[me].map(c => draw.card(c, { tap: !ui.still, off: v.phase === 'play' && ui.ready() && !playable(c),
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

  // ---- the coach ----
  need: (v, seat = v.me) => crib.GOAL - v.scores[seat],
  first: v => v.dealer !== v.me, // the player who did not deal counts first
  canPlay: v => v.hands[v.me].filter(c => crib.sum(v.pile.map(p => crib.value(p.card))) + crib.value(c) <= 31),
  asks(v) { return v.phase === 'discard' ? v.hands[v.me].length === 6 : v.phase === 'play' && v.turn === v.me && this.canPlay(v).length > 1; },
  advise(v, rated, level) {
    const best = rated[0], close = this.close(rated), stage = close ? this.stage(v) : '';
    if (v.phase === 'discard') {
      if (level > 1) return { title: `Throw ${pairOf(best.a.cards)}`, text: this.whyThrow(v, best, rated), cards: best.a.cards };
      const kinds = this.strengths(best.keep);
      return { title: 'What to look for', text: stage ? `${stage} Which four cards give you the best chance from there?` : !kinds.length ? 'Nothing much goes together. Keep low cards and cards next to each other, which a good starter could help.'
        : this.allScore(best.keep) ? `There are four cards here with ${list(kinds)}. Which two are not part of it?`
        : `The best four here have ${list(kinds)} between them. ${v.dealer === v.me ? 'The other two go to your own crib. Which pair might still score there?' : 'The other two go to their crib. Which pair helps them least?'}` };
    }
    if (level > 1) return { title: `Play the ${short(best.a.card)}`, text: this.whyPlay(v, best, rated), cards: [best.a.card] };
    const all = coach.plays(v), scoring = all.some(p => p.now);
    return { title: 'What to look for', text: stage ? `${stage} ${scoring ? 'One of your cards scores now. Is that what you need most?' : 'Which card helps most with that?'}`
      : all.find(p => p.card === best.a.card).now ? 'One of your cards scores right now.' : scoring ? 'One of your cards scores now, but look at what they could do next.' : this.lookAt(v, best.a.card, all.map(p => p.card)) };
  },
  // Nothing scores now. What to notice about these cards, without saying which one to play
  lookAt(v, best, cards) {
    const { rank, value } = crib, n = crib.sum(v.pile.map(p => value(p.card))), after = n + value(best), theirs = v.hands[1 - v.me].length, last = v.pile.length ? rank(v.pile[v.pile.length - 1].card) : null;
    // close enough that one more card, still under 31, makes three in a row
    const near = c => { const lo = Math.min(rank(c), last), hi = Math.max(rank(c), last); return last !== null && hi !== lo && hi - lo < 3 && n + value(c) + value(hi - lo === 2 ? lo + 1 : lo ? lo - 1 : hi + 1) <= 31; }, trap = cards.find(c => c !== best && [5, 21].includes(n + value(c)));
    if (!theirs) return 'They have no cards left. In what order do yours score the most?';
    if (v.hands[v.me].filter(c => rank(c) === rank(best)).length > 1 && n + 3 * value(best) <= 31) return `You hold two ${plural(best)}. What could you do if they pair the first?`;
    if (!n && value(best) < 5) return 'One of your cards is too small for them to reach 15 with the next one. Which?';
    if (trap !== undefined && ![5, 21].includes(after)) return `One of your cards would leave them at ${n + value(trap)}, where any ten scores. Which one is it?`;
    if (after > 21) return 'Little is left before 31. Which of your cards makes it hardest for them to play?';
    if (n < 15 && after > 15 && after <= 20) return 'Between 16 and 20, no single card brings them to 15 or 31. Can you get there?';
    if (!near(best) && cards.some(near)) return `The last card was ${/^[ae]/.test(short(last)) ? 'an' : 'a'} ${short(last)}, and one of yours is close to it. Would playing that help them make a run?`;
    if (!n) return 'Lead a five or anything higher, and the right card makes fifteen. Which of yours needs one you have already seen?';
    return `The count is ${n}, and none of your cards scores. What could they play next after each one?`;
  },
  close: rated => rated.some(m => m.now + m.lose > .3), // the game may well end in this deal
  // What the score asks for, when the end is near
  stage(v) {
    const mine = this.need(v), theirs = this.need(v, 1 - v.me), first = this.first(v);
    return `You need ${mine} and they need ${theirs}, and ${first ? 'you count' : 'they count'} first.`;
  },
  among: keep => crib.count(keep.slice(0, 3), keep[3]).filter(i => i.kind !== 'nobs' && i.kind !== 'flush'),
  // Is every one of the four part of something?
  allScore(keep) { const items = this.among(keep); return keep.every(c => crib.suit(c) === crib.suit(keep[0])) || keep.every(c => items.some(i => i.cards.includes(c))); },
  strengths(keep) { // what four cards have between them, before the starter
    const items = this.among(keep), out = [], f = items.filter(i => i.kind === 'fifteen').length, pairs = items.filter(i => i.kind === 'pair').length;
    if (keep.every(c => crib.suit(c) === crib.suit(keep[0]))) out.push('a flush');
    if (f) out.push(f > 1 ? `${['two', 'three', 'four'][f - 2] || 'several'} fifteens` : 'a fifteen');
    if (items.some(i => i.kind === 'run')) out.push('a run');
    if (pairs) out.push(pairs > 1 ? 'two pairs' : 'a pair');
    for (const k of ['three', 'four']) if (items.some(i => i.kind === k)) out.push(NOUN[k]);
    return out;
  },
  // The score is the reason when what is best is not what brings the most points
  byScore(v, best, other) {
    const wins = Math.round(best.now * 100), loses = Math.round(best.lose * 100), more = wins - Math.round(other.now * 100), fewer = Math.round(other.lose * 100) - loses;
    if (Math.max(more, fewer) < 3) return '';
    const often = n => n < 1 ? 'hardly ever' : `about ${n} ${n === 1 ? 'time' : 'times'} in 100`;
    return more >= fewer ? `It wins the game in this deal ${often(wins)}, against ${wins - more}.` : `They win in this deal ${often(loses)}, against ${loses + fewer}.`;
  },
  whyThrow(v, t, rated, brief) {
    const kinds = this.strengths(t.keep), most = [...rated].sort((a, b) => b.worth - a.worth)[0], gap = most.worth - t.worth, score = t === rated[0] && gap >= .1 ? this.byScore(v, t, most) : '';
    if (score) return `${this.stage(v)} Throwing ${pairOf(most.a.cards)} brings more points on average, but this gives you the better chance here. ${score}`;
    return `What you keep ${kinds.length ? `has ${list(kinds)}, and` : 'scores nothing yet, but'} comes to about ${t.own.toFixed(1)} points once the starter is turned. In ${v.dealer === v.me ? 'your' : 'their'} crib those two are worth about ${t.crib.toFixed(1)}.${brief || t !== rated[0] || gap < .1 || t.score - most.score < .001 ? '' : gap > 1 || Math.min(this.need(v), this.need(v, 1 - v.me)) < 50 ? ' Another throw brings more on average, but at this score you win more often with this one.' : ' Another throw brings a little more on average, but this one keeps better cards for the playing.'}`;
  },
  whyPlay(v, m, rated) {
    const all = coach.plays(v), p = all.find(x => x.card === m.a.card), n = crib.sum(v.pile.map(x => crib.value(x.card))) + crib.value(p.card), hand = v.hands[v.me], theirs = v.hands[1 - v.me].length;
    if (p.now >= this.need(v)) return `It scores ${points(p.now)}, and that takes you to 121.`;
    const most = [...rated].sort((a, b) => b.net - a.net)[0], score = m === rated[0] && most.net - m.net > .15 ? this.byScore(v, m, most) : '';
    if (score) return `${this.stage(v)} The ${short(most.a.card)} brings more points on average, but this gives you the better chance here. ${score}`;
    const same = hand.filter(c => crib.rank(c) === crib.rank(p.card)).length > 1 && n + 2 * crib.value(p.card) <= 31, reach = hand.find(c => c !== p.card && n + crib.value(c) === 31), least = all.every(x => p.risk <= x.risk + .001);
    const passed = all.find(x => x.now > p.now), rate = c => rated.find(x => x.a.card === c), but = passed && passed.risk > p.risk + .1 ? 'gives them more in return' : passed && rate(passed.card).net > m.net - .005 ? m.score - rate(passed.card).score > .001 ? 'at this score this one wins more often' : 'at this score that makes no difference' : 'is worth keeping for later', extra = same && theirs ? ` If they pair it, you have another ${short(p.card)} to make three of a kind.` : reach !== undefined && theirs ? ` If they cannot play, your ${short(reach)} makes thirty-one.` : '';
    if (p.now) return `It scores ${points(p.now)} now${passed ? `. The ${short(passed.card)} scores more, but ${but}` : p.risk > 1.2 ? ', though it does give them a chance to answer' : ''}.${extra}`;
    if (!theirs) return `They have no cards left, so only the order of your own matters. It makes ${n}.`;
    if (passed) return `It makes ${n}. The ${short(passed.card)} would score ${points(passed.now)}, but ${but.startsWith('at') ? but : `it ${but}`}.`;
    if (!v.pile.length && n < 5) return `They cannot make fifteen after a card this small.${extra}`;
    if (n > 21) return `It makes ${n}. Little is left before 31, so they may have to say “go”.${extra}`;
    return `It makes ${n}. ${least ? 'Of the cards you can play, it gives them the fewest points on average.' : extra ? '' : m === most ? 'It gives them a little more to work with, but comes out ahead over the rest of the cards.' : rated[0].score - rated[rated.length - 1].score < .02 || m !== rated[0] ? 'There is little between your cards here.' : 'At this score it gives you the best chance.'}${extra}`.replace(/ {2,}/g, ' ');
  },
  verdict(v, a, rated) {
    const best = rated[0], throwing = v.phase === 'discard', mine = rated.find(m => throwing ? m.a.cards.every(c => a.cards.includes(c)) : m.a.card === a.card);
    if (!mine || rated.length < 2) return null;
    const lost = best.score - mine.score, fewer = best.worth - mine.worth, out = `would win about ${Math.round(lost * 100)} more games out of 100`;
    if (throwing) {
      if (lost < .005) return { symbol: '✓', title: lost < .001 ? 'The best throw' : 'A good throw', text: this.whyThrow(v, mine, rated) };
      if (lost < .02) return { symbol: '?!', title: 'A small slip', text: `${this.whyThrow(v, mine, rated)}${fewer >= .1 && fewer < 1 && !this.close(rated) ? ` Throwing ${pairOf(best.a.cards)} is a touch better, by ${fewer.toFixed(1)} on average.` : ''}` };
      const points = fewer >= .3 && !this.close(rated); // early on, points say it best
      return { symbol: lost < .06 ? '?' : '??', title: 'There was a better throw', text: `Throwing ${pairOf(best.a.cards)} instead ${points ? `is worth about ${fewer.toFixed(1)} points more` : out}. ${this.whyThrow(v, best, rated, true)}` };
    }
    if (best.score < .02 || rated[rated.length - 1].score > .98) return null; // the game is decided
    const now = coach.plays(v).find(p => p.card === mine.a.card).now, then = coach.plays(v).find(p => p.card === best.a.card).now;
    if (lost < .01) return now ? { symbol: '✓', title: 'Well played', text: this.whyPlay(v, mine, rated) } : null;
    if (lost < .025) return null;
    return { symbol: lost < .06 ? '?' : '??', title: then > now ? 'You could have scored' : 'There was a better card', text: `The ${short(best.a.card)} ${out}. ${this.whyPlay(v, best, rated)}` };
  },
};

if (typeof module !== 'undefined') module.exports = talk;
