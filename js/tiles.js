// tiles.js — tile definitions, helpers, and the drawn tile faces

const SUITS = {
  m: { name: 'Characters' },
  p: { name: 'Dots' },
  s: { name: 'Bamboo' },
};

const WINDS = [
  { key: 'E', name: 'East',  symbol: '東' },
  { key: 'S', name: 'South', symbol: '南' },
  { key: 'W', name: 'West',  symbol: '西' },
  { key: 'N', name: 'North', symbol: '北' },
];

const DRAGONS = [
  { key: 'R', name: 'Red Dragon',   symbol: '中', index: 'R' },
  { key: 'G', name: 'Green Dragon', symbol: '發', index: 'G' },
  { key: 'W', name: 'White Dragon', symbol: '白', index: 'Wh' },
];

// Tile ids: "m1".."m9", "p1".."p9", "s1".."s9", "wE","wS","wW","wN", "dR","dG","dW".
// Full riichi also has a red five in each suit: "m0", "p0", "s0". plain() makes it an ordinary 5
const isRedFive = id => id[1] === '0', plain = id => isRedFive(id) ? `${id[0]}5` : id;
function buildTileSet() {
  const tiles = [];
  for (const id of allTileIds()) for (let i = 0; i < 4; i++) tiles.push(id);
  return tiles; // 136 tiles
}

function allTileIds() {
  const ids = [];
  for (const suit of ['m', 'p', 's']) for (let n = 1; n <= 9; n++) ids.push(`${suit}${n}`);
  for (const w of WINDS) ids.push(`w${w.key}`);
  for (const d of DRAGONS) ids.push(`d${d.key}`);
  return ids;
}

function isTileId(s) {
  return typeof s === 'string' && /^([mps][0-9]|w[ESWN]|d[RGW])$/.test(s);
}

function isHonor(id) { return id[0] === 'w' || id[0] === 'd'; }

function tileInfo(id) {
  if (id[0] === 'w') {
    const w = WINDS.find(x => x.key === id[1]);
    return { id, kind: 'wind', name: `${w.name} Wind`, symbol: w.symbol, index: w.key };
  }
  if (id[0] === 'd') {
    const d = DRAGONS.find(x => x.key === id[1]);
    return { id, kind: 'dragon', name: d.name, symbol: d.symbol, index: d.index };
  }
  const num = parseInt(plain(id).slice(1));
  return { id, kind: id[0], num, name: `${isRedFive(id) ? 'red ' : ''}${num} of ${SUITS[id[0]].name}`, index: String(num) };
}

function tileName(id) { return tileInfo(id).name; }

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sortHand(hand) {
  const order = id => {
    if (id[0] === 'w') return 30 + WINDS.findIndex(x => x.key === id[1]);
    if (id[0] === 'd') return 40 + DRAGONS.findIndex(x => x.key === id[1]);
    return { m: 0, p: 10, s: 20 }[id[0]] + (isRedFive(id) ? 4.9 : parseInt(id.slice(1)));
  };
  return [...hand].sort((a, b) => order(a) - order(b));
}

// ---------------------------------------------------------------------------
// Tile faces, drawn as SVG on a 60 x 80 canvas
// ---------------------------------------------------------------------------

// Green is much darker than red, so the two differ even without colour vision.
const INK = { blue: '#1d5c9e', green: '#14563c', red: '#c23a2b', black: '#1c2a33', bone: '#f5eedf' };
const KANJI_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
// Zen Old Mincho first: it has every character used here in one weight. The thin
// outline in kanji() gives it the heft of a carved tile.
const KANJI_FONT = `'Zen Old Mincho','Songti TC','STSong','Noto Serif CJK SC','Source Han Serif SC','SimSun',serif`;

