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
  assert([s.play, s.all, s.tap, s.line].filter(Boolean).length === 1, `${at}: one task`);
  if (s.last) { const [a, z] = s.last.split(' ').map(B.at), b = p.squares(); assert(b[z] < 0 && !b[a], `${at}: black has just moved there`); }
  if (s.from) { // the squares where the piece on `from` could be won
    const risky = p.legal().map(B.write).filter(m => m.startsWith(s.from) && C.facts(p, m).risk > 0).map(m => m.slice(2, 4));
    assert(risky.sort().join(' ') === s.all.split(' ').sort().join(' '), `${at}: risky squares are ${risky}`);
  }
  if (s.line) { // every right move is clearly the best one, or the quickest checkmate, and black's answers can be played
    const done = [];
    s.line.split(' ').forEach((t, i) => {
      const [m, answer] = t.split('>'), now = new B.Position(s.fen);
      done.forEach(x => now.make(now.read(x)));
      const worth = now.legal().map(B.write).map(x => ({ x, s: S.look(s.fen, [...done, x], { nodes: 12000 }).score })).sort((a, b) => b.s - a.s), mine = worth.find(w => w.x === m), next = worth.find(w => w.x !== m);
      const deep = mine && (mine.s - next.s >= 150 || mine.s > S.MATE - 200 && mine.s > next.s);
      assert(deep || at.endsWith('Three against three') && !i || at.endsWith('Can they catch it?'), `${at}: turn ${i + 1}, ${m} (${mine && mine.s}) against ${next.x} (${next.s})`);
      done.push(m);
      if (answer) { now.make(now.read(m)); assert(now.read(answer), `${at}: ${answer} can be played`); done.push(answer); }
    });
    for (const [m, r] of Object.entries(s.reply || {})) if (m !== '*') { assert(!s.line.startsWith(m), `${at}: ${m} is wrong`); p.make(p.read(m)); assert(p.read(r), `${at}: ${r} answers ${m}`); p.undo(); }
    continue;
  }
  if (s.all && !s.from) { const to = [...new Set(p.legal().map(m => B.square(B.narrow(B.to(m)))))].sort().join(' '); assert(to === s.all.split(' ').sort().join(' '), `${at}: squares are ${to}`); }
  if (!s.play) continue;
  assert(p.turn === 1, `${at}: white to move`);
  const all = p.legal().map(B.write), good = all.filter(m => right(s, m, B, C)), bad = all.filter(m => !good.includes(m));
  if (!['any', 'mate', 'safe', 'unharmed'].includes(s.play)) assert(good.length === s.play.split(' ').length, `${at}: every answer is allowed`);
  assert(good.length && (s.play === 'any' || (bad.length && s.no) || all.length === 1), `${at}: something right and something wrong`);
  for (const [m, r] of Object.entries(s.reply || {})) for (const w of m === '*' ? bad.filter(x => !s.reply[x]) : [m]) { assert(bad.includes(w), `${at}: ${w} is wrong`); p.make(p.read(w)); assert(p.read(r), `${at}: ${r} answers ${w}`); p.undo(); }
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
// ---- after the first games ----
const step = f => LESSONS.flatMap(l => l.steps).find(s => s.title === f), wins = require('./kpk.js'), column = c => 'abcdefgh'[c];
const pawns = (f, side) => p(f).squares().flatMap((n, s) => n === side ? [s] : []);
{ // checkmates end in checkmate
  for (const t of ['The back row', 'One row at a time']) { const q = p(t); step(t).line.split(/[ >]/).forEach(m => q.make(q.read(m))); assert(q.check() && !q.legal().length, `${t}: checkmate`); } }
{ const q = p('What does it attack?'), l = C.loose(q, 1).map(x => B.square(B.narrow(x.s))); assert(l.join() === 'c4', `only the bishop is in danger: ${l}`); }
{ // the race: after each white move the pawn still wins, and nothing else does
  assert(wins('a1', 'b5', 'f4').join() === 'b5b6' && wins('a1', 'b6', 'e5').includes('b6b7') && wins('a1', 'b7', 'd6').includes('b7b8'), 'only the pawn wins the race'); }
