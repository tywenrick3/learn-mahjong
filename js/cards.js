// cards.js — playing cards as SVG, for every game that uses the ordinary pack.
// A card is a number from 0 to 51: suit * 13 + rank, where rank 0 is the ace.

const faces = (() => {
  const INK = '#22304a', RED = '#c23a2b'; // the same red as the mahjong tiles
  const SUITS = [ // clubs, diamonds, hearts, spades; drawn around 0,0 about 20 wide
    'M0-10.5a5 5 0 0 1 4.3 7.6a5 5 0 1 1-2.9 8.5L3 11h-6l1.6-5.4a5 5 0 1 1-2.9-8.5A5 5 0 0 1 0-10.5Z',
    'M0-11.5L8.5 0L0 11.5L-8.5 0Z',
    'M0 10.5C-13 1-10.5-9-5-9C-2-9 0-6.5 0-4.5C0-6.5 2-9 5-9C10.5-9 13 1 0 10.5Z',
    'M0-11C10-2 11 1.5 9 4.5C7 7.2 3 6.8 1.4 4.2L3 11H-3L-1.4 4.2C-3 6.8-7 7.2-9 4.5C-11 1.5-10-2 0-11Z'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const NAMES = ['Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King'];
  const SUIT_NAMES = ['clubs', 'diamonds', 'hearts', 'spades'];
  const rank = c => c % 13, suit = c => Math.floor(c / 13), hue = c => suit(c) === 1 || suit(c) === 2 ? RED : INK;
  const pip = (c, x, y, k) => `<path d="${SUITS[suit(c)]}" transform="translate(${x} ${y}) scale(${k})" fill="${hue(c)}"/>`;
  // Jack, queen and king are a boat, the moon and the mountain, and each suit is a season:
  // clubs spring, diamonds summer, hearts autumn, spades winter. The ace has its season inside the pip.
  const PAPER = '#f5eedf', PINK = '#e39a8e', GOLD = '#e0ab4a', RUST = '#d9793a', ICE = '#a9c4cf';
  const TINT = ['#f3c9bd', '#efcb80', '#eba869', '#c9dae0'];
  const P = (d, f) => `<path d="${d}" fill="${f}"/>`, O = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const L = (d, s, w = 3) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const at = (x, y, k, inner, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${inner}</g>`;
  const blossom = (f, eye) => [0, 72, 144, 216, 288].map(a => `<ellipse cy="-5.6" rx="4" ry="5.2" transform="rotate(${a})" fill="${f}"/>`).join('') + O(0, 0, 2.4, eye);
  const maple = f => P('M0 -14.5L2.8 -9L5.4 -10.4L4.4 -3.6L8.6 -7.8L9.6 -5.6L13.6 -6L11.8 -2L14 0L7.4 5L8.2 7.2L1.1 6.4L1.1 14L-1.1 14L-1.1 6.4L-8.2 7.2L-7.4 5L-14 0L-11.8 -2L-13.6 -6L-9.6 -5.6L-8.6 -7.8L-4.4 -3.6L-5.4 -10.4L-2.8 -9Z', f);
  const pine = f => P('M0-15L7-5H4L10 4H6L13 14H2V19H-2V14H-13L-6 4H-10L-4-5H-7Z', f);
  const COURT = {
    10: (h, s) => P('M50 62Q72 80 68 104L50 107ZM46 70Q28 84 31 104L46 107Z', TINT[s]) + L('M50 62Q72 80 68 104L50 107ZM46 70Q28 84 31 104L46 107Z', h) + P('M24 111H78L69 124H34Z', h) + [
      () => at(19, 76, .8, blossom(PINK, h)) + at(83, 98, .62, blossom(PINK, h), 30) + at(80, 66, .5, blossom(PINK, h), 50),
      () => O(20, 76, 8.5, GOLD) + L('M14 131H40M58 131H88', h, 2.6),
      () => at(18, 80, .72, maple(RUST), -25) + at(84, 70, .6, maple(RUST), 30) + at(85, 102, .5, maple(RUST), 75),
      () => L('M31 111.500H71', ICE, 3) + [[16, 72], [84, 64], [22, 95], [83, 88], [36, 59], [12, 112], [88, 110]].map(([x, y]) => O(x, y, 2.7, ICE)).join(''),
    ][s](),
    11: (h, s) => `<circle cx="50" cy="84" r="20" fill="${TINT[s]}" stroke="${h}" stroke-width="3"/>` + L('M18 116H82M28 126H72', h) + [
      () => L('M8 72Q30 82 44 98M27 82Q36 78 46 80', h, 3.4) + at(20, 76, .9, blossom(PINK, h)) + at(46, 79, .8, blossom(PINK, h), 20) + at(44, 100, .95, blossom(PINK, h), 40),
      () => L('M16 116Q18 94 12 76M24 116Q24 100 30 86M84 116Q82 96 89 80', h) + [[78, 62], [34, 61], [77, 98], [38, 106]].map(([x, y]) => O(x, y, 3.4, GOLD)).join(''),
      () => L('M76 116Q78 92 74 74M80 116Q84 98 88 88M24 116Q24 98 17 84', h, 2.4) + L('M74 74Q73 67 69 63M88 88Q90 83 90 78M17 84Q14 79 10 77', RUST, 6),
      () => at(20, 97, 1, pine(h)) + P('M20 82L27 92H23L20 89L17 92H13Z', ICE) + at(80, 101, .78, pine(h)) + P('M80 89.300L85.500 97H82.500L80 95L77.500 97H74.500Z', ICE),
    ][s](),
    12: (h, s) => [
      () => P('M12 123L46 66L61 90L68 81L90 123Z', h) + P('M46 66L59.500 87.500L52 84L46 93L40 84L33.500 87.500Z', PAPER) + L('M33.500 87L46 66L59.500 87.500', h, 2) + [[14, 9], [29, 7], [43, 9], [59, 7.500], [74, 9], [88, 7]].map(([x, r]) => O(x, 123, r, PINK)).join('') + L('M8 131H92', h),
      () => O(68, 72, 12, GOLD) + P('M12 123L46 66L61 90L68 81L90 123Z', h) + L('M20 131H80', h),
      () => P('M12 123L46 66L61 90L68 81L90 123Z', h) + P('M46 74L53 85.500L49 84L46 88.500L43 84L39 85.500Z', PAPER) + at(18, 118, .95, maple(RUST), -12) + at(50, 121, .85, maple(RUST), 10) + at(80, 118, .95, maple(RUST), 24),
      () => P('M12 123L46 66L61 90L68 81L90 123Z', h) + P('M46 71L59 91.500L68 86L80 109L72 104L65 113L57 102L47 114L38 102L28 110L24 108Z', PAPER) + [[18, 72], [76, 64], [88, 84], [14, 94], [35, 60]].map(([x, y]) => O(x, y, 2.7, ICE)).join('') + L('M8 131H92', h),
    ][s](),
  };
  const ACE = [
    () => at(50, 97, 1.6, blossom(PINK, PAPER)),
    () => `<path d="M33 95A17 17 0 0 1 67 95Z" fill="${GOLD}"/>` + L('M36 102H64M43 109H57', GOLD, 3.2),
    () => at(50, 88, 1.55, maple('#f0b264')),
    () => P('M50 73L59 86H55L63 98H58L67 110H33L42 98H37L45 86H41Z', PAPER) + [[33, 96], [67, 96], [50, 66]].map(([x, y]) => O(x, y, 2.6, ICE)).join(''),
  ];
  const middle = (c, r, h) => COURT[r] ? COURT[r](h, suit(c)) : r ? pip(c, 50, 94, 2.9) : pip(c, 50, 93, 3.5) + ACE[suit(c)]();
  const name = c => `${NAMES[rank(c)]} of ${SUIT_NAMES[suit(c)]}`;

  function face(c) {
    const r = rank(c), h = hue(c);
    return `<svg viewBox="0 0 100 140" aria-hidden="true"><text x="${r === 9 ? 24 : 21}" y="40" text-anchor="middle" font-family="'Zen Old Mincho', Palatino, serif" font-weight="700" font-size="40" ${r === 9 ? 'textLength="38" lengthAdjust="spacingAndGlyphs"' : ''} fill="${h}">${RANKS[r]}</text>
      ${pip(c, 80, 26, 1.15)}<g class="under" display="none">${pip(c, 21, 55, .85)}</g>${middle(c, r, h)}</svg>`;
  }
  // tap: make it a button. more: extra classes
  function card(c, { tap = false, more = '', off = false, label = '' } = {}) {
    if (c === null) return '<span class="card back"></span>';
    const inner = face(c), text = label || name(c);
    return tap ? `<button type="button" class="card ${more}" data-card="${c}" data-tap="${c}" aria-label="${text}" ${off ? 'disabled' : ''}>${inner}</button>`
      : `<span class="card ${more}" data-card="${c}" role="img" aria-label="${text}">${inner}</span>`;
  }
  return { card, name, rank, suit, hue, SUITS, RANKS, NAMES, SUIT_NAMES };
})();

if (typeof module !== 'undefined') module.exports = faces;
