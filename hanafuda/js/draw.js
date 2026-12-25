// draw.js — the 48 flower cards, drawn flat in a few printing colours, and
// what everything is called.

const draw = (() => {
  const INK = '#22304a', RED = '#c23a2b', GREEN = '#3f6f5a', GOLD = '#d9a13f', PLUM = '#6c5a92', BLUE = '#2f5f93', PINK = '#e39a8e', PAPER = '#f5eedf', SKY = '#a9c4cf', EARTH = '#a8752a';
  const FLOWERS = ['pine', 'plum', 'cherry', 'wisteria', 'iris', 'peony', 'clover', 'pampas grass', 'chrysanthemum', 'maple', 'willow', 'paulownia'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SPECIAL = { 0: 'crane', 4: 'warbler', 8: 'curtain', 12: 'cuckoo', 16: 'bridge', 20: 'butterflies', 24: 'boar', 28: 'moon', 29: 'geese', 32: 'sake cup', 36: 'deer', 40: 'rain man', 41: 'swallow', 44: 'phoenix' };
  const SETS = { five: 'Five brights', four: 'Four brights', rainy: 'Four brights with the rain man', three: 'Three brights', moon: 'Moon viewing', flower: 'Cherry viewing', trio: 'Boar, deer, butterflies', poems: 'Poem ribbons', blues: 'Blue ribbons', animals: 'Animals', ribbons: 'Ribbons', plains: 'Plain cards', month: 'Four of one month', pairs: 'Four pairs' };
  // What they are called in Japan
  const NAMES = { five: 'Gokō', four: 'Shikō', rainy: 'Ameshikō', three: 'Sankō', moon: 'Tsukimi-zake', flower: 'Hanami-zake', trio: 'Inoshikachō', poems: 'Akatan', blues: 'Aotan', animals: 'Tane', ribbons: 'Tanzaku', plains: 'Kasu', month: 'Teshi', pairs: 'Kuttsuki' };
  const japanese = kind => NAMES[kind] ? `<i class="hf-ja" lang="ja-Latn">${NAMES[kind]}</i>` : '';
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
  const trefoil = petals(3, 4.6, 6, 6, GREEN);
  const sprig = L('M0 0Q4-44 46-54', GREEN, 2.6) + [[3, -14, -80], [16, -39, -30]].map(([x, y, a]) => G(x, y, 1, trefoil, a)).join('') +
    [[10, -25], [26, -39], [31, -53], [40, -44], [49, -55]].map(([x, y], i) => O(x, y, 4.4, i % 2 ? PLUM : RED, 5.2)).join('');
  const bud = [[0, 0], [-6, 9], [6, 9], [-7, 19], [7, 19], [0, 13]].map(([x, y]) => O(x, y, 4.4, PLUM, 5.6)).join('');

  // One scene per month, behind whatever else is on the card. v: 0 or 1, for the two plain cards
  const PLANTS = [
    v => L(v ? 'M18 158Q30 110 58 92' : 'M84 158Q74 116 48 96', INK, 8) + G(34, 74, 1.1, tuft) + G(66, 96, 1.15, tuft) + G(v ? 62 : 40, 124, 1.15, tuft) + (v ? G(70, 56, .8, tuft) : ''),
    v => L(v ? 'M10 150Q36 112 32 70Q44 58 78 48' : 'M90 152Q64 118 68 74Q54 58 30 50', INK, 6) + L(v ? 'M33 92L62 86' : 'M67 96L38 98', INK, 4) + G(v ? 32 : 70, 72, 1.1, plum) + G(v ? 76 : 32, 50, 1.05, plum) + G(v ? 64 : 38, 98, 1.15, plum) + G(v ? 24 : 72, 122, .95, plum),
    v => L('M0 60Q50 50 100 74', INK, 5) + [[22, 58], [50, 50], [78, 62], [34, 82], [64, 88]].map(([x, y]) => G(x, y, 1.12, cherry)).join('') + (v ? G(48, 118, 1.12, cherry) + G(80, 122, .9, cherry) + G(18, 124, .8, cherry) : G(20, 112, .9, cherry) + G(84, 114, .95, cherry)),
    v => L('M0 22Q50 34 100 20', INK, 5) + G(24, 38, 1.15, drop(v ? 7 : 9, PINK)) + G(52, 40, 1.15, drop(v ? 10 : 6, PINK)) + G(79, 36, 1.15, drop(8, PINK)) + G(38, 34, .8, leaf, 170) + G(66, 34, .8, leaf, 190),
    v => ['M22 158Q24 100 16 72', 'M38 158Q40 96 46 60', 'M60 158Q60 104 54 82', 'M78 158Q78 96 88 74'].map(d => L(d, GREEN, 7)).join('') + G(v ? 30 : 62, 62, 1.3, iris) + G(v ? 70 : 28, 96, 1.2, iris),
    v => G(26, 126, 1.5, leaf, -50) + G(74, 126, 1.5, leaf, 50) + G(50, 140, 1.4, leaf, 0) + G(v ? 36 : 60, 84, 1.25, peony) + (v ? G(74, 116, .75, peony) + G(76, 58, .8, leaf, 40) : G(24, 62, .8, leaf, -40)),
    v => G(4, 160, 1.2, sprig) + G(96, 160, 1.2, `<g transform="scale(-1 1)">${sprig}</g>`) + G(v ? 26 : 2, 106, 1.05, sprig) + (v ? '' : G(98, 106, 1.05, `<g transform="scale(-1 1)">${sprig}</g>`)),
    v => P('M-4 162V126Q48 74 104 122V162Z', INK) + (v === undefined ? '' : [14, 32, 50, 68, 86].map((x, i) => L(`M${x} ${124 - (i % 2 ? 14 : 4)}Q${x + 2} ${88 - i * 3} ${x + (v ? 12 : -10)} ${70 + (i % 3) * 8}`, GOLD, 2.6)).join('')),
    v => G(26, 140, 1.2, leaf, -30) + G(72, 142, 1.2, leaf, 30) + G(v ? 32 : 66, 74, 1.15, mum) + G(v ? 70 : 34, 108, 1.2, mum) + (v ? G(74, 58, .75, mum) : G(30, 60, .75, mum)),
    v => L(v ? 'M8 40Q50 56 92 120' : 'M92 40Q50 60 10 126', INK, 4) + G(v ? 28 : 72, 52, 1.15, maple, 20) + G(v ? 60 : 40, 80, 1.25, maple, -24) + G(v ? 74 : 24, 122, 1.1, maple, 40) + (v ? G(26, 112, .9, maple, 90) : G(76, 110, .9, maple, -60)),
    () => ['M12 0Q18 60 8 120', 'M32 0Q40 50 30 92', 'M74 0Q66 60 78 104', 'M92 0Q86 70 94 132'].map(d => L(d, GREEN, 3) + L(d, GREEN, 8).replace('stroke-linecap="round"', 'stroke-dasharray="2 9"')).join(''),
    v => G(50, 158, 2.1, leaf, 0) + G(28, 150, 1.75, leaf, -42) + G(72, 150, 1.75, leaf, 42) + G(50, 60, 1.05, bud) + G(24, 72, .9, bud) + G(77, 72, .9, bud) + (v === 1 ? P('M-4 162V146H104V162Z', GOLD) : ''),
  ];
  // ---- creatures and things ----
  // A small bird at rest, facing left, its feet at 0,19
  const perched = (body, wing, belly) => L('M-3 12V19M5 12V19', INK, 2.4) + P('M-20-9Q-17-21-4-19Q8-17 15-4L38 13L33 20L13 13Q2 18-8 12Q-18 6-17-4Z', body) + P('M-16-1Q-10 6 2 6Q6 10 6 14Q-1 16-8 12Q-16 7-16-1Z', belly) +
    P('M-4-8Q12-8 24 10Q8 12 0 4Q-6-2-4-8Z', wing) + P('M-19-13L-30-8L-18-5Z', GOLD) + O(-10, -11, 2.2, PAPER);
  const wing2 = (f, g) => P('M0 0C-6-22-30-22-27-7C-25 4-9 5 0 0ZM0 0C6-22 30-22 27-7C25 4 9 5 0 0Z', f) + P('M0 0C-6 5-22 6-18 16C-12 22-3 11 0 0ZM0 0C6 5 22 6 18 16C12 22 3 11 0 0Z', g) + L('M0-6V10', INK, 3.4);
  const CREATURES = {
    0: () => O(68, 44, 22, RED) + G(16, 160, 1.3, tuft) + G(86, 160, 1.3, tuft) + G(50, 166, 1.5, tuft) + L('M56 108V148M66 108L78 122L66 131', INK, 3) +
      P('M68 82Q92 86 97 118Q87 111 80 120Q76 111 62 109Z', INK) + P('M32 98Q42 78 64 80Q80 84 87 104Q72 104 62 110Q38 114 32 98Z', PAPER, `stroke="${INK}" stroke-width="2.5"`) + L('M52 92Q64 90 74 97M52 100Q61 98 68 102', INK, 2) +
      L('M38 100Q22 88 31 72Q38 60 33 51', INK, 10) + L('M38 101Q28 94 27.5 86', PAPER, 5.4) + O(32, 48, 6.6, PAPER) + P('M25.5 46Q28 40 34 40.500Q39 42 38.5 46.500Q32 43 25.5 46Z', RED) + P('M27 46L10 52L27 52Z', INK) + O(31, 48, 1.4, INK),
    4: () => L('M98 156Q80 112 86 76Q78 50 52 40', INK, 6) + L('M4 134Q44 112 90 122', INK, 5) + G(52, 40, 1.05, plum) + G(84, 64, 1.2, plum) + G(16, 126, 1.05, plum) + G(86, 124, 1.15, plum) + G(50, 93, 1.25, perched(GREEN, INK, GOLD)),
    8: () => P('M0 104Q50 122 100 104V162H0Z', RED) + [10, 34, 58, 82].map(x => P(`M${x} ${x < 50 ? 107 + x / 8 : 113 - (x - 50) / 8}h10V162h-10Z`, PAPER)).join('') + L('M0 104Q50 122 100 104', INK, 5),
    12: () => O(56, 116, 28, GOLD) + G(48, 122, 1.12, P('M4-4Q12-30 36-40Q35-18 18-3Z', INK) + P('M-38 8Q-18 0 0-4Q12-13 22-9L33-4L22 0Q17 10 2 11Q-16 11-36 19L-30 12Z', INK) + P('M-8 0Q-14-26-38-36Q-37-8 8 5Z', INK, `stroke="${PAPER}" stroke-width="2"`) + L('M6 7Q9 5 10 1M13 5Q15 3 15 0', PAPER, 1.8) + O(21, -5, 1.8, PAPER)),
    16: () => [[4, 146], [36, 134], [68, 146]].map(([x, y]) => `<rect x="${x}" y="${y}" width="36" height="9" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>`).join('') + L('M12 155V162M52 143V162M90 155V162', INK, 4),
    20: () => G(32, 42, .8, wing2(GOLD, RED), -16) + G(76, 54, .66, wing2(PLUM, GOLD), 18),
    24: () => L('M9 116Q1 113 4 104', INK, 3) + L('M27 91L24 85M36 86L34 79M45 83L44 76M54 83L55 76', INK, 3.2) +
      P('M8 122Q8 102 24 93Q42 81 62 87Q74 90 80 101L95 113Q98 119 93 123L82 124Q77 131 69 132L68 150H59L56 134H39L37 150H28L24 132Q10 131 8 122Z', INK) + P('M61 95Q58 84 63 78Q73 83 76 94Z', INK, `stroke="${PAPER}" stroke-width="1.8" stroke-linejoin="round"`) + O(80, 108, 2.4, PAPER) + L('M83 122Q90 118 87 110', PAPER, 3.4) + L('M56 128Q48 118 53 106M32 128Q36 120 33 112', PLUM, 2.4),
    28: () => `<rect width="100" height="162" fill="${RED}"/>` + O(50, 62, 33, PAPER) + P('M-4 162V126Q48 74 104 122V162Z', INK),
    29: () => [[34, 38], [62, 56], [32, 74]].map(([x, y]) => P(`M${x} ${y}Q${x - 9} ${y - 15} ${x - 22} ${y - 10}Q${x - 10} ${y - 4} ${x - 2} ${y + 6}Q${x + 10} ${y - 5} ${x + 24} ${y - 10}Q${x + 10} ${y - 15} ${x} ${y}Z`, INK)).join(''),
    32: () => P('M22 112H78Q76 138 56 140V148H66V154H34V148H44V140Q24 138 22 112Z', RED) + O(50, 112, 28, GOLD, 6.5) + P('M43 124h14v9h-14z', GOLD),
    36: () => L('M0 74Q26 68 40 44', INK, 4) + G(18, 68, 1.05, maple, -30) + G(42, 46, 1.05, maple, 20) + G(12, 146, .8, maple, 70) + G(90, 148, .8, maple, -50) +
      L('M44 118L47 148M60 118L58 148', EARTH, 5.5) + L('M73 62Q66 50 70 36M69 50L60 43M79 62Q82 50 92 43M83 53L82 40', INK, 3) + P('M24 101L13 96L20 110Z', PAPER, `stroke="${INK}" stroke-width="2"`) +
      P('M70 64L58 56L62 68L69 72Z', GOLD, `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"`) +
      P('M22 108Q21 96 36 95H52Q63 93 67 78L67 68Q71 60 79 63L93 72Q95 78 88 80L81 81Q81 98 75 108L72 117L75 150H68L63 122Q50 126 41 121L38 150H31L30 120Q22 117 22 108Z', GOLD, `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`) + [[34, 103], [43, 109], [52, 102], [61, 107]].map(([x, y]) => O(x, y, 2.6, PAPER)).join('') + O(79, 70, 1.9, INK) + O(92, 74, 2, INK),
    40: () => P('M-2 151Q24 143 50 151T102 149V164H-2Z', SKY) + L('M57 30V108', INK, 3.4) +
      P('M27 139H45V146H24ZM50 139H67L70 146H50Z', INK) + P('M42 89Q57 87 62 101L73 140H20L28 102Q31 90 42 89Z', PLUM, `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`) + L('M33 91L42 103L51 90', PAPER, 3) +
      P('M36 100Q50 98 60 101L60 109Q52 124 39 122Q31 112 36 100Z', BLUE, `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"`) + O(58, 103, 3.8, PAPER) +
      O(42, 78, 10, PAPER) + `<circle cx="42" cy="78" r="10" fill="none" stroke="${INK}" stroke-width="2"/>` + P('M31 76Q29 62 40 62Q50 63 53 74Q42 71 31 76Z', INK) + L('M38 80V81M46 80V81', INK, 2.4) +
      P('M16 63Q24 33 57 31Q90 33 98 63Q88 57 78 63Q68 57 57 63Q46 57 36 63Q26 57 16 63Z', RED, `stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"`) + L('M57 31Q40 42 36 62M57 31V61M57 31Q74 42 78 62', INK, 2) + L('M57 31V25', INK, 4) +
      P('M72 147Q72 136 82 131Q84 126 89 127Q97 128 98 133Q97 138 92 139L94 147Z', GREEN) + L('M80 147Q76 140 84 139', PAPER, 1.6) + O(89, 131, 1.7, PAPER),
    41: () => G(48, 86, 1.15, P('M-6-4Q-30-24-34-34Q-8-30 8-8Q20-12 26-4L32-2L25 2Q14 12 0 8L-28 26L-20 12L-34 12Z', INK) + P('M22 0Q14 10 4 7Q10-2 22 0Z', RED)),
    44: () => G(50, 164, 1.9, leaf, 0) + G(26, 158, 1.6, leaf, -46) + G(76, 158, 1.6, leaf, 46) + G(86, 92, .85, bud) +
      [['M46 88Q12 90 3 126Q19 138 26 120Q32 104 52 98Z', 14, 121], ['M50 92Q26 106 24 140Q40 152 47 134Q48 116 58 100Z', 35, 135], ['M56 94Q48 114 56 138Q70 146 74 130Q66 112 66 98Z', 63, 131]].map(([d, x, y]) => P(d, GOLD, `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`) + O(x, y, 6.4, RED) + O(x, y, 2.8, PAPER)).join('') +
      L('M79 33Q77 23 69 20M82 32Q84 22 80 13M85 34Q90 26 90 19', RED, 2.8) + O(68, 19, 2.8, RED) + O(80, 12, 2.8, RED) + O(90, 17, 2.8, RED) +
      P('M36 86Q38 68 56 65Q66 61 67 47Q69 33 81 33Q89 35 89 42L99 47L88 51Q86 62 82 74Q77 94 58 99Q40 100 36 86Z', GOLD, `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`) +
      P('M66 82Q50 82 42 64Q33 46 13 42Q13 51 20 56Q10 57 8 62Q13 71 24 73Q17 76 18 81Q32 94 54 92Q64 90 66 82Z', RED, `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`) + L('M20 56Q36 62 46 76M24 73Q36 76 46 82', PAPER, 2) + O(81, 42, 2, INK) + L('M69 56Q74 60 80 58M67 64Q73 68 79 66', RED, 2.2),
  };
  // The words on the poem ribbons are the real ones: akayoroshi, words of praise, on pine and plum, and Miyoshino, a place known for its cherries, on cherry
  const ribbon = (f, words) => G(50, 90, 1, P('M-14-56Q-7-28-13 0T-14 56Q0 52 14 56Q21 28 14 0T14-56Q0-60-14-56Z', f, `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`) +
    [...words].map((ch, i) => `<text x="${[-1, 1, 0, -1, 0][i]}" y="${(i - (words.length - 1) / 2) * 20 + 6}" text-anchor="middle" font-family="'Zen Old Mincho', 'Hiragino Mincho ProN', 'Yu Mincho', serif" font-weight="700" font-size="19" fill="${PAPER}">${ch}</text>`).join(''), 9);
  const lightning = `<rect width="100" height="162" fill="${INK}"/>` + P('M62 14L26 88H48L32 150L80 68H54L74 14Z', GOLD) + L('M0 40Q12 48 8 66M100 96Q86 104 92 128', RED, 7);

  const ALONE = [0, 4, 36, 44]; // these bring their own plants
  function face(c) {
    const m = month(c), k = hana.kind(c), plain = k === 'p' ? c % 4 - (m === 11 ? 1 : 2) : undefined;
    let art;
    if (c === 43) art = lightning;
    else if (c === 28) art = CREATURES[28]();
    else if (k === 'p') art = PLANTS[m](plain);
    else art = (ALONE.includes(c) ? '' : PLANTS[m](k === 'r' ? 1 : 0)) + (k === 'r' ? ribbon(hana.BLUES.includes(c) ? BLUE : RED, hana.POEMS.includes(c) ? (m === 2 ? 'みよしの' : 'あかよろし') : '') : CREATURES[c]());
    return `<svg viewBox="0 0 100 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art}<text x="${m > 8 ? 16 : 12}" y="21" text-anchor="middle" font-family="'Zen Kaku Gothic New', sans-serif" font-weight="700" font-size="22" ${c === 28 || c === 43 ? `fill="${PAPER}"` : `fill="${INK}" stroke="${PAPER}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"`}>${m + 1}</text></svg>`;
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

  // ---- the whole year in one picture, like a folding screen: a panel for each month ----
  // The ground meets at the edges, and the sky goes from snow to blossom to heat to falling leaves
  const SKIES = ['#c3d6de', '#d5dadb', '#dfe8e6', '#e6e6d8', '#dbe6d3', '#d3e3cb', '#e3e4bd', '#f1ddaa', '#f3d3a0', '#efc49a', '#dccbb9', '#ccd3d6'];
  const GROUND = ['#eef0ec', '#dfe5e0', '#b9c9a4', '#a9c199', '#8fb7b3', '#8fb383', '#94b07a', INK, '#c2a765', '#c08d5c', '#a9b0a4', '#dde3e2'];
  const dots = (l, f, r = 1.8) => l.map(([x, y]) => O(x, y, r, f)).join('');
  const YEAR = [
    () => L('M66 104Q70 74 46 50', INK, 7) + L('M63 72Q74 64 78 58', INK, 4) + G(38, 50, 1.05, tuft) + G(76, 60, .9, tuft) + G(38, 78, .95, tuft) + dots([[14, 20], [58, 14], [86, 26], [70, 34], [12, 52], [92, 80]], PAPER),
    () => L('M10 104Q36 84 38 56Q46 34 90 28', INK, 5.5) + L('M39 58L16 40M58 38L66 60', INK, 3.4) + [[16, 40, 1], [42, 50, 1.05], [62, 33, .95], [88, 28, 1.05], [68, 62, 1]].map(([x, y, k]) => G(x, y, k, plum)).join(''),
    () => L('M0 26Q46 14 100 40', INK, 5) + L('M44 22Q52 40 50 54', INK, 3) + [[15, 28], [42, 24], [70, 30], [52, 56], [90, 50]].map(([x, y]) => G(x, y, 1.05, cherry)).join('') + dots([[74, 66], [22, 62], [36, 78], [84, 80]], PINK, 2.6),
    () => L('M0 12Q50 24 100 10', INK, 5) + G(22, 25, 1.1, drop(7, PINK)) + G(51, 28, 1.1, drop(6, PINK)) + G(80, 24, 1.1, drop(7, PINK)) + G(37, 22, .7, leaf, 165) + G(66, 22, .7, leaf, 195),
    () => ['M24 100Q26 66 16 44', 'M40 100Q41 70 36 46', 'M62 100Q61 74 66 58', 'M76 100Q78 66 90 46'].map(d => L(d, GREEN, 5)).join('') + G(36, 36, 1.15, iris) + G(67, 54, 1.05, iris) + L('M8 88.5H28M68 88.5H92', PAPER, 2.4),
    () => G(28, 84, 1.25, leaf, -58) + G(72, 84, 1.25, leaf, 58) + G(50, 94, 1.1, leaf, 0) + G(50, 48, 1.35, peony),
    () => G(8, 96, 1.2, sprig) + G(92, 96, 1.2, `<g transform="scale(-1 1)">${sprig}</g>`),
    () => O(66, 34, 17, PAPER) + P('M0 86Q50 46 100 86V104H0Z', INK) + [16, 32, 50, 68, 84].map((x, i) => L(`M${x} ${[80, 70, 66, 70, 80][i]}Q${x + 1} ${[58, 46, 42, 48, 58][i]} ${x - 10} ${[42, 28, 24, 32, 42][i]}`, GOLD, 2.8)).join(''),
    () => G(30, 88, 1, leaf, -34) + G(70, 88, 1, leaf, 34) + L('M50 100V60', GREEN, 4) + G(34, 36, 1.05, mum) + G(68, 56, 1.15, mum),
    () => L('M100 14Q62 26 22 62', INK, 4) + G(74, 32, 1, maple, 16) + G(42, 44, 1.1, maple, -22) + G(20, 70, .85, maple, 30) + G(72, 74, .9, maple, 74),
    () => ['M10 0Q17 44 8 78', 'M29 0Q36 34 29 58', 'M50 0Q45 48 52 84', 'M71 0Q64 34 72 62', 'M90 0Q84 46 93 76'].map(d => L(d, GREEN, 2.6) + L(d, GREEN, 7).replace('stroke-linecap="round"', 'stroke-dasharray="2 8"')).join(''),
    () => G(50, 98, 1.35, leaf, 0) + G(38, 96, 1.2, leaf, -48) + G(62, 96, 1.2, leaf, 48) + G(50, 16, .95, bud) + G(23, 30, .85, bud) + G(77, 30, .85, bud),
  ];
  const year = picked => `<div class="hf-year" role="group" aria-label="The twelve flowers">${YEAR.map((art, m) => `<button type="button" data-month="${m}" aria-pressed="${m === picked}"><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="100" fill="${SKIES[m]}"/>${P('M0 88Q25 83 50 88T100 88V100H0Z', GROUND[m])}${art()}</svg><b>${FLOWERS[m][0].toUpperCase() + FLOWERS[m].slice(1)}</b><span><i>${m + 1}</i> ${MONTHS[m]}</span></button>`).join('')}</div>`;

  return { card, name, month, year, FLOWERS, MONTHS, SETS, NAMES, japanese, KIND };
})();