// [x, y, radius, colour]
const PIN_LAYOUT = (() => {
  const { blue: B, green: G, red: R } = INK;
  return {
    1: [[30, 40, 24, R]],
    2: [[30, 21, 11, G], [30, 59, 11, B]],
    3: [[15, 17, 9, B], [30, 40, 9, R], [45, 63, 9, G]],
    4: [[18, 23, 10, B], [42, 23, 10, G], [18, 57, 10, G], [42, 57, 10, B]],
    5: [[16, 20, 9, B], [44, 20, 9, G], [30, 40, 9, R], [16, 60, 9, G], [44, 60, 9, B]],
    6: [[18, 16, 8.5, G], [42, 16, 8.5, G], [18, 40, 8.5, R], [42, 40, 8.5, R], [18, 64, 8.5, R], [42, 64, 8.5, R]],
    7: [[14, 13, 7.5, G], [30, 21, 7.5, G], [46, 29, 7.5, G], [18, 50, 8, R], [42, 50, 8, R], [18, 69, 8, R], [42, 69, 8, R]],
    8: [[18, 11, 7.5, B], [42, 11, 7.5, B], [18, 30, 7.5, B], [42, 30, 7.5, B], [18, 50, 7.5, B], [42, 50, 7.5, B], [18, 69, 7.5, B], [42, 69, 7.5, B]],
    9: [[12, 15, 8, G], [30, 15, 8, G], [48, 15, 8, G], [12, 40, 8, R], [30, 40, 8, R], [48, 40, 8, R], [12, 65, 8, B], [30, 65, 8, B], [48, 65, 8, B]],
  };
})();

// [x, y, colour, lean]. Green, with red only where real sets have it
const SOU_LAYOUT = (() => {
  const { green: G, red: R } = INK, row = (y, c = G) => [14, 30, 46].map(x => [x, y, c]);
  return {
    2: [[30, 21, G], [30, 59, G]],
    3: [[30, 21, G], [17, 59, G], [43, 59, G]],
    4: [[17, 21, G], [43, 21, G], [17, 59, G], [43, 59, G]],
    5: [[14, 21, G], [46, 21, G], [30, 40, R], [14, 59, G], [46, 59, G]],
    6: [...row(21), ...row(59)],
    7: [[30, 14, R], ...row(41), ...row(67)],
    8: [[9, 21, G], [23, 21, G, 24], [37, 21, G, -24], [51, 21, G], [9, 59, G], [23, 59, G, -24], [37, 59, G, 24], [51, 59, G]], // an M over a W
    9: [14, 40, 66].flatMap(y => [[14, y, G], [30, y, R], [46, y, G]]),
  };
})();

