// seasons.js — the scenery: the strip above each table, and what the time of year does to it and to
// the start screen: snow, blossom, high summer, turning leaves.
// Pieces for a drawing, as SVG text. The season comes from lake.season(). Load after lake.js.

const seasons = (() => {
  const now = lake.season();
  lake.snowy = now === 'winter';
  lake.sides = true;
  const p = (d, c, more = '') => `<path d="${d}" style="fill:var(--${c})"${more}/>`;
  const line = (d, c, w) => `<path d="${d}" fill="none" style="stroke:var(--${c})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const at = (x, y, k, inner, turn = 0) => `<g transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ''} scale(${k})">${inner}</g>`;
  const by = o => o[now] || '';
  const scatter = (i, n) => (i * .618034 + n * .37 + .11) % 1;

  // Land far away takes a little of the season's colour
  const TINT = { winter: ['snow', .66], spring: ['fresh', .3], autumn: ['gold', .28] };
  const far = d => p(d, 'far') + (TINT[now] ? p(d, TINT[now][0], ` fill-opacity="${TINT[now][1]}"`) : '');

  const PINE = 'M0-100L15-66H9L22-34H13L28 0H-28L-13-34H-22L-9-66H-15Z';
  const pine = (x, y, h, c = 'near') => at(x, y, h / 100, p(PINE, c) + (lake.snowy ? p('M0-102L12-74Q6-78 3-70Q-2-78-6-71Q-9-76-12-74ZM-7-62Q2-54 10-62L19-41Q13-44 9-37Q3-45-2-38Q-8-45-18-41ZM-11-30Q0-20 13-30L25-6Q17-10 11-3Q4-12-3-4Q-10-12-24-6Z', 'snow') : ''));
  // a round tree: a crown in c, with the side towards the light in lit
  const tree = (x, y, h, c, lit) => at(x, y, h / 100, line('M0 0V-52M0-30L16-50', 'near', 7) + `<g style="fill:var(--${c})"><circle cx="-22" cy="-52" r="24"/><circle cx="24" cy="-50" r="25"/><circle cy="-72" r="29"/><path d="M-24-30H26V-60H-24Z"/></g><g style="fill:var(--${lit})"><circle cx="-24" cy="-60" r="14"/><circle cx="-5" cy="-77" r="19"/><circle cx="14" cy="-66" r="12"/></g>`);
  // the trees that turn with the year; which picks one of the season's colours
  const grown = (x, y, h, which = 0) => lake.snowy ? pine(x, y, h * 1.1) : tree(x, y, h, ...by({ spring: [['bloom', 'petal'], ['fresh', 'bloom']], summer: [['fresh', 'lush'], ['fresh', 'lush']], autumn: [['rust', 'gold'], ['gold', 'pale']] })[which % 2]);

  const cloud = (x, y, k, o = .7, c = 'snow') => at(x, y, k, p('M-52 0Q-54-11-40-13Q-36-27-18-25Q-6-40 14-31Q28-36 34-20Q52-21 54 0Z', c, ` opacity="${o}"`));
  const gulls = l => l.map(([x, y, k]) => at(x, y, k, line('M-12-4Q-6-9 0 0Q6-9 12-4', 'bird', 2.6))).join('');
  const geese = (x, y, k) => at(x, y, k, gulls([[0, 0, .8], [-19, 9, .75], [-38, 19, .7], [-57, 30, .65], [21, 11, .75], [43, 23, .7]]));
  const five = (r, a, b, c) => [0, 72, 144, 216, 288].map(t => `<ellipse cy="${-r}" rx="${a}" ry="${b}" transform="rotate(${t})" style="fill:var(--${c})"/>`).join('');
  const flower = (x, y, k, c = 'snow') => at(x, y, k, `${five(9, 6, 8.5, c)}<circle r="3.4" style="fill:var(--sun)"/>`);
  const maple = (x, y, k, turn, c) => at(x, y, k, p('M0-17L4-8L10-11L9-4L17-5L12 2L14 7L5 6L1 7V15H-1V7L-5 6L-14 7L-12 2L-17-5L-9-4L-10-11L-4-8Z', c), turn);
  // small flowers in the grass
  const dots = (l, ...c) => l.map(([x, y, r = 2.2], i) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--${c[i % c.length]})"/>`).join('');

  // What is in the air above the water: snow in front of everything, petals and leaves only against the
  // sky, where they are not taken for marks on a house (AIR in home.js). It repeats every STEP, so that when a
  // panel comes alive it can fall by just that much and lie as it was (hm-air in home.css)
  const STEP = 168;
  const one = {
    winter: (i, n) => `<circle r="${[2.9, 1.5, 2.1, 1.2, 2.5, 1.7, 1.3][(i + n) % 7]}" style="fill:var(--snow)"/>`,
    spring: (i, n) => `<ellipse rx="2.7" ry="4.1" transform="rotate(${(i * 67 + n * 31) % 180})" style="fill:var(--petal)"/>`,
    autumn: (i, n) => `<path d="M0-6Q5 0 0 6Q-5 0 0-6Z" transform="rotate(${(i * 71 + n * 43) % 180})" style="fill:var(--${(i + n) % 2 ? 'gold' : 'rust'})"/>`,
  }[now];
  const count = { winter: 10, spring: 4, autumn: 4 }[now];
  const air = (id, n) => {
    if (now === 'summer') return `<g class="lk-night"><g class="hm-flies" style="fill:var(--lamp)">${Array.from({ length: 9 }, (_, i) => `<circle cx="${(scatter(i, n) * 310 + 5).toFixed(1)}" cy="${(318 + (i * .754878 + n * .3) % 1 * 56).toFixed(1)}" r="${[2, 1.5, 1.8][i % 3]}"/>`).join('')}</g></g>`;
    return `<clipPath id="air-${id}"><rect x="-200" y="-900" width="720" height="1279"/></clipPath><g clip-path="url(#air-${id})"><g class="hm-air">${Array.from({ length: 5 }, (_, k) => Array.from({ length: count }, (_, i) =>
      `<g transform="translate(${(scatter(i, n) * 324 - 2).toFixed(1)} ${(-320 + k * STEP + (i + .5 * ((i * 7 + n * 3) % 5) / 5) / count * STEP).toFixed(1)})">${one(i, n)}</g>`).join('')).join('')}</g></g>`;
  };

  // The water: thin ice from the shore, what has fallen on it, and lilies where the water is still.
  // Drawn first, so the pieces lie over it. They keep clear of
  // them all, beside the shore and below the board, in a different place in each panel (n)
  const afloat = n => [[12, 397], [306, 395], [[196, 520], [150, 522], [262, 526], [128, 521], [186, 523], [140, 520], [206, 522]][n], [[62, 526], [292, 517], [72, 522], [262, 518], [52, 519], [276, 524], [84, 518]][n]];
  const drifting = (x, y, i, c) => at(x, y, 1, line('M-13 4H9', 'p2', 1.6) + `<ellipse rx="4.6" ry="2.2" transform="rotate(${i % 2 ? 14 : -12})" style="fill:var(--${c})"/>` + (i % 3 ? '' : `<ellipse cx="11" cy="-3" rx="3.6" ry="1.8" style="fill:var(--${c})"/>`));
  const floe = (x, y, k) => at(x, y, k, p('M-24 1Q-22-4-10-5T10-6T25 0T8 7T-12 6T-24 1Z', 'shade') + p('M-24-1Q-22-6-10-7T10-8T25-2T8 4T-12 3T-24-1Z', 'snow'));
  const lily = (x, y, i) => at(x, y, 1, p('M0 0L13-3A14 5.5 0 1 0 14 1Z', 'fresh') + (i % 2 ? '' : p('M-6 0Q-9-6-3-6Q0-12 3-6Q9-6 6 0Z', 'petal')));
  const strewn = (n, one) => { const l = afloat(n).map(([x, y], i) => one(x, y, i)); return `${l.slice(0, 2).join('')}<g class="hm-low">${l.slice(2).join('')}</g>`; }; // on a phone there is no room for the lower ones
  const water = (n, still) => (by({
    winter: () => p('M-200 380H520V387L330 388L304 394L262 389L236 396L190 388L150 393L112 388L70 396L38 390L0 395L-200 388Z', 'snow', ' opacity=".5"') + strewn(n, (x, y, i) => floe(x, y, [.55, .6, .6, .45][i])),
    spring: () => strewn(n, (x, y, i) => drifting(x, y, i, i % 2 ? 'petal' : 'bloom')),
    summer: () => still ? strewn(n, (x, y, i) => lily(x, y, i)) : strewn(n, (x, y, i) => at(x, y, 1, line('M-15 0H11M-5 5H17', 'p2', 1.8))),
    autumn: () => strewn(n, (x, y, i) => drifting(x, y, i, ['gold', 'rust', 'pale'][i % 3])),
  }) || (() => ''))();

  const fir = (x, y, h) => pine(x, y, h * 1.12, by({ spring: 'lush', summer: 'lush', autumn: 'gold' }) || 'near');
  // the ground close by, and dip, where it falls away from the light
  const [GROUND, DIP] = by({ winter: ['snow', 'shade'], spring: ['fresh', 'near'], summer: ['fresh', 'near'], autumn: ['straw', 'near'] });
  const ground = (d, dip = '') => p(d, GROUND) + p(dip, DIP);

  // ---- the strip of scenery above a table: lake.scene(place), an SVG that fills its box, cropped from the bottom up ----
  // Low boxes show only y 100 and down, so that is where the season is. Calmer than the start screen: nothing falls
  const lean = (x, y, drawn, i) => `<g transform="translate(${x} ${y})"><g class="lk-lean" style="animation-delay:${i % 3 * .12}s"><g transform="translate(${-x} ${-y})">${drawn}</g></g></g>`; // bends from (x, y)
  const sun = (x, r, y) => `<circle class="lk-sun" cx="${x}" r="${r}" style="fill:var(--sun);cy:${y}"/>`;
  const low = y => `calc(var(--sun-y) * .35 + ${y}px)`;
  const flat = p('M0 146H1020V170H0Z', 'water');
  // what floats on the water of a strip; each place says where
  const strewnAt = l => l.map(([x, y, k = 1], i) => by({ winter: floe(x, y, k * .62), spring: drifting(x, y, i, i % 2 ? 'petal' : 'bloom'), summer: at(x, y, 1, line('M-17 0H11M-5 5H19', 'p2', 1.6)), autumn: drifting(x, y, i, ['gold', 'rust', 'pale'][i % 3]) })).join('');
  const woods = l => l.map(([x, y, h, i = 0], n) => lean(x, y, i === 'fir' ? fir(x, y, h) : grown(x, y, h, i), n)).join('');
  // in winter a steep round peak is white at the top, as far down as deep
  const capped = (base, x, w, h) => {
    if (!lake.snowy) return '';
    const id = `lk-cap-${++lake.drawn}`, top = base - h, low = top + h * .42, k = w / 5;
    return `<clipPath id="${id}">${lake.river.peak(base, x, w, h, 'near')}</clipPath><g clip-path="url(#${id})">${p(`M${x - w} ${top - 2}H${x + w}V${low}Q${x + 3 * k} ${low + h * .16} ${x + 2 * k} ${low - h * .04}T${x + k * .6} ${low}T${x - k * .8} ${low - h * .02}T${x - 2.2 * k} ${low + h * .02}T${x - w} ${low}Z`, 'snow')}${p(`M${x + w * .04} ${top}Q${x + w * .16} ${top + h * .3} ${x + w * .12} ${low + h * .1}L${x + w} ${low}V${top}Z`, 'shade')}</g>`;
  };

  // cribbage's lighthouse, its foot at (x, y)
  const tower = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k}) translate(-278 -116)">${p('M258 116L265 48H291L298 116Z', 'snow')}${p('M281 48H291L298 116H284Z', 'shade')}${p('M262 78H294L296 98H260Z', 'near')}${p('M260 48V40H296V48ZM267 40V24H289V40ZM263 24L278 11L293 24Z', 'near')}${lake.snow('M278 9L291 21Q284 26 278 21Q272 27 264 22ZM257 41Q260 35 268 37T288 36T299 41Z')}
        <rect class="lk-lamp" x="271" y="27" width="14" height="12" style="fill:var(--lamp)"/></g>`;
  const PLACES = {
    // backgammon: the peak
    lake: () => {
      const CAP = by({ winter: 'M74 96L110 110L99 111L88 123L76 110L62 121L50 112ZM278 14L378 92L420 78L476 117L462 114L448 130L432 106L416 128L400 104L384 132L364 100L346 124L326 96L306 138L290 100L268 134L250 96L230 122L214 92L196 112L184 88L176 90Z', spring: 'M278 14L352 72L338 70L326 96L306 72L288 112L270 72L250 98L238 70L206 68Z' }) || 'M278 14L342 64L323 62L304 82L280 58L255 78L240 62L217 60Z';
      const SIDE = by({ winter: 'M278 14L378 92L420 78L476 117L462 114L448 130L432 106L416 128L400 104L384 132L364 100L346 124L326 96L311 128L298 92L306 66L288 44Z', spring: 'M278 14L352 72L338 70L326 96L306 72L296 93L283 58L292 40Z' }) || 'M278 14L342 64L323 62L304 82L284 62L292 42Z';
      return `${sun(744, 34, 'var(--sun-y)')}${by({ summer: cloud(520, 46, .9) + cloud(938, 62, .8, .5), autumn: geese(560, 48, .8) })}
        ${far('M0 132L96 104L180 126L318 84L446 128L574 100L690 134L840 96L935 122L1020 104V170H0Z')}
        ${p('M-40 170L74 96L136 120L278 14L378 92L420 78L552 170Z', 'near')}${p(CAP, 'snow')}${p(SIDE, 'shade')}
        ${p('M-10 170V160Q90 146 230 158T470 157L580 170Z', GROUND)}${woods([[26, 163, 34, 'fir'], [48, 162, 25, 'fir'], [92, 161, 28], [182, 163, 24, 1], [306, 166, 26], [330, 166, 19, 1], [424, 164, 30, 'fir'], [446, 164, 22, 'fir'], [486, 165, 22]])}
        ${ground('M640 170Q800 128 1020 142V170Z', 'M752 170Q880 148 1020 160V170Z')}${woods([[790, 151, 24], [862, 145, 30, 'fir'], [884, 144, 42, 'fir'], [908, 144, 34, 'fir'], [936, 144, 48, 'fir'], [962, 145, 36, 'fir'], [1000, 146, 27, 1]])}${lake.birds(600, 92)}`;
    },
    // mahjong: junks in a wide bay
    harbour: () => `${sun(254, 26, low(72))}${by({ summer: cloud(440, 62, .9) + cloud(930, 54, .8, .5), autumn: geese(420, 58, .8), spring: gulls([[620, 74, .8], [642, 62, .6]]) })}
        ${far('M0 128Q130 88 280 116T560 98T800 118T1020 92V150H0Z')}${p('M0 140H1020V170H0Z', 'water')}${lake.glint(254, 147)}${strewnAt([[330, 160], [462, 152, .8], [644, 162], [980, 158]])}
        <g class="lk-tall">${lake.sail(742, 150, .8)}</g>${lake.sail(876, 144, .5)}${lake.sail(560, 142, .36)}
        ${woods([[26, 122, 36], [58, 122, 25, 1], [84, 126, 30, 'fir']])}${ground('M0 170V126Q60 112 118 134T230 170Z', 'M0 170V150Q58 136 108 150T178 170Z')}${woods([[132, 143, 24]])}`,
    // cribbage: a lighthouse on its headland
    pier: id => `${sun(640, 22, low(94))}${by({ summer: cloud(520, 58, .8) + cloud(900, 48, .9, .5) + gulls([[352, 112, .55], [368, 105, .45]]), autumn: geese(480, 102, .55), spring: gulls([[346, 110, .6], [364, 103, .5], [330, 102, .45]]) })}
        ${far('M0 122Q160 140 330 126T700 132T1020 112V150H0Z')}${flat}${lake.glint(640, 153)}${strewnAt([[52, 160], [548, 158, .8], [752, 162], [968, 157]])}
        ${ground('M110 170Q190 134 290 134T470 170Z', 'M164 170Q226 150 300 150T432 170Z')}${lake.snowy ? p('M96 170Q118 160 140 164T190 162T250 165Q310 158 360 163Q420 162 486 170Z', 'near') + p('M264 135H292V140H264Z', 'near') : ''}${woods([[176, 153, 24], [198, 147, 18, 1], [392, 153, 22]])}
        ${dots(by({ spring: [[222, 143], [236, 146, 1.7], [320, 142], [338, 146, 1.7], [354, 147]], summer: [[222, 143, 1.8], [238, 146, 1.5], [322, 142, 1.8], [344, 147, 1.5]] }) || [], ...(by({ spring: ['bloom', 'petal'], summer: ['snow', 'pale'] }) || ['snow']))}
        <linearGradient id="${id}-beam" gradientUnits="userSpaceOnUse" x1="40" x2="516"><stop stop-opacity="0" style="stop-color:var(--lamp)"/><stop offset=".5" style="stop-color:var(--lamp)"/><stop offset="1" stop-opacity="0" style="stop-color:var(--lamp)"/></linearGradient><path class="lk-beam" d="M278 100L40 76V124ZM278 100L516 76V124Z" fill="url(#${id}-beam)"/>${tower(278, 138, .46)}${lake.sail(860, 150, .5)}`,
    // hanafuda: the hill, with the tree of the season at its edge as on the cards
    hill: () => {
      const twig = line('M1030 92Q972 98 926 122', 'near', 7) + line('M984 100Q956 94 934 98', 'near', 4), falls = by({ winter: 'bloom', spring: 'petal', summer: 'iris', autumn: 'gold' });
      const hang = (x, y, n) => Array.from({ length: n }, (_, k) => Array.from({ length: k < n / 3 ? 3 : k < n * .7 ? 2 : 1 }, (_, i) => `<circle cx="${x + (i - (k < n / 3 ? 1 : k < n * .7 ? .5 : 0)) * 5 + (k % 2 ? 1 : -1)}" cy="${y + k * 5}" r="3.4" style="fill:var(--iris)"${(k + i) % 3 ? '' : ' opacity=".6"'}/>`).join('')).join('');
      const branch = by({
        winter: twig + line('M1026 88Q980 93 950 106', 'snow', 3) + [[926, 122, .85], [950, 109, .75], [934, 97, .8], [978, 98, .85], [1004, 95, .75]].map(f => flower(...f, 'bloom')).join(''),
        spring: twig + [[926, 122, .95, 'bloom'], [948, 110, .85, 'petal'], [934, 96, .9, 'bloom'], [966, 98, .95, 'petal'], [986, 104, .95, 'bloom'], [1006, 94, .95, 'petal'], [912, 108, .7, 'petal'], [966, 116, .7, 'bloom']].map(f => flower(...f)).join(''),
        summer: line('M1030 90Q980 92 920 98', 'near', 6) + hang(934, 104, 7) + hang(960, 102, 9) + hang(988, 100, 8) + hang(1010, 99, 6) + [[922, 96, -70], [946, 93, 60], [974, 91, -62], [998, 89, 64]].map(([x, y, t]) => at(x, y, .8, p('M0-13Q8 0 0 13Q-8 0 0-13Z', 'fresh'), t)).join(''),
        autumn: twig + [[926, 122, .85, 10, 'rust'], [950, 110, .75, -30, 'gold'], [932, 97, .85, -14, 'gold'], [964, 97, .7, 24, 'rust'], [986, 102, .9, 8, 'rust'], [1008, 94, .8, -20, 'gold']].map(l => maple(...l)).join('') });
      const grass = [[96, 60, -14], [116, 76, 4], [138, 62, 16], [806, 44, -10], [824, 56, 6]].map(([x, h, l], i) => lean(x, 170, line(`M${x} 170Q${x + l * .2} ${170 - h * .6} ${x + l} ${170 - h}`, lake.snowy ? 'near' : 'snow', lake.snowy ? 2 : 2.5) + line(`M${x + l} ${170 - h}q${l > 0 ? 8 : -8} 3 ${l > 0 ? 12 : -12} 13`, lake.snowy ? 'near' : 'snow', lake.snowy ? 3 : 4.5), i)).join('');
      return `${sun(510, 24, low(90))}${by({ summer: cloud(300, 64, .8) + cloud(690, 54, .9, .5), autumn: geese(650, 98, .55) })}${far('M0 128Q180 96 380 118T760 104T1020 120V170H0Z')}
        ${now === 'autumn' ? p('M-20 170Q200 84 420 122T820 118T1040 170Z', 'near') : ground('M-20 170Q200 84 420 122T820 118T1040 170Z', 'M40 170Q220 116 420 142T800 142Q930 128 1040 152V170Z')}${lake.snowy || now === 'autumn' ? grass + woods([[330, 117, 28], [356, 119, 20, 1], [700, 129, 20, 1], [726, 131, 28]]) : woods([[176, 124, 32], [206, 119, 24, 1], [330, 116, 28], [716, 132, 26, 1], [752, 128, 34]])}
        ${dots(by({ spring: [[262, 124], [282, 121, 1.8], [560, 138], [584, 140, 1.8], [610, 139]], summer: [[262, 124], [284, 121, 1.8], [404, 128, 1.8], [560, 138], [588, 140, 1.8], [622, 139]] }) || [], 'snow', 'pale')}<g>${branch}</g>
        ${[[330, 84], [390, 98], [585, 82]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><ellipse class="lk-petal" rx="4" ry="6" style="fill:var(--${falls});animation-delay:${i * .3}s"/></g>`).join('')}`;
    },
    // go: steep round peaks, and an island to play on
    isles: () => `${sun(548, 22, low(88))}${by({ autumn: geese(640, 104, .55), summer: cloud(400, 66, .7, .5) })}
        ${[[60, 74, 42], [196, 60, 58], [452, 84, 30], [676, 62, 46], [892, 84, 62], [1000, 70, 42]].map(([x, w, h]) => far(`M${x - w} 150C${x - w * .56} ${150 - h * .12} ${x - w * .66} ${150 - h} ${x - w * .06} ${150 - h}S${x + w * .5} ${150 - h * .16} ${x + w} 150Z`)).join('')}${flat}${lake.glint(548, 153)}
        ${[[56, 50, 32], [116, 40, 52], [764, 46, 40], [824, 52, 60], [886, 38, 30]].map(a => lake.river.peak(150, ...a, 'near') + capped(150, ...a)).join('')}
        ${lake.snowy ? '' : cloud(92, 140, .62, 1, 'shade') + cloud(846, 138, .7, 1, 'shade')}${strewnAt([[190, 162, .8], [492, 160], [640, 158, .8], [960, 162]])}
        ${ground('M212 152Q240 136 300 136H372Q424 138 446 152Z', 'M250 152Q290 144 344 146T424 152Z')}${woods([[250, 145, 28], [410, 145, 24, 1]])}${lake.river.pavilion(310, 137, .86)}${lake.river.pine(368, 139, .74)}${lake.birds(600, 90)}`,
    // durak: birches, and a wooden house
    birch: () => {
      const leaf = by({ spring: 'fresh', autumn: ['gold', 'pale', 'gold', 'rust'] }) || 'near';
      const stalks = [[238, 153, 17], [250, 154, 13], [334, 157, 17], [348, 158, 13]].map(([x, y, h]) => line(`M${x} ${y}V${y - h}`, 'lush', 1.6) + `<circle cx="${x}" cy="${y - h}" r="4.2" style="fill:var(--gold)"/><circle cx="${x}" cy="${y - h}" r="1.8" style="fill:var(--near)"/>`).join('');
      return `${sun(604, 24, low(84))}${by({ summer: cloud(470, 60, .8, .6), autumn: geese(480, 100, .55), spring: gulls([[410, 104, .55], [426, 97, .45]]) })}${far('M0 124Q140 100 300 118T620 112T860 122T1020 104V150H0Z')}${flat}${lake.glint(604, 153)}${strewnAt([[452, 160], [540, 164, .8], [668, 158]])}
        ${ground('M-20 170V150Q90 136 220 142Q330 146 372 162L384 170Z', 'M-20 170V164Q100 152 210 158T350 170Z')}${ground('M690 170Q770 144 880 142T1040 134V170Z', 'M768 170Q850 156 930 157T1040 152V170Z')}
        ${[0, 1, 2].map(i => `<g transform="translate(308 86)"><circle class="lk-smoke" r="5" style="fill:var(--snow);animation-delay:${i * .45}s"/></g>`).join('')}${lake.grove.house(292, 148, .74)}${by({ winter: p('M256 155Q262 147 274 149T296 149T316 150T330 157Z', 'snow'), summer: stalks, spring: dots([[186, 150], [204, 153, 1.7], [236, 154], [342, 160], [770, 158], [800, 152, 1.7]], 'petal', 'snow'), autumn: dots([[176, 150, 2.4], [198, 154, 2], [226, 151, 2.4], [240, 157, 2], [344, 160, 2.2], [784, 156, 2.4], [812, 151, 2]], 'gold', 'pale') })}
        ${woods([[196, 144, 24], [768, 151, 26], [792, 148, 19, 1]])}
        ${[[52, 164, 176, 12, 12], [92, 162, 168, -8, 9], [142, 160, 170, 16, 11], [842, 158, 170, -14, 10], [900, 162, 178, 10, 13], [948, 158, 166, -6, 9]].map(a => lake.grove.birch(...a)).join('')}
        ${[[64, 6, 58, 40, 9, 11], [150, 2, 62, 46, 9, 11], [82, 14, -56, 34, 8, 10], [836, 2, -66, 46, 9, 11], [904, 8, -50, 40, 8, 10], [944, 4, 60, 40, 9, 11]].map((a, i) => lean(a[0], a[1], lake.grove.leaves(...a, leaf), i)).join('')}${lake.birds(430, 108)}`;
    },
    // chess: the castle on its rock
    keep: () => `${sun(560, 22, low(88))}${by({ summer: cloud(230, 70, .8) + cloud(690, 56, .9, .5), autumn: geese(460, 108, .55), spring: gulls([[256, 118, .55], [272, 111, .45]]) })}
        ${far('M0 126L110 104L200 128L300 112L400 136L520 128L640 138L760 104L860 126L950 100L1020 116V150H0Z')}${flat}${lake.glint(560, 153)}${strewnAt([[198, 162, .8], [486, 162], [634, 160, .8]])}
        ${ground('M0 158V136L62 126L128 146L166 158Z', 'M0 158V148L60 140L106 152L120 158Z')}${woods([[14, 137, 24, 'fir'], [40, 133, 28], [84, 136, 24, 1], [112, 145, 20, 'fir']])}
        ${ground('M700 158L764 142L830 137L904 120L1020 108V158Z', 'M776 158L840 149L910 138L1020 128V158Z')}${lake.castle(330, 145, .31)}${p('M236 158L262 148L288 145L306 140L328 143L350 139L366 144L398 147L432 158Z', 'near')}
        ${lake.snow('M236 158L262 148L288 145L303 141L298 147L286 149L278 154L264 153L254 158ZM350 139L366 144L398 147L432 158H412L396 153L382 154L370 148L356 146Z')}${woods([[250, 158, 18], [272, 158, 14, 1], [392, 158, 15, 'fir'], [412, 158, 19]])}${lake.birds(372, 92)}
        ${woods([[776, 143, 26], [800, 141, 20, 1], [846, 137, 24, 'fir'], [864, 133, 34, 'fir'], [882, 129, 27, 'fir'], [930, 121, 30], [962, 118, 24, 1]])}`,
  };
  // no page here: a boat with nobody in it, drifting in the mist
  PLACES.mist = () => {
    const thin = (d, c, o) => p(d, c, ` fill-opacity="${o}"`), band = (x, y, w, h, o) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" style="fill:var(--snow)" fill-opacity="${o}"/>`;
    return `${sun(664, 24, low(76))}${thin('M0 118L110 96L200 112L330 84L450 116L560 100L700 122L840 90L960 112L1020 100V140H0Z', 'far', .45)}${band(-40, 104, 420, 13, .3)}${band(560, 98, 380, 11, .3)}
      ${far('M0 138V122Q80 108 180 120T360 138ZM700 138Q800 116 900 118T1020 108V138Z')}${woods([[262, 126, 20, 'fir'], [282, 129, 15, 'fir'], [782, 128, 18, 'fir'], [800, 125, 24, 'fir'], [820, 124, 17, 'fir']])}${band(180, 122, 260, 10, .55)}${band(690, 121, 300, 10, .5)}
      ${p('M0 134H1020V170H0Z', 'water')}${band(330, 130, 420, 7, .4)}${lake.glint(664, 144)}${strewnAt([[372, 160, .8], [614, 162], [172, 158], [872, 160, .8]])}
      ${line('M392 163H432M560 158H590M470 166H540', 'p2', 1.800)}<g class="lk-boat">${line('M546 143V108Q546 101 536 102V107', 'near', 2.600)}<path d="M531 107H541Q546 112 546 116T541 125H531Q526 120 526 116T531 107Z" style="fill:var(--lamp)"/>${line('M531 107H541M531 125H541', 'near', 2.200)}
      ${p('M441 139Q500 150 561 136L557 143Q500 152 446 145Z', 'rust')}${line('M470 145H482M512 145H526', 'pale', 3)}${line('M462 134L506 151', 'straw', 3)}${p('M438 138Q500 153 564 134Q558 156 540 160H462Q444 156 438 138Z', 'near')}${line('M446 146Q500 158 556 143', 'straw', 2)}${line('M506 151L524 163', 'straw', 3)}${p('M519 159L526 157L538 168L531 172Z', 'straw')}${lake.snow('M438 138Q500 153 564 134Q562 139 558 141Q540 140 528 146T496 148T462 145Q444 145 438 138Z')}</g>
      ${ground('M0 170V148Q70 140 150 154L190 170Z', 'M0 170V160Q60 152 120 164L134 170Z')}${ground('M1020 170V144Q940 142 860 170Z', 'M1020 170V158Q970 154 920 170Z')}${woods([[46, 148, 34, 'fir'], [78, 148, 24], [986, 148, 34], [958, 151, 22, 1]])}${band(-60, 146, 210, 7, .3)}`;
  };
  // The same places for a strip too low for them (.lk-low in lake.css): everything small enough to be
  // whole. What matters stands between x 200 and 820; on a wide strip more of the shore comes into view
  const LOW = {
    lake: () => `${p('M330 74L392 60L418 64L486 44L536 60L560 56L632 74Z', 'near')}${p('M486 44L512 52L506 53L501 59L494 53L486 61L479 53L470 56L464 51Z', 'snow')}${p('M486 44L512 52L506 53L501 59L494 53L491 56L487 51Z', 'shade')}
      ${ground('M250 76Q340 67 460 71T660 76Z')}${woods([[292, 74, 12, 'fir'], [306, 73, 16, 'fir'], [322, 73, 11], [600, 74, 14, 'fir'], [618, 74, 10]])}`,
    harbour: () => `${lake.sail(486, 75, .28)}${lake.sail(572, 73, .17)}${lake.sail(694, 75, .21)}${ground('M190 76Q250 63 316 68T400 76Z', 'M210 76Q270 70 330 72T384 76Z')}${woods([[256, 69, 14], [272, 69, 10, 1], [292, 70, 13, 'fir']])}`,
    pier: () => `${ground('M330 76Q420 63 490 65T640 76Z', 'M380 76Q440 70 500 71T600 76Z')}${tower(462, 66, .21)}${woods([[412, 70, 11], [424, 69, 8, 1], [540, 71, 11]])}${lake.sail(720, 74, .19)}${lake.sail(262, 73, .13)}`,
    hill: () => `${ground('M250 76Q400 50 540 60T820 76Z', 'M330 76Q450 62 560 68T740 76Z')}${woods([[388, 62, 14], [404, 60, 11, 1], [596, 64, 12, 1], [612, 65, 15]])}${[[458, -5], [464, 2], [472, 6]].map(([x, l]) => line(`M${x} 61Q${x + l * .2} 55 ${x + l} 50q${l > 0 ? 3 : -3} 1 ${l > 0 ? 4 : -4} 4`, lake.snowy ? 'near' : 'snow', 1.2)).join('')}`,
    isles: () => `${[[300, 20, 17], [326, 20, 25], [650, 20, 20], [680, 22, 27], [708, 16, 15]].map(a => lake.river.peak(72, ...a, 'near') + capped(72, ...a)).join('')}${ground('M410 76Q440 67 490 67T590 76Z', 'M436 76Q480 70 520 71T570 76Z')}${lake.river.pavilion(486, 68, .4)}${lake.river.pine(516, 69, .32)}${woods([[452, 71, 11]])}`,
    birch: () => `${ground('M230 76Q330 65 470 67T640 76Z', 'M260 76Q380 71 480 72T610 76Z')}${lake.grove.house(488, 70, .29)}${woods([[438, 70, 12], [536, 71, 13], [548, 71, 9, 1]])}${ground('M640 76Q720 68 830 76Z')}${[[300, 73, 74, 5, 5], [318, 74, 70, -4, 4], [372, 72, 72, 6, 5], [716, 73, 74, -5, 5], [742, 74, 70, 5, 4]].map(a => lake.grove.birch(...a)).join('')}`,
    keep: () => `${p('M418 76L440 67L462 65L472 62H502L512 65L532 67L552 76Z', 'near')}${lake.castle(486, 67, .165)}${lake.snow('M418 76L440 67L462 65L468 68L452 70L436 74Z')}${ground('M240 76Q310 66 424 76Z')}${ground('M556 76Q660 63 790 76Z')}${woods([[298, 71, 12], [314, 71, 9, 1], [340, 72, 11, 'fir'], [640, 70, 12, 'fir'], [656, 69, 16, 'fir'], [676, 69, 12], [430, 74, 9], [544, 74, 9]])}`,
  };
  const wide = [-700, -320, 820, 1220].map((x, i) => ground(`M${x} 77Q${x + 130} ${64 + i % 2 * 3} ${x + 220} 67T${x + 400} 77Z`)).join('');
  const lowScene = (place, sky) => `<svg class="lk-scene lk-low" viewBox="200 42 620 38" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs><linearGradient id="${sky}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="26" y2="72"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect x="-900" y="-200" width="2820" height="274" fill="url(#${sky})"/><g transform="translate(-400)">${lake.stars(90, 1820, 22, 44)}</g>${sun(596, 7, 'calc(var(--sun-y) * .1 + 46px)')}
      ${far('M-900 74V66Q-780 54-640 63T-400 62T-160 64T90 60T330 64T560 60T790 64T1040 58T1300 64T1560 60T1920 64V74Z')}<path d="M-900 72H1920V200H-900Z" style="fill:var(--water)"/>
      ${wide}${woods([[-240, 69, 13], [-222, 69, 10, 1], [-100, 70, 12, 'fir'], [-86, 70, 15, 'fir'], [900, 70, 14, 'fir'], [916, 69, 18, 'fir'], [934, 69, 12], [1010, 70, 12, 1], [1290, 68, 13]])}${LOW[place]()}</svg>`;
  lake.scene = place => {
    const n = ++lake.drawn, id = `lk-sky-${n}`; // each drawing needs its own sky
    return `<div class="lk-strip"><svg class="lk-scene" viewBox="0 0 1020 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="170"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect width="1020" height="150" fill="url(#${id})"/>${lake.stars(64, 1020, 4, 126)}${PLACES[place](id)}</svg>${LOW[place] ? lowScene(place, `lk-low-${n}`) : ''}</div>`;
  };

  return { now, by, far, fir, ground, GROUND, places: Object.keys(LOW), tower, capped, pine, tree, grown, cloud, gulls, geese, flower, maple, dots, air, water, p, line, at };
})();
if (typeof module !== 'undefined') module.exports = seasons;
