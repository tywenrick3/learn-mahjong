// coach.js — how close each side is to a set, and what a card is worth to them

const coach = (() => {
  const node = typeof module !== 'undefined', H = node ? require('./rules.js') : hana, T = node ? require('./think.js') : think;
  // Each goal: the cards that count, how many are needed, what it pays
  const GOALS = [
    { kind: 'three', cards: H.DRY, need: 3, points: 5 }, { kind: 'four', cards: H.DRY, need: 4, points: 4 }, { kind: 'moon', cards: [H.MOON, H.CUP], need: 2, points: 5 }, { kind: 'flower', cards: [H.CURTAIN, H.CUP], need: 2, points: 5 },
    { kind: 'trio', cards: H.TRIO, need: 3, points: 5 }, { kind: 'poems', cards: H.POEMS, need: 3, points: 5 }, { kind: 'blues', cards: H.BLUES, need: 3, points: 5 },
    { kind: 'animals', cards: H.ANIMALS, need: 5, points: 1 }, { kind: 'ribbons', cards: H.RIBBONS, need: 5, points: 1 }, { kind: 'plains', cards: H.PLAINS, need: 10, points: 1 },
  ];
  const NEAR = [1, .42, .17, .06, .025, .012];

  // Goals still possible, with how many cards are missing
  function goals(taken, theirs, views = true) {
    return GOALS.filter(g => views || (g.kind !== 'moon' && g.kind !== 'flower')).map(g => {
      const have = g.cards.filter(c => taken.includes(c)), open = g.cards.filter(c => !taken.includes(c) && !theirs.includes(c));
      return { ...g, have, open, missing: Math.max(0, g.need - have.length), possible: have.length + open.length >= g.need, extra: Math.max(0, have.length - g.need) };
    }).filter(g => g.possible);
  }
  const hopes = (taken, theirs, views) => goals(taken, theirs, views).reduce((n, g) => n + g.points * (NEAR[g.missing] || 0) + (g.need >= 5 ? g.extra : 0) + g.have.length * .02, 0);

  // Every way to play a card, best first
  function plays(v) {
    const me = v.me, views = H.viewing(v), mine = v.taken[me], theirs = v.taken[1 - me], now = hopes(mine, theirs, views), danger = hopes(theirs, mine, views), list = [];
    const seen = new Set([...v.hands[me], ...v.field, ...mine, ...theirs]), unseen = H.ALL.filter(c => !seen.has(c)), chance = v.hands[1 - me].length / Math.max(1, unseen.length);
    const give = c => { // what it costs to leave this card for them
      const odds = Math.min(1, unseen.filter(x => H.month(x) === H.month(c)).length * chance);
      return odds * (hopes([...theirs, c], mine, views) - danger + .1);
    };
    for (const card of v.hands[me]) {
      const options = H.matches(v.field, card);
      for (const take of options.length === 2 ? options : [undefined]) {
        const took = options.length ? [card, ...(options.length === 2 ? [take] : options)] : [], field = options.length ? v.field.filter(c => !took.includes(c)) : [...v.field, card];
        const gain = took.length ? hopes([...mine, ...took], theirs, views) - now : 0, blocks = took.length ? danger - hopes(theirs, [...mine, ...took], views) : 0;
        const leaves = field.reduce((n, c) => n + give(c), 0);
        list.push({ card, take, took, gain, blocks, leaves, worth: gain + .75 * blocks - .7 * leaves + took.length * .03 });
      }
    }
    return list.sort((a, b) => b.worth - a.worth);
  }
  // What a card brings if it is played: the cards taken, and why they matter
  const detail = (v, a) => plays(v).find(p => p.card === a.card && p.take === a.take);
  const unseen = (v, card) => H.ALL.filter(c => H.month(c) === H.month(card) && ![...v.hands[v.me], ...v.field, ...v.taken[0], ...v.taken[1]].includes(c)).length;

  // The strong computer plays the round out many ways (think.js). The other two go by the cards
  // alone: Steady takes the best one, and Relaxed often a lesser one. level is true for Strong,
  // 'steady', or false for Relaxed
  function choose(v, level, random = Math.random) {
    if (v.phase === 'round') return { type: 'ready' };
    if (v.phase === 'dealt') return { type: 'show' };
    const views = H.viewing(v);
    if (level === true) return T.rate(v)[0].a;
    if (v.phase === 'play') {
      const list = plays(v), p = level === 'steady' || random() < .55 ? list[0] : list[Math.floor(random() * Math.min(5, list.length))];
      return { type: 'play', card: p.card, take: p.take };
    }
    if (v.phase === 'pick') {
      const mine = v.taken[v.me], theirs = v.taken[1 - v.me], worth = take => hopes([...mine, v.pending.card, take], theirs, views) - .75 * hopes(theirs, [...mine, v.pending.card, take], views);
      return { type: 'pick', take: v.pending.options.reduce((a, b) => worth(b) > worth(a) ? b : a) };
    }
    if (v.phase !== 'call') return null;
    // enough turns, something of your own close, and nothing of theirs
    const mine = v.taken[v.me], theirs = v.taken[1 - v.me], near = goals(mine, theirs, views).some(g => g.missing === (g.points > 1 ? 1 : 0)), danger = goals(theirs, mine, views).some(g => g.missing <= 1);
    return { type: v.best[v.me] < 7 && v.hands[v.me].length >= 4 && !v.koi[1 - v.me] && near && !danger ? 'koi' : 'stop' };
  }
  return { goals, plays, detail, unseen, choose, hopes };
})();

if (typeof module !== 'undefined') module.exports = coach;
