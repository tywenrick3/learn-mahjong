// coach.js — the points in a throw or a card, for explaining one. How to win from
// here is worked out in think.js. Relaxed plays by the points alone, with slips.
// Throwing away is measured: every starter is tried on the four cards kept, and
// the crib is valued from a table made by playing many games (crib-table.js).

const coach = (() => {
  const node = typeof module !== 'undefined';
  const C = node ? require('./rules.js') : crib;
  const T = node ? require('./think.js') : think, TABLE = node ? require('./crib-table.js') : CRIB_TABLE;
  const { rank, suit, value } = C;

  // What two cards add to a crib on average. whose: 0 the dealer's throw, 1 the other's
  function cribWorth(a, b, whose) {
    const [lo, hi] = [rank(a), rank(b)].sort((x, y) => x - y);
    return TABLE[whose][hi * (hi + 1) / 2 + lo] + (suit(a) === suit(b) ? .05 : 0);
  }

  // All fifteen ways to throw two of six, best first
  function throws(hand, dealing) {
    const unseen = Array.from({ length: 52 }, (_, i) => i).filter(c => !hand.includes(c)), list = [];
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      const gone = [hand[i], hand[j]], keep = hand.filter(c => !gone.includes(c));
      const own = unseen.reduce((n, c) => n + C.total(C.count(keep, c)), 0) / unseen.length, extra = cribWorth(...gone, dealing ? 0 : 1);
      list.push({ throw: gone, keep, own, crib: extra, worth: own + (dealing ? extra : -extra) });
    }
    return list.sort((a, b) => b.worth - a.worth);
  }

  // The cards you may play now, best first: points now, less what it gives away
  function plays(v) {
    const pile = v.pile.map(p => p.card), n = C.sum(pile.map(value)), mine = v.hands[v.me], theirs = v.hands[1 - v.me].length;
    const seen = new Set([...mine, ...v.thrown, v.starter, ...pile, ...v.earlier.map(p => p.card)]);
    const unseen = Array.from({ length: 52 }, (_, i) => i).filter(c => !seen.has(c)), chance = theirs / unseen.length;
    return mine.filter(c => n + value(c) <= 31).map(card => {
      const now = C.total(C.peg([...pile, card])), after = n + value(card), left = mine.filter(c => c !== card);
      let risk = 0, reply = 0;
      if (after < 31) for (const c of unseen) if (after + value(c) <= 31) { risk += chance * C.total(C.peg([...pile, card, c])); reply += chance; }
      let worth = now - Math.min(risk, 6);
      if (after < 31) worth += Math.max(0, .9 - reply) * .5;                       // they may have to say go
      if (left.some(c => rank(c) === rank(card)) && after + 2 * value(card) <= 31) worth += .35; // ready to answer a pair
      if (left.some(c => after + value(c) === 31)) worth += .3;
      worth += value(card) * .012;                                                 // small cards are useful later
      return { card, now, risk, worth };
    }).sort((a, b) => b.worth - a.worth);
  }

  // The computer's move
  function choose(v, strong, random = Math.random) {
    if (strong && v.phase !== 'show') return { ...T.rate(v)[0].a };
    if (v.phase === 'discard') {
      const list = throws(v.hands[v.me], v.dealer === v.me);
      const pick = list.find(t => random() < .45) || list[0];
      return { type: 'discard', cards: pick.throw };
    }
    if (v.phase === 'play') {
      const list = plays(v);
      return { type: 'play', card: (random() < .6 ? list[0] : list[Math.floor(random() * list.length)]).card };
    }
    return v.phase === 'show' ? { type: 'ready' } : null;
  }

  return { throws, plays, choose, cribWorth };
})();

if (typeof module !== 'undefined') module.exports = coach;
