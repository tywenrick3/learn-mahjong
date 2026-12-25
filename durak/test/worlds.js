// worlds.js — for the lesson tests. A lesson shows a few cards while the deck still lasts; this decides at
// random which other cards have gone, mostly low ones, and asks think.js for the best move each time.
const D = require('../js/rules.js'), T = require('../js/think.js');
const generator = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// o: { hand, trump, left (in the deck), them (how many they hold), pairs, attacker, phase, gone (cards the lesson says have gone), known (cards they are seen to hold) }
function world(o, seed) {
  const r = generator(seed), known = o.known || [], on = (o.pairs || []).flatMap(p => p.by === null ? [p.card] : [p.card, p.by]), them = o.them ?? 6, attacker = o.attacker ?? 1;
  const used = new Set([...o.hand, ...on, ...(o.gone || []), ...known, ...(o.left ? [o.trump] : [])]), rest = D.PACK.filter(c => !used.has(c));
  const away = rest.length - (them - known.length) - Math.max(0, o.left - 1), gone = [...(o.gone || [])];
  if (away < 0) throw Error(`${-away} cards too many`);
  const order = rest.map(c => [D.high(c) + (D.suit(c) === D.suit(o.trump) ? 8 : 0) + r() * 14, c]).sort((a, b) => a[0] - b[0]).map(x => x[1]); // cheap cards go first, as a rule
  gone.push(...order.slice(0, away));
  const phase = o.phase || ((o.pairs || []).some(p => p.by === null) ? 'defend' : 'attack');
  return { hands: [[...o.hand], Array(them).fill(null)], left: o.left, trump: o.trump, dealer: 1 - attacker, attacker, defender: 1 - attacker, slot: 1 - attacker, adder: attacker, passed: [], opener: attacker, limit: 6, phase,
    table: (o.pairs || []).map(p => ({ ...p })), gone, known: [[], known], transfer: false, teams: false, swap: false, six: null, out: [], fool: null, winner: null, bouts: 3, me: 0, waiting: [0] };
}
// The moves with their average over many such games, best first. won is how often each came first
function judge(o, games = 16, deals = 300) {
  const all = {};
  for (let g = 1; g <= games; g++) T.rate(world(o, g * 7919), deals).forEach((m, i) => { const k = JSON.stringify(m.a), e = all[k] || (all[k] = { a: m.a, score: 0, won: 0 }); e.score += m.score / games; e.won += i === 0; });
  return Object.values(all).sort((a, b) => b.score - a.score);
}
module.exports = { world, judge };
