// What a review calls each turn of backgammon, and the bird a game was like, with made-up
// numbers in place of the engine's. Run from the project folder:  node backgammon/test/names.test.js
const R = require('../js/rules.js'), N = require('../js/names.js'), K = require('../../js/gamecard.js'), { analysis } = require('../js/analysis.js'), { coach } = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };

const S = R.START_POSITION, play = (pos, ...steps) => steps.reduce((p, [from, to]) => R.applyStep(p, { from, to }), pos);
const turn = (dice, ...steps) => ({ before: S, dice, after: play(S, ...steps) });
// The turn's name when the best move is `best` and beats the next by gap
const name = (r, more = {}) => N.one(r, { grade: 'x', position: r.after, cost: 0, gap: 0, next: .5, played: { win: .5 }, ...more });
const quiet = turn([6, 5], [24, 18], [18, 13]), other = play(S, [13, 7], [13, 8]);

assert(name(quiet) === 'best', 'the best of several good moves');
assert(name(quiet, { grade: 'forced' }) === null, 'a turn with one way to play it has no name');
for (const [cost, want] of [[.01, 'good'], [.03, 'slip'], [.07, 'mistake'], [.2, 'blunder']]) assert(name(quiet, { position: other, cost }) === want, `${cost} points is a ${want}`);

// A best move that the simple player would also find is only the best; one it misses is great
const all = R.legalTurns(S, 6, 5).map(t => t.position), easy = N.simple(quiet).join();
assert(all.some(p => p.join() === easy), 'the simple player keeps to the rules');
const safest = [...all].filter(p => p.join() !== easy).sort((a, b) => coach.shots(a) - coach.shots(b))[0], riskiest = [...all].sort((a, b) => coach.shots(b) - coach.shots(a))[0], only = { gap: .2 };
assert(name({ ...quiet, after: N.simple(quiet) }, only) === 'best', 'the only good move, but an easy one');
assert(name({ ...quiet, after: safest }, only) === 'great', 'the only good move, and one that is easy to miss');
assert(coach.shots(riskiest) >= 17 && name({ ...quiet, after: riskiest }, only) === 'brilliant', 'a checker left to be hit on purpose');
assert(name({ ...quiet, after: riskiest }, { ...only, next: .95 }) === 'best' && name({ ...quiet, after: riskiest }, { ...only, played: { win: .05 } }) === 'best', 'but not in a game that is already won or lost');
assert(name({ ...quiet, after: riskiest }, {}) === 'best', 'nor when another move is nearly as good');

// The next best move is kept with the game
const move = (position, equity, win) => ({ position, equity, probabilities: { win, win_gammon: 0, lose_gammon: 0 } }), w = analysis.weigh({ after: other }, [move(quiet.after, .2, .6), move(other, .05, .52)]);
assert(w.gap === .15 && w.next === .52 && analysis.weigh({ after: other }, [move(other, .1, .5)]).gap === 0, 'the next best move');

// Accuracy: nothing given away is 100, and it falls as more is
const game = (cost, n = 24) => Array.from({ length: n }, (_, i) => ({ player: i % 2, cost, grade: 'x', before: { win: .5 } })), acc = cost => N.accuracy(game(cost), 0);
assert(acc(0) === 100 && acc(.05) < 80 && acc(.2) < acc(.05) && acc(.2) > 0, `accuracy ${[0, .05, .2].map(acc)}`);
assert(N.accuracy(game(0, 12), 0) === null && N.accuracy(game(0).map(t => ({ ...t, grade: 'forced' })), 0) === null, 'too little to go by');

// The birds, with backgammon's own limits
const bird = (names, winner = 1, win = .5) => N.bird(names, names.map(() => ({ player: 0, before: { win } })), 0, { winner }), many = (n, ...more) => [...Array(n).fill('good'), ...more];
for (const [want, got] of [['swan', bird(many(30), 0, .1)], ['kingfisher', bird(many(30, 'great', 'blunder'))], ['swallow', bird(many(15), 0)], ['owl', bird(many(45))], ['crane', bird(many(30))], ['sandpiper', bird(many(30, 'mistake'))], ['cormorant', bird(many(30, 'blunder', 'blunder'))], ['goose', bird(many(30, ...Array(5).fill('blunder')))]]) assert(want === got, `${want}, not ${got}`);
assert(K.facts({ game: 'x', bird: 'crane', list: many(12), accuracy: null, before: [], won: true, moves: 24, word: 'turn', them: 'Sam' }).bird === null, 'no bird without an accuracy');
assert(/You won in 24 turns\./.test(K.facts({ game: 'x', bird: 'crane', list: many(12), accuracy: 90, before: [], won: true, moves: 24, word: 'turn', them: 'Sam' }).line), 'turns, not moves');

console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
