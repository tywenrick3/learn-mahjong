// Game tests. Run from the project folder:  node backgammon/test/game.test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const R = require('../js/rules.js');
const { BackgammonGame } = require('../js/game.js');

let failures = 0;
function assert(cond, msg) {
  if (!cond) failures++;
  console.log(cond ? 'ok:' : 'FAIL:', msg);
}
// Build a position from { point: count }
const P = o => { const p = Array(26).fill(0); for (const k in o) p[k] = o[k]; return p; };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = d => JSON.parse(JSON.stringify(d));

// Seeded random numbers (mulberry32), so a failure can be repeated.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A random source that rolls these dice in order.
const rolls = (...dice) => () => (dice.shift() - 0.5) / 6;
const newGame = (...dice) => new BackgammonGame({ random: rolls(...dice) });
// A game with this position and roll, for the player on turn.
function gameAt(position, dice) {
  const g = newGame(6, 5);
  g.start = position; g.position = position; g.dice = dice;
  return g;
}
function playTurn(g, random) {
  if (g.phase === 'roll') g.roll();
  while (!g.canFinish()) {
    const o = g.options();
    const s = o[Math.floor(random() * o.length)];
    g.play(s.from, s.to);
  }
  g.finish();
}

// --- Opening ---
const tied = newGame(3, 3, 6, 6, 2, 5);
assert(eq(tied.opening, [2, 5]) && eq(tied.dice, [2, 5]), 'opening ties are rolled again');
assert(tied.turn === 1 && tied.phase === 'move', 'the higher die goes first and plays that roll');
assert(newGame(5, 2).turn === 0, 'either player can go first');
assert(eq(tied.position, R.START_POSITION) && eq(tied.start, R.START_POSITION) && !tied.steps.length
  && !tied.record.length && tied.result === null, 'starts from the usual position');

// --- A turn ---
let changes = 0;
const g = new BackgammonGame({ random: rolls(3, 1, 4, 4), onChange: () => changes++ });
assert(changes === 0, 'starting a game is not a change');
assert(!g.roll() && !g.finish() && !g.undo() && !g.play(24, 1) && changes === 0,
  'no rolling, finishing early, undoing nothing or illegal steps');
assert(eq(g.diceLeft(), [3, 1]), 'both dice are there to use');
assert(g.play(8, 5) && eq(g.steps, [{ from: 8, to: 5, die: 3 }]) && eq(g.diceLeft(), [1]), 'a step uses its die');
assert(g.start[8] === 3 && g.position[8] === 2, 'the start of the turn is kept');
assert(!g.canFinish() && !g.finish(), 'cannot finish with a playable die');
assert(g.undo() && eq(g.position, R.START_POSITION) && eq(g.diceLeft(), [3, 1]) && !g.steps.length, 'undo takes a step back');
g.play(8, 5); g.play(6, 5);
assert(g.undo() && g.steps.length === 1 && g.position[5] === 1 && g.play(6, 5), 'undo takes back only the last step');
assert(g.canFinish() && !g.diceLeft().length && changes === 6, 'every change is reported once');
const after = g.position;
assert(g.finish() && g.phase === 'roll' && g.turn === 1 && g.dice === null && !g.steps.length, 'finishing passes play');
assert(eq(g.position, R.flip(after)) && eq(g.start, g.position), 'the next player sees the board from their side');
assert(eq(g.record, [{ player: 0, dice: [3, 1], before: R.START_POSITION,
  steps: [{ from: 8, to: 5, die: 3 }, { from: 6, to: 5, die: 1 }], after }]), 'the turn is recorded');
assert(eq(g.board(), after) && eq(g.board(0), after) && eq(g.board(1), R.flip(after)), 'board() shows either side');
assert(!g.undo() && !g.play(6, 5) && !g.finish() && !g.canFinish() && !g.options().length && !g.diceLeft().length,
  'before rolling there is nothing else to do');
