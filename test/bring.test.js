// The square to scan, the friends on the start screen, and the card in every game.
// Run:  node test/bring.test.js
const fs = require('fs'), { qr } = require('../js/bring.js'), faces = require('../js/faces.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };

// Read a square back the way a phone does, written apart from the code that draws it
function read({ n, d }) {
  const g = Array.from({ length: n }, () => Array(n).fill(0));
  for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)v1/g)) for (let i = 0; i < +w; i++) g[+y][+x + i] = 1;
  const v = (n - 17) / 4, bits = a => a.reduce((s, b) => s * 2 + b, 0);
  const one = [[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8], [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0]].map(([x, y]) => g[y][x]);
  const two = [...Array.from({ length: 7 }, (_, i) => g[n - 1 - i][8]), ...Array.from({ length: 8 }, (_, i) => g[8][n - 8 + i])];
  if (one.join() !== two.join()) return 'the two notes about the mask differ';
  const f = bits(one) ^ 0b101010000010010, mask = f >> 10 & 7;
  let rest = f; for (let i = 14; i >= 10; i--) if (rest >> i & 1) rest ^= 0b10100110111 << (i - 10);
  if (rest || f >> 13) return 'the note about the mask is wrong';
  if (!g[n - 8][8]) return 'the dark square is missing';
  const used = (x, y) => (x < 9 && y < 9) || (x > n - 9 && y < 9) || (x < 9 && y > n - 9) || x === 6 || y === 6 || (v > 1 && Math.abs(x - n + 7) < 3 && Math.abs(y - n + 7) < 3);
  const flip = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2][mask];
  const got = [];
  let up = true;
  for (let c = n - 1; c > 0; c -= 2) { if (c === 6) c--; for (let k = 0; k < n; k++) for (const x of [c, c - 1]) { const y = up ? n - 1 - k : k; if (!used(x, y)) got.push(g[y][x] ^ (flip(y, x) === 0)); } up = !up; }
  const bytes = Array.from({ length: got.length >> 3 }, (_, i) => bits(got.slice(i * 8, i * 8 + 8)));
  const [data, fix, blocks] = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [32, 18, 2], [43, 24, 2], [27, 16, 4]][v - 1], out = [];
  const mul = (a, b) => { let r = 0; for (; b; b >>= 1, a = a << 1 ^ (a & 128 ? 285 : 0)) if (b & 1) r ^= a; return r; };
  for (let b = 0; b < blocks; b++) {
    const word = Array.from({ length: data + fix }, (_, i) => bytes[i * blocks + b]);
    for (let k = 0, root = 1; k < fix; k++, root = mul(root, 2)) if (word.reduce((s, c) => mul(s, root) ^ c, 0)) return 'the correction bytes are wrong';
    out.push(...word.slice(0, data));
  }
  const all = out.flatMap(b => [...b.toString(2).padStart(8, '0')].map(Number));
  if (bits(all.slice(0, 4)) !== 4) return 'not bytes';
  return Buffer.from(Array.from({ length: bits(all.slice(4, 12)) }, (_, i) => bits(all.slice(12 + i * 8, 20 + i * 8)))).toString();
}
for (const g of ['mahjong', 'backgammon', 'go']) for (const code of ['ABCDE', 'ZZZZZ', 'QWRTY', 'HJKMN']) { const link = `https://tablesense.twenrick.com/${g}/?room=${code}`; assert(read(qr(link)) === link, `${link} reads back: ${read(qr(link))}`); }
for (let n = 1; n <= 106; n += 3) { const t = Array.from({ length: n }, (_, i) => String.fromCharCode(33 + (i * 7 + n) % 90)).join(''); assert(read(qr(t)) === t, `${n} letters read back: ${read(qr(t))}`); }
assert(qr('x'.repeat(107)) === null, 'too long for a square');

// who stands first, and what is said of them
const F = (username, more) => ({ username, name: username, ...more }), day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
assert(faces.order([F('d', { last: day(1) }), F('a'), F('c', { last: day(9) }), F('b', { here: true })]).map(f => f.username).join('') === 'bdca', 'here now, then the latest visit');
assert(faces.order(Array.from({ length: 40 }, (_, i) => F(`f${i}`))).length === 12, 'a dozen at most');
assert(faces.doing({ here: true, page: 'play', game: 'go' }) === 'Playing Go' && faces.doing({ here: true, page: 'learn', game: 'chess' }) === 'Learning chess' && faces.doing({ here: true, page: '', game: '' }) === 'Here now', 'what they are doing');
assert(faces.doing({ last: day(1) }) === 'Yesterday' && faces.doing({ last: day(0) }) === 'Today' && faces.doing({}) === 'Away', 'when they were here');
assert(faces.usual({ together: [{ game: 'poker' }, { game: 'chess', won: 1 }] }) === 'chess' && faces.usual({}) === undefined, 'the game played most together');

// the words
const words = fs.readFileSync(`${__dirname}/../server.py`, 'utf8').match(/^WORDS = '''\n([^']*)'''/m)[1].trim().split(/\s+/);
assert(words.length > 150 && words.every(w => /^[A-Z]{5}$/.test(w)), 'plenty of words of five letters');
words.forEach((a, i) => words.slice(i + 1).forEach(b => assert([...a].filter((c, k) => c !== b[k]).length > 1, `${a} and ${b} are too close`)));

// every game has the card, and none still shows the bare link while it waits
const src = f => fs.readFileSync(`${__dirname}/../${f}`, 'utf8');
for (const g of ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak']) assert(/js\/net\.js"><\/script>\s*<script src="\.\.\/js\/bring\.js"/.test(src(`${g}/index.html`)), `${g} loads bring.js after net.js`);
for (const f of ['js/shell.js', 'js/lobby.js', 'backgammon/js/friends.js']) {
  const s = src(f);
  assert(/bring\.ways\(\)/.test(s) && /bring\.buttons\(/.test(s) && /bring\.fill\(\)/.test(s) && /bring\.over\(\)/.test(s), `${f} uses the whole card`);
}
assert(/id="faces"/.test(src('index.html')) && /data-join/.test(src('index.html')) && /js\/faces\.js/.test(src('index.html')), 'the start screen has friends and the way in');
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
