// What a review calls each throw and card of cribbage, and the bird a game was like.
// Run from the project folder:  node cribbage/test/names.test.js
const N = require('../js/names.js'), A = require('../js/analysis.js'), K = require('../../js/gamecard.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };

// A card against the others: score is the chance of winning after each. 0 and 13 are both aces
const rate = scores => Object.entries(scores).map(([c, score]) => ({ a: { type: 'play', card: Number(c) }, score, net: 0 })).sort((a, b) => b.score - a.score);
const weigh = (card, scores) => A.weigh({ kind: 'play' }, { type: 'play', card }, rate(scores)), name = (card, scores) => N.one(weigh(card, scores));
assert(name(4, { 4: .5, 7: .4 }) === 'best' && name(7, { 4: .5, 7: .4995 }) === 'best', 'the best card, or one just as good');
for (const [score, want] of [[.495, 'good'], [.48, 'slip'], [.46, 'mistake'], [.4, 'blunder']]) assert(name(7, { 4: .5, 7: score }) === want, `${score} is a ${want}, not ${name(7, { 4: .5, 7: score })}`);
assert(name(7, { 4: .015, 7: 0 }) === null && name(7, { 4: 1, 7: .985 }) === null && N.one(null) === null, 'no name when the game is decided, or there was nothing to choose');
assert(Math.abs(weigh(0, { 0: .5, 13: .5, 7: .44 }).gap - .06) < 1e-9, 'two aces are the same card: what counts is the next different one');
const pair = cards => ({ type: 'discard', cards }), throwing = [{ a: pair([1, 2]), score: .5, worth: 5 }, { a: pair([3, 4]), score: .47, worth: 4 }];
assert(N.one(A.weigh({ kind: 'throw' }, pair([2, 1]), throwing)) === 'best' && N.one(A.weigh({ kind: 'throw' }, pair([3, 4]), throwing)) === 'mistake', 'throws');

// The names stop at Best, and the count leaves the other two out
const seats = n => Array.from({ length: n }, (_, i) => ({ seat: i % 2 })), t = N.tally(['best', 'slip', 'best', null], seats(4), 0);
assert(t.best === 2 && t.slip === 0 && !('great' in t) && !('brilliant' in t), 'no Great and no Brilliant');
const table = K.table(t, t, 'Sam', [0, 1], 'choice');
assert(!/Great|Brilliant/.test(table) && /Count every choice/.test(table) && /Others/.test(table), 'the count for cribbage');
assert(/Great/.test(K.table(K.tally([]), K.tally([]), 'Sam', [0, 0])), 'and Great stays in the count of other games');

// Accuracy
const acc = (cost, n = 40, more = {}) => N.accuracy(seats(n), Array.from({ length: n }, () => ({ cost, ...more })), 0);
assert(acc(0) === 100 && acc(.02) < 75 && acc(.06) < acc(.02) && acc(.06) > 0, `accuracy ${[0, .02, .06].map(c => acc(c))}`);
assert(acc(0, 12) === null && acc(0, 40, { decided: true }) === null && N.accuracy(seats(40), Array(40).fill(null), 0) === null, 'too little to go by');

// The birds, with cribbage's own limits
const bird = (names, winner = 1, before = .5) => N.bird(names, names.map(() => ({ seat: 0 })), names.map(() => ({ before })), 0, winner), many = (n, ...more) => [...Array(n).fill('best'), ...more];
for (const [want, got] of [['swan', bird(many(35), 0, .1)], ['swallow', bird(many(28), 0)], ['owl', bird(many(45))], ['crane', bird(many(35))], ['sandpiper', bird(many(35, 'mistake'))], ['cormorant', bird(many(35, 'blunder', 'blunder'))], ['goose', bird(many(35, ...Array(4).fill('blunder')))]]) assert(want === got, `${want}, not ${got}`);

console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
