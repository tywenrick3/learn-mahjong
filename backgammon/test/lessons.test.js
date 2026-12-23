// Every lesson step can be done, and its words match the board.
// Run from the project folder:  node backgammon/test/lessons.test.js
const R = require('../js/rules.js'), { coach } = require('../js/coach.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const at = (l, s) => LESSONS[l].steps[s];
for (const l of LESSONS) for (const s of l.steps) {
  const p = s.position || R.START_POSITION, name = `${l.title}: ${s.title}`;
  assert(s.title && s.text, `${name} has words`);
  assert(p.reduce((a, n) => a + Math.max(0, n), 0) <= 15 && p.reduce((a, n) => a - Math.min(0, n), 0) <= 15, `${name}: no side has more than 15`);
  assert(Boolean(s.task) === Boolean(s.tap || s.move), `${name}: a task has something to do`);
  if (s.options) assert(s.options[s.answer] && s.why && !s.task, `${name}: the question has an answer`);
  if (s.tap) assert(s.ok && s.no, `${name}: tapping gets an answer`);
  if (s.move) {
    const turns = R.legalTurns(p, ...s.dice), good = turns.filter(t => s.move.goal(t.position, p));
    assert(turns[0].steps.length, `${name}: there is a move`);
    assert(good.length, `${name}: it can be done`);
    assert(good.length === turns.length || s.move.no, `${name}: a miss gets an answer (${good.length} of ${turns.length})`);
    assert(s.move.ok, `${name}: success gets an answer`);
  }
}
// facts the words rely on
const P = o => { const p = Array(26).fill(0); for (const k in o) p[k] = o[k]; return p; };
assert(coach.shots(P({ 7: 1, 1: -1 })) === 17 && coach.shots(P({ 13: 1, 1: -1 })) === 3, '17 and 3 of 36 rolls');
const enter = at(2, 1), into = R.legalTurns(enter.position, ...enter.dice);
assert(into.every(t => t.steps[0].from === 25 && t.steps[0].to === 22), 'only the 3 comes in');
assert(R.legalTurns(at(3, 1).position, ...at(3, 1).dice).every(t => t.steps.every(s => s.to === 0)), 'both big dice take one off');
const race = LESSONS.flatMap(l => l.steps).find(s => s.title === 'It is a race').position, double = LESSONS.flatMap(l => l.steps).find(s => s.title === 'Winning double').position;
assert(R.pipCount(race) === 80 && R.opponentPipCount(race) === 110, 'the race is 80 against 110');
assert(R.checkersOff(race) === 0 && R.opponentOff(race) === 0, 'and nobody has started taking checkers off');
assert(R.checkersOff(double) === 0 && R.opponentOff(double) === 12, 'about to lose double');
assert(R.stepsFor(at(3, 2).position, 4).every(s => s.from === 6 && s.to === 2), 'the 4 must be played from the 6-point');
// the doubling lesson, checked with the engine itself
const fs = require('fs'), path = require('path'), { cube } = require('../js/cube.js');
const step = title => LESSONS.flatMap(l => l.steps).find(s => s.title === title).position, pips = p => [R.pipCount(p), R.opponentPipCount(p)].join();
assert(pips(step('When to take it')) === '90,84' && pips(step('When to give up')) === '105,76' && pips(step('When to double')) === '80,90', 'the steps named in the doubling lesson');
(async () => {
const dir = path.join(__dirname, '../engine/'), { default: init, Wildbg } = await import(path.join(dir, 'wildbg_wasm.js'));
await init({ module_or_path: fs.readFileSync(path.join(dir, 'wildbg_wasm_bg.wasm')) });
const engine = new Wildbg(), look = p => { const a = engine.evaluate(p); return { win: a.probabilities.win, race: a.phase === 'race', ...cube.judge(a, p, cube.MIDDLE) }; };
const take = look(R.flip(step('When to take it'))), drop = look(R.flip(step('When to give up'))), yes = look(step('When to double'));
assert(take.race && take.double && take.take && Math.abs(1 - take.win - .3) < .03, `take: ${(1 - take.win).toFixed(2)} to win`);
assert(drop.race && !drop.take && 1 - drop.win < .1, `give up: ${(1 - drop.win).toFixed(2)} to win`);
assert(yes.race && yes.double && yes.take && Math.abs(yes.win - .75) < .04, `double: ${yes.win.toFixed(2)} to win`);
console.log(failures ? `${failures} FAILED` : `ok: ${LESSONS.flatMap(l => l.steps).length} steps in ${LESSONS.length} lessons\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
})();
