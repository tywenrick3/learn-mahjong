// Checks the wildbg engine: sensible answers, matching rules, and speed.
// Run from the project folder:  node backgammon/test/engine-check.mjs [seconds] [seed]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('../js/rules.js');
const dir = new URL(process.env.ENGINE_DIR ? `file://${process.env.ENGINE_DIR}/` : '../engine/', import.meta.url);
const { default: init, Wildbg } = await import(new URL('wildbg_wasm.js', dir));
await init({ module_or_path: fs.readFileSync(new URL('wildbg_wasm_bg.wasm', dir)) });
const engine = new Wildbg();

const seconds = Number(process.argv[2]) || 30;
let seed = Number(process.argv[3]) || 1;
const random = () => { // small repeatable generator, so a failure can be replayed
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const die = () => 1 + Math.floor(random() * 6);
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'ok:' : 'FAIL:', msg); };

// --- Opening moves that every strong engine agrees on ---
const S = R.START_POSITION;
const after = (...steps) => steps.reduce((p, [from, to]) => R.applyStep(p, { from, to }), S).join();
for (const [a, b, name, want] of [
  [3, 1, '8/5 6/5', after([8, 5], [6, 5])],
  [4, 2, '8/4 6/4', after([8, 4], [6, 4])],
  [6, 1, '13/7 8/7', after([13, 7], [8, 7])],
  [6, 5, '24/13', after([24, 18], [18, 13])],
]) {
  const best = engine.analyze(S, a, b, false).moves[0];
  check(best.position.join() === want, `opening ${a}-${b}: ${name} (engine: ${best.play.map(s => `${s.from}/${s.to}`).join(' ')})`);
}
const w = engine.evaluate(S).probabilities.win;
check(w > 0.5 && w < 0.56, `the player on roll is a slight favourite at the start (${(w * 100).toFixed(1)}%)`);

// --- Random games: do both sides list exactly the same legal results? ---
const until = Date.now() + seconds * 1000;
const times = [];
let turns = 0, games = 0, bars = 0, bearoffs = 0, mismatches = 0;
while (Date.now() < until) {
  let pos = S;
  games++;
  while (Date.now() < until) {
    const a = die(), b = die();
    const mine = R.legalTurns(pos, a, b);
    const t0 = performance.now();
    const theirs = engine.analyze(pos, a, b, false).moves;
    times.push(performance.now() - t0);
    turns++;
    if (pos[25]) bars++;
    if (mine.some(t => t.steps.some(s => s.to === 0))) bearoffs++;
    const x = mine.map(t => t.position.join()).sort(), y = theirs.map(t => t.position.join()).sort();
    if (x.join('|') !== y.join('|')) {
      if (mismatches++ < 5) {
        console.log(`mismatch: roll ${a}-${b} from [${pos}]`);
        console.log('  only ours:  ', x.filter(p => !y.includes(p)).slice(0, 3));
        console.log('  only wildbg:', y.filter(p => !x.includes(p)).slice(0, 3));
      }
    }
    const next = mine[Math.floor(random() * mine.length)].position;
    if (R.winValue(next)) break;
    pos = R.flip(next);
  }
}
check(mismatches === 0, `${turns} random turns in ${games} games list the same results (${bars} from the bar, ${bearoffs} bearing off, ${mismatches} mismatches)`);
times.sort((p, q) => p - q);
const at = f => times[Math.floor(times.length * f)].toFixed(1);
console.log(`analysis time per turn: median ${at(.5)} ms, 95% under ${at(.95)} ms, slowest ${times.at(-1).toFixed(1)} ms`);
process.exit(failures ? 1 : 0);
