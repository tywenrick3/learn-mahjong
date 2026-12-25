// The lessons about choosing a move have no proof, so KataGo has to agree by a clear margin:
// the right point is worth at least two and a half points more than each of the others.
//   node go/test/lesson-choices.test.mjs [visits]
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), G = require('../js/rules.js'), { LESSONS } = require('../js/lessons.js');
const VISITS = Number(process.argv[2]) || 150, CLEAR = 2.5, engine = f => fs.readFileSync(new URL(`../engine/${f}`, import.meta.url));
let failures = 0, asked = 0;
const assert = (ok, what) => { if (!ok) { failures++; console.log('FAIL', what); } else console.log('ok  ', what); };
const waiting = new Map(), { default: factory } = await import('../engine/katago.mjs');
const config = ['logToStderr = true', 'reportAnalysisWinratesAs = BLACK', 'numSearchThreads = 1', 'nnMaxBatchSize = 1', 'nnMutexPoolSizePowerOfTwo = 10', 'nodeTableShardsPowerOfTwo = 11', 'nnCacheSizePowerOfTwo = 14', 'nnRandomize = false', 'maxBoardSizeForNNBuffer = 9', 'numAnalysisThreads = 1', 'preventCleanupPhase = true', ''].join('\n');
const kata = await factory({
  wasmBinary: engine('katago.wasm'), arguments: ['analysis', '-config', '/engine.cfg', '-model', '/model.bin', '-quit-without-waiting'],
  preRun: [m => { m.FS.writeFile('/engine.cfg', config); m.FS.writeFile('/model.bin', zlib.gunzipSync(engine('katago-small.bin.gz'))); }],
  print: line => { if (line[0] !== '{') return; const r = JSON.parse(line); waiting.get(r.id)(r); waiting.delete(r.id); }, printErr() {},
});
// How far black is ahead once it has played there
async function lead(step, move) {
  const stones = step.board.replace(/ /g, '').split('').flatMap((c, p) => c === '.' ? [] : [[c === 'X' ? 'B' : 'W', G.name(p, 9)]]), id = String(++asked);
  const r = await new Promise(done => { waiting.set(id, done); kata.ccall('katago_input', null, ['string'], [JSON.stringify({ id, initialStones: stones, initialPlayer: 'B', moves: [['B', move]], rules: 'chinese', komi: G.KOMI, boardXSize: 9, boardYSize: 9, maxVisits: VISITS })]); });
  if (r.error) throw new Error(r.error);
  return r.rootInfo.scoreLead;
}
const steps = LESSONS.flatMap(l => l.steps), choices = steps.filter(s => s.among).map(s => [s, s.play, s.mark.split(' ').filter(m => m !== s.play)]);
choices.push([steps.find(s => s.title === 'Before you pass'), 'D7', ['pass', 'B5']]);
for (const [s, right, others] of choices) {
  const best = await lead(s, right), rest = [];
  for (const m of others) rest.push(best - await lead(s, m));
  assert(rest.every(n => n >= CLEAR), `${s.title}: ${right} is better by ${rest.map((n, i) => `${n.toFixed(1)} than ${others[i]}`).join(' and ')}`);
}
{ // nothing left: no move gains a point over passing
  const s = steps.find(x => x.title === 'Now it is over'), pass = await lead(s, 'pass'), more = [];
  for (const m of ['B5', 'C6', 'D5']) more.push(await lead(s, m) - pass);
  assert(more.every(n => n < 1) && pass > 0, `${s.title}: passing keeps the win`);
}
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
