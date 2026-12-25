// The lessons on playing better give good advice.  node durak/test/better-lessons.test.js
// Once the deck is gone both hands are shown, and every ending is worked out exactly. While it lasts,
// the cards that have gone are chosen many ways (worlds.js) and every move is played out.
const D = require('../js/rules.js'), T = require('../js/think.js'), { LESSONS } = require('../js/lessons.js'), { judge } = require('./worlds.js');
let failures = 0, checks = 0;
const assert = (ok, what) => { checks++; if (!ok) { failures++; console.log('FAIL:', what); } };
const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t.split(' ').map(card);
const from = LESSONS.findIndex(l => l.begins), steps = LESSONS.slice(from).flatMap(l => l.steps), at = t => { const s = steps.find(x => x.title === t); if (!s) throw Error(t); return s; };
assert(from === 12 && LESSONS.length === 17 && LESSONS.slice(from).every(l => l.later), 'five lessons, at the end');
const hand = s => s.rows.find(r => /hand/.test(r.label)).cards, theirs = s => s.them || (s.rows.find(r => /They hold/.test(r.label)) || {}).cards;
// The move a step calls right: a tapped card, or an option that says beat, take, add or stop
const says = (s, a) => s.options ? { beat: /^Beat/, take: /^Take/, done: /^No, stop/, attack: /^Yes, add/ }[a.type].test(s.options[s.answer]) : s.goal([a.card ?? (a.cards || [])[0]]);
const text = l => l.map(m => `${m.a.type} ${m.a.card ?? m.a.cards ?? ''} ${m.score.toFixed(3)}`).join(', ');

// ---- endings, exactly: the right move wins and every other one loses ----
const exact = ['What could they add?', 'A second card to follow', 'Where they are weak', 'What did they pick up?', 'Think about the order', 'Now use your best card'];
for (const t of exact) {
  const s = at(t), { trump, pairs, attacker, left } = s.table, me = hand(s), them = theirs(s), seen = [...me, ...them, ...pairs.map(p => p.card)];
  const g = { hands: [[...me], [...them]], deck: [], trump, dealer: 1 - attacker, attacker, defender: 1 - attacker, slot: 1 - attacker, adder: attacker, passed: [], opener: attacker, limit: Math.min(6, (attacker ? me : them).length), phase: pairs.length ? 'defend' : 'attack', table: pairs.map(p => ({ ...p })),
    gone: D.PACK.filter(c => !seen.includes(c)), known: [[], [...them]], transfer: false, teams: false, swap: false, six: null, out: [], fool: null, winner: null, bouts: 3 };
  const rated = T.rate(D.view(g, 0));
  assert(!left && rated.length > 1 && rated.every(m => m.sure && m.score === (says(s, m.a) ? 1 : 0)), `${t}: ${text(rated)}`);
}
// ---- while the deck lasts ----
const often = (t, margin, more = {}) => {
  const s = at(t), { trump, pairs, attacker, left } = s.table, rated = judge({ hand: hand(s), trump, left, pairs, attacker, ...more });
  assert(says(s, rated[0].a) && rated[0].score > rated[1].score + margin, `${t}: ${text(rated)}`);
};
const clubs = D.PACK.filter(c => D.suit(c) === 0 && c !== card('8C'));
often('The king or the trump', .03);
often('A card you could add', .06);
often('When to stop saving', .1);
often('A trump for nothing', .06);
often('What would you pick up?', .03);
often('The last of a suit', .04, { gone: clubs });
// ---- what the words say ----
{
  const s = at('The highest one left'), gone = s.rows[0].cards, trumps = D.suit(s.table.trump);
  const beaten = c => D.PACK.filter(x => D.suit(x) !== trumps && !gone.includes(x) && !hand(s).includes(x) && D.beats(x, c, trumps));
  assert(hand(s).every(c => !beaten(c).length === s.goal([c])), 'only a trump beats the king of spades');
  const weak = at('Where they are weak'), order = at('Think about the order');
  assert(!theirs(weak).some(c => D.suit(c) === 0) && !theirs(order).some(c => D.suit(c) >= 2), 'the suits they do not have');
  const last = at('Playing your last card'), g = { ...D.start(() => .5, 0), hands: [cards('9C'), cards('TC 7D')], deck: [], trump: card('9H'), attacker: 0, adder: 0, defender: 1, slot: 1, opener: 0 };
  D.act(g, 0, { type: 'attack', cards: cards('9C') }); D.act(g, 1, { type: 'beat', card: card('TC'), on: card('9C') });
  assert(D.over(g) && g.fool === 1 && last.options[last.answer] === 'They are', 'you are out, and they are the fool');
}
console.log(failures ? `${failures} FAILED` : `ok: ${checks} checks of ${steps.length} steps\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
