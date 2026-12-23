// Makes positions.json, the fixed positions the scoreboard goes by. Takes about two minutes.
//   node chess/test/make-positions.js
// Run it only to change the set itself: scores from two different sets can't be compared.
//
// Every position comes from its own game between the site's computer players, from beginner
// to hard. What the search made of it is saved too, at the strength the coach uses, so a
// score moves when the coach's words change and not when the search does.
//   practice   the scoreboard shows these when something is wrong
//   kept       it shows only the totals, so nobody writes sentences to fit them
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), fs = require('fs'), path = require('path');
const EACH = 100, FULL = { nodes: 220000, lines: 3 }, QUICK = { nodes: 5000, lines: 4 };
const PAIRS = [['first', 'first'], ['first', 'easy'], ['easy', 'easy'], ['easy', 'steady'], ['steady', 'steady'], ['steady', 'hard'], ['hard', 'hard']];

if (isMainThread) {
  const workers = Math.max(1, Math.min(6, require('os').cpus().length - 2)), found = { hints: new Map(), mistakes: new Map() };
  let next = 0, finished = 0;
  const wanted = 2 * EACH, enough = () => [found.hints, found.mistakes].every(m => m.size >= wanted + workers * 2);
  const done = () => {
    // games finish in any order, so sort by game before choosing
    const out = { nodes: FULL.nodes, practice: {}, kept: {} };
    for (const kind of ['hints', 'mistakes']) {
      const seen = new Set(), l = [...found[kind]].sort((a, b) => a[0] - b[0]).map(x => x[1]).filter(x => { const key = x.fen.split(' ').slice(0, 4).join(' '); return !seen.has(key) && seen.add(key); }).slice(0, wanted);
      if (l.length < wanted) throw new Error(`only ${l.length} ${kind}`);
      out.practice[kind] = l.filter((_, i) => i % 2 === 0);
      out.kept[kind] = l.filter((_, i) => i % 2 === 1);
    }
    const row = x => `    ${JSON.stringify(x)}`, set = s => `{\n${Object.keys(s).map(k => `  "${k}": [\n${s[k].map(row).join(',\n')}\n  ]`).join(',\n')}\n}`;
    fs.writeFileSync(path.join(__dirname, 'positions.json'), `{ "nodes": ${out.nodes},\n"practice": ${set(out.practice)},\n"kept": ${set(out.kept)}\n}\n`);
    console.log(`${EACH} hints and ${EACH} mistakes in each half, from ${next} games`);
  };
  for (let i = 0; i < workers; i++) {
    const w = new Worker(__filename, { workerData: {} });
    w.on('message', ({ game, hint, mistake }) => {
      if (hint) found.hints.set(game, hint);
      if (mistake) found.mistakes.set(game, mistake);
      if (!enough()) w.postMessage(next++);
      else { w.terminate(); if (++finished === workers) done(); }
    });
    w.on('error', err => { throw err; });
    w.postMessage(next++);
  }
} else {
  const R = require('../js/rules.js'), S = require('../js/search.js'), C = require('../js/coach.js');
  const look = (v, m) => { const { score, best } = S.look(v.from, m ? [...v.moves, m] : v.moves, FULL); return { score, best }; };
  // How much of the chance to win a move gave away, for whoever made it
  const lost = (before, after, side) => { const high = l => { const c = C.chance(l.score); return side > 0 ? c : 1 - c; }; return high(before) - (after.best.length ? high(after) : after.score ? high(after) : .5); };
  parentPort.on('message', game => {
    let r = game * 7919 + 13;
    const random = () => (r = r * 48271 % 2147483647) / 2147483647;
    for (let i = 0; i < 5; i++) random();
    const pair = PAIRS[game % PAIRS.length], s = R.start(null, game >> 3 & 1), views = [];
    while (s.phase === 'play' && s.moves.length < 110) {
      const v = R.view(s, s.turn), level = pair[s.turn], quick = S.look(v.from, v.moves, QUICK), a = C.choose(v, level, quick, random);
      views.push({ v, m: a.m, quick });
      R.act(s, s.turn, a);
    }
    const from = views.slice(4).filter(x => x.v.can.length > 1), out = { game };
    if (from.length) {
      const { v } = from[Math.floor(random() * from.length)];
      out.hint = { fen: v.fen, look: look(v) };
    }
    // a mistake the quick search suspects and the full one confirms
    const side = x => x.v.fen.split(' ')[1] === 'w' ? 1 : -1;
    const likely = from.filter((x, i) => { const n = views[views.indexOf(x) + 1]; return n && lost(x.quick, n.quick, side(x)) >= .12; });
    for (let tries = 0; tries < 3 && likely.length && !out.mistake; tries++) {
      const [x] = likely.splice(Math.floor(random() * likely.length), 1), before = look(x.v), after = look(x.v, x.m);
      if (lost(before, after, side(x)) >= .1) out.mistake = { fen: x.v.fen, move: x.m, before, after };
    }
    parentPort.postMessage(out);
  });
}
