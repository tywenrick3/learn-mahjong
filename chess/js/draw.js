// draw.js — the pieces and the board. The squares are two shades of the water;
// the pieces are cut from ink with a paper rim, or paper with an ink rim.

const draw = (() => {
  // Each piece in a box of 100: its outline, then the lines cut into it
  const FOOT = 'M22 90V83Q22 78 28 78H72Q78 78 78 83V90Z';
  const SHAPE = {
    1: ['M50 20A14.5 14.5 0 0 1 58.6 46.2H65V53H58.5Q59 66 69 78H31Q41 66 41.5 53H35V46.2H41.4A14.5 14.5 0 0 1 50 20Z', ''],
    2: ['M30 78Q31 65 41 57Q47 52 46.5 46Q41 51 33 52L27 58Q19 57 17 49L31 29Q33 19 43 16L46 9L54 17Q75 24 76 54Q76.5 68 72 78Z', 'M57 25Q68 34 67.5 56'],
    3: ['M50 9A5.5 5.5 0 0 1 53.5 18.5Q69 31 67 43Q66 50 60 54H65V61H59Q60 70 68 78H32Q40 70 41 61H35V54H40Q34 50 33 43Q31 31 46.5 18.5A5.5 5.5 0 0 1 50 9Z', 'M51 27V43M43.5 35H58.5'],
    4: ['M27 17H39V25H45V17H55V25H61V17H73V37L65 44L68 78H32L35 44L27 37Z', 'M36 44H64'],
    5: ['M50 11A6 6 0 0 1 53.5 22L61 43L70 26A5.5 5.5 0 1 1 77 28.5L69 58L71 78H29L31 58L23 28.5A5.5 5.5 0 1 1 30 26L39 43L46.5 22A6 6 0 0 1 50 11Z', 'M33 60Q50 54.5 67 60'],
    6: ['M46 7H54V14H61V21H54V29Q57 32 58 35Q74 27 80 40Q84 53 69 63L71 78H29L31 63Q16 53 20 40Q26 27 42 35Q43 32 46 29V21H39V14H46Z', 'M33 64Q50 58 67 64M50 39V57'],
  };
  const EYE = 'M39.5 29.5A2.7 2.7 0 1 1 39.5 34.9A2.7 2.7 0 1 1 39.5 29.5Z';
  const piece = n => {
    const [body, cut] = SHAPE[Math.abs(n)], [fill, rim] = n < 0 ? ['ink', 'paper'] : ['paper', 'ink'];
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><g style="fill:var(--${fill});stroke:var(--${rim})" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"><path d="${FOOT}"/><path d="${body}"/>${cut ? `<path d="${cut}" fill="none"/>` : ''}</g>${Math.abs(n) === 2 ? `<path d="${EYE}" style="fill:var(--${rim})"/>` : ''}</svg>`;
  };

  const place = (s, flip) => flip ? [7 - s % 8, 7 - (s >> 3)] : [s % 8, s >> 3];
  // pieces: [[square, { id, piece }]]. marks: last [from, to], held, can [squares], told [squares], danger [squares], check
  function view(pieces, { flip = false, last = [], held = null, can = [], told = [], danger = [], check = -1, found = [], fell = -1, still = false } = {}) {
    const on = new Map(pieces), xy = s => place(s, flip).map(n => n * 10), rects = [];
    for (let s = 0; s < 64; s++) { const [x, y] = xy(s); rects.push(`<rect data-sq="${s}" x="${x}" y="${y}" width="10.05" height="10.05" class="${(s % 8 + (s >> 3)) % 2 ? 'ch-b' : 'ch-a'}"/>`); }
    const wash = (s, c) => { const [x, y] = xy(s); return `<rect x="${x}" y="${y}" width="10" height="10" class="${c}"/>`; };
    const names = Array.from({ length: 8 }, (_, i) => `<text x="${i * 10 + 9.2}" y="79.2" class="${i % 2 ? 'on-a' : 'on-b'}" text-anchor="end">${'abcdefgh'[flip ? 7 - i : i]}</text><text x=".7" y="${i * 10 + 2.7}" class="${i % 2 ? 'on-b' : 'on-a'}">${flip ? i + 1 : 8 - i}</text>`).join('');
    const mid = s => xy(s).map(n => n + 5), ring = (s, c, r = 4.5) => { const [x, y] = mid(s); return `<circle class="${c}" cx="${x}" cy="${y}" r="${r}"/>`; };
    let point = '';
    if (told.length === 2) { // an arrow from one square to the other
      const [[ax, ay], [zx, zy]] = told.map(mid), far = Math.hypot(zx - ax, zy - ay), [ux, uy] = [(zx - ax) / far, (zy - ay) / far], at = (d, w) => `${(ax + ux * d - uy * w).toFixed(2)} ${(ay + uy * d + ux * w).toFixed(2)}`, tip = far - 1;
      point = `<path class="ch-arrow" d="M${at(3.2, .75)}L${at(tip - 3, .75)}L${at(tip - 3, 2)}L${at(tip, 0)}L${at(tip - 3, -2)}L${at(tip - 3, -.75)}L${at(3.2, -.75)}Z"/>`;
    } else point = told.map(s => { const [x, y] = xy(s); return `<circle class="ch-told" cx="${x + 8.4}" cy="${y + 1.6}" r="1.15"/>`; }).join('');
    return `<svg class="ch-squares" viewBox="0 0 80 80" aria-hidden="true">${rects.join('')}${last.map(s => wash(s, 'ch-last')).join('')}${held !== null ? wash(held, 'ch-held') : ''}${found.map(s => wash(s, 'ch-found')).join('')}${names}${check >= 0 ? ring(check, 'ch-check', 4.7) : ''}</svg>
      ${pieces.map(([s, { id, piece: n }]) => { const [x, y] = place(s, flip); return `<i class="ch-piece ${s === fell ? 'fell' : ''}" ${still ? '' : `data-card="${id}"`} data-on="${s}" style="left:${x * 12.5}%;top:${y * 12.5}%">${piece(n)}</i>`; }).join('')}
      <svg class="ch-over" viewBox="0 0 80 80" aria-hidden="true">${danger.map(s => { const [x, y] = xy(s); return `<path class="ch-danger" d="M${x + 7.9} ${y + .8}L${x + 9.5} ${y + 3.6}H${x + 6.3}Z"/>`; }).join('')}${can.map(s => on.has(s) ? ring(s, 'ch-take', 4.5) : ring(s, 'ch-can', 1.3)).join('')}${point}</svg>`;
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