assert(g.roll() && g.phase === 'move' && !g.roll() && changes === 8, 'roll once');
assert(eq(g.diceLeft(), [4, 4, 4, 4]), 'a double gives four moves');
assert(!g.play(24, 20), 'the point just made is blocked');
g.play(13, 9); g.play(13, 9); g.play(6, 2);
assert(eq(g.diceLeft(), [4]) && !g.canFinish() && g.play(6, 2) && g.canFinish(), 'and all four are played');
assert(eq(g.board(1), g.position) && eq(g.board(0), R.flip(g.position)), 'board() follows a turn in progress');

// --- Special turns ---
const shut = gameAt(P({ 25: 1, 6: 3, 19: -2, 20: -2, 21: -2, 22: -2, 23: -2, 24: -2 }), [6, 5]);
assert(!shut.options().length && shut.canFinish() && eq(shut.diceLeft(), [6, 5]), 'shut out on the bar: nothing to play');
assert(shut.finish() && shut.turn === 1 && eq(shut.record[0].steps, [])
  && eq(shut.record[0].before, shut.record[0].after), 'the lost turn is recorded and play passes');
const both = gameAt(P({ 3: 2, 1: 1, 24: -2 }), [6, 4]);
assert(both.options().filter(s => s.from === 3).length === 2, 'either die can take this checker off');
assert(both.play(3, 0) && both.steps[0].die === 4 && eq(both.diceLeft(), [6]), 'the smaller die is used');

// --- Results ---
const ending = p => { const e = gameAt(P(p), [2, 1]); e.play(1, 0); e.finish(); return e; };
const won = ending({ 1: 1, 20: -14 });
assert(won.phase === 'over' && eq(won.result, { winner: 0, value: 1 }), 'bearing off the last checker wins');
assert(ending({ 1: 1, 20: -15 }).result.value === 2, 'a gammon counts 2');
assert(ending({ 1: 1, 20: -14, 3: -1 }).result.value === 3, 'a backgammon counts 3');
assert(eq(won.board(0), P({ 20: -14 })) && eq(won.board(1), P({ 5: 14 })), 'board() still works after the game');
assert(!won.roll() && !won.play(1, 0) && !won.undo() && !won.finish() && !won.options().length && !won.diceLeft().length,
  'nothing can be played after the game');

// --- Whole games ---
const count = (pos, sign) => pos.reduce((a, n) => a + Math.max(0, n * sign), 0);
// Check a finished game's record on its own, using only the rules.
function recordProblem(game) {
  const off = [0, 0];
  let expected = R.START_POSITION;
  let player = game.opening[0] > game.opening[1] ? 0 : 1;
  for (const t of game.record) {
    if (t.player !== player || !eq(t.before, expected)) return 'turns do not follow on';
    const legal = R.legalSequences(t.before, ...t.dice).find(s => eq(s.steps, t.steps));
    if (!legal || !eq(legal.position, t.after)) return 'illegal turn';
    off[player] += t.steps.filter(s => s.to === 0).length;
    if (count(t.after, 1) + off[player] !== 15 || count(t.after, -1) + off[1 - player] !== 15) return 'checkers lost';
    expected = R.flip(t.after);
    player = 1 - player;
  }
  const last = game.record[game.record.length - 1];
  if (!eq(game.record[0].dice, game.opening)) return 'wrong opening';
  if (!eq(game.result, { winner: last.player, value: R.winValue(last.after) })) return 'wrong result';
  return off[last.player] === 15 ? null : 'winner not finished';
}
const problems = [];
const winners = new Set();
let finished;
for (let seed = 1; seed <= 40; seed++) {
  const random = seeded(seed);
  const game = new BackgammonGame({ random });
  for (let i = 0; i < 3000 && game.phase !== 'over'; i++) playTurn(game, random);
  const problem = game.phase === 'over' ? recordProblem(game) : 'never ended';
  if (problem) problems.push(`seed ${seed}: ${problem}`);
  if (game.result) winners.add(game.result.winner);
  if (!finished || game.record.length < finished.record.length) finished = game;
}
assert(!problems.length, `40 random games: 15 checkers each, every turn legal ${problems.join('; ')}`);
assert(winners.size === 2, 'both players win some');