assert(wins('d5', 'e4', 'e7').join() === 'd5e5', 'only facing the king wins');
{ // the breakthrough wins whichever way black takes, and nothing else does as well
  const f = step('Three against three').fen, worth = l => S.look(f, l, { nodes: 40000 }).score;
  assert(worth(['b5b6', 'a7b6', 'c5c6']) > 400 && worth(['b5b6', 'c7b6', 'a5a6']) > 400, 'it breaks through');
  assert(p('Three against three').legal().map(B.write).filter(m => m !== 'b5b6').every(m => worth([m]) < 200), 'nothing else does'); }
{ const gain = f => Math.max(...p(f).legal().map(B.write).filter(m => m.slice(2, 4) === 'd5').map(m => C.facts(p(f), m).won)); // the best that taking on d5 can bring
  assert(gain('Count both sides') < 0, 'taking loses'); assert(gain('Send the cheapest first') === 3, 'here it wins a whole knight'); }
{ // how many pieces each side has
  const sum = f => p(f).squares().reduce((n, x) => n + Math.sign(x) * [0, 1, 3, 3, 5, 9, 0][Math.abs(x)], 0); assert(sum('Ahead? Trade pieces') === 3 && sum('Behind? Keep them on') === -3, 'a knight ahead, a knight behind'); }
{ // what each side has lost by the end of the several-move steps, in points
  const worth = [0, 1, 3, 3, 5, 9, 0], has = (q, side) => q.squares().reduce((n, x) => n + (x * side > 0 ? worth[Math.abs(x)] : 0), 0);
  for (const [t, lost, won] of [['Attack through the king', 0, 5], ['Move one, attack with another', 0, 10], ['Take away the guard', 3, 6], ['Check and attack', 0, 3]]) {
    const q = p(t), a = has(q, 1), b = has(q, -1); step(t).line.split(/[ >]/).forEach(m => q.make(q.read(m))); assert(a - has(q, 1) === lost && b - has(q, -1) === won, `${t}: loses ${a - has(q, 1)}, wins ${b - has(q, -1)}`); } }
{ const f = 'Rooks need open columns', used = new Set([...pawns(f, 1), ...pawns(f, -1)].map(s => s % 8)), open = [0, 1, 2, 3, 4, 5, 6, 7].filter(c => !used.has(c)).map(column); assert(open.join() === 'd', `one open column: ${open}`); }
{ const f = 'Find a weak pawn', l = pawns(f, -1), alone = l.filter(s => !l.some(x => Math.abs(x % 8 - s % 8) === 1)).map(B.square); assert(alone.join() === 'd5', `one weak pawn: ${alone}`); }
{ const f = 'A square of your own', l = pawns(f, -1), d5 = B.at('d5'); assert(!l.some(s => Math.abs(s % 8 - d5 % 8) === 1 && Math.floor(s / 8) < Math.floor(d5 / 8)), 'no black pawn can ever reach the knight'); }
{ const f = p('Count both sides'), on = B.wide(B.at('d5')), who = side => { const q = new B.Position(f.fen().replace(/ [wb] /, side > 0 ? ' w ' : ' b ')), n = new Set(); for (let s = 0; s < 128; s++) if (!(s & 0x88) && q.b[s] * side > 0) { const x = new B.Position(q.fen()); for (let k = 0; k < 128; k++) if (!(k & 0x88) && k !== s && k !== on && x.b[k] * side > 0 && Math.abs(x.b[k]) !== B.KING) x.b[k] = 0; if (x.attacked(on, side) && Math.abs(q.b[s]) !== B.KING) n.add(s); } return n.size; };
  assert(who(1) === 2 && who(-1) === 2, `two against two: ${who(1)} and ${who(-1)}`); }
console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
