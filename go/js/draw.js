// draw.js — the board as a picture. Lines lie straight on the water; stones are
// ink with a paper rim and paper with an ink rim. One square is 10 units.

const draw = (() => {
  const EDGE = 9.5; // room for the letters and half a stone
  const width = size => (size - 1) * 10 + EDGE * 2;
  const xy = (p, size) => [EDGE + p % size * 10, EDGE + Math.floor(p / size) * 10];
  const fill = colour => colour === 1 ? 'ink' : 'paper', rim = colour => colour === 1 ? 'paper' : 'ink';
  const DOTS = { 9: [2, 4, 6], 13: [3, 6, 9], 19: [3, 9, 15] };
  function dots(size) {
    const l = DOTS[size] || [], all = l.flatMap(y => l.map(x => y * size + x));
    return size === 19 ? all : all.filter(p => { const x = p % size, y = Math.floor(p / size); return (x === l[1]) === (y === l[1]); });
  }
  const stone = (p, colour, size, cls = '') => { const [x, y] = xy(p, size); return `<circle data-p="${p}" class="${cls}" cx="${x}" cy="${y}" r="4.55" style="fill:var(--${fill(colour)});stroke:var(--${rim(colour)})" stroke-width=".55"/>`; };
  const square = (p, colour, size) => { const [x, y] = xy(p, size); return `<rect data-p="${p}" x="${x - 1.5}" y="${y - 1.5}" width="3" height="3" style="fill:var(--${fill(colour)});stroke:var(--${rim(colour)})" stroke-width=".4"/>`; };

  // marks: { last, fresh, gone: [[point, colour]], held, dead: [], owner: [], told: [] by the coach, played: a stone that went down here, found: [] by the learner }
  function board(b, size, { last = -1, fresh = false, gone = [], held = null, heldColour = 1, dead = [], owner = null, told = [], played = -1, found = [] } = {}) {
    const w = width(size), end = w - EDGE, lines = [];
    for (let i = 0; i < size; i++) { const a = EDGE + i * 10; lines.push(`M${a} ${EDGE}V${end}M${EDGE} ${a}H${end}`); }
    const letters = Array.from({ length: size }, (_, i) => `<text x="${EDGE + i * 10}" y="${w - .9}">${go.LETTERS[i]}</text><text x="2" y="${EDGE + i * 10 + 1.2}">${size - i}</text>`).join('');
    const at = told.filter(p => p >= 0).map(p => { const [x, y] = xy(p, size); return `<circle class="go-told" cx="${x}" cy="${y}" r="2.3" stroke-width=".7"/>`; }).join('');
    const ticks = found.map(p => { const [x, y] = xy(p, size); return `${b[p] ? '' : `<circle class="go-clear" cx="${x}" cy="${y}" r="3.4"/>`}<path class="go-found" d="M${x - 2.1} ${y + .2}l1.5 1.6l2.8 -3.5" style="stroke:var(--${b[p] ? rim(b[p]) : 'on-water'})"/>`; }).join('');
    const [lx, ly] = last >= 0 ? xy(last, size) : [];
    return `<svg viewBox="0 0 ${w} ${w}" aria-hidden="true"><path d="${lines.join('')}" class="go-lines"/>${dots(size).map(p => { const [x, y] = xy(p, size); return `<circle class="go-dot" cx="${x}" cy="${y}" r=".95"/>`; }).join('')}<g class="go-letters">${letters}</g>
      ${gone.map(([p, c]) => stone(p, c, size, 'go-gone')).join('')}${b.map((c, p) => c ? stone(p, c, size, `${p === last && fresh ? 'go-new' : ''} ${dead.includes(p) ? 'go-dead' : ''}`) : '').join('')}
      ${last >= 0 && b[last] && !owner ? `<circle cx="${lx}" cy="${ly}" r="1.9" fill="none" style="stroke:var(--${rim(b[last])})" stroke-width=".7"/>` : ''}
      ${played >= 0 ? `<g class="go-played">${stone(played, heldColour, size)}<text x="${xy(played, size)[0]}" y="${xy(played, size)[1] + 1.95}" style="fill:var(--${rim(heldColour)})">?</text></g>` : ''}${held !== null ? stone(held, heldColour, size, 'go-held') : ''}
      ${owner ? owner.map((c, p) => c && (b[p] !== c) ? square(p, c, size) : '').join('') : ''}${at}${ticks}</svg>`;
  }

  // The crossings as buttons over the picture. can(p) is where the pointer shows a stone; spot is the one Tab reaches.
  function points(b, size, { can = () => false, dead = [], spot }) {
    return `<div class="go-points" role="group" aria-label="Board. Move with the arrow keys." style="inset:${(EDGE - 5) / width(size) * 100}%">${
      b.map((c, p) => `<button type="button" data-tap="${p}" class="${can(p) ? 'can' : ''}" tabindex="${p === spot ? 0 : -1}" aria-label="${go.name(p, size)}, ${dead.includes(p) ? 'captured ' : ''}${['empty', 'black', 'white'][c]}"></button>`).join('')}</div>`;
  }
  // Arrow keys walk over the board; moved(p) hears where to
  function arrows(moved) {
    document.addEventListener('keydown', e => {
      const b = e.target.closest && e.target.closest('.go-points [data-tap]');
      if (!b) return;
      const size = Math.sqrt(b.parentElement.children.length), p = Number(b.dataset.tap), x = p % size, y = Math.floor(p / size);
      const to = { ArrowLeft: x ? p - 1 : p, ArrowRight: x < size - 1 ? p + 1 : p, ArrowUp: y ? p - size : p, ArrowDown: y < size - 1 ? p + size : p }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      b.tabIndex = -1;
      const next = b.parentElement.children[to];
      next.tabIndex = 0;
      moved(to);
      next.focus();
    });
  }
  return { board, points, arrows, EDGE, width };
})();