// --- Saving ---
const restore = d => BackgammonGame.fromJSON(clone(d));
const random = seeded(99);
const mid = new BackgammonGame({ random });
let badSaves = 0;
const check = () => { const r = restore(mid.toJSON()); if (!r || !eq(r, mid)) badSaves++; };
for (let i = 0; i < 12; i++) {
  check();
  if (mid.phase === 'roll') { mid.roll(); check(); }
  while (!mid.canFinish()) { const s = mid.options()[0]; mid.play(s.from, s.to); check(); }
  mid.finish();
}
assert(badSaves === 0, 'saves restore exactly at every stage of a turn');
do { if (mid.phase === 'move') playTurn(mid, random); mid.roll(); } while (mid.options().length < 2);
const choice = mid.options()[0];
mid.play(choice.from, choice.to);
let restoredChanges = 0;
const back = BackgammonGame.fromJSON(clone(mid.toJSON()), { random: rolls(2, 6), onChange: () => restoredChanges++ });
assert(back && eq(back.options(), mid.options()) && restoredChanges === 0, 'a restored turn goes on with the same options');
assert(back.undo() && restoredChanges === 1 && back.steps.length === 0, 'and can still be undone');
playTurn(back, seeded(1));
assert(back.roll() && eq(back.dice, [2, 6]), 'and uses the random source it is given');
const done = restore(finished.toJSON());
assert(done && eq(done, finished) && eq(done.result, finished.result), 'a finished game restores');
const saved = mid.toJSON();
saved.position[6] = 9; saved.record[0].steps.length = 0;
assert(restore(mid.toJSON()) && mid.position[6] !== 9, 'changing a save does not change the game');

// --- Bad saves ---
for (const junk of [null, undefined, 7, 'x', [], {}, { version: 1 }, { version: 1, record: [null], opening: [2, 1] }]) {
  assert(BackgammonGame.fromJSON(junk) === null, `not a save: ${JSON.stringify(junk)}`);
}
const tampered = (msg, change, game = mid) => {
  const d = clone(game.toJSON());
  change(d);
  assert(!eq(d, game.toJSON()) && BackgammonGame.fromJSON(d) === null, `refuses ${msg}`);
};
tampered('another version', d => { d.version = 2; });
tampered('a tied opening', d => { d.opening = [3, 3]; });
tampered('a different opening', d => { d.opening.reverse(); });
tampered('a die of 7', d => { d.dice[0] = 7; });
tampered('three dice', d => { d.dice.push(1); });
tampered('missing dice', d => { d.dice = null; });
tampered('the wrong player', d => { d.turn = 1 - d.turn; });
tampered('an unknown phase', d => { d.phase = 'cube'; });
tampered('a rolled turn marked as not rolled', d => { d.phase = 'roll'; });
tampered('a moved checker', d => { d.position[1]++; });
tampered('a short position', d => { d.position.pop(); });
tampered('a changed start', d => { d.start[1]++; });
tampered('an illegal step', d => { d.steps[0].from = 2; });
tampered('a step with the wrong die', d => { d.steps[0].die = 7 - d.steps[0].die; });
tampered('a null step', d => { d.steps = [null]; });
tampered('a missing step', d => { d.steps = []; });
tampered('an early result', d => { d.result = { winner: 0, value: 1 }; });
tampered('a missing field', d => { delete d.start; });
tampered('an extra field', d => { d.extra = 1; });
tampered('changed dice in the record', d => { d.record[3].dice = [d.record[3].dice[0] % 6 + 1, d.record[3].dice[1]]; });
tampered('a changed position in the record', d => { d.record[2].after[6]++; });
tampered('a changed player in the record', d => { d.record[2].player = 1 - d.record[2].player; });
tampered('an unfinished turn in the record', d => { d.record.find(t => t.steps.length).steps.pop(); });
tampered('a turn left out', d => { d.record.splice(1, 1); });
tampered('a changed result', d => { d.result.winner = 1 - d.result.winner; }, finished);
tampered('a bigger win', d => { d.result.value = d.result.value % 3 + 1; }, finished);
tampered('turns after the end', d => { d.record.push(d.record[0]); }, finished);

