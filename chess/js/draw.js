// draw.js — the pieces and the board. The squares are two shades of wood; the pieces
// are cut from ink with a paper rim, or paper with an ink rim, with one side in shade.

const draw = (() => {
  // Each piece in a box of 100: its outline, then the lines cut into it
  // The base is wider the more the piece is worth, and the collars are cut alike
  const foot = w => `M${50 - w} 90V84Q${50 - w} 78 ${56 - w} 78H${44 + w}Q${50 + w} 78 ${50 + w} 84V90Z`, FOOT = { 1: 22, 2: 26, 3: 24, 4: 27, 5: 28, 6: 28 };
  const SHAPE = {
    1: ['M50 20.5A13.5 13.5 0 0 1 58 45H61.5Q65 45 65 48.5T61.5 52H57.5Q58.5 66 67 78H33Q41.5 66 42.5 52H38.5Q35 52 35 48.5T38.5 45H42A13.5 13.5 0 0 1 50 20.5Z', ''],
    2: ['M30 78Q31 65 41 57Q47 52 46.5 46Q41 51 33 52L27 58Q19 57 17 49L31 29Q33 19 43 16L46 9L54 17Q75 24 76 54Q76.5 68 72 78Z', 'M57 25Q68 34 67.5 56'],
    3: ['M50 8.5A5.2 5.2 0 0 1 53.6 17.7Q57 20.5 59.7 24L49.5 36.5L53.5 40L63.4 29.6Q66.5 35.5 65.5 42Q64 49 58.5 53H62.5Q66 53 66 56.5T62.5 60H58.5Q60 70 68 78H32Q40 70 41.5 60H37.5Q34 60 34 56.5T37.5 53H41.5Q36 49 34.5 42Q33.5 29 46.4 17.7A5.2 5.2 0 0 1 50 8.5Z', ''],
    4: ['M28 17H38.5V24.5H45V17H55V24.5H61.5V17H72V36L64 43Q65 63 70.5 78H29.5Q35 63 36 43L28 36Z', 'M37 43H63'],
    5: ['M50 9A5.6 5.6 0 0 1 53.3 19.3L59 38L69.6 25A5 5 0 1 1 76.4 27.5L65 56H67Q70.5 56 70.5 59.5T67 63H63.5Q64.5 71 71 78H29Q35.5 71 36.5 63H33Q29.5 63 29.5 59.5T33 56H35L23.6 27.5A5 5 0 1 1 30.4 25L41 38L46.7 19.3A5.6 5.6 0 0 1 50 9Z', 'M34 48Q50 43.5 66 48'],
    6: ['M46.5 6.5H53.5V12.5H59.5V19.5H53.5V24.5Q61 26 62.5 32Q75.5 29 75.5 38.5Q74 48 65 56H67Q70.5 56 70.5 59.5T67 63H63.5Q64.5 71 71 78H29Q35.5 71 36.5 63H33Q29.5 63 29.5 59.5T33 56H35Q26 48 24.5 38.5Q24.5 29 37.5 32Q39 26 46.5 24.5V19.5H40.5V12.5H46.5Z', 'M32.5 50Q50 45 67.5 50'],
  };
  const EYE = 'M39.5 29.5A2.7 2.7 0 1 1 39.5 34.9A2.7 2.7 0 1 1 39.5 29.5Z';
  let cuts = 0; // each shaded side is cut to its piece, by a name of its own
  const piece = n => {
    const [body, cut] = SHAPE[Math.abs(n)], [fill, rim] = n < 0 ? ['ink', 'paper'] : ['paper', 'ink'], base = foot(FOOT[Math.abs(n)]), id = `ch-cut-${++cuts}`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><g style="fill:var(--${fill});stroke:var(--${rim})" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"><path d="${base}"/><path d="${body}"/><clipPath id="${id}"><path d="${base}${body}"/></clipPath><path clip-path="url(#${id})" stroke="none" d="${n < 0 ? 'M0 0H42Q33 40 38 60L27 92H0Z' : 'M57 0H100V100H64Q57 60 57 0Z'}" style="fill:var(--${n < 0 ? 'ink-light' : 'paper-shade'})"/><path d="${base}" fill="none"/><path d="${body}" fill="none"/>${cut ? `<path d="${cut}" fill="none"/>` : ''}</g>${Math.abs(n) === 2 ? `<path d="${EYE}" style="fill:var(--${rim})"/>` : ''}</svg>`;
  };

  const place = (s, flip) => flip ? [7 - s % 8, 7 - (s >> 3)] : [s % 8, s >> 3];
  // pieces: [[square, { id, piece }]]. marks: last [from, to], held, can [squares], told [squares], played [from, to], danger [squares], check
  function view(pieces, { flip = false, last = [], held = null, can = [], told = [], played = [], danger = [], check = -1, found = [], fell = -1, still = false } = {}) {
    const on = new Map(pieces), xy = s => place(s, flip).map(n => n * 10), rects = [];
    for (let s = 0; s < 64; s++) { const [x, y] = xy(s); rects.push(`<rect data-sq="${s}" x="${x}" y="${y}" width="10.05" height="10.05" class="${(s % 8 + (s >> 3)) % 2 ? 'ch-b' : 'ch-a'}"/>`); }
    const wash = (s, c) => { const [x, y] = xy(s); return `<rect x="${x}" y="${y}" width="10" height="10" class="${c}"/>`; };
    const names = Array.from({ length: 8 }, (_, i) => `<text x="${i * 10 + 9.2}" y="79.2" class="${i % 2 ? 'on-a' : 'on-b'}" text-anchor="end">${'abcdefgh'[flip ? 7 - i : i]}</text><text x=".7" y="${i * 10 + 2.7}" class="${i % 2 ? 'on-b' : 'on-a'}">${flip ? i + 1 : 8 - i}</text>`).join('');
    const mid = s => xy(s).map(n => n + 5), ring = (s, c, r = 4.5) => { const [x, y] = mid(s); return `<circle class="${c}" cx="${x}" cy="${y}" r="${r}"/>`; };
    const arrow = (ends, c) => { // from one square to the other
      const [[ax, ay], [zx, zy]] = ends.map(mid), far = Math.hypot(zx - ax, zy - ay), [ux, uy] = [(zx - ax) / far, (zy - ay) / far], at = (d, w) => `${(ax + ux * d - uy * w).toFixed(2)} ${(ay + uy * d + ux * w).toFixed(2)}`, tip = far - 1;
      return `<path class="${c}" d="M${at(3.2, .75)}L${at(tip - 3, .75)}L${at(tip - 3, 2)}L${at(tip, 0)}L${at(tip - 3, -2)}L${at(tip - 3, -.75)}L${at(3.2, -.75)}Z"/>`;
    };
    const point = (played.length ? arrow(played, 'ch-played') : '') + (told.length === 2 ? arrow(told, 'ch-arrow') : told.map(s => { const [x, y] = xy(s); return `<circle class="ch-told" cx="${x + 8.4}" cy="${y + 1.6}" r="1.15"/>`; }).join(''));
    return `<svg class="ch-squares" viewBox="0 0 80 80" aria-hidden="true">${rects.join('')}${last.map(s => wash(s, 'ch-last')).join('')}${held !== null ? wash(held, 'ch-held') : ''}${found.map(s => wash(s, 'ch-found')).join('')}${names}${check >= 0 ? ring(check, 'ch-check', 4.7) : ''}</svg>
      ${pieces.map(([s, { id, piece: n }]) => { const [x, y] = place(s, flip); return `<i class="ch-piece ${s === fell ? 'fell' : ''}" ${still ? '' : `data-card="${id}"`} data-on="${s}" style="left:${x * 12.5}%;top:${y * 12.5}%">${piece(n)}</i>`; }).join('')}
      <svg class="ch-over" viewBox="0 0 80 80" aria-hidden="true">${danger.map(s => { const [x, y] = xy(s); return `<g class="ch-danger"><circle cx="${x + 8.1}" cy="${y + 1.9}" r="1.75"/><path d="M${x + 8.1} ${y + .95}V${y + 2.05}M${x + 8.1} ${y + 2.85}V${y + 2.86}"/></g>`; }).join('')}${can.map(s => on.has(s) ? ring(s, 'ch-take', 4.5) : ring(s, 'ch-can', 1.3)).join('')}${point}</svg>`;
  }
  const NAMES = ['empty', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const word = n => n ? `${n > 0 ? 'white' : 'black'} ${NAMES[Math.abs(n)]}` : 'empty';
  // The squares as buttons over the picture; spot is the one Tab reaches
  function points(squares, { flip = false, spot = 52, mine = () => false, can = () => false, more = () => '' } = {}) {
    return `<div class="ch-points" role="group" aria-label="Board. Move with the arrow keys.">${Array.from({ length: 64 }, (_, i) => flip ? 63 - i : i).map(s =>
      `<button type="button" data-tap="${s}" class="${mine(s) ? 'mine' : ''} ${can(s) ? 'can' : ''}" tabindex="${s === spot ? 0 : -1}" aria-label="${board.square(s)}, ${word(squares[s])}${more(s)}"></button>`).join('')}</div>`;
  }
  // Arrow keys walk over the board; moved(s) hears where to
  function arrows(moved) {
    document.addEventListener('keydown', e => {
      const b = e.target.closest && e.target.closest('.ch-points [data-tap]');
      if (!b) return;
      const all = b.parentElement.children, i = [...all].indexOf(b), to = { ArrowLeft: i % 8 ? i - 1 : i, ArrowRight: i % 8 < 7 ? i + 1 : i, ArrowUp: i > 7 ? i - 8 : i, ArrowDown: i < 56 ? i + 8 : i }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      b.tabIndex = -1;
      all[to].tabIndex = 0;
      moved(Number(all[to].dataset.tap));
      all[to].focus();
    });
  }
  // Redraw, and let every piece slide from where it was to where it is
  function swap(el, html, slide = true) {
    const old = new Map([...el.querySelectorAll('[data-card]')].map(x => [x.dataset.card, x.getBoundingClientRect()])), focused = el.contains(document.activeElement) ? document.activeElement.dataset.tap : null;
    el.innerHTML = html;
    const next = focused != null && el.querySelector(`[data-tap="${focused}"]`);
    if (next) next.focus({ preventScroll: true });
    if (slide && !matchMedia('(prefers-reduced-motion: reduce)').matches) for (const x of el.querySelectorAll('[data-card]')) {
      const a = old.get(x.dataset.card), b = x.getBoundingClientRect();
      if (a && Math.abs(a.left - b.left) + Math.abs(a.top - b.top) > 3) x.animate([{ transform: `translate(${(a.left + a.right - b.left - b.right) / 2}px, ${(a.top + a.bottom - b.top - b.bottom) / 2}px) scale(${a.height / b.height})` }, {}], { duration: 260, easing: 'cubic-bezier(.2, .7, .3, 1)' });
    }
  }
  // The same pieces from a plain list of squares
  const plain = squares => squares.map((n, s) => [s, { id: board.square(s), piece: n }]).filter(([, x]) => x.piece);
  return { piece, view, points, arrows, swap, plain, word };
})();
