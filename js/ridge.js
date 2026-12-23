// ridge.js — the landscape above a game under review: a ridge that rises and falls
// with how the person stood after each move.
//
// draw(el, { heights, total, at, tags, dots, middle, start, text })
//   heights  0 to 1, after each move read so far; start is where the game began
//   total    moves in the whole game; at is the move being looked at, or null
//   tags     [[move, symbol]] for the worst moves, dots [move] for the other bad ones
//   middle   what the dashed line means; text(move) describes a move to screen readers

const ridge = {
  draw(el, { heights = [], total = 1, at = null, tags = [], dots = [], middle = 'Even', start = .5, text = () => '' }) {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W) return;
    if (H < 70) { dots = tags.map(([i]) => i).filter(i => i !== at); tags = []; } // too low for labels: a dot for each of the worst moves
    const top = 16, foot = 12, x = i => i / total * W, y = h => top + (1 - h) * (H - top - foot);
    const points = [start, ...heights].map((h, i) => [x(i), y(h)]), end = points[points.length - 1];
    const line = points.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
    // Labels keep clear of the edges and of each other: one with no room above its
    // peak goes below, and after that a little further along
    const taken = [], tag = (cx, cy, label, below = cy) => {
      const w = 12 + label.length * 8, inside = v => Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, v)), low = v => Math.max(12, Math.min(H - 12, v));
      const free = ([a, b]) => taken.every(t => Math.abs(t[0] - a) >= (t[2] + w) / 2 + 3 || Math.abs(t[1] - b) >= 23);
      const spots = [0, 1, -1, 2, -2, 3, -3].flatMap(k => [cy, below].map(v => [inside(cx + k * (w / 2 + 5)), low(v)]));
      const [a, b] = spots.find(free) || spots[0];
      taken.push([a, b, w]);
      const moved = below !== cy && Math.abs(a - cx) > w / 2; // pushed aside: a dot stays where it belongs
      return `${moved ? dot(cx, (cy + below) / 2) : ''}<g transform="translate(${a.toFixed(1)} ${b.toFixed(1)})"><rect x="${-w / 2}" y="-10" width="${w}" height="20" rx="3" fill="#f5eedf" stroke="#22304a" stroke-width="1.5"/><text class="tag" y="5">${label}</text></g>`;
    };
    const dot = (cx, cy) => `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#f5eedf" stroke="#22304a" stroke-width="1.5"/>`;
    const now = at !== null && points[at + 1];
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs><linearGradient id="rv-sky" x1="0" x2="0" y1="0" y2="1"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#rv-sky)"/>
      <path d="M${line}L${end[0].toFixed(1)} ${H}H0Z" style="fill:var(--near)"/>
      <path d="M0 ${y(.5)}H${W}" style="stroke:var(--snow)" stroke-width="1.5" stroke-dasharray="3 7" opacity=".8"/>
      <path d="M${line}" fill="none" style="stroke:var(--snow)" stroke-width="3" stroke-linejoin="round"/>
      ${now ? `<path d="M${now[0].toFixed(1)} 0V${H}" style="stroke:var(--snow)" stroke-width="2"/>` : ''}${tag(W, y(.5), middle)}
      ${dots.filter(i => points[i + 1]).map(i => dot(...points[i + 1])).join('')}
      ${tags.filter(([i]) => points[i + 1]).map(([i, label]) => { const [cx, cy] = points[i + 1]; return cy < 40 ? tag(cx, cy + 18, label, cy - 18) : tag(cx, cy - 18, label, cy + 18); }).join('')}
      ${now ? `<circle cx="${now[0].toFixed(1)}" cy="${now[1].toFixed(1)}" r="7" fill="#22304a" stroke="#f5eedf" stroke-width="3"/>` : ''}</svg>`;
    el.setAttribute('aria-valuemin', 0);
    el.setAttribute('aria-valuemax', total);
    el.setAttribute('aria-valuenow', at === null ? 0 : at + 1);
    el.setAttribute('aria-valuetext', now ? text(at) : 'Summary');
  },

  // No games yet: the ordinary scenery, and where to go instead
  empty(el, place, panel) {
    document.body.classList.add('rv-empty');
    el.innerHTML = lake.scene(place);
    for (const a of ['role', 'tabindex', 'aria-label']) el.removeAttribute(a);
    panel.innerHTML = '<h2>No finished games yet</h2><p>When you finish a game, it is kept here. You can then step through it and see which moves cost you the most.</p><div class="dl-buttons"><a class="lk-btn primary" href="./">Play a game</a><a class="lk-btn" href="learn.html">Learn</a></div>';
  },

  // Press or drag along the ridge to go to a move
  follow(el, total, show) {
    const pick = e => {
      if (e.type === 'pointermove' && !e.buttons) return;
      const r = el.getBoundingClientRect(), n = total();
      if (n) show(Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left) / r.width * n) - 1)));
    };
    el.addEventListener('pointerdown', pick);
    el.addEventListener('pointermove', pick);
  },
};

// Pressing a button in a review draws the buttons again. With the keyboard, stay on the same one, or go to the words
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || !b.matches(':focus-visible')) return;
  const what = b.dataset.do, same = b.dataset.key;
  setTimeout(() => {
    if (document.activeElement !== document.body) return;
    const words = document.querySelector('#panel h2'), to = (same && document.querySelector(`[data-key="${same}"]:not(:disabled)`)) || (what && document.querySelector(`[data-do="${what}"]:not(:disabled)`)) || words;
    if (to && to === words) to.tabIndex = -1;
    if (to) to.focus({ preventScroll: true });
  });
}, true);
