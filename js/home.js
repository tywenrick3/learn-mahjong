// home.js — the games as places in one landscape. The horizon runs across all
// the panels; what stands on it, and what floats in front, belongs to the game.

(() => {
  const p = (d, c) => `<path d="${d}" style="fill:var(--${c})"/>`;
  const line = (d, c, w = 3) => `<path d="${d}" fill="none" style="stroke:var(--${c})" stroke-width="${w}" stroke-linecap="round"/>`;
  const at = (x, y, inner, more = '') => `<g transform="translate(${x} ${y})${more}">${inner}</g>`;
  const disc = (x, y, dark) => `<circle cx="${x}" cy="${y}" r="19" style="fill:var(--${dark ? 'ink' : 'paper'});stroke:var(--${dark ? 'paper' : 'ink'})" stroke-width="2.5"/>`;
  const paper = (w, h, inner) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="4" style="fill:var(--paper);stroke:var(--ink)" stroke-width="2.5"/>${inner}`;
  const dot = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--ink)"/>`;

  // A ring on the water, and a wrapper for what moves when a panel comes alive (see home.css)
  const ring = (x, y, r) => at(x, y, `<circle class="hm-ring" r="${r}" fill="none" style="stroke:var(--on-water)" stroke-width="2"/>`);
  const moves = (name, inner) => `<g class="${name}">${inner}</g>`;

  // What changes with the year (js/seasons.js): by picks from { winter, spring, summer, autumn }
  const { by, far, grown, cloud, gulls, geese, dots, at: put } = seasons, winter = seasons.now === 'winter', autumn = seasons.now === 'autumn';
  const fir = (x, y, h) => seasons.pine(x, y, h * 1.12, by({ spring: 'lush', summer: 'lush', autumn: 'gold' }) || 'near');
  // the ground close by, and dip, where it falls away from the light
  const [GROUND, DIP] = by({ winter: ['snow', 'shade'], spring: ['fresh', 'near'], summer: ['fresh', 'near'], autumn: ['straw', 'near'] });
  const ground = (d, dip = '') => p(d, GROUND) + p(dip, DIP);

  // Each scene is 320 by 620 with the waterline at 380. AIR marks where petals and leaves fall
  const AIR = '<!--air-->';
  const SCENES = {
    mahjong: () => {
      const sail = (x, y, k) => at(x, y, `<g class="hm-boat">${p('M0-112Q48-82 42-22L0-16Z', 'snow')}${p('M-6-96Q-40-66-36-20L-6-16Z', 'snow')}${p('M-46-8H52L38 14H-32Z', 'near')}${line('M0-90L43-58M0-52L46-36M-6-74L-32-54M-6-42L-37-34', 'near', 2.5)}${winter ? p('M-45-8Q-40-13-30-11T-10-12T14-11T36-12T51-8Z', 'snow') : ''}${lake.lantern(45, -15)}</g>`, ` scale(${k})`);
      const tile = (x, inner) => at(x, 458, moves('hm-tile', paper(46, 62, inner)));
      return `${by({ summer: cloud(70, 196, 1) + cloud(214, 146, .75, .5), spring: gulls([[176, 186, .8], [198, 172, .6]]), autumn: geese(204, 164, .66) })}${far('M0 318Q90 276 190 306T320 300V380H0Z')}${AIR}
        ${grown(16, 324, 40)}${grown(43, 324, 30, 1)}${ground('M0 382V318Q34 306 70 326T150 382Z', 'M0 382V352Q36 330 72 350T128 382Z')}${grown(72, 346, 25, by({ spring: 1, autumn: 1 }))}
        ${sail(202, 372, 1.35)}${sail(96, 378, .5)}${sail(286, 376, .34)}
        <g>${tile(88, dot(0, -16) + dot(0, 0) + dot(0, 16))}${tile(136, [-9, 9].map(x => line(`M${x}-19V-4M${x} 4V19`, 'ink', 5)).join(''))}${tile(184, [-10, 10].flatMap(x => [-16, 0, 16].map(y => dot(x, y))).join(''))}${tile(232, line('M-12-18H12M0-18V20M-12 1H12', 'ink', 4))}</g>`;
    },
    backgammon: () => {
      // the peaks are mirrored in the water as the points of the board. Black's lone checker runs to join the other two
      const CAP = by({ winter: 'M92 214L128 240L176 142L262 268L290 256L312 302L296 298L284 276L268 304L256 280L240 322L224 270L212 300L200 274L184 338L166 258L152 296L142 268L126 318L112 260L98 276L90 254L74 290L64 262L50 272Z', spring: 'M176 142L226 215L214 206L208 232L196 204L186 250L174 200L160 230L152 192Z' }) || 'M176 142L214 198L201 194L190 218L177 190L162 212L152 192Z';
      const SHADE = by({ winter: 'M176 142L262 268L290 256L312 302L296 298L284 276L268 304L256 280L240 322L224 270L212 300L200 274L192 306L180 254L190 222L173 186ZM92 214L128 240L116 266L112 260L105 268L98 246L104 234Z', spring: 'M176 142L226 215L214 206L208 232L196 204L191 228L180 186Z' }) || 'M176 142L214 198L201 194L190 218L182 200L178 172Z';
      const points = [0, 1, 2, 3, 4, 5].map(i => p(`M${10 + i * 50} 382H${60 + i * 50}L${35 + i * 50} 508Z`, i % 2 ? 'p2' : 'p1')).join('');
      return `${by({ summer: cloud(258, 182, .8) + cloud(54, 158, .62, .5), autumn: geese(92, 132, .6) })}${far('M0 300L60 262L130 296L214 236L320 304V380H0Z')}${AIR}${p('M-30 382L92 214L128 240L176 142L262 268L290 256L350 382Z', 'near')}
        ${p(CAP, 'snow')}${moves('hm-glow', p(CAP, 'sun'))}${p(SHADE, 'shade')}
        ${p('M-10 382V371Q46 360 104 372T214 373T330 363V382Z', GROUND)}
        ${autumn ? [[12, 34], [66, 30], [138, 30], [152, 22], [214, 32], [268, 36], [308, 30]].map(([x, h], i) => seasons.pine(x, 381, h, i % 3 === 1 ? 'pale' : 'gold')).join('') : winter ? [[10, 34], [66, 26], [138, 28], [152, 20], [216, 28], [262, 28], [310, 32]].map(([x, h]) => fir(x, 381, h)).join('') : [[70, 30], [142, 25], [216, 28], [312, 30]].map(([x, h], i) => grown(x, 381, h, i)).join('')}${fir(28, 381, 44)}${fir(48, 381, 32)}${fir(290, 381, 38)}
        ${points}${ring(85, 478, 19)}${disc(85, 404, 1)}${disc(85, 441, 1)}${disc(185, 404, 0)}${disc(185, 441, 0)}${disc(185, 478, 0)}${moves('hm-runner', disc(235, 404, 1))}`;
    },
    cribbage: () => {
      // a pier is a cribbage board: planks, holes, and pegs for mooring posts. The back peg jumps past the front one
      const holes = Array.from({ length: 8 }, (_, i) => [0, 1].map(r => `<circle cx="${44 + i * 33}" cy="${441 + r * 24}" r="4" style="fill:var(--ink)"/>`).join('')).join('');
      const peg = (x, y, c, rim) => `<path d="M${x - 5} ${y + 5}L${x - 8} ${y - 42}H${x + 8}L${x + 5} ${y + 5}Z" style="fill:var(--${c});stroke:var(--${rim})" stroke-width="2.5" stroke-linejoin="round"/>`;
      return `${by({ spring: gulls([[150, 214, .9], [176, 196, .7], [122, 192, .6]]), summer: cloud(92, 226, 1.1) + cloud(150, 150, .7, .5) + gulls([[166, 250, .8], [186, 238, .6]]), autumn: cloud(64, 208, 1.2, .45) + cloud(150, 240, .8, .4) + gulls([[172, 210, .8], [150, 196, .6]]) })}${far('M0 304Q80 330 170 316T320 334V380H0Z')}${AIR}
        ${ground('M126 382Q176 318 244 316T340 340V382Z', 'M146 382Q170 350 216 344T290 350T340 360V382Z')}${winter ? p('M122 382Q136 366 156 373Q176 364 198 371Q220 365 240 373Q262 366 286 371Q308 364 340 369V382Z', 'near') + p('M211 312H267V322H211Z', 'near') : ''}${by({ spring: dots([[186, 341], [196, 335, 1.7], [205, 339], [176, 350, 1.7], [270, 329], [280, 334, 1.7], [291, 334], [303, 341, 1.8], [166, 357]], 'bloom', 'petal'), summer: dots([[190, 340], [203, 334, 1.7], [274, 330], [287, 336, 1.7], [300, 338], [172, 353, 1.7]], 'snow', 'pale') })}
        ${moves('hm-beam', p('M239 176L-30 122V214ZM239 176L350 154V192Z', 'sun'))}${p('M216 318L223 200H255L262 318Z', 'snow')}${lake.side('M244 200H255L262 318H247Z')}${p('M221 238H257L259 268H219Z', 'near')}${p('M218 200V188H260V200ZM226 188V164H252V188ZM222 164L239 146L256 164Z', 'near')}${lake.snow('M239 144L251 158Q246 162 241 157Q236 163 226 159ZM215 189Q217 183 226 185T246 184T263 189Z')}<rect x="231" y="168" width="16" height="16" style="fill:var(--lamp)"/>
        ${[34, 122, 210, 298].map(x => `<rect x="${x - 7}" y="478" width="14" height="40" style="fill:var(--near)"/>`).join('')}
        <rect x="-10" y="420" width="318" height="66" rx="4" style="fill:var(--paper);stroke:var(--ink)" stroke-width="2.5"/>${lake.snow('M-10 420V412Q14 406 46 413T104 412T166 413T226 411T282 413Q306 409 309 420Z')}${holes}
        ${peg(209, 441, 'ink', 'paper')}${moves('hm-peg', moves('hm-hop', peg(110, 441, 'ink', 'paper')))}${peg(77, 465, 'paper', 'ink')}${peg(143, 465, 'paper', 'ink')}`;
    },
    hanafuda: () => {
      const grass = [[70, 70, -16], [84, 92, -4], [98, 78, 12], [226, 60, -10], [240, 84, 6], [254, 64, 18]].map(([x, h, lean]) =>
        `${line(`M${x} 382Q${x + lean * .2} ${382 - h * .6} ${x + lean} ${382 - h}`, winter ? 'near' : 'snow', winter ? 2 : 2.5)}${line(`M${x + lean} ${382 - h}q${lean > 0 ? 9 : -9} 3 ${lean > 0 ? 13 : -13} 15`, winter ? 'near' : 'snow', winter ? 3 : 5)}`).join('');
      const { flower, maple } = seasons, falls = by({ winter: 'bloom', spring: 'petal', summer: 'iris', autumn: 'gold' });
      // plum in the snow, cherry in spring, wisteria in summer and maple in autumn, as on the cards
      const wisteria = (x, y, n) => Array.from({ length: n }, (_, r) => { const w = Math.max(1, Math.round((1 - r / n) * 4)); return Array.from({ length: w }, (_, i) => `<ellipse cx="${(x + (i - (w - 1) / 2) * 7 + (r % 2 ? 1 : -1)).toFixed(1)}" cy="${y + r * 7.5}" rx="4.4" ry="5" style="fill:var(--iris)"${(r + i) % 3 ? '' : ' opacity=".6"'}/>`).join(''); }).join('');
      const twig = line('M330 60Q270 74 236 116', 'near', 9) + line('M286 76Q262 60 238 62', 'near', 5);
      const branch = by({
        winter: twig + line('M326 56Q290 66 266 86M280 70Q262 59 244 58', 'snow', 4) + [[236, 118, 1.1], [262, 92, .95], [238, 62, 1.05], [296, 66, 1]].map(f => flower(...f, 'bloom')).join('') + dots([[250, 108, 4], [222, 68, 4], [276, 58, 4]], 'bloom'),
        spring: twig + line('M262 94Q234 92 214 104', 'near', 4) + [[236, 118, 1.3, 'bloom'], [262, 92, 1.15, 'petal'], [238, 62, 1.25, 'bloom'], [296, 66, 1.25, 'bloom'], [212, 104, 1.1, 'petal'], [272, 58, 1.05, 'petal'], [286, 98, 1.05, 'bloom'], [216, 74, .8, 'petal']].map(f => flower(...f)).join(''),
        summer: line('M330 50Q276 54 214 62', 'near', 8) + wisteria(222, 72, 9) + wisteria(256, 66, 12) + wisteria(292, 64, 10) + [[214, 58, -70], [236, 54, 60], [250, 52, -60], [274, 50, 66], [288, 48, -66], [310, 46, 60]].map(([x, y, t]) => put(x, y, 1, p('M0-13Q8 0 0 13Q-8 0 0-13Z', 'fresh'), t)).join(''),
        autumn: twig + [[236, 118, 1.15, 10, 'rust'], [262, 96, 1, -30, 'gold'], [234, 62, 1.15, -14, 'gold'], [262, 62, .95, 24, 'rust'], [298, 66, 1.2, 8, 'rust'], [216, 90, .8, 40, 'gold'], [286, 98, .95, -20, 'gold']].map(l => maple(...l)).join('')
      });
      const card = (x, turn, inner, name) => at(x, 452, moves(name, paper(52, 82, inner)), ` rotate(${turn})`);
      const petal = (x, y, name) => at(x, y, `<ellipse class="hm-petal ${name}" rx="5" ry="7.5" style="fill:var(--${falls})"/>`);
      return `<circle cx="164" cy="244" r="74" style="fill:var(--sun)"/>${far('M0 334Q60 320 110 330T320 318V380H0Z')}${AIR}${autumn ? p('M-30 382Q70 268 166 268T350 382Z', 'near') : ground('M-30 382Q70 268 166 268T350 382Z', 'M6 382Q70 322 130 320Q176 320 202 340T330 382Z')}
        ${by({ spring: [[62, 332, 34, 0], [92, 322, 27, 0], [244, 326, 32, 0], [272, 340, 26, 0]].map(t => grown(...t)).join(''), summer: dots([[70, 324], [84, 330, 1.7], [104, 304], [236, 306], [250, 322, 1.7], [262, 324], [120, 312, 1.7]], 'snow', 'pale') })}${winter || autumn ? grass : ''}
        <g class="hm-blossom">${branch}${petal(232, 124, 'hm-petal-1')}${petal(256, 98, 'hm-petal-2')}</g>
        <g>${card(100, -7, `<g transform="translate(0 -6)">${line('M0 34V-4', 'ink', 3)}${p('M0-24Q20-18 14 4Q0 10-14 4Q-20-18 0-24Z', 'near')}</g>`, 'hm-card-left')}${card(162, 2, `<circle cy="-12" r="15" style="fill:var(--sun);stroke:var(--ink)" stroke-width="2.5"/>${p('M-24 39Q-24 8 0 8T24 39Z', 'near')}`, 'hm-card-mid')}${card(224, 8, [[-8, -18], [9, -2], [-6, 16]].map(([x, y]) => at(x, y, [0, 72, 144, 216, 288].map(a => `<ellipse cy="-6" rx="4.4" ry="6" transform="rotate(${a})" style="fill:var(--near)"/>`).join(''))).join(''), 'hm-card-right')}</g>`;
    },
    go: () => {
      // the still water below the peaks is the board. Black's next stone, at the edge, takes the white one beside it
      const grid = [28, 76, 124, 172, 220, 268].map(x => `M${x} 412V508`).join('') + [412, 460, 508].map(y => `M28 ${y}H268`).join('');
      const stone = (x, y, dark, name = '') => at(28 + x * 48, 412 + y * 48, `<circle class="${name}" r="21" style="fill:var(--${dark ? 'ink' : 'paper'});stroke:var(--${dark ? 'paper' : 'ink'})" stroke-width="2.5"/>`);
      const { peak, pavilion, pine: leaning } = lake.river, steep = (x, w, h) => `M${x - w} 382C${x - w * .56} ${382 - h * .12} ${x - w * .66} ${382 - h} ${x - w * .06} ${382 - h}S${x + w * .5} ${382 - h * .16} ${x + w} 382Z`;
      return `<circle cx="226" cy="196" r="34" style="fill:var(--sun)"/>${by({ autumn: geese(150, 142, .55) })}${[[20, 90, 96], [160, 84, 122], [300, 84, 92]].map(a => far(steep(...a))).join('')}${AIR}
        ${peak(382, 18, 62, 124, 'near')}${peak(382, 78, 56, 194, 'near')}${winter ? `<clipPath id="go-tops"><path d="${steep(18, 62, 124)}${steep(78, 56, 194)}"/></clipPath><g clip-path="url(#go-tops)">${p('M-50 200H48V318Q38 300 30 312Q22 330 14 310Q6 298-4 316Q-20 330-50 320Z', 'snow') + p('M40 180H130V262Q112 240 104 256Q96 288 88 262Q80 240 72 266Q66 290 60 262Q54 244 40 270Z', 'snow') + p('M78 186Q100 214 104 256Q96 288 90 262Q88 220 76 188ZM16 258Q32 280 32 310Q24 326 22 306Q22 280 14 260Z', 'shade')}</g>` : ''}
        ${by({ spring: cloud(70, 322, 1, 1, 'shade'), summer: cloud(66, 300, 1.1, 1, 'shade') + cloud(92, 156, .62, .5), autumn: cloud(64, 326, 1, 1, 'shade') })}${grown(102, 372, 42)}${winter ? '' : grown(278, 375, 30, 1)}${ground('M84 382Q112 360 146 360H222Q262 362 300 382Z', 'M112 382Q150 370 196 374T270 382Z')}${pavilion(160, 361, 1.36)}${moves('hm-dark', at(160, 361, p('M-6-17H6V-3H-6Z', 'near'), ' scale(1.36)'))}${leaning(214, 363, .92)}
        ${line(grid, 'p2', 2.5)}${ring(172, 412, 21)}${stone(1, 0, 1)}${stone(2, 0, 0, 'hm-taken')}${stone(2, 1, 1)}${stone(3, 1, 0)}${stone(4, 0, 1)}${stone(4, 1, 0)}${stone(3, 0, 1, 'hm-placed')}`;
    },
  };

  SCENES.chess = () => {
    // the lake is the board: only every other square is drawn on it. The knight has the king in check, and the king steps down beside it
    const S = 56, squares = [0, 1].flatMap(y => [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].filter(x => (x + y) % 2).map(x => `<rect x="${76 + x * S}" y="${382 + y * S}" width="${S}" height="${S}" style="fill:var(--p1)"/>`)).join('');
    const foot = w => `M${50 - w} 90V84Q${50 - w} 78 ${56 - w} 78H${44 + w}Q${50 + w} 78 ${50 + w} 84V90Z`, PAWN = 'M50 20.5A13.5 13.5 0 0 1 58 45H61.5Q65 45 65 48.5T61.5 52H57.5Q58.5 66 67 78H33Q41.5 66 42.5 52H38.5Q35 52 35 48.5T38.5 45H42A13.5 13.5 0 0 1 50 20.5Z',
      KNIGHT = 'M30 78Q31 65 41 57Q47 52 46.5 46Q41 51 33 52L27 58Q19 57 17 49L31 29Q33 19 43 16L46 9L54 17Q75 24 76 54Q76.5 68 72 78Z', KING = 'M46.5 6.5H53.5V12.5H59.5V19.5H53.5V24.5Q61 26 62.5 32Q75.5 29 75.5 38.5Q74 48 65 56H67Q70.5 56 70.5 59.5T67 63H63.5Q64.5 71 71 78H29Q35.5 71 36.5 63H33Q29.5 63 29.5 59.5T33 56H35Q26 48 24.5 38.5Q24.5 29 37.5 32Q39 26 46.5 24.5V19.5H40.5V12.5H46.5Z';
    const man = (x, y, body, dark) => at(76 + x * S, 381 + y * S, `<g style="fill:var(--${dark ? 'ink' : 'paper'});stroke:var(--${dark ? 'paper' : 'ink'})" stroke-width="5" stroke-linejoin="round"><path d="${foot(body === PAWN ? 22 : body === KNIGHT ? 26 : 28)}"/><path d="${body}"/></g>${body === KNIGHT ? `<circle cx="39" cy="32" r="3.4" style="fill:var(--${dark ? 'paper' : 'ink'})"/>` : ''}`, ' scale(.56)');
    return `${by({ spring: gulls([[78, 196, .8], [98, 182, .6]]), summer: cloud(58, 176, .9) + cloud(268, 214, .7, .5), autumn: geese(84, 172, .58) })}${far('M0 300L52 272L104 306L176 312L262 268L320 298V380H0Z')}${AIR}
      ${lake.castle(166, 296, 1.12)}${p('M22 382L62 334L88 322L104 300L138 304L164 290L198 296L226 292L244 318L272 334L306 382Z', 'near')}${winter ? p('M104 300L114 301L110 316L98 324L94 338L82 334L72 350L60 346L44 360L38 363L62 334L88 322ZM226 292L244 318L272 334L294 365L282 358L272 360L264 344L252 346L244 332L234 334L224 306Z', 'snow') + p('M-10 382V372Q56 364 116 374T214 373T330 368V382Z', 'snow') : p('M-10 382V372Q56 362 116 373T214 372T330 366V382Z', GROUND)}
      ${[[40, 381, 36], [64, 382, 27], [116, 382, 29], [136, 383, 21], [212, 382, 27], [262, 382, 30], [288, 381, 38]].map(([x, y, h], i) => (i % 3 === 1 ? fir : grown)(x, y, h, i)).join('')}
      ${squares}${ring(160, 465, 18)}${man(1, 0, PAWN, 1)}${man(2, 1, PAWN, 1)}${man(0, 1, KNIGHT)}${moves('hm-king', man(2, 0, KING, 1))}`;
  };

  SCENES.durak = () => {
    // one card has been beaten by a higher one, and the next gets its answer
    const { birch, leaves, house } = lake.grove, spade = (x, y, k) => at(x, y, p('M0-16C4-8 16-2 16 6C16 13 7 14 3 9L6 17H-6L-3 9C-7 14-16 13-16 6C-16-2-4-8 0-16Z', 'ink'), ` scale(${k})`);
    const card = (x, y, turn, inner) => at(x, y, paper(60, 84, inner), ` rotate(${turn})`);
    return `<circle cx="206" cy="212" r="38" style="fill:var(--sun)"/>${by({ spring: gulls([[126, 206, .7], [142, 194, .55]]), summer: cloud(136, 196, .7, .6), autumn: geese(140, 176, .5) })}${far('M0 322Q70 286 150 306T320 296V380H0Z')}${AIR}${ground('M-30 382V348Q60 330 150 346T300 356L330 354V382Z', 'M-30 382V371Q40 360 104 370T220 373T330 369V382Z')}
      ${[1, 2, 3].map(i => at(209, 224, `<circle class="hm-smoke hm-smoke-${i}" r="7" style="fill:var(--far)"/>`)).join('')}${house(176, 352, 1.5)}${by({ winter: p('M108 372Q116 352 136 356T176 355T214 357T250 376H104Z', 'snow'), summer: [[112, 367, 26], [130, 370, 30], [222, 370, 31], [235, 373, 24], [250, 371, 28]].map(([x, y, h]) => line(`M${x} ${y}V${y - h}`, 'lush', 2.5) + `<circle cx="${x}" cy="${y - h}" r="6.5" style="fill:var(--gold)"/><circle cx="${x}" cy="${y - h}" r="2.8" style="fill:var(--near)"/>`).join(''), spring: dots([[60, 352], [74, 358, 1.7], [116, 356], [128, 364, 1.7], [246, 366], [258, 370, 1.7], [22, 356], [150, 368]], 'petal', 'snow'), autumn: dots([[58, 353, 2.6], [70, 360, 2], [112, 357, 2.4], [126, 366, 2.8], [142, 369, 2], [250, 369, 2.6], [262, 373, 2], [22, 358, 2.4], [106, 370, 2]], 'gold', 'pale') })}${[[38, 366, 780, 40, 22, 26], [92, 372, 780, -44, 17, 26], [284, 376, 780, -50, 21, 26]].map(a => birch(...a)).join('')}
      ${[[44, 74, 92, 74, 10, 17], [42, 118, -70, 54, 8, 15], [276, 90, -84, 66, 10, 16], [278, 70, 70, 60, 8, 15]].map(([x, y, ...a]) => at(x, y, moves('hm-sway', leaves(0, 0, ...a.slice(0, 3), a[3] * (by({ spring: .72 }) || 1), by({ spring: 'fresh', autumn: ['gold', 'pale', 'gold', 'rust'] }) || 'near')))).join('')}
      ${card(106, 446, -4, spade(-17, -27, .42))}${card(126, 460, 3, spade(17, -28, .42) + p('M-24 30L-5-8L5 6L12-1L25 30Z', 'ink'))}${card(214, 452, -2, spade(0, -20, .8) + spade(0, 20, .8))}
      ${moves('hm-answer', card(234, 466, 4, spade(17, -28, .42) + p('M-19 30L-23 2L-10 13L0-6L10 13L23 2L19 30Z', 'ink')))}`;
  };

  const GAMES = [
    { id: 'mahjong', name: 'Mahjong', about: 'Build a hand of sets, tile by tile.', players: 'For one to four', learn: 'mahjong/learn.html', play: 'mahjong/' },
    { id: 'backgammon', name: 'Backgammon', about: 'Race your checkers home past theirs.', players: 'For two', learn: 'backgammon/learn.html', play: 'backgammon/' },
    { id: 'cribbage', name: 'Cribbage', about: 'Count your cards and peg to 121.', players: 'For two', learn: 'cribbage/learn.html', play: 'cribbage/' },
    { id: 'hanafuda', name: 'Hanafuda', about: 'Match flower cards by their month.', players: 'For two', learn: 'hanafuda/learn.html', play: 'hanafuda/' },
    { id: 'go', name: 'Go', about: 'Surround the most of the board.', players: 'For two', learn: 'go/learn.html', play: 'go/' },
    { id: 'chess', name: 'Chess', about: 'Trap their king and guard yours.', players: 'For two', learn: 'chess/learn.html', play: 'chess/' },
    { id: 'durak', name: 'Durak', about: 'Beat every card, or pick them all up.', players: 'For two to four', learn: 'durak/learn.html', play: 'durak/' },
  ];

  // On a wide screen one panel is open and the rest are slices (see home.css): to begin with, the game
  // you were at last. look is how far each picture moves aside so that a slice shows the best of it
  const LOOK = { mahjong: -.12, backgammon: -.05, cribbage: -.22, hanafuda: 0, go: 0, chess: -.02, durak: -.06 };
  let first = null;
  try { first = localStorage.getItem('ts-last-game'); } catch (err) { /* off */ }
  if (!GAMES.some(g => g.id === first)) first = GAMES[0].id;

  const scene = (g, n) => { const air = seasons.air(g.id, n), drawn = SCENES[g.id](); return winter || seasons.now === 'summer' ? drawn.replace(AIR, '') + air : drawn.replace(AIR, air); };

  lake.picker(document.getElementById('light'));
  document.getElementById('games').innerHTML = GAMES.map((g, n) => `<article class="hm-panel${g.id === first ? ' hm-open' : ''}" style="--look:${LOOK[g.id]}">
    <svg viewBox="0 48 320 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="sky-${g.id}" x1="0" x2="0" y1="0" y2="1"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect x="-200" width="720" height="382" fill="url(#sky-${g.id})"/><rect x="-200" y="-900" width="720" height="901" style="fill:var(--sky1)"/><rect x="-200" y="380" width="720" height="900" style="fill:var(--water)"/>${lake.stars(46, 320, -150, 470)}${seasons.water(n, g.id === 'go' || g.id === 'hanafuda')}${scene(g, n)}</svg>
    <div class="hm-words"><h2>${g.name}</h2><p>${g.about}</p><p class="hm-players">${g.players}</p>
      <div class="hm-go"><a class="lk-btn" href="${g.learn}" aria-label="Learn ${g.name}">Learn</a><a class="lk-btn primary" href="${g.play}" aria-label="Play ${g.name}">Play</a></div></div>
  </article>`).join('');

  // A panel comes alive while you point at it or tab to it. What has begun to fall finishes
  // falling (hm-play). Without a mouse, each panel has its moment as it scrolls into view.
  const FALL = 3400;
  const wake = el => {
    if (lake.calm.matches) return;
    el.classList.add('hm-live');
    if (el.classList.contains('hm-play')) return;
    el.classList.add('hm-play');
    setTimeout(() => el.classList.remove('hm-play'), FALL);
  };
  const rest = el => { if (!el.matches(':focus-within')) el.classList.remove('hm-live'); };
  const panels = document.querySelectorAll('.hm-panel');
  const folds = matchMedia('(min-width: 73.75em) and (min-height: 37.5em)');
  const open = el => panels.forEach(x => x.classList.toggle('hm-open', x === el));
  let soon, shut = null; // shut: the slice a finger came down on
  for (const el of panels) {
    // a moment's wait, so that crossing the screen does not open every panel on the way
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'touch') return; wake(el); clearTimeout(soon); soon = setTimeout(open, 70, el); });
    el.addEventListener('pointerdown', e => { shut = e.pointerType !== 'mouse' && folds.matches && !el.classList.contains('hm-open') ? el : null; });
    // the first tap opens a slice, and the next one plays
    el.addEventListener('click', e => { if (shut !== el) return; shut = null; e.preventDefault(); open(el); wake(el); setTimeout(() => rest(el), FALL); }, true);
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; clearTimeout(soon); rest(el); });
    el.addEventListener('focusin', () => { if (shut === el) return; wake(el); open(el); });
    el.addEventListener('focusout', e => { if (!el.contains(e.relatedTarget) && !el.matches(':hover')) el.classList.remove('hm-live'); });
  }
  if (matchMedia('(hover: none)').matches) {
    const seen = new IntersectionObserver(all => all.filter(x => x.isIntersecting).forEach(({ target }) => {
      seen.unobserve(target);
      wake(target);
      setTimeout(() => rest(target), FALL);
    }), { threshold: .8 });
    panels.forEach(el => seen.observe(el));
  }
})();
