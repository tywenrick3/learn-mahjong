// bring.js — bringing somebody to the table you have opened: a link to send, a square to
// scan, and a word to say. Every game uses it, in the card that waits for a friend.
//
// The link is the table's own, with five random letters. The word is a second name for it
// that the server gives out only while the table waits (server.py), and your friend types
// it on the start screen under Join a friend (faces.js).

// A QR code for a short text, as { n, d }: n squares a side, and the dark ones as one path.
// Bytes at error correction level M, up to 106 of them, which is version 6
const qr = (() => {
  const SIZES = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [32, 18, 2], [43, 24, 2], [27, 16, 4]]; // data and correction bytes in a block, and blocks
  const EXP = [], LOG = [];
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x & 128 ? (x << 1) ^ 285 : x << 1; }
  const times = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
  function correction(data, k) {
    let g = [1];
    for (let i = 0; i < k; i++) g = [...g, 0].map((c, j) => c ^ (j ? times(g[j - 1], EXP[i]) : 0));
    const rest = [...data, ...Array(k).fill(0)];
    for (let i = 0; i < data.length; i++) { const c = rest[i]; g.forEach((v, j) => { rest[i + j] ^= times(v, c); }); }
    return rest.slice(data.length);
  }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2, (x, y) => (x * y) % 2 + (x * y) % 3, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];
  return text => {
    const bytes = [...new TextEncoder().encode(text)], v = SIZES.findIndex(([d, , b]) => d * b >= bytes.length + 2) + 1;
    if (!v) return null;
    const [size, k, blocks] = SIZES[v - 1], n = 17 + 4 * v;
    const bits = [4, 4, bytes.length, 8, ...bytes.flatMap(b => [b, 8]), 0, 4], data = [];
    let hold = 0, held = 0;
    for (let i = 0; i < bits.length; i += 2) for (let b = bits[i + 1] - 1; b >= 0; b--) { hold = hold << 1 | bits[i] >> b & 1; if (++held === 8) { data.push(hold); hold = held = 0; } }
    for (let pad = 236; data.length < size * blocks; pad ^= 253) data.push(pad);
    const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * size, (i + 1) * size)), fixes = parts.map(p => correction(p, k));
    const stream = [...Array(size).keys()].flatMap(i => parts.map(p => p[i])).concat([...Array(k).keys()].flatMap(i => fixes.map(p => p[i])));

    const dark = Array.from({ length: n }, () => Array(n).fill(null)), set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) dark[y][x] = on ? 1 : 0; };
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const r = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, r !== 2 && r !== 4); }
    for (let i = 8; i < n - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    if (v > 1) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(n - 7 + x, n - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
    const format = mask => {
      let rest = mask << 10;
      for (let i = 14; i >= 10; i--) if (rest >> i & 1) rest ^= 1335 << (i - 10);
      const f = (mask << 10 | rest) ^ 21522, bit = i => f >> i & 1;
      for (let i = 0; i < 6; i++) { set(8, i, bit(i)); set(14 - i - 9, 8, bit(i + 9)); }
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
      set(8, n - 8, 1);
    };
    format(0);
    const free = []; // in the order they are filled: pairs of columns from the right, up and down in turn
    for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
      if (right === 6) right = 5;
      for (let i = 0; i < n; i++) for (const x of [right, right - 1]) { const y = up ? n - 1 - i : i; if (dark[y][x] === null) free.push([x, y]); }
    }
    // Any mask can be read; the best one has few long runs, blocks and false corners
    const cost = () => {
      let sum = 0, count = 0;
      for (const at of [(a, b) => dark[a][b], (a, b) => dark[b][a]]) for (let a = 0; a < n; a++) {
        const row = Array.from({ length: n }, (_, b) => at(a, b)).join('');
        for (const m of row.match(/0{5,}|1{5,}/g) || []) sum += m.length - 2;
        for (let i = 0; i < n; i++) if (row.startsWith('10111010000', i) || row.startsWith('00001011101', i)) sum += 40;
      }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { count += dark[y][x]; if (x && y && dark[y][x] === dark[y - 1][x] && dark[y][x] === dark[y][x - 1] && dark[y][x] === dark[y - 1][x - 1]) sum += 3; }
      return sum + Math.floor(Math.abs(count / n / n - .5) * 20) * 10;
    };
    const fill = mask => { free.forEach(([x, y], i) => { dark[y][x] = ((stream[i >> 3] || 0) >> (7 - i % 8) & 1) ^ (MASKS[mask](x, y) === 0 ? 1 : 0); }); format(mask); };
    const costs = MASKS.map((_, i) => { fill(i); return cost(); });
    fill(costs.indexOf(Math.min(...costs)));
    let d = '';
    dark.forEach((row, y) => { for (const m of row.join('').matchAll(/1+/g)) d += `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`; });
    return { n, d };
  };
})();

