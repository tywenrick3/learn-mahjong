// draw.js — cribbage cards and the peg board, as SVG

const draw = (() => {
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
  // Jack, queen and king are a boat, the moon and the mountain
  const COURT = {
    10: h => `<path d="M50 62Q72 80 68 104L50 107ZM46 70Q28 84 31 104L46 107Z" fill="none" stroke="${h}" stroke-width="3" stroke-linejoin="round"/><path d="M24 111H78L69 124H34Z" fill="${h}"/>`,
    11: h => `<circle cx="50" cy="84" r="19" fill="none" stroke="${h}" stroke-width="3"/><path d="M18 112H82M28 121H72" stroke="${h}" stroke-width="3" stroke-linecap="round"/>`,
    12: h => `<path d="M12 123L46 68L61 91L68 82L90 123Z" fill="${h}"/><path d="M46 75L57.5 92.5L51.5 90L46 98L40.5 90L34.5 92.5Z" fill="#f5eedf"/>`,
  };
  const name = c => `${NAMES[rank(c)]} of ${SUIT_NAMES[suit(c)]}`;

  function face(c) {
    const r = rank(c), h = hue(c);
    return `<svg viewBox="0 0 100 140" aria-hidden="true"><text x="${r === 9 ? 24 : 21}" y="40" text-anchor="middle" font-family="'Zen Old Mincho', Palatino, serif" font-weight="700" font-size="40" ${r === 9 ? 'textLength="38" lengthAdjust="spacingAndGlyphs"' : ''} fill="${h}">${RANKS[r]}</text>
      ${pip(c, 80, 26, 1.15)}${COURT[r] ? COURT[r](h) : pip(c, 50, 94, 2.9)}</svg>`;
  }
  // tap: make it a button. more: extra classes
  function card(c, { tap = false, more = '', off = false, label = '' } = {}) {
    if (c === null) return '<span class="card back"></span>';
    const inner = face(c), text = label || name(c);
    return tap ? `<button type="button" class="card ${more}" data-card="${c}" data-tap="${c}" aria-label="${text}" ${off ? 'disabled' : ''}>${inner}</button>`
      : `<span class="card ${more}" data-card="${c}" role="img" aria-label="${text}">${inner}</span>`;
  }

  // The board is a pier: three planks of forty holes, there and back and there
  // again. Each side walks its own lane with two pegs, the back one marking where
  // the last points started. Every plank across the pier holds five holes.
  const hole = (n, lane) => { // n: 0 to 121
    if (n === 0) return [16, 24 + lane * 27];
    if (n >= 121) return [1002, 24 + 2 * 60 + lane * 27];
    const row = Math.floor((n - 1) / 40), i = (n - 1) % 40, x = 46 + i * 21.4 + Math.floor(i / 5) * 13.4;
    return [row === 1 ? 1020.4 - x : x, 24 + row * 60 + lane * 27];
  };
  function board(scores, back, names) {
    const dots = [0, 1].map(l => Array.from({ length: 122 }, (_, n) => { const [x, y] = hole(n, l); return `<circle class="hole" cx="${x.toFixed(1)}" cy="${y}"/>`; }).join('')).join('');
    const peg = (n, l, front) => { const [x, y] = hole(n, l); return `<circle class="peg p${l} ${front ? 'front' : ''}" style="transform:translate(${x.toFixed(1)}px,${y}px)"/>`; };
    const planks = Array.from({ length: 7 }, (_, i) => `M${(46 + (i + 1) * 120.4 - 17.4).toFixed(1)} 3V192`).join(''); // between the fives
    const posts = [70, 363, 656, 950].map(x => `<rect x="${x - 9}" y="186" width="18" height="24" class="post"/>`).join('');
    return `<div class="cb-board"><svg viewBox="0 0 1020 210" role="img" aria-label="Peg board: you ${scores[0]}, ${names[1]} ${scores[1]}">${posts}<rect x="1.5" y="1.5" width="1017" height="192" rx="6" class="plank"/><path class="across" d="${planks}"/><path class="seam" d="M0 67.5H968M52 127.5H1020"/>${dots}
      ${[0, 1].map(l => peg(back[l], l, false) + peg(scores[l], l, true)).join('')}</svg></div>`;
  }
  return { card, board, hole, name, RANKS, NAMES, SUIT_NAMES };
})();
