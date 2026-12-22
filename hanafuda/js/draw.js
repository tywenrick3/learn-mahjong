// draw.js — the 48 flower cards, drawn flat in a few printing colours, and
// what everything is called.

const draw = (() => {
  const INK = '#22304a', RED = '#c23a2b', GREEN = '#3f6f5a', GOLD = '#d9a13f', PLUM = '#6c5a92', BLUE = '#2f5f93', PINK = '#e39a8e', PAPER = '#f5eedf', SKY = '#a9c4cf';
  const FLOWERS = ['pine', 'plum', 'cherry', 'wisteria', 'iris', 'peony', 'clover', 'pampas grass', 'chrysanthemum', 'maple', 'willow', 'paulownia'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SPECIAL = { 0: 'crane', 4: 'warbler', 8: 'curtain', 12: 'cuckoo', 16: 'bridge', 20: 'butterflies', 24: 'boar', 28: 'moon', 29: 'geese', 32: 'sake cup', 36: 'deer', 40: 'rain man', 41: 'swallow', 44: 'phoenix' };
  const SETS = { five: 'Five brights', four: 'Four brights', rainy: 'Four brights with the rain man', three: 'Three brights', moon: 'Moon viewing', flower: 'Cherry viewing', trio: 'Boar, deer, butterflies', poems: 'Poem ribbons', blues: 'Blue ribbons', animals: 'Animals', ribbons: 'Ribbons', plains: 'Plain cards' };
  const month = c => Math.floor(c / 4);

  const P = (d, f, more = '') => `<path d="${d}" fill="${f}" ${more}/>`, L = (d, s, w = 3) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const O = (x, y, r, f, ry = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${f}"/>`;
  const G = (x, y, k, inner, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${inner}</g>`;
  const ring = (n, f) => Array.from({ length: n }, (_, i) => f(360 / n * i)).join('');
  const petals = (n, rx, ry, out, f) => ring(n, a => `<ellipse cy="${-out}" rx="${rx}" ry="${ry}" transform="rotate(${a})" fill="${f}"/>`);

  // ---- plants, drawn once around 0,0 ----
  const tuft = P('M-24 0A24 21 0 0 1 24 0Z', GREEN) + L('M0 0V-15M0 0L-13-11M0 0L13-11', PAPER, 2);
  const plum = petals(5, 6, 6.5, 8, RED) + O(0, 0, 3.4, GOLD);
  const cherry = petals(5, 5.4, 8, 8.5, PINK) + O(0, 0, 3, RED);
  const iris = P('M0-15C9-9 9 0 0 5C-9 0-9-9 0-15Z', PLUM) + P('M-2 1C-17-6-20 6-13 15C-6 12-2 8-2 1ZM2 1C17-6 20 6 13 15C6 12 2 8 2 1Z', PLUM) + O(0, 3, 2.8, GOLD);
  const peony = petals(8, 9, 12, 14, RED) + petals(6, 6, 8, 7, PINK) + O(0, 0, 4.5, GOLD);
  const mum = petals(14, 3.4, 9, 11.5, GOLD) + O(0, 0, 5.5, RED);
  const maple = `<path d="M0-18L5-8L16-11L12-1L19 7L7 7L3 16H-3L-7 7L-19 7L-12-1L-16-11L-5-8Z" fill="${RED}"/>` + L('M0 15V23', INK, 2.4);
  const leaf = P('M0 0C-9-8-8-20 0-28C8-20 9-8 0 0Z', GREEN);
  const drop = (n, s) => Array.from({ length: n }, (_, i) => O(i % 2 ? 3 : -3, i * 8, 6.4 - i * .55, i % 3 ? PLUM : s)).join('');
  const sprig = L('M0 0Q14-34 40-44', GREEN, 2.6) + [[8, -14], [14, -25], [23, -34], [34, -41], [16, -12], [25, -23], [35, -31]].map(([x, y], i) => O(x, y, 5.2, i % 3 ? RED : PLUM, 4)).join('');
  const bud = [[0, 0], [-6, 9], [6, 9], [-7, 19], [7, 19], [0, 13]].map(([x, y]) => O(x, y, 4.4, PLUM, 5.6)).join('');

  // One scene per month, behind whatever else is on the card. v: 0 or 1, for the two plain cards
  const PLANTS = [
    v => L(v ? 'M18 158Q30 110 58 92' : 'M84 158Q74 116 48 96', INK, 8) + G(34, 74, 1.1, tuft) + G(66, 96, 1.15, tuft) + G(v ? 62 : 40, 124, 1.15, tuft) + (v ? G(70, 56, .8, tuft) : ''),
    v => L(v ? 'M10 150Q36 112 32 70Q44 58 78 48' : 'M90 152Q64 118 68 74Q54 58 30 50', INK, 6) + L(v ? 'M33 92L62 86' : 'M67 96L38 98', INK, 4) + G(v ? 32 : 70, 72, 1.1, plum) + G(v ? 76 : 32, 50, 1.05, plum) + G(v ? 64 : 38, 98, 1.15, plum) + G(v ? 24 : 72, 122, .95, plum),
    v => L('M0 60Q50 50 100 74', INK, 5) + [[22, 58], [50, 50], [78, 62], [34, 82], [64, 88]].map(([x, y]) => G(x, y, 1.12, cherry)).join('') + (v ? G(48, 118, 1.12, cherry) + G(80, 122, .9, cherry) + G(18, 124, .8, cherry) : G(20, 112, .9, cherry) + G(84, 114, .95, cherry)),
    v => L('M0 22Q50 34 100 20', INK, 5) + G(24, 38, 1.15, drop(v ? 7 : 9, PINK)) + G(52, 40, 1.15, drop(v ? 10 : 6, PINK)) + G(79, 36, 1.15, drop(8, PINK)) + G(38, 34, .8, leaf, 170) + G(66, 34, .8, leaf, 190),
    v => ['M22 158Q24 100 16 72', 'M38 158Q40 96 46 60', 'M60 158Q60 104 54 82', 'M78 158Q78 96 88 74'].map(d => L(d, GREEN, 7)).join('') + G(v ? 30 : 62, 62, 1.3, iris) + G(v ? 70 : 28, 96, 1.2, iris),
    v => G(26, 126, 1.5, leaf, -50) + G(74, 126, 1.5, leaf, 50) + G(50, 140, 1.4, leaf, 0) + G(v ? 36 : 60, 84, 1.25, peony) + (v ? G(74, 116, .75, peony) + G(76, 58, .8, leaf, 40) : G(24, 62, .8, leaf, -40)),
    v => G(8, 154, 1.3, sprig) + G(92, 154, 1.3, `<g transform="scale(-1 1)">${sprig}</g>`) + G(v ? 18 : 6, 108, 1.2, sprig) + (v ? '' : G(94, 104, 1.1, `<g transform="scale(-1 1)">${sprig}</g>`)),
    v => P('M-4 162V126Q48 74 104 122V162Z', INK) + (v === undefined ? '' : [14, 32, 50, 68, 86].map((x, i) => L(`M${x} ${124 - (i % 2 ? 14 : 4)}Q${x + 2} ${88 - i * 3} ${x + (v ? 12 : -10)} ${70 + (i % 3) * 8}`, GOLD, 2.6)).join('')),
    v => G(26, 140, 1.2, leaf, -30) + G(72, 142, 1.2, leaf, 30) + G(v ? 32 : 66, 74, 1.15, mum) + G(v ? 70 : 34, 108, 1.2, mum) + (v ? G(74, 58, .75, mum) : G(30, 60, .75, mum)),
    v => L(v ? 'M8 40Q50 56 92 120' : 'M92 40Q50 60 10 126', INK, 4) + G(v ? 28 : 72, 52, 1.15, maple, 20) + G(v ? 60 : 40, 80, 1.25, maple, -24) + G(v ? 74 : 24, 122, 1.1, maple, 40) + (v ? G(26, 112, .9, maple, 90) : G(76, 110, .9, maple, -60)),
    () => ['M12 0Q18 60 8 120', 'M32 0Q40 50 30 92', 'M74 0Q66 60 78 104', 'M92 0Q86 70 94 132'].map(d => L(d, GREEN, 3) + L(d, GREEN, 8).replace('stroke-linecap="round"', 'stroke-dasharray="2 9"')).join(''),
    v => G(50, 158, 2.1, leaf, 0) + G(28, 150, 1.75, leaf, -42) + G(72, 150, 1.75, leaf, 42) + G(50, 60, 1.05, bud) + G(24, 72, .9, bud) + G(77, 72, .9, bud) + (v === 1 ? P('M-4 162V146H104V162Z', GOLD) : ''),
  ];
  // ---- creatures and things ----
  const bird = (body, wing, tail = '') => P('M-22 4Q-10-14 8-10Q16-18 23-10L31-7L23-4Q20 12 0 13Q-12 13-22 4Z', body) + P('M-10-2Q4-24-4-34Q-24-22-16 0Z', wing) + O(18, -9, 1.9, PAPER) + tail;
  const wing2 = (f, g) => P('M0 0C-6-22-30-22-27-7C-25 4-9 5 0 0ZM0 0C6-22 30-22 27-7C25 4 9 5 0 0Z', f) + P('M0 0C-6 5-22 6-18 16C-12 22-3 11 0 0ZM0 0C6 5 22 6 18 16C12 22 3 11 0 0Z', g) + L('M0-6V10', INK, 3.4);
  const CREATURES = {
    0: () => O(68, 36, 19, RED) + L('M44 118V146M54 118V146', INK, 2.6) + P('M22 104Q38 84 66 96L84 116Q56 124 36 120Q24 116 22 104Z', PAPER, `stroke="${INK}" stroke-width="2.5"`) + P('M66 98L88 118L64 118Z', INK) + L('M28 104Q12 84 28 64', INK, 7) + L('M28 104Q12 84 28 64', PAPER, 3) + O(29, 62, 6, RED) + L('M34 62L46 66', INK, 3),
    4: () => G(46, 122, 1.05, bird(GREEN, GOLD)),
    8: () => P('M0 104Q50 122 100 104V162H0Z', RED) + [10, 34, 58, 82].map(x => P(`M${x} ${x < 50 ? 107 + x / 8 : 113 - (x - 50) / 8}h10V162h-10Z`, PAPER)).join('') + L('M0 104Q50 122 100 104', INK, 5),
    12: () => O(50, 128, 21, GOLD) + G(48, 124, 1, bird(INK, INK)),
    16: () => [[4, 146], [36, 134], [68, 146]].map(([x, y]) => `<rect x="${x}" y="${y}" width="36" height="9" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>`).join('') + L('M12 155V162M52 143V162M90 155V162', INK, 4),
    20: () => G(32, 42, .8, wing2(GOLD, RED), -16) + G(76, 54, .66, wing2(PLUM, GOLD), 18),
    24: () => P('M14 124Q18 92 52 92Q80 92 90 116L82 126Q74 132 64 130V142H56V131H36V142H28V130Q16 132 14 124Z', INK) + P('M80 104L78 92L88 102Z', INK) + O(77, 113, 2.4, PAPER) + L('M84 121L88 113', PAPER, 3),
    28: () => `<rect width="100" height="162" fill="${RED}"/>` + O(50, 62, 33, PAPER) + P('M-4 162V126Q48 74 104 122V162Z', INK),
    29: () => [[34, 38], [62, 56], [32, 74]].map(([x, y]) => P(`M${x} ${y}Q${x - 9} ${y - 15} ${x - 22} ${y - 10}Q${x - 10} ${y - 4} ${x - 2} ${y + 6}Q${x + 10} ${y - 5} ${x + 24} ${y - 10}Q${x + 10} ${y - 15} ${x} ${y}Z`, INK)).join(''),
    32: () => P('M22 112H78Q76 138 56 140V148H66V154H34V148H44V140Q24 138 22 112Z', RED) + O(50, 112, 28, GOLD, 6.5) + P('M43 124h14v9h-14z', GOLD),
    36: () => P('M30 104Q34 94 60 98Q74 90 74 74L68 70L78 62Q90 66 88 80Q86 108 76 116V146H69V122H44V146H37V120Q28 114 30 104Z', GOLD, `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`) + L('M78 62Q76 48 66 42M77 52L86 42M84 64Q90 54 92 44', INK, 3) + [[46, 105], [56, 108], [66, 104]].map(([x, y]) => O(x, y, 2.6, PAPER)).join('') + O(81, 72, 2, INK),
    40: () => P('M50 34Q22 40 14 68Q32 60 50 66Q68 60 86 68Q78 40 50 34Z', RED, `stroke="${INK}" stroke-width="3"`) + L('M50 28V112', INK, 3) + O(50, 82, 8, PAPER) + P('M36 94Q50 86 64 94L72 140H28Z', PLUM) + P('M28 140H72V147H28Z', INK) + L('M0 154Q25 146 50 154T100 154', SKY, 6),
    41: () => G(48, 86, 1.15, P('M-6-4Q-30-24-34-34Q-8-30 8-8Q20-12 26-4L32-2L25 2Q14 12 0 8L-28 26L-20 12L-34 12Z', INK) + P('M22 0Q14 10 4 7Q10-2 22 0Z', RED)),
    44: () => L('M50 96Q24 104 14 140M50 96Q40 118 36 148M52 96Q60 120 62 148', GOLD, 7) + L('M50 96Q24 104 14 140M52 96Q60 120 62 148', RED, 2.4) + P('M34 84Q40 60 62 58Q66 40 78 42L90 48L78 53Q82 82 58 98Q38 104 34 84Z', GOLD, `stroke="${INK}" stroke-width="2.5"`) + P('M40 82Q24 60 8 66Q14 88 46 92Z', RED) + O(75, 48, 2, INK) + L('M74 41L70 30M78 41L79 29', RED, 3),
  };
  const ribbon = (f, poem) => G(50, 88, 1, `<path d="M-13-52H13V52H-13Z" fill="${f}" stroke="${INK}" stroke-width="2.5"/>${poem ? L('M0-38V-24M-5-14Q6-8 0 2M1 12Q-6 20 2 28', PAPER, 4) : ''}`, 10);
  const lightning = `<rect width="100" height="162" fill="${INK}"/>` + P('M62 14L26 88H48L32 150L80 68H54L74 14Z', GOLD) + L('M0 40Q12 48 8 66M100 96Q86 104 92 128', RED, 7);

  function face(c) {
    const m = month(c), k = hana.kind(c), plain = k === 'p' ? c % 4 - (m === 11 ? 1 : 2) : undefined;
    let art;
    if (c === 43) art = lightning;
    else if (c === 28) art = CREATURES[28]();
    else if (k === 'p') art = PLANTS[m](plain);
    else art = PLANTS[m](k === 'r' ? 1 : 0) + (k === 'r' ? ribbon(hana.BLUES.includes(c) ? BLUE : RED, hana.POEMS.includes(c)) : CREATURES[c]());
    return `<svg viewBox="0 0 100 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art}<rect width="${m > 8 ? 33 : 24}" height="27" fill="${PAPER}"/><text x="${m > 8 ? 16 : 12}" y="21" text-anchor="middle" font-family="'Zen Kaku Gothic New', sans-serif" font-weight="700" font-size="22" fill="${INK}">${m + 1}</text></svg>`;
  }
  const memo = {};
  const KIND = { b: 'bright', a: 'animal', r: 'ribbon', p: 'plain' };
  const ribbonName = c => hana.POEMS.includes(c) ? 'poem ribbon' : hana.BLUES.includes(c) ? 'blue ribbon' : 'red ribbon';
  const name = c => c === 43 ? 'the lightning over the willow' : hana.kind(c) === 'p' ? `a plain ${FLOWERS[month(c)]}` : hana.kind(c) === 'r' ? `the ${FLOWERS[month(c)]} with a ${ribbonName(c)}` : `the ${SPECIAL[c]}`;
  // tap: make it a button. still: it does not travel, as when one card is shown twice
  function card(c, { tap = false, more = '', off = false, still = false } = {}) {
    if (c === null) return '<span class="card back"></span>';
    const inner = memo[c] || (memo[c] = face(c)), text = `${name(c)}, ${MONTHS[month(c)]}, ${KIND[hana.kind(c)]}`;
    return tap ? `<button type="button" class="card ${more}" data-card="${c}" data-tap="${c}" aria-label="${text}" ${off ? 'disabled' : ''}>${inner}</button>`
      : `<span class="card ${more}" ${still ? '' : `data-card="${c}"`} role="img" aria-label="${text}">${inner}</span>`;
  }
  return { card, name, month, FLOWERS, MONTHS, SETS, KIND };
})();
