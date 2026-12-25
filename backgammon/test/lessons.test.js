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
// ---- after the first games ----
const chances = p => engine.evaluate(p), roll = (p, ...d) => engine.analyze(p, ...d, false).moves; // from the side about to roll; every turn, best first
for (const s of LESSONS.filter(l => l.later).flatMap(l => l.steps)) if (s.move) { // the engine likes every right turn better than any wrong one
  const p = s.position || R.START_POSITION, all = roll(p, ...s.dice), good = all.filter(t => s.move.goal(t.position, p)), bad = all.filter(t => !s.move.goal(t.position, p));
  const [top, low, wrong] = [good[0], good[good.length - 1], bad[0]].map(t => t.equity);
  assert(top - wrong > .04 && low > wrong, `${s.title}: ${top.toFixed(3)} to ${low.toFixed(3)}, against ${wrong.toFixed(3)}`);
}
{ const pair = n => { const p = [...R.START_POSITION]; p[24] = 0; p[n] = 2; return -chances(R.flip(p)).equity; }; // with the other side to roll
  assert(pair(20) > pair(22) + .05 && pair(22) > pair(24), `the best anchor: ${[24, 22, 20].map(n => pair(n).toFixed(2))}`); }
const comeIn = p => { let n = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if ([a, b].some(d => p[25 - d] > -2)) n++; return n; };
assert(comeIn(step('How soon could you come back?')) === 11 && comeIn(P({ 19: -2 })) === 35, 'coming in: 11 and 35 of 36');
{ const p = step('What would it cost?'); assert(p.map((n, i) => n === 1 ? i : 0).filter(Boolean).join() === '5,23', 'two lone checkers'); }
assert(comeIn(step('A risk worth taking')) === 35, 'one closed point early on');
{ const p = step('Not this time'); assert([19, 20, 21, 22, 23].every(n => p[n] <= -2), 'five closed points'); }
{ const p = step('Why you want one'); assert(p[25] === 1 && [19, 21, 22, 23].every(n => p[n] <= -2) && p[20] === 2, 'most of it is closed, and the anchor is not'); }
assert(pips(step('Look at the race first')) === '120,128' && pips(step('Wait')) === '150,119', 'the steps named in the plans');
{ const after = roll(step('Run'), 5, 5).find(t => t.position[10] === 2 && !t.position[20]).position, mine = after.map((n, i) => n > 0 ? i : 0), theirs = after.map((n, i) => n < 0 ? i : 99);
  assert(Math.max(...mine) < Math.min(...theirs), 'after running, nobody can hit anybody'); }
{ // taking them off, worked out exactly: the average number of rolls to finish
  const kept = new Map(), rolls = p => { const k = p.join(); if (!p.some(n => n > 0)) return 0; if (!kept.has(k)) { let s = 0; for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) s += (a === b ? 1 : 2) * Math.min(...R.legalTurns(p, a, b).map(t => rolls(t.position))); kept.set(k, 1 + s / 36); } return kept.get(k); };
  const s = LESSONS.flatMap(l => l.steps).find(x => x.title === 'Fill the gaps'), p = s.position.map(n => Math.max(0, n)), all = R.legalTurns(p, 3, 2).map(t => ({ right: s.move.goal(t.position, p), n: rolls(t.position) }));
  const right = Math.max(...all.filter(x => x.right).map(x => x.n)), wrong = Math.min(...all.filter(x => !x.right).map(x => x.n));
  assert(wrong - right > 1 / 3, `filling the gap: ${right.toFixed(2)} rolls against ${wrong.toFixed(2)}`); }
console.log(failures ? `${failures} FAILED` : `ok: ${LESSONS.flatMap(l => l.steps).length} steps in ${LESSONS.length} lessons\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
})();