// --- In the browser: classic scripts sharing one scope ---
const page = vm.createContext({});
const load = f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', f), 'utf8'), page, { filename: f });
load('rules.js');
const before = Object.getOwnPropertyNames(page);
load('game.js');
const added = Object.getOwnPropertyNames(page).filter(n => !before.includes(n));
assert(eq(added, ['BackgammonGame']), 'game.js adds only BackgammonGame to the page');
const played = vm.runInContext(`(() => {
  const g = new BackgammonGame();
  for (let i = 0; i < 6; i++) {
    if (g.phase === 'roll') g.roll();
    while (!g.canFinish()) { const s = g.options()[0]; g.play(s.from, s.to); }
    g.finish();
  }
  const back = BackgammonGame.fromJSON(JSON.parse(JSON.stringify(g)));
  return JSON.stringify([g, back]);
})()`, page);
const [inPage, restored] = JSON.parse(played);
assert(inPage.record.length === 6 && eq(inPage, restored), 'and it plays, saves and restores there');

// --- The doubling cube ---
const off = newGame(6, 1, 2, 1);
playTurn(off, () => 0);
assert(!off.canDouble() && !off.double() && !('doubles' in off.toJSON()) && !('doubles' in off.pack()), 'without the cube nobody can double, and saves are as before');
const cubeAt = (...answers) => { // a game where each side doubles as soon as it may
  const g = new BackgammonGame({ random: seeded(5), cubed: true });
  for (const taken of answers) { playTurn(g, seeded(1)); while (!g.canDouble()) playTurn(g, seeded(1)); g.double(); if (taken !== null) g.answer(taken); }
  return g;
};
const first = new BackgammonGame({ random: rolls(6, 1), cubed: true });
assert(!first.canDouble() && first.stake === 1 && first.holder === null, 'the cube starts in the middle, and the opening roll comes before any double');
const offered = cubeAt(null);
assert(offered.phase === 'offer' && offered.stake === 1 && !offered.roll() && !offered.double() && !offered.options().length, 'nothing else can happen until the double is answered');
const tookIt = cubeAt(true);
assert(tookIt.phase === 'roll' && tookIt.stake === 2 && tookIt.holder === 1 - tookIt.turn && !tookIt.canDouble(), 'a double that is taken: the taker has the cube, and the doubler rolls');
playTurn(tookIt, seeded(1));
assert(tookIt.canDouble(), 'the holder may double back');
const dropped = cubeAt(true, false);
assert(dropped.phase === 'over' && dropped.result.winner === dropped.turn && dropped.points() === 2 && dropped.stake === 2, 'giving up costs the stake before the double');
const most = cubeAt(true, true, true, true, true, true);
playTurn(most, seeded(1));
assert(most.stake === 64 && !most.canDouble(), 'the cube stops at 64');
for (const [name, g] of Object.entries({ offered, tookIt, dropped, most })) {
  assert(eq(BackgammonGame.fromJSON(clone(g)), g) && eq(BackgammonGame.unpack(clone(g.pack())), g), `saved, sent and restored: ${name}`);
}
const forged = change => { const d = clone(tookIt); change(d); return BackgammonGame.fromJSON(d); };
assert(!forged(d => { d.doubles[0].player = 1 - d.doubles[0].player; }) && !forged(d => { d.doubles.push({ ...d.doubles[0] }); }) && !forged(d => { d.doubles[0].taken = false; })
  && !forged(d => { d.doubles = 'x'; }) && !forged(d => { d.doubles[0].at = 0; }), 'a double that was not allowed is refused');