function pinDot([x, y, r, c]) {
  const ring = (k, fill) => `<circle cx="${x}" cy="${y}" r="${(r * k).toFixed(1)}" fill="${fill}"/>`;
  if (r < 20) return ring(1, c) + ring(.66, INK.bone) + ring(.38, c);
  // the 1 is a coin with a flower in it
  return ring(1, c) + ring(.84, INK.bone) + ring(.74, INK.green) +
    [0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="${x}" cy="${y - r * .42}" rx="${r * .17}" ry="${r * .25}" fill="${INK.bone}" transform="rotate(${a} ${x} ${y})"/>`).join('') + ring(.2, INK.bone) + ring(.13, c);
}

// A length of bamboo: two joints, with a knuckle at each end and in the middle
function souStick([x, y, c, lean = 0], h) {
  const knot = dy => `<rect x="${x - 5.2}" y="${y + dy - 1.8}" width="10.4" height="3.6" rx="1.8"/>`;
  return `<g fill="${c}" ${lean ? `transform="rotate(${lean} ${x} ${y})"` : ''}><rect x="${x - 3.5}" y="${y - h / 2}" width="7" height="${h}"/>${knot(1.8 - h / 2)}${knot(0)}${knot(h / 2 - 1.8)}</g>`;
}

// 1 of bamboo is a bird, as in most sets: a sparrow on a cane, for the game's old name
function souBird() {
  const { green: G, red: R, bone: B } = INK;
  return `<path d="M39 44L57 70L49 71L46 77L31 55Z" fill="${G}"/><path d="M41 55L50 69" stroke="${B}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M10 17Q16 7 27 9Q36 11 38 22Q49 31 47 46Q43 60 29 60Q13 58 11 42Q10 33 14 27Q10 23 10 17Z" fill="${G}"/>
    <path d="M12 14L1 20L11 23Z" fill="${R}"/><circle cx="20" cy="18" r="2.6" fill="${B}"/>
    <path d="M14 29Q20 33 26 28Q20 47 25 58Q13 55 12 42Q11 34 14 29Z" fill="${R}"/>
    <path d="M32 31Q44 38 42 53Q29 48 32 31Z" fill="${B}"/><path d="M34.5 36Q41 42 40 49.5Q33 45 34.5 36Z" fill="${G}"/>
    <path d="M23 59V66M31 59V66" stroke="${R}" stroke-width="2.6"/><rect x="2" y="64.5" width="38" height="6.6" rx="2" fill="${G}"/><path d="M14 64V72M29 64V72" stroke="${B}" stroke-width="1.6"/>`;
}

function kanji(ch, y, size, colour) {
  return `<text x="30" y="${y}" text-anchor="middle" font-family="${KANJI_FONT}" font-size="${size}" font-weight="700" fill="${colour}" stroke="${colour}" stroke-width="1.2">${ch}</text>`;
}

function tileArt(id) {
  const suit = id[0];
  if (isRedFive(id)) return tileArt(plain(id)).replace(/#[0-9a-f]{6}/g, c => c === INK.bone ? c : INK.red);
  if (suit === 'm') {
    const n = parseInt(id[1]);
    return kanji(KANJI_NUM[n - 1], 33, 34, INK.black) + kanji('萬', 73, 36, INK.red);
  }
  if (suit === 'p') return PIN_LAYOUT[parseInt(id[1])].map(pinDot).join('');
  if (suit === 's') {
    const n = parseInt(id[1]);
    if (n === 1) return souBird();
    return SOU_LAYOUT[n].map(s => souStick(s, n === 7 || n === 9 ? 23 : 31)).join('');
  }
  if (suit === 'w') return kanji(tileInfo(id).symbol, 60, 54, INK.black);
  if (id === 'dR') return kanji('中', 60, 54, INK.red);
  if (id === 'dG') return kanji('發', 60, 54, INK.green);
  // white dragon: an empty frame
  return `<rect x="9" y="10" width="42" height="60" rx="5" fill="none" stroke="${INK.blue}" stroke-width="4"/>` +
         `<rect x="16" y="17" width="28" height="46" rx="2" fill="none" stroke="${INK.blue}" stroke-width="1.5"/>`;
}

// Full face: a small plain-language index in the corner, and the art below it.
function tileSVG(id) {
  const info = tileInfo(id);
  return `<svg viewBox="0 0 60 80" aria-hidden="true" focusable="false">` +
    `<text class="idx" x="3.5" y="12.5" font-size="13" font-weight="700" fill="${isRedFive(id) ? INK.red : INK.black}">${info.index}</text>` +
    `<g class="art" transform="translate(5 9.5) scale(.86)">${tileArt(id)}</g></svg>`;
}

// HTML for one tile. opts: { tag, cls, attrs }
function tileHTML(id, opts = {}) {
  if (!isTileId(id)) return ''; // the id is written into the page, and may have come from another browser
  const tag = opts.tag || 'span';
  const cls = ['tile'].concat(opts.cls || []).join(' ');
  const label = tag === 'button' ? `aria-label="${tileName(id)}"` : `role="img" aria-label="${tileName(id)}"`;
  return `<${tag} class="${cls}" data-tile="${id}" title="${tileName(id)}" ${label} ${opts.attrs || ''}>${tileSVG(id)}</${tag}>`;
}

function tileBackHTML(cls = '') {
  return `<span class="tile back ${cls}" aria-hidden="true"></span>`;
}
