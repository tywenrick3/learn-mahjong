// The words and the simple opponent, with made-up numbers in place of KataGo's.
// Run from the project folder:  node go/test/coach.test.js
const G = require('../js/rules.js'), C = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const at = t => G.point(t, 9), game = (...m) => { const s = G.start(); for (const t of m) assert(G.act(s, s.turn, t === 'pass' ? { type: 'pass' } : { type: 'play', p: at(t) }), `${t} is legal`); return s; };
const see = s => G.view(s, s.turn), look = (lead, best, own = Array(81).fill(0)) => ({ lead, own, best: best.map(([t, l]) => ({ p: at(t), lead: l, visits: 50 })) });

let s = game('E5', 'D5', 'A1', 'C5', 'E4', 'D9', 'D6', 'J9', 'D4', 'J8', 'C6', 'J7', 'C4', 'J6');
let v = see(s), f = C.facts(v, at('B5'));
assert(f.took.length === 2, 'B5 takes two');
assert(C.novice(v) === at('B5'), 'the beginner takes stones');
let h = C.hint(v, look(20, [['B5', 20]]), 1);
assert(!h.cards && !/B5/.test(h.title + h.text) && /take/.test(h.text), 'the nudge does not name the point');
h = C.hint(v, look(20, [['B5', 20]]), 2);
assert(h.cards[0] === at('B5') && /takes two stones/.test(h.text), 'the answer does');
assert(C.judge(v, { type: 'play', p: at('B5') }, look(20, [['B5', 20]]), look(20, [])).symbol === '✓', 'taking them is praised');
let j = C.judge(v, { type: 'play', p: at('F5') }, look(20, [['B5', 20]]), look(5, []));
assert(j.symbol === '??' && /15 points/.test(j.text) && !/B5/.test(j.text), 'a mistake is described without the answer');
assert(C.judge(v, { type: 'play', p: at('F5') }, look(20, [['B5', 20]]), look(18.5, [])) === null, 'small losses are left alone');
s = game('E5', 'E4'); v = see(s);
assert(/around the upper right corner/.test(C.judge(v, { type: 'play', p: at('B2') }, look(5, [['H8', 5]]), look(0, [])).text), 'it points towards the better move');
assert(/close by/.test(C.judge(v, { type: 'play', p: at('B2') }, look(5, [['C3', 5]]), look(0, [])).text), 'or says it was near');
s = game('A1', 'B2'); v = see(s);
assert(/one free side/.test(C.judge(v, { type: 'play', p: at('B1') }, look(0, []), look(-6, [])).text) === (C.facts(v, at('B1')).room === 1), 'danger is explained');
v = see(game('A1')); // white to move: numbers are black's, so a rise is white's loss
assert(C.judge(v, { type: 'play', p: at('J1') }, look(0, []), look(9, [])).symbol === '?' && C.judge(v, { type: 'play', p: at('J1') }, look(9, [['E5', 9]]), look(0, [])) === null, 'the loss is seen from the side that moved');
assert(C.judge(v, { type: 'pass' }, look(0, []), look(14, [])).title === 'There was more to gain', 'passing early is noticed');
const all = Array(81).fill(.95);
assert(C.choose(v, true, 'strong', look(5, [['E5', 5]], all)).type === 'pass', 'the computer passes when all is settled');
assert(C.choose(v, true, 'strong', look(5, [['A1', 5], ['E5', 5]])).p === at('E5'), 'and never picks a closed point');
assert(C.hint(v, look(5, [['E5', 5]], all), 2).title === 'Pass', 'so does the coach');
const waits = { ...look(5, [['E5', 5], ['H8', 4]], all), after: 41 }; // looks settled, but only if white answers at E5
assert(C.choose(v, true, 'strong', waits).p === at('E5') && C.hint(v, waits, 2).title === 'Play E5', 'no pass when passing would lose points');
assert(C.choose(v, true, 'strong', { ...waits, after: 5.4 }).type === 'pass', 'but a harmless pass is fine');
const early = { lead: 30, own: Array(81).fill(0), best: [{ p: -1, lead: 30, visits: 150 }, { p: at('E5'), lead: 34, visits: 20 }] };
assert(C.choose(see(game()), true, 'strong', early).p === at('E5') && C.hint(see(game()), early, 2).title === 'Play E5', 'a sure win is still played out while there are points to gain');
s = game('E5', 'A1', 'pass', 'pass');
const own = Array(81).fill(.9);
assert(JSON.stringify(C.choose(G.view(s, 1), false, 'first', look(70, [], own))) === JSON.stringify({ type: 'suggest', dead: [at('A1')] }), 'lost stones are found for the count');
const eyes = Array(81).fill(1); eyes[0] = 0;
assert(C.eye(eyes, 0, 1, 9) && !C.eye(eyes, 0, 2, 9), 'eyes are recognised');
const names = ['A9', 'E9', 'J9', 'A5', 'E5', 'J5', 'A1', 'E1', 'J1'].map(t => C.where(at(t), 9));
assert(new Set(names).size === 9 && names[0] === 'the upper left corner' && names[7] === 'the bottom', 'places have names');

let games = 0, moves = 0;
for (; games < 60; games++) { // the beginner finishes every game by itself
  const s = G.start(null, games % 2);
  let n = 0;
  while (s.phase !== 'over' && n++ < 700) { const seat = G.waiting(s)[0]; assert(G.act(s, seat, C.choose(G.view(s, seat))), 'the beginner plays legally'); }
  assert(s.phase === 'over', 'the game ends'); moves += n;
}
console.log(`${games} beginner games, ${Math.round(moves / games)} moves each`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
