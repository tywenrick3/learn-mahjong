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

// Tile ids: "m1".."m9", "p1".."p9", "s1".."s9", "wE","wS","wW","wN", "dR","dG","dW"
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
  return typeof s === 'string' && /^([mps][1-9]|w[ESWN]|d[RGW])$/.test(s);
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
  const num = parseInt(id.slice(1));
  return { id, kind: id[0], num, name: `${num} of ${SUITS[id[0]].name}`, index: String(num) };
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
    return { m: 0, p: 10, s: 20 }[id[0]] + parseInt(id.slice(1));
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
    1: [[30, 40, 19, R]],
    2: [[30, 21, 11, G], [30, 59, 11, B]],
    3: [[15, 17, 9, B], [30, 40, 9, R], [45, 63, 9, G]],
    4: [[18, 23, 10, B], [42, 23, 10, G], [18, 57, 10, G], [42, 57, 10, B]],
    5: [[16, 20, 9, B], [44, 20, 9, G], [30, 40, 9, R], [16, 60, 9, G], [44, 60, 9, B]],
    6: [[18, 16, 8.5, G], [42, 16, 8.5, G], [18, 40, 8.5, R], [42, 40, 8.5, R], [18, 64, 8.5, R], [42, 64, 8.5, R]],
    7: [[13, 11, 6.5, G], [30, 19, 6.5, G], [47, 27, 6.5, G], [18, 47, 7.5, R], [42, 47, 7.5, R], [18, 67, 7.5, R], [42, 67, 7.5, R]],
    8: [[18, 11, 7.5, B], [42, 11, 7.5, B], [18, 30, 7.5, B], [42, 30, 7.5, B], [18, 50, 7.5, B], [42, 50, 7.5, B], [18, 69, 7.5, B], [42, 69, 7.5, B]],
    9: [[12, 15, 8, G], [30, 15, 8, G], [48, 15, 8, G], [12, 40, 8, R], [30, 40, 8, R], [48, 40, 8, R], [12, 65, 8, B], [30, 65, 8, B], [48, 65, 8, B]],
  };
})();

// [x, y, colour]
const SOU_LAYOUT = (() => {
  const { green: G, red: R, blue: B } = INK;
  return {
    2: [[30, 21, G], [30, 59, B]],
    3: [[30, 20, G], [18, 60, B], [42, 60, G]],
    4: [[18, 21, G], [42, 21, B], [18, 59, B], [42, 59, G]],
    5: [[16, 21, G], [44, 21, B], [30, 40, R], [16, 59, B], [44, 59, G]],
    6: [[14, 22, G], [30, 22, G], [46, 22, G], [14, 58, B], [30, 58, B], [46, 58, B]],
    7: [[30, 13, R], [14, 40, G], [30, 40, G], [46, 40, G], [14, 67, B], [30, 67, B], [46, 67, B]],
    8: [[11, 22, G], [24, 22, G], [36, 22, G], [49, 22, G], [11, 58, B], [24, 58, B], [36, 58, B], [49, 58, B]],
    9: [[14, 13, G], [30, 13, R], [46, 13, B], [14, 40, G], [30, 40, R], [46, 40, B], [14, 67, G], [30, 67, R], [46, 67, B]],
  };
})();

function pinDot([x, y, r, c]) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>` +
         `<circle cx="${x}" cy="${y}" r="${(r * 0.64).toFixed(1)}" fill="${INK.bone}"/>` +
         `<circle cx="${x}" cy="${y}" r="${(r * 0.34).toFixed(1)}" fill="${c}"/>`;
}

function souStick([x, y, c], h = 20, w = 7) {
  return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${w / 2}" fill="${c}"/>` +
         `<rect x="${x - w / 2}" y="${y - 1.2}" width="${w}" height="2.4" fill="${INK.bone}" opacity=".75"/>`;
}

function kanji(ch, y, size, colour) {
  return `<text x="30" y="${y}" text-anchor="middle" font-family="${KANJI_FONT}" font-size="${size}" font-weight="700" fill="${colour}" stroke="${colour}" stroke-width="1.2">${ch}</text>`;
}

function tileArt(id) {
  const suit = id[0];
  if (suit === 'm') {
    const n = parseInt(id[1]);
    return kanji(KANJI_NUM[n - 1], 33, 32, INK.black) + kanji('萬', 72, 32, INK.red);
  }
  if (suit === 'p') return PIN_LAYOUT[parseInt(id[1])].map(pinDot).join('');
  if (suit === 's') {
    const n = parseInt(id[1]);
    if (n === 1) {
      // one of bamboo: a single thick stalk
      return `<rect x="22" y="8" width="16" height="64" rx="8" fill="${INK.green}"/>` +
             `<rect x="22" y="27" width="16" height="4" fill="${INK.bone}" opacity=".8"/>` +
             `<rect x="22" y="49" width="16" height="4" fill="${INK.bone}" opacity=".8"/>` +
             `<circle cx="30" cy="40" r="4.5" fill="${INK.red}"/>`;
    }
    return SOU_LAYOUT[n].map(s => souStick(s, n >= 7 ? 19 : 22)).join('');
  }
  if (suit === 'w') return kanji(tileInfo(id).symbol, 57, 48, INK.black);
  if (id === 'dR') return kanji('中', 57, 48, INK.red);
  if (id === 'dG') return kanji('發', 57, 48, INK.green);
  // white dragon: an empty frame
  return `<rect x="9" y="10" width="42" height="60" rx="5" fill="none" stroke="${INK.blue}" stroke-width="4"/>` +
         `<rect x="16" y="17" width="28" height="46" rx="2" fill="none" stroke="${INK.blue}" stroke-width="1.5"/>`;
}

// Full face: a small plain-language index in the corner, and the art below it.
function tileSVG(id) {
  const info = tileInfo(id);
  return `<svg viewBox="0 0 60 80" aria-hidden="true" focusable="false">` +
    `<text class="idx" x="4" y="14" font-size="14" font-weight="700" fill="${INK.black}">${info.index}</text>` +
    `<g transform="translate(7 15) scale(.77)">${tileArt(id)}</g></svg>`;
}

// HTML for one tile. opts: { tag, cls, attrs }
function tileHTML(id, opts = {}) {
  const tag = opts.tag || 'span';
  const cls = ['tile'].concat(opts.cls || []).join(' ');
  const label = tag === 'button' ? `aria-label="${tileName(id)}"` : `role="img" aria-label="${tileName(id)}"`;
  return `<${tag} class="${cls}" data-tile="${id}" title="${tileName(id)}" ${label} ${opts.attrs || ''}>${tileSVG(id)}</${tag}>`;
}

function tileBackHTML(cls = '') {
  return `<span class="tile back ${cls}" aria-hidden="true"></span>`;
}