const sent = change => { const d = clone(tookIt.pack()); change(d); return BackgammonGame.unpack(d); };
assert(!sent(d => { d.doubles.push([999, true]); }) && !sent(d => { d.doubles = [null]; }) && !sent(d => { d.doubles[0][1] = 'yes'; }) && !sent(d => { d.doubles = {}; }), 'and so is one sent by a friend');

// --- A match ---
const inMatch = (to, score, crawford = false, cubed = true) => new BackgammonGame({ random: seeded(9), cubed, match: { to, score, crawford } });
const over = (g, winner, value, stake = 0) => { g.phase = 'over'; g.result = { winner, value }; g.doubles = Array.from({ length: stake }, (_, i) => ({ at: i, player: 0, taken: true })); return g; };
assert(eq(new BackgammonGame({ match: BackgammonGame.newMatch(5) }).match, { to: 5, score: [0, 0], crawford: false }) && BackgammonGame.newMatch(4) === null && BackgammonGame.newMatch(0) === null, 'a match goes to 3, 5 or 7');
assert(eq(over(inMatch(5, [1, 2]), 0, 2, 0).nextMatch(), { to: 5, score: [3, 2], crawford: false }), 'a gammon adds two points');
assert(eq(over(inMatch(5, [0, 2]), 0, 2, 1).nextMatch(), { to: 5, score: [4, 2], crawford: true }), 'the first game after someone needs one point is without doubling');
assert(eq(over(inMatch(5, [4, 2], true), 1, 1).nextMatch(), { to: 5, score: [4, 3], crawford: false }) && eq(over(inMatch(5, [4, 3]), 1, 1).nextMatch(), { to: 5, score: [4, 4], crawford: false }), 'and only that one');
const end = over(inMatch(5, [3, 2]), 0, 2, 1);
assert(end.matchWon() && eq(end.tally(), [5, 2]) && end.nextMatch() === null, 'extra points at the end are not counted');
assert(!inMatch(5, [4, 2], true).canTurn(0) && !inMatch(5, [4, 2], true).canTurn(1), 'nobody can double in the game without doubling');
assert(!inMatch(5, [4, 2]).canTurn(0) && inMatch(5, [4, 2]).canTurn(1) && !inMatch(5, [1, 0]).canTurn(0, 4) && inMatch(5, [1, 0]).canTurn(1, 4), 'nor when winning the game already wins the match');
for (const bad of [{ to: 4, score: [0, 0], crawford: false }, { to: 5, score: [5, 0], crawford: false }, { to: 5, score: [4, 0], crawford: false }, { to: 5, score: [3, 0], crawford: true }, { to: 5, score: [4, 4], crawford: true }, { to: 5, score: [1], crawford: false }, { to: 5, score: [1, -1], crawford: false }, { to: 5, score: [1, 1] }]) {
  const d = clone(inMatch(5, [1, 1])); d.match = bad;
  const p = clone(inMatch(5, [1, 1]).pack()); p.match = bad;
  assert(!BackgammonGame.fromJSON(d) && !BackgammonGame.unpack(p), `a match that cannot be is refused: ${JSON.stringify(bad)}`);
}
{ const g = inMatch(7, [2, 5]), r = seeded(4);
  while (g.phase !== 'over') { if (g.canDouble() && r() < .2) { g.double(); g.answer(true); } playTurn(g, r); }
  assert(eq(BackgammonGame.fromJSON(clone(g)), g) && eq(BackgammonGame.unpack(clone(g.pack())), g) && eq(g.pack().match, g.match), 'a game of a match is saved, sent and restored');
  const m = g.matchAt(g.record.length - 1); assert(m.stake === g.stake && m.away[0] === g.away(g.turn), 'and each turn knows the score'); }
assert(!('match' in off.toJSON()) && !('match' in off.pack()), 'a single game is saved as before');

console.log(failures ? `\n${failures} FAILED` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
