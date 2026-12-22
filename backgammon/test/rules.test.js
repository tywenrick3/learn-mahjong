// Rules tests. Run from the project folder:  node backgammon/test/rules.test.js
const R = require('../js/rules.js');

let failures = 0;
function assert(cond, msg) {
  if (!cond) failures++;
  console.log(cond ? 'ok:' : 'FAIL:', msg);
}
// Build a position from { point: count }
const P = o => { const p = Array(26).fill(0); for (const k in o) p[k] = o[k]; return p; };
const plays = (p, a, b) => R.legalTurns(p, a, b).map(t => t.steps.map(s => `${s.from}/${s.to}`).join(' '));
const start = R.START_POSITION;

// --- The board ---
assert(R.pipCount(start) === 167 && R.opponentPipCount(start) === 167, 'both sides start 167 pips from home');
assert(R.checkersOff(start) === 0 && R.opponentOff(start) === 0, 'all 30 checkers start on the board');
assert(R.flip(start).join() === start.join(), 'the start looks the same from both sides');
const lop = P({ 25: 1, 6: 2, 3: -1, 0: -2 });
assert(R.flip(R.flip(lop)).join() === lop.join() && R.flip(lop)[25] === 2, 'flipping swaps the bars and undoes itself');

// --- Moving and hitting ---
assert(plays(start, 3, 1).includes('8/5 6/5'), '3-1 can make the 5-point');
assert(!R.stepsFor(start, 5).some(s => s.from === 24), 'a point held by two opponents is blocked');
const hit = R.applyStep(P({ 8: 1, 5: -1 }), { from: 8, to: 5 });
assert(hit[5] === 1 && hit[0] === -1 && hit[8] === 0, 'landing on a lone checker sends it to the bar');
assert(R.legalTurns(start, 1, 1).every(t => t.steps.length === 4), 'doubles are played four times');

// --- The bar ---
const bar = P({ 25: 1, 6: 3, 22: -2 });
assert(R.stepsFor(bar, 4).every(s => s.from === 25), 'a checker on the bar must enter first');
assert(R.legalSequences(bar, 3, 4).every(t => t.steps[0].from === 25 && t.steps[0].die === 4), 'enters with the die that is open');
const shut = P({ 25: 1, 6: 3, 19: -2, 20: -2, 21: -2, 22: -2, 23: -2, 24: -2 });
const dance = R.legalTurns(shut, 6, 5);
assert(dance.length === 1 && dance[0].steps.length === 0, 'no way in: the turn is lost');
assert(R.legalTurns(P({ 25: 2, 6: 1, 21: -2 }), 4, 2).every(t => t.steps.length === 1 && t.steps[0].die === 2),
  'with two on the bar and one die blocked, only one enters');

// --- Using both dice ---
const larger = P({ 20: 1, 9: -2 }); // either die plays, but never both
const lt = R.legalTurns(larger, 6, 5);
assert(lt.length === 1 && lt[0].steps.length === 1 && lt[0].steps[0].die === 6, 'either die but not both: the larger is played');
const smaller = P({ 20: 1, 14: -2, 9: -2 });
const st = R.legalTurns(smaller, 6, 5);
assert(st.length === 1 && st[0].steps[0].die === 5, 'the smaller is played if the larger cannot be');
// 13/11 lets the 6 be played (11/5); 8/6 would strand it (13/7, 8/2 and 6/off are all barred)
const force = P({ 13: 1, 8: 1, 7: -2, 2: -2 });
assert(R.legalTurns(force, 6, 2).every(t => t.steps.length === 2), 'a play that wastes a die is refused when both can be used');
assert(R.legalTurns(force, 6, 2).length === 1, 'and only the full play is left');

// --- Bearing off ---
assert(plays(P({ 6: 1, 5: 1 }), 6, 5).some(s => s.includes('6/0') && s.includes('5/0')), 'exact dice bear off');
assert(R.landing(P({ 6: 1, 7: 1 }), 6, 6) === null, 'no bearing off with a checker outside home');
assert(R.landing(P({ 4: 1, 2: 1 }), 4, 6) === R.OFF, 'a larger die takes the rearmost checker');
assert(R.landing(P({ 4: 1, 2: 1 }), 2, 6) === null, 'but not one in front of it');
assert(R.landing(P({ 4: 1, 25: 1 }), 4, 4) === null, 'no bearing off from the bar');
assert(R.legalTurns(P({ 1: 1 }), 6, 5)[0].steps.length === 1, 'the last checker ends the turn');

const lastOne = R.legalSequences(P({ 6: 1 }), 6, 5).map(t => t.steps.map(x => `${x.from}/${x.to}`).join(' '));
assert(lastOne.includes('6/0') && lastOne.includes('6/1 1/0'), 'the last checker may go straight off, or use both dice');

// --- Following clicks ---
const first = R.nextSteps(start, 3, 1);
assert(first.some(s => s.from === 8 && s.to === 5) && first.some(s => s.from === 6 && s.to === 5), 'offers first steps with either die');
const then = R.nextSteps(start, 3, 1, [first.find(s => s.from === 8 && s.to === 5)]);
assert(then.length && then.every(s => s.die === 1), 'then only the other die');
assert(R.nextSteps(force, 6, 2).every(s => s.from === 13), 'never offers a step that would waste a die');

// --- Results ---
assert(R.winValue(start) === 0, 'game still going');
assert(R.winValue(P({ 20: -14 })) === 1, 'a win once the opponent has borne one off');
assert(R.winValue(P({ 20: -15 })) === 2, 'a gammon if they have borne off none');
assert(R.winValue(P({ 20: -14, 3: -1 })) === 3 && R.winValue(P({ 20: -14, 0: -1 })) === 3,
  'a backgammon if one is still in your home or on the bar');

console.log(failures ? `\n${failures} FAILED` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