const bring = (() => {
  const GAMES = { mahjong: 'mahjong', backgammon: 'backgammon', cribbage: 'cribbage', hanafuda: 'hanafuda', go: 'Go', chess: 'chess', durak: 'Durak' };
  const game = typeof location === 'undefined' ? '' : Object.keys(GAMES).find(g => location.pathname.split('/').includes(g));
  const link = () => `${location.origin}${location.pathname}?room=${net.code}`;
  const sends = () => Boolean(navigator.share) && matchMedia('(pointer: coarse)').matches; // a phone or tablet, which has its own way to send things
  let word = '', at = ''; // the word, and the table it is for

  // What the card has in it. ways(): the square and the word, put in by fill(). buttons(first): is sending the main thing to do?
  const ways = () => '<div class="br-ways" data-bring></div>';
  const buttons = (first = true) => (sends() ? `<button type="button" class="lk-btn ${first ? 'primary' : ''}" data-send>Send the link</button><button type="button" class="lk-btn" data-copy>Copy it</button>`
    : `<button type="button" class="lk-btn ${first ? 'primary' : ''}" data-copy>Copy link</button>`);

  function fill() {
    const box = document.querySelector('[data-bring]');
    if (!box || !net.code) return;
    if (at !== net.code) { at = net.code; word = ''; }
    const now = `${at} ${word}`;
    if (box.dataset.now !== now) {
      const code = qr(link());
      box.innerHTML = `${code ? `<svg viewBox="-3 -3 ${code.n + 6} ${code.n + 6}" role="img" aria-label="A square your friend can scan to open the link" shape-rendering="crispEdges"><path fill="#fff" d="M-3-3h${code.n + 6}v${code.n + 6}H-3z"/><path fill="#22304a" d="${code.d}"/></svg>` : ''}<div>${word
        ? `<p>Or tell them the word</p><p class="br-word">${word}</p><p>They choose Join a friend on the start screen and type it in.</p>` : '<p>A friend beside you can scan this with their camera.</p>'}</div>`;
      box.dataset.now = now;
    }
    if (!box.dataset.asked) { box.dataset.asked = 'yes'; ask(); }
  }
  // Only the browser that opened the table has a word for it, and only once it is sitting there
  async function ask(again = 0) {
    if (!document.querySelector('[data-bring]')) return;
    if (!net.id) { if (again < 20) setTimeout(ask, 250, again + 1); return; }
    const code = net.code;
    try {
      const r = await fetch(net.url('word'), { method: 'POST', body: JSON.stringify({ game }) });
      if (!r.ok || code !== net.code) return;
      word = (await r.json()).word || '';
      at = code;
      fill();
    } catch (err) { /* the link and the square do without it */ }
  }
  // The game has begun, or the table is closed: the word leads nowhere from now on
  function over() {
    if (!word) return;
    const code = at;
    word = at = '';
    fetch(`${NET_ROOT}api/rooms/${code}/word?key=${net.key}`, { method: 'POST', keepalive: true, body: '{"over": true}' }).catch(() => {});
  }

  const said = (b, text) => { const was = b.textContent; if (was === text) return; b.textContent = text; setTimeout(() => { b.textContent = was; }, 1500); };
  async function copy(b) {
    try { await navigator.clipboard.writeText(link()); said(b, 'Link copied'); } catch (err) { // copying is blocked: show the link, to be copied by hand
      const box = document.querySelector('[data-bring]');
      if (!box) return;
      if (!box.querySelector('input')) { const i = document.createElement('input'); i.readOnly = true; i.setAttribute('aria-label', 'Link to this table'); box.append(i); }
      const i = box.querySelector('input');
      i.value = link();
      i.focus();
      i.select();
    }
  }
  async function send(b) {
    try { await navigator.share({ title: 'Table Sense', text: `Play ${GAMES[game]} with me`, url: link() }); } catch (err) { if (err.name !== 'AbortError') copy(b); } // closing it again is not a fault
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-copy], [data-send]');
      if (b) (b.dataset.send === undefined ? copy : send)(b);
    });
    setInterval(() => { if (!document.hidden) ask(20); }, 60000); // keep the word while the table waits
  }
  return { ways, buttons, fill, over };
})();

if (typeof module !== 'undefined') module.exports = { qr };
