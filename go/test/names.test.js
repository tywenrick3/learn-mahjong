// What a review calls each move of Go, and the bird a game was like, with made-up numbers in
// place of KataGo's. Run from the project folder:  node go/test/names.test.js
const G = require('../js/rules.js'), A = require('../js/analysis.js'), N = require('../js/names.js'), K = require('../../js/gamecard.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const at = t => G.point(t, 9), flat = Array(81).fill(0);
// Black's lead before a move, and what each move would leave: look(0, { E5: 0, C3: -6 })
const look = (lead, moves, more) => ({ lead, own: flat, best: Object.entries(moves).map(([t, l]) => ({ p: at(t), lead: l, visits: 40 })), ...more });
// The name of the last of these moves, by black, when it leaves `after`
const name = (moves, before, after) => { const views = A.replay({ size: 9, black: 0, moves: moves.split(' ').map(at) }), n = views.length - 2, looks = []; looks[n] = before; looks[n + 1] = look(after, { J9: after }); const turns = []; turns[n] = A.turns(views.slice(n), looks.slice(n))[0]; turns[n] = { ...turns[n], p: at(moves.split(' ')[n]) }; const best = before.best[0].p; turns[n].best = best; if (turns[n].p === best && turns[n].cost < 3) turns[n].grade = 'best'; return N.one(views, looks, turns, n); };

assert(name('E5', look(0, { E5: 0, C3: -1 }), 0) === 'best', 'the best of several good moves');
assert(name('E5', look(0, { E5: 0, C3: -6 }), 0) === 'great', 'the only good move');
assert(name('E5', look(0, { E5: 0, C3: -6 }, { hidden: true }), 0) === 'brilliant', 'and one a quick look passes over');
assert(name('E5', look(0, { E5: 0, C3: -6 }, { hidden: true, win: .1 }), 0) === 'best', 'but not in a game that is lost');
for (const [cost, want] of [[.5, 'good'], [2, 'slip'], [5, 'mistake'], [15, 'blunder']]) assert(name('G3', look(0, { E5: 0, G3: -cost }), -cost) === want, `${cost} points is a ${want}`);
// White E5 has one free side left, F5: taking it is only ordinary
const caught = 'E6 E5 D5 J1 E4 J2 F5';
assert(name(caught, look(0, { F5: 0, C3: -6 }), 0) === 'best', 'taking a stone is no great move');
// Two black stones on the edge that white can take at once
const pair = 'A1 A2 J9 B2 J8 J1 B1', last = A.replay({ size: 9, black: 0, moves: pair.split(' ').slice(0, 6).map(at) })[6];
assert(N.given(last, at('B1')) === 2, `stones given up: ${N.given(last, at('B1'))}`);
assert(name(pair, look(0, { B1: 0, C3: -6 }), 0) === 'brilliant', 'two stones given up on purpose');
assert(N.given(last, at('E5')) === 0 || N.given(last, at('E5')) === 1, 'one stone short of room is not two');

// A quick look is asked for only when one move is much better than the rest
(async () => {
  let asked = 0;
  const v = A.replay({ size: 9, black: 0, moves: [] })[0], ask = p => async () => { asked++; return { best: [{ p: at(p) }] }; };
  assert(await N.hides(v, look(0, { E5: 0, C3: -6 }), ask('C3')) === true, 'the quick look liked another move');
  assert(await N.hides(v, look(0, { E5: 0, C3: -6 }), ask('E5')) === false && asked === 2, 'the quick look saw it');
  assert(await N.hides(v, look(0, { E5: 0, C3: -1 }), ask('C3')) === false && asked === 2, 'nothing to ask');

  // Accuracy: nothing given away is 100, and it falls as more is
  const views = Array(24).fill(v), game = cost => Array.from({ length: 24 }, (_, i) => ({ player: i % 2, p: 1, best: 2, cost })), acc = cost => N.accuracy(views, game(cost), 0);
  assert(acc(0) === 100 && acc(3) < 85 && acc(12) < acc(3) && acc(12) > 0, `accuracy ${[0, 3, 12].map(acc)}`);
  assert(N.accuracy(views, game(0).slice(0, 12), 0) === null, 'too short to compare');
  assert(N.accuracy(views, game(0).map(t => ({ ...t, best: -1 })), 0) === null, 'moves with nothing left to gain do not count');

  // The birds, with Go's own limits
  const bird = (names, winner = 1, win = .5) => N.bird(names, names.map(() => v), names.map(() => ({ win })), names.map(() => ({ player: 0 })), 0, { winner }), many = (n, ...more) => [...Array(n).fill('good'), ...more];
  for (const [want, got] of [['swan', bird(many(30), 0, .02)], ['kingfisher', bird(many(30, 'great', 'blunder'))], ['swallow', bird(many(15), 0)], ['owl', bird(many(45))], ['crane', bird(many(30))], ['sandpiper', bird(many(30, 'mistake'))], ['cormorant', bird(many(30, 'blunder', 'blunder', 'blunder'))], ['goose', bird(many(30, ...Array(5).fill('blunder')))]]) assert(want === got, `${want}, not ${got}`);
  assert(bird(many(5)) === null && K.ENOUGH === 10, 'too short for a bird');
  // Looks kept from before the chance was noted still work, from either side
  assert(N.chance(v, { lead: 20 }) > .9 && N.chance(v, { lead: -20 }) < .1 && N.chance(v, { win: .7, lead: 0 }) === .7, 'the chance of winning');
  const p = A.pack({ ...look(1, { E5: 1 }), win: .612, hidden: true });
  assert(p.win === .61 && p.hidden === true && !('win' in A.pack(look(1, { E5: 1 }))), 'the chance is kept with the game');
  console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
})();
