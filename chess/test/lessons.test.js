// Every answer in Learn is right, and every wrong one really is.  node chess/test/lessons.test.js
const B = require('../js/board.js'), S = require('../js/search.js'), C = require('../js/coach.js'), { LESSONS } = require('../js/lessons.js'), right = require('../js/answers.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
for (const l of LESSONS) for (const s of l.steps) {
  const at = `${l.title} / ${s.title}`, p = new B.Position(s.fen);
  assert(s.title && s.text, `${at}: words`);
  if (s.options) { assert(s.options[s.answer] && s.why, `${at}: an answer`); continue; }
  if (!s.task) continue;
  assert(s.ok && typeof s.no === 'string', `${at}: what to say`);
  assert([s.play, s.all, s.tap].filter(Boolean).length === 1, `${at}: one task`);
  if (s.all) { const to = [...new Set(p.legal().map(m => B.square(B.narrow(B.to(m)))))].sort().join(' '); assert(to === s.all.split(' ').sort().join(' '), `${at}: squares are ${to}`); }
  if (!s.play) continue;
  assert(p.turn === 1, `${at}: white to move`);
  const all = p.legal().map(B.write), good = all.filter(m => right(s, m, B, C)), bad = all.filter(m => !good.includes(m));
  if (!['any', 'mate', 'safe', 'unharmed'].includes(s.play)) assert(good.length === s.play.split(' ').length, `${at}: every answer is allowed`);
  assert(good.length && (s.play === 'any' || (bad.length && s.no) || all.length === 1), `${at}: something right and something wrong`);
  for (const [m, r] of Object.entries(s.reply || {})) for (const w of m === '*' ? bad : [m]) { assert(bad.includes(w), `${at}: ${w} is wrong`); p.make(p.read(w)); assert(p.read(r), `${at}: ${r} answers ${w}`); p.undo(); }
  // where there are two kings the search agrees
  if (p.kings.every(k => k >= 0) && s.play !== 'any') {
    const look = S.look(p.fen(), [], { nodes: 60000 }), best = look.best[0];
    const worst = Math.min(...good.map(m => -S.look(p.fen(), [m], { nodes: 40000 }).score * -1));
    assert(good.includes(best.m) || best.score - worst < 90, `${at}: the search likes ${best.m} (${best.score}) more than ${good.slice(0, 5)} (${worst})`);
  }
}
// the questions
const p = f => new B.Position(LESSONS.flatMap(l => l.steps).find(s => s.title === f).fen);
assert(p('Is this checkmate?').check() && p('Is this checkmate?').legal().map(B.write).join() === 'g8g7', 'one way out');
assert(!p('Stalemate').check() && !p('Stalemate').legal().length, 'stalemate');
assert(!p('When you may not').read('e1g1') && p('Castling').read('e1g1'), 'castling');
assert(C.loose(p('Who is in danger?'), 1).map(x => B.square(B.narrow(x.s))).join() === 'a1', 'only the rook');
console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
