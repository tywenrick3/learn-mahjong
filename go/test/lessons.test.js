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
  assert(Boolean(s.task) === Boolean(s.play || s.line || s.all || s.stone), `${s.title}: a task has something to do`);
  if (s.task) assert(s.ok && (s.no || s.play === 'any'), `${s.title}: both outcomes are answered`);
  for (const t of [...names(s.mark), ...names(s.square), ...names(s.all), ...names(s.stone), ...(s.play && s.play !== 'any' ? names(s.play) : [])]) assert(at(t) >= 0 && at(t) < size * size && G.name(at(t), size) === t, `${s.title}: ${t} is on the board`);
  if (s.play && s.play !== 'any') for (const t of names(s.play)) assert(G.put(board, at(t), 1, size), `${s.title}: ${t} can be played`);
  if (s.among) assert(names(s.mark).length === 3 && names(s.mark).includes(s.play) && (typeof s.no === 'string' || names(s.mark).every(t => t === s.play || s.no[t])), `${s.title}: three points, and a word for each wrong one`);
  if (s.last) assert(board[at(s.last)] === 2, `${s.title}: white's last stone is there`);
  if (s.reply && !s.line && !s.chased) board.forEach((c, p) => { // wherever you go wrong, the answer can be played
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
// ---- after the first games ----
const str = b => b.map(v => '.XO'[v]).join('');
// Can black still catch the white group at w? White tries everything near it. Black may leave it
// more than one free side only `quiet` times, so a catch found is a proof.
function catches(board, size, w, { depth = 20, quiet = 1, turn = 1 } = {}) {
  const memo = new Map();
  const near = (b, g) => {
    const l = new Set(g.free);
    for (const s of g.stones) for (const q of G.sides(size)[s]) if (b[q] === 1) { const h = G.group(b, q, size); if (h.free.length < 3) h.free.forEach(x => l.add(x)); }
    for (const f of g.free) for (const q of G.sides(size)[f]) if (!b[q]) l.add(q);
    return [...l];
  };
  const play = (b, turn, d, q) => {
    if (b[w] !== 2) return true;
    const g = G.group(b, w, size), n = g.free.length;
    if (turn === 1 && n === 1 && G.put(b, g.free[0], 1, size)) return true;
    if (!d || n > 3 || turn === 1 && n > 2 && !q) return false;
    const k = str(b) + turn + d + q;
    if (memo.has(k)) return memo.get(k);
    const next = near(b, g).map(p => G.put(b, p, turn, size)).filter(Boolean);
    const v = turn === 1 ? next.some(r => { const free = G.group(r.board, w, size).free.length; return (free < 2 || q) && play(r.board, 2, d - 1, free > 1 ? q - 1 : q); })
      : (n < 2 || play(b, 1, d - 1, q)) && next.every(r => play(r.board, 1, d - 1, q));
    memo.set(k, v);
    return v;
  };
  if (turn === 2) return play(board, 2, depth, quiet);
  const here = G.group(board, w, size).stones;
  return board.map((c, p) => p).filter(p => {
    const r = !board[p] && here.some(s => Math.abs(s % size - p % size) + Math.abs(Math.floor(s / size) - Math.floor(p / size)) < 5) && G.put(board, p, 1, size);
    if (!r) return false;
    const free = r.board[w] === 2 ? G.group(r.board, w, size).free.length : 0;
    if (free > 1 && !quiet) return false;
    return play(r.board, 2, depth, free > 1 ? quiet - 1 : quiet);
  }).map(p => G.name(p, size));
}
const same = (a, b) => [...a].sort().join() === [...b].sort().join();
const play = (b, m, c, size) => { const r = G.put(b, G.point(m, size), c, size); assert(r, `${m} can be played`); return r ? r : { board: b, took: [] }; };
const runs = (b, size, at) => { const room = p => { const r = G.put(b, p, 2, size); return r ? G.group(r.board, at, size).free.length : 0; }; return G.group(b, at, size).free.sort((x, y) => room(y) - room(x))[0]; }; // as away() in stage.js

for (const s of steps.filter(x => x.chased)) { // every right move catches, no other does, and after a wrong one white really gets away
  const { size, at } = read(s), w = at(s.chased), turns = s.line ? s.line.split(' ').map(t => t.split('>')) : [[s.play.replace(/ /g, '|')]], ladder = s.title === 'Leave it one free side' || s.title === 'Choose the direction', how = ladder ? { depth: 20, quiet: 1 } : { depth: 13, quiet: 3 };
  let b = read(s).board;
  turns.forEach(([good, answer], i) => {
    const right = catches(b, size, w, how);
    assert(same(right, good.split('|')), `${s.title}: turn ${i + 1} is ${good}, found ${right}`);
    b.forEach((c, p) => { const m = G.name(p, size), r = !c && !right.includes(m) && G.put(b, p, 1, size); if (r) assert(!catches(play(r.board, s.reply && s.reply[m] && !r.board[at(s.reply[m])] ? s.reply[m] : G.name(runs(r.board, size, w), size), 2, size).board, size, w, ladder ? how : { depth: 9, quiet: 3 }).length, `${s.title}: white gets away after ${m} at turn ${i + 1}`); });
    if (answer) b = play(play(b, good.split('|')[0], 1, size).board, answer, 2, size).board;
  });
  for (const m of turns[turns.length - 1][0].split('|')) { let c = play(b, m, 1, size).board; (s.then && s.then[m] || '').split(' ').filter(Boolean).forEach((x, i) => { c = play(c, x, i % 2 ? 1 : 2, size).board; }); if (s.then && s.then[m]) assert(c[w] === 0, `${s.title}: ${m} ends in a capture`); }
}
{ const s = find('A stone in the way'), { board, size, at } = read(s), l = find('Leave it one free side'); assert(!catches(board, size, at('D4')).length && !catches(board, size, at('D4'), { depth: 9, quiet: 2 }).length && l.board === s.board.replace('.....O.', '.......'), 'the same chase fails with a stone at F2'); }
{ const s = find('When it is your stone'), { board, size, at } = read(s), swap = b => b.map(c => c && 3 - c); assert(catches(swap(play(board, 'F4', 1, size).board), size, at('E4')).length > 0 && group(s, 'E4').free.length === 1, 'running does not save it'); }
{ const s = find('Block the way out'), b = play(read(s).board, 'E3', 1, 7).board; assert(group(s, 'D4', b).free.length === 2 && !catches(read(s).board, 7, read(s).at('D4'), { depth: 20, quiet: 0 }).length, 'a net, where a chase fails'); assert(str(play(b, 'E4', 2, 7).board) === find('If White tries').board.replace(/ /g, ''), 'the next step goes on from there'); }

// eyes and shapes, by trying everything inside. A position may not come back
function lives(board, size, inside, colour, turn, stone) {
  const go = (b, turn, past, passed) => {
    const mine = turn === colour;
    for (const p of inside) {
      const r = G.put(b, p, turn, size);
      if (!r || past.has(str(r.board))) continue;
      if ((r.board[stone] === colour && go(r.board, 3 - turn, new Set(past).add(str(r.board)), false)) === mine) return mine;
    }
    return passed || go(b, 3 - turn, past, true);
  };
  return go(board, turn, new Set([str(board)]), false);
}
for (const [t, colour, inside, stone] of [['Take it away', 2, 'A1 C1 D1 E1', 'A2'], ['Stop it from being real', 2, 'A1 C1 D1 E1 D2', 'A2'], ['Make yours real', 1, 'A1 C1 D1 D2', 'A2'], ['Three in a bend', 1, 'A1 A2 B1', 'B2'], ['Four around a middle', 2, 'B1 C1 D1 C2', 'A1'], ['Five in a cross', 2, 'C3 D3 E3 D2 D4', 'B3']]) {
  const s = find(t), { board, size, at } = read(s), l = names(inside).map(at), good = l.filter(p => { const r = G.put(board, p, 1, size); return r && lives(r.board, size, l, colour, 2, at(stone)) === (colour === 1); });
  assert(good.map(p => G.name(p, size)).join() === s.play, `${t}: only ${s.play} works, found ${good.map(p => G.name(p, size))}`);
  assert(board.every((c, p) => c || l.includes(p) || !G.group(board, at(stone), size).free.includes(p)), `${t}: the group has no other way out`);
}
{ const s = find('One of them is false'); assert(group(s, 'D1').stones.length === 2 && group(s, 'D1').free.map(p => G.name(p, 7)).join() === 'C1', 'two stones depend on C1'); }
{ const s = find('Take it away'); let b = play(read(s).board, 'C1', 1, 7); assert(b.took.length === 2, 'two are taken'); b = b.board; s.then.C1.split(' ').forEach((m, i) => { b = play(b, m, i % 2 ? 1 : 2, 7).board; }); assert(group(s, 'A2', b).stones.length && b[read(s).at('B2')] === 0, 'and the rest after it'); }
{ const s = find('Four in a row'), { board, size, at } = read(s); assert(lives(board, size, names('B1 C1 D1 E1').map(at), 1, 2, at('A1')), 'four in a row live'); }
{ const s = find('Four in a square'), { board, size, at } = read(s); assert(!lives(board, size, names('C1 D1 C2 D2').map(at), 1, 1, at('E1')), 'a square does not'); }

// races: who takes the other first, if both play as well as they can
function race(board, size, mine, theirs, turn) {
  const memo = new Map();
  const go = (b, turn, passed) => {
    if (!b[theirs]) return 1;
    if (!b[mine]) return -1;
    const k = str(b) + turn + passed, me = turn === 1 ? 1 : -1;
    if (memo.has(k)) return memo.get(k);
    const l = new Set([mine, theirs].flatMap(p => G.group(b, p, size).free)), found = [...l].map(p => G.put(b, p, turn, size)).filter(Boolean).map(r => go(r.board, 3 - turn, false));
    found.push(passed ? 0 : go(b, 3 - turn, true));
    const v = me * Math.max(...found.map(x => x * me));
    memo.set(k, v);
    return v;
  };
  if (turn === 2) return go(board, 2, false);
  return board.map((c, p) => p).filter(p => { const r = G.put(board, p, 1, size); return r && go(r.board, 2, false) === 1; }).map(p => G.name(p, size));
}
{ const s = find('Count the free sides'); assert(same(group(s, 'C1').free.map(p => G.name(p, 7)), names(s.all)) && group(s, 'D1').free.length === 3, 'three each'); }
for (const [t, mine] of [['Win the race', 'D1'], ['Leave the shared one until last', 'E1']]) {
  const s = find(t), { size, at } = read(s), turns = s.line.split(' ').map(x => x.split('>'));
  const walk = (b, i) => {
    const good = turns[i][0].split('|').filter(m => !b[at(m)]), found = race(b, size, at(mine), at('C1'), 1);
    assert(same(found, good), `${t}: turn ${i + 1} is ${good}, found ${found}`);
    b.forEach((c, p) => { const r = !c && !good.includes(G.name(p, size)) && G.put(b, p, 1, size); if (r) assert(G.put(r.board, at(s.reply[G.name(p, size)] || s.reply['*']), 2, size) || i, `${t}: white can answer ${G.name(p, size)}`); });
    for (const m of good) { const r = play(b, m, 1, size); if (turns[i][1]) walk(play(r.board, turns[i][1], 2, size).board, i + 1); else assert(r.board[at('C1')] === 0 && r.took.length >= 3, `${t}: it ends in a capture`); }
  };
  walk(read(s).board, 0);
}
{ const s = find('An eye helps'), { board, size, at } = read(s); assert(race(board, size, at('E1'), at('C1'), 2) === 1, 'black wins, though white begins'); }
{ const s = find('When you are behind'), { board, size, at } = read(s); assert(!race(board, size, at('D1'), at('C1'), 1).length && group(s, 'C1').free.length === 4 && group(s, 'D1').free.length === 3, 'black cannot win it'); }
{ const s = find('Now it is over'), { board, size, at } = read(s); const c = G.count(board, [at('C5')], size).points; assert(c[1] === 45 && c[2] === 36, `45 against 36: ${c}`); }
{ const s = find('Before you pass'); assert(play(read(s).board, 'D7', 1, 9).took.length === 1, 'D7 takes the stone'); }

console.log(failures ? `${failures} FAILED` : `ok: ${steps.length} steps in ${LESSONS.length} lessons\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
