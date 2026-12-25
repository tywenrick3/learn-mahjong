// lesson-art.js — a small picture for each lesson, in the list on the Learn pages. It is pale until
// the lesson is done, and then fills with colour (.ln-pic in learn.css).
// One picture per lesson, in the order of the game's lessons.js, 66 wide and 48 high.

const lessonArt = (() => {
  const p = (d, c) => `<path d="${d}" style="fill:var(--l-${c})"/>`;
  const line = (d, c, w) => `<path d="${d}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--l-${c})"/>`;
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--l-${c})"/>`;
  const box = (x, y, w, h, r, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" style="fill:var(--l-${c})"/>`;
  const turned = (x, y, a, inner) => `<g transform="translate(${x} ${y}) rotate(${a})">${inner}</g>`;

  // backgammon
  const spike = (x, w, tip, base, c) => p(`M${x} ${base}L${x + w / 2} ${tip}L${x + w} ${base}Z`, c);
  const checker = (x, y, r, dark = 1) => dot(x, y, r, dark ? 'paper' : 'ink') + dot(x, y, r - 1.3, dark ? 'ink' : 'paper');
  const die = (x, y, a, s, pips, dark) => turned(x, y, a, box(-s - 1.2, -s - 1.2, s * 2 + 2.4, s * 2 + 2.4, 3.6, dark ? 'paper' : 'ink') + box(-s, -s, s * 2, s * 2, 2.6, dark ? 'ink' : 'paper') + pips.map(([i, j]) => dot(i * s * .52, j * s * .52, s * .19, dark ? 'paper' : 'ink')).join(''));
  const [THREE, FOUR, FIVE] = [[[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]];

  const write = (x, y, size, word, c = 'ink') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" font-family="'Zen Old Mincho', Palatino, serif" text-anchor="middle" style="fill:var(--l-${c})">${word}</text>`;
  const sweep = (d, x, y, a, c = 'sun', w = 2.4) => line(d, c, w) + turned(x, y, a, line('M-4.5-4L0 0L-4.5 4', c, w)); // a path that ends in an arrowhead, pointing a degrees round from right
  const sparks = (x, y, r, turns, c = 'sun') => turns.map(a => turned(x, y, a, line(`M0 ${-r}V${-r - 4.5}`, c, 2.4))).join('');
  // the first game, in every list: up the mountain, with something of the game at its foot
  const climb = things => dot(54, 11, 5.5, 'gold') + p('M-4 40L14 25L22 29L36 9L52 30L58 27L72 40V50H-4Z', 'ink') + p('M36 9L44.5 20L41 19.5L38 24L34.5 19L31 22.5L28.5 20Z', 'paper') + p('M36 9L44.5 20L41 19.5L38 24L37 21L39 15Z', 'shade') + line('M36 10V1', 'ink', 1.5) + p('M36.5 1L45 3.5L36.5 6.5Z', 'sun') + p('M-2 50V41Q20 35 40 40T70 40V50Z', 'green') + things;

  // chess: the pieces of the board itself (chess/js/draw.js), in these colours
  const man = (n, x, y, s, a = 0) => turned(x, y, a, draw.piece(n).replace('<svg ', `<svg x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" `));
  const squares = (s, x0 = 0, y0 = 0) => { let d = ''; for (let j = 0; y0 + j * s < 48; j++) for (let i = 0; x0 + i * s < 66; i++) if ((i + j) % 2 === 0) d += `M${x0 + i * s} ${y0 + j * s}h${s}v${s}h${-s}Z`; return box(0, y0, 66, 50 - y0, 0, 'wood') + p(d, 'dark'); };

  // Go
  const plank = box(0, 0, 66, 48, 0, 'wood') + p('M44 0H67V48H28Z', 'grain');
  const net = (s, x0, y0, edge = {}) => { let d = ''; for (let x = x0; x < 66; x += s) d += `M${x} ${edge.top ?? 0}V${edge.bottom ?? 48}`; for (let y = y0; y < 48; y += s) d += `M${edge.left ?? 0} ${y}H66`; return line(d, 'edge', 1); };
  const stones = (r, black, white = []) => black.map(([x, y]) => checker(x, y, r)).join('') + white.map(([x, y]) => checker(x, y, r, 0)).join('');

  // playing cards
  const SUIT = {
    h: ['M0 5.8C-7.5 .5-6.4-5-3.2-5C-1.2-5 0-3.6 0-2.4C0-3.6 1.2-5 3.2-5C6.4-5 7.5 .5 0 5.8Z', 'sun'], d: ['M0-6.4L4.8 0L0 6.4L-4.8 0Z', 'sun'],
    s: ['M0-6C-7.5-.6-6.2 4-3.2 4C-1.8 4-.9 3.3-.6 2.6L-2 6.2H2L.6 2.6C.9 3.3 1.8 4 3.2 4C6.2 4 7.5-.6 0-6Z', 'ink'], c: ['M-2.7-3A2.7 2.7 0 1 1 2.7-3Q2.6-1.6 1.7-.9A2.8 2.8 0 1 1 .7 2.6L2 6.2H-2L-.7 2.6A2.8 2.8 0 1 1-1.7-.9Q-2.6-1.6-2.7-3Z', 'ink'],
  };
  const card = (x, y, a, rank, suit, k = 1) => turned(x, y, a, `<g transform="scale(${k})">${box(-11.2, -15.7, 22.4, 31.4, 3, 'ink') + box(-10, -14.5, 20, 29, 2, 'paper') + write(0, 0, 15, rank, SUIT[suit][1])}<g transform="translate(0 7.5) scale(.92)">${p(...SUIT[suit])}</g></g>`);
  const back = (x, y, a, k = 1, c = 'mid') => turned(x, y, a, `<g transform="scale(${k})">${box(-11.2, -15.7, 22.4, 31.4, 3, 'ink') + box(-10, -14.5, 20, 29, 2, 'paper') + box(-8, -12.5, 16, 25, 1, c) + p('M0-7L4.5 0L0 7L-4.5 0Z', 'light')}</g>`);

  // flower cards: [the colour behind, what is on it], in a card 20 wide and 32 high around 0,0
  const ring = (n, r, rx, ry, c) => Array.from({ length: n }, (_, i) => `<ellipse cy="${-r}" rx="${rx}" ry="${ry}" transform="rotate(${360 / n * i})" style="fill:var(--l-${c})"/>`).join('');
  const bloom = (x, y, k, c = 'pink') => `<g transform="translate(${x} ${y}) scale(${k})">${ring(5, 4, 2.7, 4, c) + dot(0, 0, 1.7, c === 'sun' ? 'gold' : 'sun')}</g>`;
  const FLOWER = {
    cherry: ['paper', () => line('M-10-6Q0-9 10-2', 'ink', 2) + bloom(-2.5, -7, .85) + bloom(3.4, 2, .75) + bloom(-3, 10, .62)],
    plum: ['paper', () => line('M5 15Q-1 6 3-3T-8-10', 'ink', 2) + bloom(2.6, -3, .82, 'sun') + bloom(-3, 8, .75, 'sun') + bloom(-4, -10.5, .6, 'sun')],
    iris: ['paper', () => line('M-6 16Q-6 6-8-2M0 16V-2M6 16Q6 8 8 0', 'green', 2.4) + p('M0-13C5-8 5-3 0 1C-5-3-5-8 0-13ZM-1-2C-9-6-10 2-6 5C-3 4-1 2-1-2ZM1-2C9-6 10 2 6 5C3 4 1 2 1-2Z', 'plum') + dot(0, -1, 1.6, 'gold')],
    maple: ['paper', () => [[.5, -6, .95, 10], [-1.5, 7.5, .78, -25]].map(([x, y, k, a]) => turned(x, y, a, `<g transform="scale(${k})">${p('M0-8L2-4L7-5L5-1L8 3L3 3L1 7H-1L-3 3L-8 3L-5-1L-7-5L-2-4Z', 'sun') + line('M0 6V10', 'ink', 1.2)}</g>`)).join('')],
    moon: ['sun', () => dot(0, -5, 6.5, 'paper') + p('M-10.4 16.4V8Q0-3 10.4 7V16.4Z', 'ink')],
    cup: ['paper', () => p('M-8-2H8Q7 6 2 7V9H4V11H-4V9H-2V7Q-7 6-8-2Z', 'sun') + `<ellipse cy="-2" rx="8" ry="2.4" style="fill:var(--l-gold)"/>` + bloom(0, -10, .6, 'gold')],
    curtain: ['paper', () => line('M-10-11Q0-14 10-9', 'ink', 1.8) + bloom(-4.5, -8, .7) + bloom(4, -5, .75) + p('M-10.4 2Q0 6 10.4 2V16.4H-10.4Z', 'sun') + [-7, 0, 7].map(x => box(x - 1.3, 4.2, 2.6, 12, 0, 'paper')).join('')],
    ribbon: ['paper', () => line('M-10 11Q0 4 10 12', 'green', 2) + p('M-3.5-13H4.5V10L.5 7L-3.5 10Z', 'sun')],
    bird: ['gold', () => p('M-8-4Q-4-9 1-6L9-9L5-1Q4 5-3 4Q-7 2-8-4Z', 'ink') + p('M-8-4L-10.5-2.5L-7-1.5Z', 'paper') + line('M-10 9H10M-2 4V9', 'ink', 1.6)],
    pine: ['paper', () => line('M6 16Q-2 6 2-6', 'ink', 2.4) + p('M-9-2A7 6 0 0 1 5-2ZM-3-9A6 5 0 0 1 9-9ZM-9 8A6 5 0 0 1 3 8Z', 'green')],
  };
  const flower = (x, y, a, kind, k = 1) => turned(x, y, a, `<g transform="scale(${k})">${box(-11.2, -17.2, 22.4, 34.4, 2.4, 'ink') + box(-10, -16, 20, 32, 1.4, FLOWER[kind][0]) + FLOWER[kind][1]()}</g>`);

  // mahjong tiles, 17 wide and 23 high, with their green backs showing below
  const FACE = {
    d1: () => dot(0, 0, 5.6, 'ink') + dot(0, 0, 3.4, 'paper') + dot(0, 0, 1.9, 'sun'), d2: () => dot(0, -4.8, 3.1, 'ink') + dot(0, 4.8, 3.1, 'sun'), d3: () => dot(-4.2, -6, 2.5, 'ink') + dot(0, 0, 2.5, 'sun') + dot(4.2, 6, 2.5, 'ink'),
    b3: () => line('M0-8V-2.5M-3.5 2.5V8M3.5 2.5V8', 'green', 2.9), east: () => line('M-5.5-6H5.5M-4.2-3H4.2V2.5H-4.2ZM-4.2-.2H4.2M0-8.5V8.5M-.8 3L-5.5 7M.8 3L5.5 7', 'ink', 1.4), red: () => line('M-4.8-4H4.8V2.5H-4.8ZM0-8V8.5', 'sun', 2), none: () => '',
  };
  const tile = (x, y, a, face, k = 1) => turned(x, y, a, `<g transform="scale(${k})">${box(-9.6, -12.6, 19.2, 27.6, 3, 'ink') + box(-8.5, -8, 17, 21.9, 2, 'green') + box(-8.5, -11.5, 17, 22.8, 2, 'paper') + FACE[face]()}</g>`);
  const hidden = (x, y, a, k = 1) => turned(x, y, a, `<g transform="scale(${k})">${box(-9.6, -12.6, 19.2, 27.6, 3, 'ink') + box(-8.5, -8, 17, 21.9, 2, 'paper') + box(-8.5, -11.5, 17, 22.8, 2, 'green')}</g>`);
  const person = (x, y, c) => p(`M${x - 8} ${y + 16}Q${x - 8} ${y + 5} ${x} ${y + 5}T${x + 8} ${y + 16}Z`, c) + dot(x, y, 4.6, c);

  const framed = (field, k = .9) => `<g transform="translate(${33 - 33 * k} ${24 - 24 * k}) scale(${k})">${field}</g>` + `<path d="M-1-1H67V49H-1ZM3 2.8V45.2H63V2.8Z" fill-rule="evenodd" style="fill:var(--l-wood)"/>`;
  const floored = field => `<g transform="translate(0 -4)">${field}</g>` + box(-1, 44, 68, 5, 0, 'wood') + box(-1, 47, 68, 2, 0, 'edge');
  const ALL = {
    backgammon: () => [
      // the board
      framed([0, 1, 2, 3, 4, 5].map(i => spike(3 + i * 10 + (i > 2 ? 1 : 0), 9, 21, -1, i % 2 ? 'mid' : 'light') + spike(3 + i * 10 + (i > 2 ? 1 : 0), 9, 27, 49, i % 2 ? 'light' : 'mid')).join('') + box(31.8, -2, 3.6, 52, 0, 'wood') + [[7.5, 5], [7.5, 13], [48.5, 5, 0], [48.5, 13, 0]].map(([x, y, d]) => checker(x, y, 4.6, d)).join('') + [[7.5, 43, 0], [7.5, 35, 0], [7.5, 27, 0], [58.5, 43], [58.5, 35]].map(([x, y, d]) => checker(x, y, 4.6, d)).join('')),
      // moving
      floored([0, 1, 2, 3].map(i => spike(1 + i * 16, 16, 21, 49, i % 2 ? 'mid' : 'light')).join('') + `<g stroke-dasharray="1 5">${line('M12 33Q30-6 52 26', 'paper', 2.6)}</g>` + checker(9, 40, 7) + checker(57, 40, 7) + die(33, 32, -12, 8, THREE)),
      // hitting and safety
      floored([0, 1, 2].map(i => spike(-2 + i * 23, 23, 12, 49, i % 2 ? 'light' : 'mid')).join('') + line('M36 8L38 13M46 6V12M56 9L53 14M31 17L36 19', 'sun', 2.6) + checker(33, 38, 8.5, 0) + checker(45, 26, 9.5) + checker(10, 41, 6.5) + checker(10, 30, 6.5)),
      // taking them off
      floored([0, 1, 2].map(i => spike(i * 14, 14, 18, 49, i % 2 ? 'light' : 'mid')).join('') + box(44, -2, 3.4, 54, 0, 'wood') + box(60.6, -2, 6, 54, 0, 'wood') + box(47.4, -2, 13.2, 54, 0, 'mid') + box(49.5, 30, 9, 3.4, 1, 'ink') + box(49.5, 35, 9, 3.4, 1, 'ink') + box(49.5, 40, 9, 3.4, 1, 'ink') + line('M21 31Q26 8 42 11', 'paper', 2.2) + checker(7, 41, 6) + checker(21, 41, 6) + checker(21, 30, 6) + checker(44, 13, 7.5)),
      // playing well: a wall they cannot pass
      floored([0, 1, 2, 3, 4].map(i => spike(17 + i * 9.8, 9.8, 14, 49, i % 2 ? 'light' : 'mid') + checker(22 + i * 9.8, 43, 4.8) + checker(22 + i * 9.8, 34, 4.8)).join('') + checker(9, 39, 6.5, 0) + line('M6 26Q14 14 22 21M17.5 22L22 21L21 16.5', 'sun', 2.2)),
      // your first game: up the mountain
      climb(die(17, 38, -10, 5, FOUR) + die(29, 41, 14, 5, FIVE, 1)),
      // doubling: the lantern
      line('M33-1V6', 'ink', 1.6) + dot(33, 25, 21, 'light') + box(20, 5, 26, 4, 1.5, 'ink') + box(20, 40, 26, 4, 1.5, 'ink') + box(18, 9, 30, 31, 3, 'gold') + box(40, 9, 8, 31, 3, 'sun') + line('M18.5 17H47.5M18.5 32H47.5', 'ink', .7) + line('M28 21Q28 17 32 17T36 21Q36 24 28 31H36.5', 'ink', 2.8) + line('M33 44V48', 'sun', 2),
      // good first moves: two checkers meet on a point
      floored([0, 1, 2].map(i => spike(-2 + i * 23, 23, 15, 49, i % 2 ? 'light' : 'mid')).join('') + checker(33, 40, 7) + checker(33, 27, 7) + sweep('M7 26Q10 8 23 17', 23, 17, 35) + sweep('M59 26Q56 8 43 17', 43, 17, 145)),
      // a safe place on their side: an anchor among their checkers
      floored([0, 1, 2, 3].map(i => spike(1 + i * 16, 16, 27, -1, i % 2 ? 'mid' : 'light')).join('') + [9, 41, 57].map(x => checker(x, 7, 5.6, 0) + checker(x, 17, 5.6, 0)).join('') + checker(25, 7, 5.6) + checker(25, 17, 5.6) + dot(25, 29.4, 2.6, 'ink') + line('M25 32V44M19.5 35H30.5M15 37Q16 44.5 25 44.5T35 37', 'ink', 2.6)),
      // run, wait or attack: three ways to go
      floored(spike(21.5, 23, 12, 49, 'light') + sweep('M24 34H9', 9, 34, 180) + sweep('M33 21V7', 33, 7, -90) + sweep('M42 34H57', 57, 34, 0) + checker(33, 34, 9)),
      // taking a risk on purpose: one alone, within reach
      floored([0, 1, 2].map(i => spike(-2 + i * 23, 23, 13, 49, i % 2 ? 'light' : 'mid')).join('') + `<g stroke-dasharray="1 5">${line('M12 26Q28 2 45 22', 'paper', 2.6)}</g>` + checker(10, 39, 7.5, 0) + dot(48, 35, 12.5, 'sun') + checker(48, 35, 8.5)),
      // bringing them home well: into the tray, two by two
      floored([0, 1, 2].map(i => spike(i * 14, 14, 18, 49, i % 2 ? 'light' : 'mid')).join('') + box(44, -2, 3.4, 54, 0, 'wood') + box(60.6, -2, 6, 54, 0, 'wood') + box(47.4, -2, 13.2, 54, 0, 'mid') + [22, 26.6, 31.2, 35.8, 40.4].map(y => box(49.5, y, 9, 3.2, 1, 'ink')).join('') + [7, 21, 35].map(x => checker(x, 41, 6) + checker(x, 30, 6)).join('') + sweep('M35 19Q40 6 53 14', 53, 14, 32, 'paper', 2.2)),
    ],

    chess: () => [
      // the board
      squares(16.5) + [-4, -2, -3, -5].map((n, i) => man(n, 8.25 + i * 16.5, 8, 16.5)).join('') + [4, 2, 3, 5].map((n, i) => man(n, 8.25 + i * 16.5, 40, 16.5)).join(''),
      // rook, bishop and queen
      line('M33 24V-9M33 24H80M33 24H-9M33 24L70-13M33 24L-4-13M33 24L70 61M33 24L-4 61', 'light', 3) + man(4, 12, 29, 25) + man(3, 54, 29, 25) + man(5, 33, 25, 38),
      // knight, king and pawn: the knight jumps
      squares(16.5, 0, 31.5) + `<g stroke-dasharray="1 5">${line('M24 14Q40-4 55 28', 'paper', 2.6)}</g>` + man(-1, 38, 30, 21) + man(2, 15, 27, 35) + dot(56, 37, 4.5, 'sun'),
      // what pieces are worth
      line('M33 9V43M22 44H44', 'ink', 2.6) + line('M12 16L54 5', 'ink', 2.4) + line('M12 16L4 34M12 16L20 34M54 5L47 21M54 5L61 21', 'ink', 1) + man(4, 12, 24.5, 21) + man(-1, 54, 12, 19) + p('M2 34H22Q20 40 12 40T2 34ZM44 21H64Q62 27 54 27T44 21Z', 'gold') + dot(33, 9, 2.6, 'sun'),
      // keeping pieces safe
      p('M33 0Q43 6 54 6Q56 34 33 49Q10 34 12 6Q23 6 33 0Z', 'ink') + p('M33 3Q42 8 51.5 8.3Q52.5 32 33 45.5Q13.5 32 14.5 8.3Q24 8 33 3Z', 'gold') + p('M33 3Q42 8 51.5 8.3Q52.5 32 33 45.5Z', 'sun') + man(2, 33, 23, 31),
      // check and checkmate: the king falls
      squares(16.5, 0, -1.5) + man(-5, 15, 21, 38) + man(6, 46, 32, 36, 78),
      // special moves: castling
      squares(16.5, 0, 31.5) + man(6, 18, 30, 32) + man(4, 49, 32, 27) + sweep('M50 16Q43 4 28 8', 28, 8, 165),
      // two things at once
      squares(16.5, 0, -1.5) + sweep('M27 26L19 18', 19, 18, 225) + sweep('M39 26L47 18', 47, 18, -45) + man(-4, 10, 11, 21) + man(-5, 56, 11, 21) + man(2, 33, 32, 31),
      // starting a game
      dot(33, 28, 19, 'gold') + sparks(33, 28, 21, [-60, -30, 0, 30, 60], 'paper') + p('M-1 37H67V49H-1Z', 'wood') + [7, 20, 46, 59].map(x => man(1, x, 36, 20)).join('') + man(1, 33, 25, 26),
      // finishing: nowhere left to go
      squares(16.5, 0, -1.5) + line('M12 7H44M12 23.5H66', 'sun', 2.4) + man(4, 8.5, 7, 17) + man(4, 8.5, 24, 17) + man(-6, 55, 8, 18) + man(6, 41.5, 40, 17),
      // before every move: their piece looks down the diagonal at yours
      squares(16.5) + `<g stroke-dasharray="1 5">${line('M17 14L42 31', 'sun', 3)}</g>` + dot(48, 30, 16, 'sun') + dot(48, 30, 13.4, 'gold') + man(-3, 11, 13, 23) + man(4, 48, 30, 21),
      // more ways to win a piece: through the king to the rook behind it
      squares(16.5, 0, -1.5) + line('M12 24H64', 'sun', 3) + man(4, 10, 23, 26) + man(-6, 35, 22, 27) + man(-4, 57, 23, 22),
      // checkmates to know: shut in on the back row
      squares(16.5, 0, -1.5) + line('M12 9H42', 'sun', 3) + man(4, 9, 9, 18) + man(-6, 50, 10, 18) + [34, 49.5].map(x => man(-1, x, 28, 19)).join('') + man(-1, 62, 28, 19) + man(6, 12, 40, 18),
      // good trades: one for one
      squares(16.5, 0, 31.5) + man(5, 17, 27, 33) + man(-5, 49, 27, 33) + sweep('M33 4.5Q39 4.5 44 8', 44, 8, 38) + sweep('M33 4.5Q27 4.5 22 8', 22, 8, 142),
      // making a plan: an open column
      squares(16.5) + box(24.75, 0, 16.5, 48, 0, 'light') + sweep('M33 24V6', 33, 6, -90, 'sun', 2.6) + man(4, 33, 36, 25) + [8.5, 57.5].map(x => man(-1, x, 11, 19) + man(1, x, 39, 19)).join(''),
      // kings and pawns: walking to the far side together
      squares(16.5, 0, -1.5) + `<g stroke-dasharray="1 5">${line('M45 24V17', 'sun', 2.8)}</g>` + man(6, 21, 27, 32) + man(1, 45, 35, 23) + p('M36 15V4.5L40.5 9L45 2.5L49.5 9L54 4.5V15Z', 'ink') + p('M37.6 13.4V8L40.8 11.2L45 5.2L49.2 11.2L52.4 8V13.4Z', 'gold'),
    ],

    go: () => [
      // the board and the stones
      plank + net(12, 9, 0) + [[21, 12], [45, 12], [21, 36], [45, 36]].map(([x, y]) => dot(x, y, 1.5, 'edge')).join('') + stones(6, [[21, 24], [33, 12], [45, 36]], [[33, 24], [45, 24], [21, 36]]),
      // free sides
      plank + net(16, 1, 8) + checker(33, 24, 9) + [[33, 8], [33, 40], [17, 24], [49, 24]].map(([x, y]) => dot(x, y, 4.5, 'wood') + dot(x, y, 3.4, 'sun')).join(''),
      // capturing: the stone in the middle is lifted off
      plank + net(14, 12, 12) + stones(7, [[26, 12], [12, 26], [40, 26], [26, 40]]) + dot(26, 26, 1.8, 'edge') + `<g stroke-dasharray="1 4.5">${line('M28 24Q36 10 47 10', 'sun', 2.4)}</g>` + checker(55, 11, 7.5, 0),
      // where you cannot play
      plank + net(14, 5, 10) + stones(7, [], [[33, 10], [19, 24], [47, 24], [33, 38]]) + line('M29 20L37 28M37 20L29 28', 'sun', 3),
      // staying alive: two eyes
      plank + net(11, 0, 2) + stones(5.7, [0, 1, 2, 3, 4].flatMap(i => [0, 1, 2].map(j => [11 + i * 11, 13 + j * 11])).filter(([x, y]) => y !== 24 || (x !== 22 && x !== 44))) + dot(22, 24, 3, 'sun') + dot(44, 24, 3, 'sun'),
      // joining and cutting
      plank + net(12, 9, 0) + stones(6, [[9, 24], [21, 24], [45, 24], [57, 24]], [[33, 12], [33, 36]]) + dot(33, 24, 5.2, 'wood') + line('M28.8 24A4.2 4.2 0 1 0 37.2 24A4.2 4.2 0 1 0 28.8 24Z', 'sun', 2.2),
      // taking space: a corner
      plank + p('M8 9H41V42H8Z', 'back') + net(11, 8, 9, { left: 8, bottom: 42 }) + line('M8 0V42H66', 'ink', 2) + stones(5.7, [[8, 9], [19, 9], [30, 9], [41, 20], [41, 31], [41, 42], [41, 9]]),
      // the end of the game: whose is whose
      box(0, 0, 33, 48, 0, 'dark') + box(33, 0, 33, 48, 0, 'wood') + line('M5 4V48M16 4V48M50 4V48M61 4V48M0 4H66M0 14H66M0 24H66M0 34H66M0 44H66', 'edge', 1) + stones(5.2, [4, 14, 24, 34, 44].map(y => [27.5, y]), [4, 14, 24, 34, 44].map(y => [38.5, y])) + [14, 24, 34].map(y => box(8, y - 2.5, 5, 5, .5, 'ink') + box(52, y - 3.5, 7, 7, 1, 'ink') + box(53, y - 2.5, 5, 5, .5, 'paper')).join(''),
      // chasing a stone: white runs down the steps to the edge
      plank + net(11, 0, 2) + stones(5.2, [[11, 13], [22, 2], [33, 2], [22, 24], [44, 13], [33, 35], [55, 24]], [[22, 13], [33, 13], [33, 24], [44, 24], [44, 35]]) + dot(55, 35, 4, 'sun'),
      // catching without touching: the net
      plank + net(13, 7, 11) + stones(6.3, [[20, 24], [33, 11], [46, 11], [20, 37], [46, 37]], [[33, 24]]) + line('M46 28A9 9 0 1 0 46.1 28Z', 'sun', 2.4),
      // eyes that are not real: one whole, one crossed out
      plank + net(11, 0, 2) + stones(5.2, [[0, 13], [11, 13], [22, 13], [0, 24], [22, 24], [22, 35], [11, 35], [0, 35], [33, 13], [44, 35], [55, 35], [55, 24], [55, 13]], [[44, 13]]) + dot(11, 24, 3, 'sun') + line('M29 20L37 28M37 20L29 28', 'sun', 2.8) + checker(44, 24, 5.2),
      // shapes that live and die: the point that holds five together
      plank + net(11, 0, 2) + stones(5.2, [[22, 2], [33, 2], [44, 2], [11, 13], [22, 13], [44, 13], [55, 13], [11, 24], [55, 24], [11, 35], [22, 35], [44, 35], [55, 35], [22, 46], [33, 46], [44, 46]]) + [[33, 13], [22, 24], [44, 24], [33, 35]].map(([x, y]) => dot(x, y, 2, 'edge')).join('') + dot(33, 24, 4, 'sun'),
      // races: two groups side by side, counted down
      plank + net(12, 9, 0) + stones(5.7, [12, 24, 36].map(y => [33, y]), [12, 24, 36].map(y => [21, y])) + [12, 24, 36].map(y => dot(9, y, 2.8, 'ink') + dot(45, y, 2.8, 'sun')).join(''),
      // the first ten moves: a wide board with little on it
      plank + net(8, 1, 0) + stones(3.9, [[33, 24], [49, 32], [25, 8]], [[17, 16], [17, 32]]) + line('M25 1.5A6.5 6.5 0 1 0 25.1 1.5Z', 'sun', 2),
      // which move matters most: three points, one the biggest
      plank + net(12, 9, 0) + stones(5.7, [[9, 36], [21, 36]], [[9, 12], [57, 36]]) + dot(21, 12, 2.4, 'sun') + dot(33, 36, 2.4, 'sun') + dot(45, 18, 8.5, 'sun') + dot(45, 18, 4.6, 'gold'),
      // is it really over: the gap in the wall
      box(0, 0, 30, 48, 0, 'dark') + box(30, 0, 36, 48, 0, 'wood') + net(11, 8, 2) + stones(5.2, [[30, 2], [30, 13], [30, 35], [30, 46]], [2, 13, 24, 35, 46].map(y => [41, y])) + line('M30 18.5A5.5 5.5 0 1 0 30.1 18.5Z', 'sun', 2.4),
    ],

    mahjong: () => [
      // meet the tiles
      tile(12, 26, -9, 'd1', 1.02) + tile(54, 26, 9, 'east', 1.02) + tile(33, 23, 0, 'b3', 1.25),
      // build sets: three in a row
      p('M-1 38H67V49H-1Z', 'mid') + tile(13, 24, 0, 'd1', 1.1) + tile(33, 24, 0, 'd2', 1.1) + tile(53, 24, 0, 'd3', 1.1),
      // take a turn: draw one
      [7, 20, 33].map(x => hidden(x, 6, 0, .72)).join('') + sweep('M47 5Q60 6 57 17', 57, 17, 105, 'paper') + ['b3', 'd2', 'east'].map((f, i) => tile(9 + i * 14, 38, 0, f, .74)).join('') + tile(55, 32, 8, 'd1', .8),
      // call a discard
      tile(13, 31, 0, 'red', 1) + tile(32, 31, 0, 'red', 1) + tile(53, 19, 18, 'red', 1) + sparks(53, 19, 16, [-45, -20], 'sun') + sweep('M57 38Q53 45 45 41', 45, 41, 205, 'paper'),
      // win the round
      dot(33, 34, 25, 'gold') + sparks(33, 34, 27, [-64, -42, 42, 64], 'paper') + p('M-1 42H67V49H-1Z', 'mid') + tile(10, 34, 0, 'd1', .75) + tile(24.5, 34, 0, 'd2', .75) + tile(39, 34, 0, 'd3', .75) + tile(55.5, 27, 6, 'red', .8),
      // seats and the deal: the table from above
      box(11, 2, 44, 44, 3, 'ink') + box(12.5, 3.5, 41, 41, 2, 'green') + [0, 90, 180, 270].map(a => turned(33, 24, a, box(-13, 14.5, 26, 4.5, 1, 'paper'))).join('') + tile(33, 23, 0, 'east', .78) + sweep('M59 34Q64 24 59 14', 59, 14, -112),
      // score the hand: the counting sticks
      [[25, 36, -4, 1], [31, 26, 5, 3], [27, 15, -7, 1]].map(([x, y, a, n]) => turned(x, y, a, box(-24, -3.7, 48, 7.4, 3.7, 'ink') + box(-22.8, -2.5, 45.6, 5, 2.5, 'paper') + Array.from({ length: n }, (_, i) => dot((i - (n - 1) / 2) * 6, 0, 1.8, 'sun')).join(''))).join('') + tile(54, 25, 9, 'red', .95),
      // your first game
      climb(tile(17, 37, -10, 'd1', .52) + tile(30, 40, 12, 'red', .52)),
      // chi: the last of three comes from the left
      p('M-1 40H67V49H-1Z', 'mid') + tile(31, 30, 0, 'd1', .95) + tile(51, 30, 0, 'd2', .95) + tile(12, 16, -90, 'd3', .82) + sweep('M7 29Q8 40 17 38', 17, 38, -12, 'paper'),
      // a pattern: the list, with its seal
      turned(24, 25, -5, box(-17.2, -21.2, 34.4, 42.4, 2.5, 'ink') + box(-16, -20, 32, 40, 1.5, 'paper') + line('M-10-12H10M-10-5H10M-10 2H4M-10 9H1', 'shade', 2.6)) + turned(33, 34, -8, box(-7.5, -7.5, 15, 15, 2, 'sun') + line('M-3.6-3H3.6V1.6H-3.6ZM0-5V5', 'paper', 1.5)) + tile(53, 21, 8, 'red', .92),
      // riichi: the tile lies sideways, and the stick goes down
      p('M-1 38H67V49H-1Z', 'mid') + tile(9, 32, 0, 'none', .78) + tile(54, 32, 0, 'none', .78) + tile(31, 34, 90, 'd1', .86) + turned(34, 11, -7, box(-24, -3.9, 48, 7.8, 3.9, 'ink') + box(-22.8, -2.7, 45.6, 5.4, 2.7, 'paper') + dot(0, 0, 2.3, 'sun')),
      // dora: one tile turned up in the wall
      dot(33, 21, 18, 'gold') + sparks(33, 21, 19, [-62, -31, 0, 31, 62], 'paper') + p('M-1 40H67V49H-1Z', 'mid') + [6, 60].map(x => hidden(x, 33, 0, .8)).join('') + tile(33, 25, 0, 'd3', 1.2),
      // furiten: what you threw comes between you and the win
      [12, 27].map((x, i) => tile(x, 33, 0, i ? 'd3' : 'd2', .85)).join('') + tile(52, 18, 10, 'd1', .9) + line('M42 32L62 4', 'paper', 5.6) + line('M42 32L62 4', 'sun', 3) + sweep('M52 38Q46 45 38 42', 38, 42, 200, 'paper'),
      // playing safe: a roof over your tile
      [[7, 7], [20, 2], [49, 3], [61, 10], [4, 25], [62, 28]].map(([x, y]) => line(`M${x} ${y}l-2.5 7`, 'light', 2)).join('') + line('M33 6V38Q33 44 28 43', 'ink', 2) + p('M10 25Q12 7 33 7T56 25Q52 20.5 48 25Q44 20.5 40.7 25Q37 20.5 33 25Q29 20.5 25.3 25Q22 20.5 18 25Q14 20.5 10 25Z', 'sun') + p('M25.3 25Q26 12 33 7Q40 12 40.7 25Q37 20.5 33 25Q29 20.5 25.3 25Z', 'gold') + tile(46, 38, 6, 'd1', .62),
      // what a hand pays: each step is twice the last
      p('M-1 42H67V49H-1Z', 'mid') + [[12, 1], [33, 3], [54, 6]].map(([x, n]) => Array.from({ length: n }, (_, i) => box(x - 9, 36.4 - i * 6, 18, 6.6, 3.2, 'ink') + box(x - 7.9, 37.5 - i * 6, 15.8, 4.4, 2.2, 'paper') + dot(x, 39.7 - i * 6, 1.5, 'sun')).join('')).join(''),
      // which shape is stronger: open on both sides
      tile(24, 25, 0, 'd1', 1) + tile(42, 25, 0, 'd2', 1) + sweep('M13 36Q3 30 5 18', 5, 18, -80) + sweep('M53 36Q63 30 61 18', 61, 18, -100),
      // too many pieces: one falls off the edge
      p('M-1 38H45V49H-1Z', 'mid') + [6, 20, 34].map((x, i) => tile(x, 27, 0, ['d1', 'd2', 'd3'][i], .8)).join('') + tile(55, 30, 28, 'b3', .8) + sweep('M41 8Q55 5 58 14', 58, 14, 80, 'paper'),
      // call it, or leave it: one on offer
      tile(17, 26, -8, 'red', 1) + tile(35, 26, 2, 'red', 1) + dot(55, 14, 10.5, 'ink') + dot(55, 14, 9.2, 'gold') + write(55, 19, 14, '?'),
      // choose what to wait for: two ways on
      tile(15, 25, 0, 'd1', 1.05) + sweep('M28 21Q38 9 49 10', 49, 10, 5) + sweep('M28 29Q38 41 49 39', 49, 39, -5, 'paper') + tile(59, 11, 0, 'd2', .6) + tile(59, 38, 0, 'd3', .6),
      // reading their discards: rows of tiles, and one that stands out
      p('M-1-1H67V49H-1Z', 'mid') + dot(41, 36, 12, 'gold') + [0, 1].map(r => [0, 1, 2, 3].map(c => r && c === 2 ? '' : tile(9 + c * 16, 13 + r * 23, 0, ['d1', 'b3', 'east', 'd2', 'b3', 'd3', '', 'red'][r * 4 + c], .62)).join('')).join('') + tile(41, 36, 0, 'east', .72),
    ],

    cribbage: () => [
      // the race
      turned(33, 27, -7, box(-40, -14, 80, 28, 2, 'ink') + box(-40, -12.7, 80, 25.4, 1, 'gold') + line('M-40 0H40', 'ink', .9) + [-26, -19, -12, -5, 2, 9, 16, 23].map(x => [-8.5, -4, 4, 8.5].map(y => dot(x, y, 1.3, 'ink')).join('')).join('')) + line('M37 20L39 4', 'ink', 5) + line('M37 20L39 4', 'sun', 2.8) + line('M22 35L23 18', 'ink', 5) + line('M22 35L23 18', 'paper', 2.8),
      // fifteens
      card(17, 26, -9, '10', 's', 1.15) + card(49, 26, 9, '5', 'h', 1.15) + dot(33, 12, 9.5, 'ink') + dot(33, 12, 8.2, 'gold') + write(33, 16, 11, '15'),
      // pairs and runs
      card(11, 28, -18, '6', 'h', 1) + card(25, 24, -6, '6', 's', 1) + card(40, 24, 6, '7', 'd', 1) + card(55, 28, 18, '8', 'c', 1),
      // count a hand: four cards and the starter
      back(33, 14, 0, .8) + card(33, 12, 0, '5', 'd', .8) + card(8.5, 35, -5, '4', 's', .74) + card(24.8, 36, -2, '5', 'h', .74) + card(41.2, 36, 2, '6', 'c', .74) + card(57.5, 35, 5, 'J', 'd', .74),
      // throwing to the crib
      back(24, 16, -16, .92) + back(43, 13, 14, .92) + box(9, 27, 48, 30, 2, 'ink') + box(10.3, 28.3, 45.4, 30, 1, 'gold') + box(10.3, 28.3, 45.4, 5, 1, 'sun') + sparks(33, 40, 34, [-46, 46], 'paper'),
      // playing to 31: each card climbs
      `<g stroke-dasharray="3 4">${line('M-2 6H40', 'sun', 2.2)}</g>` + card(9, 45, 0, '9', 'c', .8) + card(23, 38, 0, '10', 'h', .8) + card(37, 31, 0, '4', 's', .8) + card(54, 21, 0, '8', 'd', .95) + write(14, 21, 14, '31'),
      // your first game
      climb(card(16, 38, -12, 'J', 'h', .5) + card(28, 40, 10, '5', 's', .5)),
      // what to lead: a small card goes out first
      back(12, 38, -12, .8) + back(24, 36, -2, .8) + card(44, 24, 9, '4', 's', 1.15) + sweep('M15 17Q18 7 28 9', 28, 9, 12),
      // traps: they pair it, and the third one is waiting
      card(15, 25, -10, '3', 'd', 1) + card(33, 23, 0, '3', 'c', 1) + dot(52, 25, 17, 'sun') + card(51, 25, 10, '3', 'h', 1),
      // which two to throw: four stay, two go
      [6, 17, 28, 39].map((x, i) => back(x, 30, -9 + i * 6, .82)).join('') + sweep('M42 12Q50 5 58 12', 58, 12, 45) + card(50, 33, 6, 'K', 'c', .78) + card(59, 35, 16, '3', 'd', .78),
      // counting without missing any: every pair joined
      line('M15 14L51 14M15 14L51 34M15 34L51 14M15 34L51 34', 'sun', 2.4) + card(13, 13, 0, '4', 'c', .72) + card(13, 36, 0, '4', 'd', .72) + card(53, 13, 0, '5', 'h', .72) + card(53, 36, 0, '5', 's', .72),
      // playing to the score: the last holes
      box(-4, 15, 74, 22, 2, 'ink') + box(-4, 16.3, 74, 19.4, 1, 'gold') + [5, 14, 23, 32, 41].map(x => dot(x, 21, 1.6, 'ink') + dot(x, 31, 1.6, 'ink')).join('') + box(49, 12, 2.4, 28, 0, 'ink') + dot(59, 26, 6, 'ink') + dot(59, 26, 4.4, 'sun') + line('M32 21L34 4', 'ink', 5) + line('M32 21L34 4', 'sun', 2.8) + line('M41 31L43 14', 'ink', 5) + line('M41 31L43 14', 'paper', 2.8),
    ],

    hanafuda: () => [
      // flowers and months
      flower(12.5, 26, -8, 'cherry', .95) + flower(53.5, 26, 8, 'maple', .95) + flower(33, 24, 0, 'iris', 1.12),
      // taking cards: one month matches
      flower(21, 27, -6, 'plum', 1.05) + flower(40, 25, 10, 'plum', 1.05) + sparks(39, 25, 17, [58, 82, 106], 'paper'),
      // four kinds of card
      ['moon', 'bird', 'ribbon', 'pine'].map((k, i) => flower(9 + i * 16, i % 2 ? 29 : 19, 0, k, .76)).join(''),
      // making a set
      flower(19, 25, -7, 'moon', 1.22) + flower(47, 25, 7, 'cup', 1.22),
      // koi-koi: the carp jumps
      dot(52, 12, 7, 'gold') + p('M13 36Q10 12 33 7Q45 5 51 14Q43 14 38 20Q30 28 25 36Z', 'ink') + p('M14.5 35Q12 14 33 8.7Q43 7 48.5 13Q41 14 36.5 19Q29 27 24 35Z', 'paper') + p('M19 17Q25 11 32 9L34 15Q27 20 24 25ZM15 28L23 29L22 35H14.8Z', 'sun') + p('M28 9Q26 1 36 2Q38 5 38 8Z', 'sun') + p('M32 23Q40 24 41 31Q33 31 28 28Z', 'sun') + dot(43, 11.5, 1.3, 'ink') + dot(8, 28, 1.8, 'paper') + dot(4, 21, 1.3, 'paper') + dot(33, 33, 1.5, 'paper') + p('M-1 36Q8 31 17 35T35 36T53 36T71 36V49H-1Z', 'mid') + line('M4 43Q11 39 18 43M40 43Q47 39 54 43', 'light', 1.6),
      // your first game
      climb(flower(16, 37, -12, 'moon', .5) + flower(28, 39, 10, 'cherry', .5)),
      // which cards to take first: the cup and its two partners
      flower(15, 26, -12, 'moon', 1) + flower(51, 26, 12, 'curtain', 1) + flower(33, 23, 0, 'cup', 1.12),
      // what are they collecting: two ribbons, and room for a third
      flower(13, 24, -4, 'ribbon', 1.02) + flower(33, 24, 3, 'ribbon', 1.02) + `<g stroke-dasharray="3.2 4">${line('M44.5 8H62.5V40H44.5Z', 'paper', 2.2)}</g>` + write(53.5, 30, 17, '?', 'paper'),
      // counting the months: three of four seen
      [10, 25, 40].map((x, i) => flower(x, 24, 0, 'iris', .72)).join('') + back(56, 24, 0, .78),
      // koi-koi or stop: two ways to go
      box(-1, 38, 68, 11, 0, 'green') + box(30.4, 5, 5.2, 38, 1, 'ink') + box(31.7, 6, 2.6, 36, .5, 'wood') + p('M20 8H51L59 14.5L51 21H20Z', 'ink') + p('M21.4 9.4H50.4L56.8 14.5L50.4 19.6H21.4Z', 'sun') + p('M46 22H15L7 28.5L15 35H46Z', 'ink') + p('M44.6 23.4H15.6L9.2 28.5L15.6 33.6H44.6Z', 'paper'),
    ],

    durak: () => [
      // cards and trumps: the card turned up under the deck
      card(44, 25, 90, 'K', 'h', 1.1) + back(20, 26, 0, 1.2) + back(18, 24, 0, 1.2),
      // beating a card
      card(26, 27, -8, '8', 'c', 1.15) + card(42, 23, 14, 'Q', 'c', 1.15),
      // attacking
      line('M3 14H17M0 24H13M4 34H15', 'paper', 2.4) + card(33, 25, 12, '6', 's', 1.15) + card(53, 26, 18, '6', 'd', 1.0),
      // taking the cards
      card(13, 18, -16, '8', 's', .85) + card(32, 14, 4, '10', 's', .85) + card(50, 18, 15, '10', 'h', .85) + sweep('M58 30Q52 43 33 43', 33, 43, 180, 'sun', 3) + sweep('M8 30Q12 38 20 41', 20, 41, 25, 'sun', 3),
      // drawing
      back(17, 25, 0, 1.12) + back(15, 23, 0, 1.12) + sweep('M30 9Q43 3 50 12', 50, 12, 55, 'paper') + card(48, 32, 10, '9', 'd', 1),
      // the end: somebody is the fool
      p('M17 38Q17 24 6 23Q2 24 3 30Q-1 14 13 12Q24 12 28 22Q28 8 36 4Q40 2 44 7Q36 10 39 22Q44 12 54 13Q66 16 62 31Q62 24 58 24Q49 25 49 38Z', 'ink') + p('M18.5 36Q18 23 7 21.5Q9 14 14 13.5Q23 14 27 25L28 36Z', 'sun') + p('M28.8 36L29 24Q29 10 36 5.5Q39 4 41.5 6.8Q35 11 38 24L38 36Z', 'gold') + p('M38.8 36L39.5 25Q44 14 53 14.5Q60 15.5 61 23Q48 22 47.5 36Z', 'sun') + box(15, 34, 36, 7, 2, 'ink') + box(16.3, 35.3, 33.4, 4.4, 1, 'paper') + [[4, 31], [44, 9], [62, 32]].map(([x, y]) => dot(x, y, 3.6, 'ink') + dot(x, y, 2.5, 'gold')).join(''),
      // passing it back
      card(22, 25, -5, '7', 'h', .95) + card(44, 25, 5, '7', 'c', .95) + sweep('M12 7Q33-4 53 6', 53, 6, 25) + sweep('M54 42Q33 53 13 43', 13, 43, 207),
      // what to save
      card(25, 24, -8, 'A', 'h', 1.25) + line('M42 27V21A7 7 0 0 1 56 21V27', 'ink', 5) + line('M42 27V21A7 7 0 0 1 56 21V27', 'paper', 2.4) + box(37, 25, 24, 19, 3, 'ink') + box(38.3, 26.3, 21.4, 16.4, 2, 'gold') + dot(49, 32.5, 2.5, 'ink') + line('M49 33V38', 'ink', 2.2),
      // your first game
      climb(card(16, 38, -12, '6', 'd', .5) + card(28, 40, 10, 'A', 's', .5)),
      // more than two players
      `<ellipse cx="33" cy="24" rx="21" ry="15" style="fill:var(--l-ink)"/><ellipse cx="33" cy="24" rx="19.7" ry="13.7" style="fill:var(--l-green)"/>` + [[33, 43, 0], [8, 22, 90], [33, 4, 0], [58, 22, 90]].map(([x, y, a]) => turned(x, y, a, back(-6, 0, -14, .5) + back(6, 0, 14, .5) + back(0, -1, 0, .5))).join('') + card(33, 24, 6, '9', 'h', .62),
      // the six of trumps
      card(46, 25, -90, 'A', 'd', .95) + back(58, 25, 0, .95) + card(16, 25, -6, '6', 'd', 1.1) + sweep('M27 9Q34 3 42 9', 42, 9, 45) + sweep('M42 40Q35 47 28 41', 28, 41, 215),
      // two against two
      person(9, 14, 'ink') + person(20, 27, 'ink') + person(57, 14, 'sun') + person(46, 27, 'sun') + card(33, 14, 0, '7', 's', .7),
      // what to keep: the low card goes, the trump stays
      card(17, 26, -8, 'K', 'h', 1.15) + card(39, 21, 8, '6', 'c', .9) + sweep('M50 13Q60 17 60 29', 60, 30, 90, 'paper', 2.8),
      // taking on purpose
      back(9, 27, -16, .95) + back(17, 25, -4, .95) + back(26, 27, 9, .95) + card(50, 17, 10, 'Q', 'h', .85) + sweep('M55 35Q50 43 38 40', 37, 39.5, 195, 'sun', 3),
      // making them spend trumps: a low club, and the trump it cost
      card(24, 24, -6, '8', 'c', 1.2) + card(39, 25, 14, 'J', 'h', 1.2) + sparks(39, 25, 21, [62, 86, 110], 'paper'),
      // remembering what has gone
      p('M12 25Q8 10 24 9Q32 0 43 7Q60 5 58 20Q64 33 49 35Q38 43 28 36Q10 39 12 25Z', 'ink') + p('M13.5 25Q10 11.5 24.5 10.5Q32 2 42.6 8.6Q58 7 56.4 20.5Q62 31.5 48.5 33.5Q38 41 28.5 34.5Q12 37 13.5 25Z', 'paper') + dot(11, 39, 3.4, 'ink') + dot(11, 39, 2.1, 'paper') + dot(5, 45, 2.2, 'ink') + dot(5, 45, 1.1, 'paper') + card(28, 22, -7, 'J', 'd', .66) + card(43, 21, 7, 'A', 's', .66),
      // the last few cards: the sand is nearly through
      p('M8 5H34V9Q34 17 24.5 24Q34 31 34 39V43H8V39Q8 31 17.5 24Q8 17 8 9Z', 'ink') + p('M10.5 8H31.500V10Q31 16 21 23Q11 16 10.5 10ZM21 25Q31 32 31.5 38V40H10.5V38Q11 32 21 25Z', 'paper') + p('M16.5 18.8H25.5L21 22.500ZM11 40Q13 31 21 30T31 40Z', 'gold') + line('M21 23V31', 'gold', 1.4) + box(5, 2.5, 32, 5, 1.5, 'ink') + box(6.3, 3.7, 29.4, 2.6, .8, 'wood') + box(5, 40.5, 32, 5, 1.5, 'ink') + box(6.3, 41.7, 29.4, 2.6, .8, 'wood') + card(51, 25, 8, '7', 'd', .95),
    ],
  };
  const made = {}; // each game's pictures are made once, when its list is first shown
  const all = game => made[game] || (made[game] = ALL[game] ? ALL[game]() : []);
  const picture = (game, i) => all(game)[i] ? `<svg viewBox="0 0 66 48" aria-hidden="true"><rect width="66" height="48" style="fill:var(--l-back)"/>${all(game)[i]}</svg>` : '';
  return { draw: picture, count: game => all(game).length };
})();
if (typeof module !== 'undefined') module.exports = lessonArt;
