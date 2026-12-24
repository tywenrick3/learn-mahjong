// seasons.js — what the time of year does to the scenery: snow, blossom, high summer, turning leaves.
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
  const far = d => p(d, 'far') + (TINT[now] ? p(d, TINT[now][0], ` opacity="${TINT[now][1]}"`) : '');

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

  return { now, by, far, pine, tree, grown, cloud, gulls, geese, flower, maple, dots, air, water, p, line, at };
})();
if (typeof module !== 'undefined') module.exports = seasons;
