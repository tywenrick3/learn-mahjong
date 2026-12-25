// worlds.js — for the lesson tests. A lesson shows a few cards; this fills in the rest of the table
// at random, in ways that could really happen, and asks think.js for the best choice in each.
const H = require('../js/rules.js'), T = require('../js/think.js');
const generator = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const shuffle = (l, r) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const DULL = H.ALL.filter(c => H.kind(c) === 'p' || [4, 12, 13, 16, 17, 25, 29, 41, 42].includes(c)); // no part of any set of three or fewer

// o: { hand (cards, or how many), foe (how many they hold), table, field (how many on the table), mine, theirs, gone (taken by either),
//      keep (months the lesson speaks of, so nothing is added there), phase, scores, round, koi }
function world(o, seed) {
  const r = generator(seed), used = new Set(), out = (o.keep || []), use = c => { used.add(c); return c; };
  [o.hand, o.table, o.mine, o.theirs, o.gone].forEach(l => Array.isArray(l) && l.forEach(use));
  const free = ok => { const c = shuffle(DULL.filter(c => !used.has(c) && !out.includes(H.month(c)) && ok(c)), r)[0]; return c === undefined ? null : use(c); };
  const hand = Array.isArray(o.hand) ? o.hand : Array.from({ length: o.hand }, () => free(() => true)), foe = o.foe ?? hand.length, held = hand.map(H.month);
  const field = [...(o.table || [])], taken = [[...(o.mine || [])], [...(o.theirs || [])]];
  while (field.length < (o.field || 6)) { const c = free(c => !(Array.isArray(o.hand) && held.includes(H.month(c))) && H.matches(field, c).length < 2); if (c === null) return null; field.push(c); }
  for (const c of o.gone || []) taken[r() < .5 ? 0 : 1].push(c);
  const count = m => [0, 1].map(i => taken[i].filter(c => H.month(c) === m).length), left = 24 - (8 - hand.length) - (8 - foe), need = 48 - left - hand.length - foe - field.length;
  // cards are always taken two or four of a month at a time
  for (let m = 0; m < 12; m++) if ((count(m)[0] + count(m)[1]) % 2) { const c = free(c => H.month(c) === m); if (c === null) return null; taken[count(m)[0] > count(m)[1] ? 0 : 1].push(c); }
  for (let more = need - taken[0].length - taken[1].length; more; more -= 2) {
    if (more < 0 || more % 2) return null;
    const a = free(c => H.ALL.filter(x => H.month(x) === H.month(c) && DULL.includes(x) && !used.has(x)).length > 1);
    if (a === null) return null;
    taken[taken[0].length <= taken[1].length ? 0 : 1].push(a, free(c => H.month(c) === H.month(a)));
  }
  const best = taken.map(l => H.total(H.sets(l)));
  if (best[1] !== H.total(H.sets(o.theirs || [])) || best[0] !== H.total(H.sets(o.mine || []))) return null; // no set but those the lesson shows
  return { phase: o.phase || 'play', me: 0, turn: 0, dealer: 0, hands: [hand, Array(foe).fill(null)], field, taken, pending: null, koi: o.koi || [0, 0], best, scores: o.scores || [0, 0], round: o.round || 3, rounds: 6, left, viewing: true };
}
// The choices with their average over many such tables, best first. won is how often each came first
function judge(o, tables = 24, deals = [240]) {
  const all = {};
  let made = 0;
  for (let seed = 1; made < tables; seed++) {
    if (seed > 4000) throw Error('no table fits these cards');
    const v = world(o, seed * 7919);
    if (!v) continue;
    made++;
    T.rate(v, deals).forEach((m, i) => { const k = JSON.stringify(m.a), e = all[k] || (all[k] = { a: m.a, score: 0, points: 0, won: 0 }); e.score += m.score / tables; e.points += m.points / tables; e.won += i === 0; });
  }
  return Object.values(all).sort((a, b) => b.score - a.score);
}
module.exports = { world, judge };
