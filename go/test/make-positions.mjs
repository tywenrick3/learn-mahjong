// Makes positions.json, the fixed positions the scoreboard goes by. Takes a few minutes.
//   node go/test/make-positions.mjs
//   node go/test/make-positions.mjs 5000 100 more.json    another 100 of each, from game 5000 on
// Run it only to change the set itself: scores from two different sets can't be compared.
//
// Every position comes from its own game between the site's computer players, from beginner to
// strong. KataGo runs here as it does on the page, and what it made of each position is saved
// too, so a score moves when the coach's words change and not when the engine does.
//   hints      somebody asks: the position, and the same after the best move and after a pass
//   mistakes   a move that gave away three points or more: the position before and after
// Half are for practice. The rest are kept back: only their totals are shown.
import { fork } from 'node:child_process';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url), G = require('../js/rules.js'), C = require('../js/coach.js');
const EACH = 100, SIZE = 9, QUICK = 20, FULL = 200, HANDS = 5; // FULL is kata.VISITS, HANDS the processes that share the games
const PAIRS = [['first', 'first'], ['first', 'easy'], ['easy', 'easy'], ['easy', 'steady'], ['steady', 'steady'], ['steady', 'strong'], ['strong', 'strong']];

const waiting = new Map(), engine = f => fs.readFileSync(path.join(here, '../engine', f));
let kata, asked = 0;
async function begin() {
  const { default: factory } = await import('../engine/katago.mjs');
  const config = ['logToStderr = true', 'reportAnalysisWinratesAs = BLACK', 'numSearchThreads = 1', 'nnMaxBatchSize = 1', 'nnMutexPoolSizePowerOfTwo = 10', 'nodeTableShardsPowerOfTwo = 11', 'nnCacheSizePowerOfTwo = 14', 'nnRandomize = false', `maxBoardSizeForNNBuffer = ${SIZE}`, 'numAnalysisThreads = 1', 'preventCleanupPhase = true', ''].join('\n');
  kata = await factory({
    wasmBinary: engine('katago.wasm'), arguments: ['analysis', '-config', '/engine.cfg', '-model', '/model.bin', '-quit-without-waiting'],
    preRun: [m => { m.FS.writeFile('/engine.cfg', config); m.FS.writeFile('/model.bin', zlib.gunzipSync(engine('katago-small.bin.gz'))); }],
    print: line => { if (line[0] !== '{') return; const r = JSON.parse(line); waiting.get(r.id)(r); waiting.delete(r.id); }, printErr() {},
  });
}
async function look(moves, visits) {
  const list = [], id = String(++asked);
  for (const p of moves) if (p < 0 && list[list.length - 1] === -1) list.pop(); else list.push(p); // as in kata.js
  const r = await new Promise(done => { waiting.set(id, done); kata.ccall('katago_input', null, ['string'], [JSON.stringify({ id, moves: list.map((p, i) => ['BW'[i % 2], G.name(p, SIZE)]), rules: 'chinese', komi: G.KOMI, boardXSize: SIZE, boardYSize: SIZE, maxVisits: visits, includeOwnership: true })]); });
  if (r.error) throw new Error(r.error);
  return { lead: Math.round(r.rootInfo.scoreLead * 10) / 10, own: r.ownership.map(o => Math.round(o * 100) / 100), best: r.moveInfos.sort((a, b) => a.order - b.order).slice(0, 6).map(m => ({ p: G.point(m.move, SIZE), lead: Math.round(m.scoreLead * 10) / 10, visits: m.visits })) };
}

async function moments(game) {
  let r = game * 7919 + 13;
  const random = () => (r = r * 48271 % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) random();
  const pair = PAIRS[game % PAIRS.length], s = G.start(null, game >> 3 & 1, SIZE), seen = [], out = {};
  while (s.phase === 'play' && s.moves.length < 90) {
    const v = G.view(s, s.turn), quick = await look(v.moves, QUICK), a = C.choose(v, pair[s.turn] === 'strong', pair[s.turn], quick, random);
    seen.push({ v, a, quick });
    if (!G.act(s, s.turn, a)) break;
  }
  const lost = (x, before, after) => (G.colourOf(x.v, x.v.me) === 1 ? 1 : -1) * (before.lead - after.lead);
  const asks = seen.slice(1), from = random() < .15 ? asks : asks.slice(4); // few openings: they are all alike
  for (let tries = 0; tries < 4 && from.length && !out.hint; tries++) {
    const { v } = from[Math.floor(random() * from.length)], now = await look(v.moves, FULL), pass = await look([...v.moves, -1], FULL);
    if (!C.top(v, now)) now.after = pass.lead;
    const best = C.top(v, now);
    if (best) out.hint = { moves: v.moves, look: now, pass, best: await look([...v.moves, best.p], FULL) };
  }
  const slips = seen.filter((x, i) => x.a.type === 'play' && seen[i + 1] && lost(x, x.quick, seen[i + 1].quick) >= 3);
  for (let tries = 0; tries < 3 && slips.length && !out.mistake; tries++) {
    const [x] = slips.splice(Math.floor(random() * slips.length), 1), before = await look(x.v.moves, FULL), after = await look([...x.v.moves, x.a.p], FULL);
    if (lost(x, before, after) >= 3) out.mistake = { moves: x.v.moves, p: x.a.p, before, after };
  }
  return out;
}

if (process.send) { // one of the hands: a game at a time
  await begin();
  process.on('message', async game => process.send({ game, ...await moments(game) }));
  process.send({ ready: true });
} else {
  const [from = 0, each = 2 * EACH, file] = process.argv.slice(2).map((x, i) => i < 2 ? Number(x) : x), found = [];
  let next = from;
  const enough = () => ['hint', 'mistake'].every(k => found.filter(x => x[k]).length >= each);
  await Promise.all(Array.from({ length: HANDS }, () => new Promise((done, fail) => {
    const hand = fork(fileURLToPath(import.meta.url));
    hand.on('error', fail);
    hand.on('message', m => { if (!m.ready) found.push(m); if (enough()) { hand.kill(); done(); } else hand.send(next++); });
  })));
  // games finish in any order, so sort them before choosing. The last few may differ from run to run
  found.sort((a, b) => a.game - b.game);
  const sets = Object.fromEntries([['hints', 'hint'], ['mistakes', 'mistake']].map(([k, one]) => [k, found.filter(x => x[one]).slice(0, each).map(x => x[one])]));
  const write = keep => `{\n${Object.keys(sets).map(k => `  "${k}": [\n${sets[k].filter((_, i) => keep(i)).map(x => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`).join(',\n')}\n}`;
  fs.writeFileSync(file || path.join(here, 'positions.json'), file ? write(() => true) : `{\n"practice": ${write(i => i % 2 === 0)},\n"kept": ${write(i => i % 2 === 1)}\n}\n`);
  console.log(`${each} of each, from ${next - from} games`);
  process.exit(0);
}
