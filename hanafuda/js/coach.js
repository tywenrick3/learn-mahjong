// coach.js — how close each side is to a set, and what a card is worth to them

const coach = (() => {
  const H = typeof module !== 'undefined' ? require('./rules.js') : hana;
  // Each goal: the cards that count, how many are needed, what it pays
  const GOALS = [
    { kind: 'three', cards: H.DRY, need: 3, points: 5 }, { kind: 'four', cards: H.DRY, need: 4, points: 4 }, { kind: 'moon', cards: [H.MOON, H.CUP], need: 2, points: 5 }, { kind: 'flower', cards: [H.CURTAIN, H.CUP], need: 2, points: 5 },
    { kind: 'trio', cards: H.TRIO, need: 3, points: 5 }, { kind: 'poems', cards: H.POEMS, need: 3, points: 5 }, { kind: 'blues', cards: H.BLUES, need: 3, points: 5 },
    { kind: 'animals', cards: H.ANIMALS, need: 5, points: 1 }, { kind: 'ribbons', cards: H.RIBBONS, need: 5, points: 1 }, { kind: 'plains', cards: H.PLAINS, need: 10, points: 1 },
  ];
  const NEAR = [1, .42, .17, .06, .025, .012];

  // Goals still possible, with how many cards are missing
  function goals(taken, theirs) {
    return GOALS.map(g => {
      const have = g.cards.filter(c => taken.includes(c)), open = g.cards.filter(c => !taken.includes(c) && !theirs.includes(c));
      return { ...g, have, open, missing: Math.max(0, g.need - have.length), possible: have.length + open.length >= g.need, extra: Math.max(0, have.length - g.need) };
    }).filter(g => g.possible);
  }
  const hopes = (taken, theirs) => goals(taken, theirs).reduce((n, g) => n + g.points * (NEAR[g.missing] || 0) + (g.need >= 5 ? g.extra : 0) + g.have.length * .02, 0);

  // Every way to play a card, best first
  function plays(v) {
    const me = v.me, mine = v.taken[me], theirs = v.taken[1 - me], now = hopes(mine, theirs), danger = hopes(theirs, mine), list = [];
    const seen = new Set([...v.hands[me], ...v.field, ...mine, ...theirs]), unseen = H.ALL.filter(c => !seen.has(c)), chance = v.hands[1 - me].length / Math.max(1, unseen.length);
    const give = c => { // what it costs to leave this card for them
      const odds = Math.min(1, unseen.filter(x => H.month(x) === H.month(c)).length * chance);
      return odds * (hopes([...theirs, c], mine) - danger + .1);
    };
    for (const card of v.hands[me]) {
      const options = H.matches(v.field, card);
      for (const take of options.length === 2 ? options : [undefined]) {
        const took = options.length ? [card, ...(options.length === 2 ? [take] : options)] : [], field = options.length ? v.field.filter(c => !took.includes(c)) : [...v.field, card];
        const gain = took.length ? hopes([...mine, ...took], theirs) - now : 0, blocks = took.length ? danger - hopes(theirs, [...mine, ...took]) : 0;
        const leaves = field.reduce((n, c) => n + give(c), 0);
        list.push({ card, take, took, gain, blocks, leaves, worth: gain + .75 * blocks - .7 * leaves + took.length * .03 });
      }
    }
    return list.sort((a, b) => b.worth - a.worth);
  }
  const picks = v => v.pending.options.map(take => {
    const mine = v.taken[v.me], theirs = v.taken[1 - v.me], t = [v.pending.card, take];
    return { take, worth: hopes([...mine, ...t], theirs) - .75 * hopes(theirs, [...mine, ...t]) };
  }).sort((a, b) => b.worth - a.worth);

  // Stop now, or say koi-koi and play on for more?
  function call(v) {
    const me = v.me, points = v.best[me], left = v.hands[me].length, mine = v.taken[me], theirs = v.taken[1 - me];
    const danger = goals(theirs, mine).filter(g => g.missing <= 1 && g.points > 1 || g.missing === 0 && g.extra >= 0 && g.need >= 5 || g.need >= 5 && g.missing <= 1).length;
    const near = goals(mine, theirs).filter(g => g.missing === 1 && g.points > 1 || g.need >= 5 && g.missing === 0).length;
    const on = points < 7 && left >= 4 && !danger && near > 0 && !v.koi[1 - me];
    return { on, danger, near, left, points };
  }

  function choose(v, strong, random = Math.random) {
    if (v.phase === 'play') {
      const list = plays(v), p = strong || random() < .55 ? list[0] : list[Math.floor(random() * Math.min(5, list.length))];
      return { type: 'play', card: p.card, take: p.take };
    }
    if (v.phase === 'pick') return { type: 'pick', take: picks(v)[0].take };
    if (v.phase === 'call') return { type: call(v).on ? 'koi' : 'stop' };
    return v.phase === 'round' ? { type: 'ready' } : null;
  }
  return { goals, plays, picks, call, choose, hopes };
})();

if (typeof module !== 'undefined') module.exports = coach;
