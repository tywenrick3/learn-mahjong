// Every answer in the lessons is proved with the rules of the game.
// Run from the project folder:  node go/test/lessons.test.js
const G = require('../js/rules.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const steps = LESSONS.flatMap(l => l.steps), find = t => { const s = steps.find(x => x.title === t); if (!s) throw new Error(`no step called ${t}`); return s; };
const read = s => { const rows = s.board.split(' '), size = rows.length; return { size, board: rows.join('').split('').map(c => '.XO'.indexOf(c)), at: t => G.point(t, size) }; };
const names = (t = '') => t.split(' ').filter(Boolean);
const group = (s, t, b) => { const { size, board, at } = read(s); return G.group(b || board, at(t), size); };
const after = (s, ...moves) => { const { size, board, at } = read(s); let b = board; moves.forEach((m, i) => { const r = G.put(b, at(m), i % 2 ? 2 : 1, size); assert(r, `${s.title}: ${m} can be played`); if (r) b = r.board; }); return b; };

for (const s of steps) {
  const { size, board, at } = read(s);
  assert(s.title && s.text && board.length === size * size && s.board.split(' ').every(r => r.length === size) && board.every(c => c >= 0), `${s.title}: a square board`);
  board.forEach((c, p) => { if (c) assert(G.group(board, p, size).free.length, `${s.title}: every group has room`); });
  if (s.options) assert(s.options[s.answer] && s.why && !s.task, `${s.title}: has an answer`);
  assert(Boolean(s.task) === Boolean(s.play || s.all || s.stone), `${s.title}: a task has something to do`);
  if (s.task) assert(s.ok && (s.no || s.play === 'any'), `${s.title}: both outcomes are answered`);
  for (const t of [...names(s.mark), ...names(s.square), ...names(s.all), ...names(s.stone), ...(s.play && s.play !== 'any' ? names(s.play) : [])]) assert(at(t) >= 0 && at(t) < size * size && G.name(at(t), size) === t, `${s.title}: ${t} is on the board`);
  if (s.play && s.play !== 'any') for (const t of names(s.play)) assert(G.put(board, at(t), 1, size), `${s.title}: ${t} can be played`);
  if (s.reply) board.forEach((c, p) => { // wherever you go wrong, the answer can be played
    const mine = !c && !names(s.play).includes(G.name(p, size)) && G.put(board, p, 1, size);
    if (mine) assert(G.put(mine.board, at(s.reply[G.name(p, size)] || s.reply['*']), 2, size), `${s.title}: white can answer ${G.name(p, size)}`);
  });
}

// free sides
for (const t of ['A stone needs room', 'In the corner', 'Joined stones share']) { const s = find(t), { board, size } = read(s), p = board.indexOf(1); assert(G.group(board, p, size).free.map(q => G.name(q, size)).sort().join() === names(s.all).sort().join(), `${t}: exactly the free sides`); }
{ const s = find('Diagonals do not join'); assert(group(s, 'D4').stones.length === 1, 'two stones'); }

// captures: the right point is the only one that takes something, and how much
for (const [t, n] of [['Take a stone', 1], ['Take a group', 2], ['Unless you capture', 2], ['Taking back and forth', 1], ['One hole is not enough', 3]]) {
  const s = find(t), { board, size } = read(s), takes = board.map((c, p) => p).filter(p => { const r = G.put(board, p, 1, size); return r && r.took.length; });
  assert(takes.length === 1 && G.name(takes[0], size) === s.play && G.put(board, takes[0], 1, size).took.length === n, `${t}: only ${s.play} takes, and it takes ${n}`);
}
{ const s = find('Get away'); assert(group(s, 'D4').free.length === 1 && group(s, 'D4', after(s, 'D3')).free.length === 3, 'one free side, then three'); assert(G.put(after(s, 'A1'), read(s).at('D3'), 2, 7).took.length === 1, 'white takes it otherwise'); }
{ const s = find('Who is in danger?'); assert(group(s, 'B6').free.map(p => G.name(p, 7)).join() === 'C5' && group(s, 'E3').free.length === 3 && group(s, 'E3').stones.length === 2, 'one free side against three'); }

// closed points
{ const s = find('No room at all'), { board } = read(s); assert(board.map((c, p) => p).filter(p => !board[p] && !G.put(board, p, 1, 7)).map(p => G.name(p, 7)).join() === 'A1', 'only A1 is closed'); }
{ const s = find('Taking back and forth'), k = find('Ko'); assert(after(s, 'D4').join() === read(k).board.join(), 'the ko step shows the board after the capture'); assert(group(k, 'D4').free.map(p => G.name(p, 7)).join() === 'C4' && G.put(read(k).board, read(k).at('C4'), 2, 7).board.join() === read(s).board.join(), 'and taking back would repeat it'); }

// life and death, by trying everything inside
function alive(board, size, inside, colour, turn, stone, seen = new Set(), passed = false) { // can `colour` keep the group at `stone`?
  const k = board.join('') + turn + passed;
  if (seen.has(k)) return true; // going round in circles saves it
  const next = new Set(seen).add(k), mine = turn === colour;
  for (const p of inside) {
    const r = G.put(board, p, turn, size);
    if (!r) continue;
    const lives = r.board[stone] === colour && alive(r.board, size, inside, colour, 3 - turn, stone, next);
    if (lives === mine) return mine;
  }
  return passed ? true : alive(board, size, inside, colour, 3 - turn, stone, next, true) ;
}
{ const s = find('Two eyes'), { board, size, at } = read(s); assert(['A1', 'C1'].every(t => !G.put(board, at(t), 1, size)) && group(s, 'A2').free.length === 2, 'both eyes are closed to black'); }
for (const [t, colour, inside, stone] of [['Make two eyes', 1, 'A1 B1 C1', 'A2'], ['Or stop them', 2, 'E1 F1 G1', 'G2']]) {
  const s = find(t), { board, size, at } = read(s), l = names(inside).map(at);
  const good = l.filter(p => alive(G.put(board, p, 1, size).board, size, l, colour, 2, at(stone)) === (colour === 1));
  assert(good.map(p => G.name(p, size)).join() === s.play, `${t}: only ${s.play} works, found ${good.map(p => G.name(p, size))}`);
  assert(alive(board, size, l, colour, 2, at(stone)) === (colour === 2), `${t}: it matters who goes first`);
}

// joined and cut
{ const s = find('Join up'); assert(group(s, 'C3').stones.length === 2 && group(s, 'C3', after(s, 'D3')).stones.length === 5, 'all five join'); }
{ const s = find('Cut'), b = after(s, 'D3'); assert(!group(s, 'C3', b).stones.includes(read(s).at('D4')) && group(s, 'C3', after(s, 'A7', 'D3')).stones.length === 5, 'cut, or joined'); }
{ // the chase: black fills free sides, white runs
  const s = find('Toward the edge'), { board, size, at } = read(s), w = at('D2');
  const caught = (b, turn, depth) => {
    if (b[w] !== 2) return true;
    const free = G.group(b, w, size).free;
    if (!depth || free.length > 2) return false;
    if (turn === 1) return free.some(p => { const r = G.put(b, p, 1, size); return r && caught(r.board, 2, depth - 1); });
    const tries = b.map((c, p) => p).filter(p => !b[p]).map(p => G.put(b, p, 2, size)).filter(Boolean);
    return tries.every(r => caught(r.board, 1, depth - 1));
  };
  const good = G.group(board, w, size).free.filter(p => caught(G.put(board, p, 1, size).board, 2, 9)).map(p => G.name(p, size));
  assert(good.join() === s.play, `Toward the edge: only ${s.play} catches it, found ${good}`);
}

// space
{ const s = find('Corners are easiest'), { board, size, at } = read(s), l = names(s.square).map(at); assert(l.every(p => !board[p]), 'the squares are empty');
  const walls = [[0, 4], [4, 8], [8, 12]].map(([a, b]) => { const area = l.slice(a, b), w = new Set(area.flatMap(p => G.sides(size)[p]).filter(p => !area.includes(p))); assert([...w].every(p => board[p] === 1), 'closed off'); return w.size; });
  assert(walls.join() === '4,8,6' && board.filter(Boolean).length === 18, `four, eight and six stones: ${walls}`); }
{ const s = find('Who holds more?'), { board, size } = read(s); assert(G.count(board, [], size).points.join() === '0,28,21', '28 against 21'); }
{ const s = find('Close the border'), c = b => G.count(b, [], 7).points; assert(c(after(s, 'D4')).join() === '0,28,21' && c(after(s, 'A1', 'D4'))[1] < 28, 'closing it settles the board'); }
{ const s = find('Counting'), { board, size } = read(s), c = G.count(board, [], size).points; assert(c[1] === 45 && c[2] === 36 && c[1] - c[2] - G.KOMI === 2.5, 'black by 2.5'); }
{ const s = find('What you are trying to do'), { board, size } = read(s); assert(G.count(board, [], size).points[0] === 0, 'every point has an owner'); }
console.log(failures ? `${failures} FAILED` : `ok: ${steps.length} steps in ${LESSONS.length} lessons\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
