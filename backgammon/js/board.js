// board.js — draws the table as SVG. It holds no game state: give it a picture
// of the table and it returns markup. Positions are seen by the person playing
// (their home board is bottom right).

const board = (() => {
  const W = 1020, H = 680, TOP = 26, SIDE = 22, BARW = 46, PW = 880 / 12, PH = 258, R = 27;
  const TRAY = SIDE + 880 + BARW, REACH = 280; // REACH: how far a stack may grow, short of the dice
  const barX = SIDE + 6 * PW + BARW / 2, trayX = (TRAY + W) / 2 + 2;

  const pointX = p => { const c = p <= 12 ? 12 - p : p - 13; return SIDE + c * PW + (c > 5 ? BARW : 0); };

  // Centre of the i-th checker in a stack of n. place: 1-24, 'bar0', 'bar1'
  function spot(place, i, n) {
    const step = Math.min(2 * R + 1, (REACH - 2 * R) / Math.max(1, n - 1));
    if (place === 'bar0') return { x: barX, y: H / 2 + 62 + i * Math.min(50, 200 / Math.max(1, n - 1)) };
    if (place === 'bar1') return { x: barX, y: H / 2 - 62 - i * Math.min(50, 200 / Math.max(1, n - 1)) };
    const x = pointX(place) + PW / 2, d = R + 3 + i * step;
    return { x, y: place > 12 ? TOP + d : H - TOP - d };
  }

  // Where a rules.js index sits on the board for this viewer
  const placeOf = i => (i === 25 ? 'bar0' : i === 0 ? 'bar1' : i);

  function checker(mine, extra = '') {
    return `<circle r="${R - 1.5}" style="fill:var(--${mine ? 'ink' : 'paper'});stroke:var(--${mine ? 'paper' : 'ink'})" stroke-width="3"/><path d="${mine ? 'M-20 5A20.6 20.6 0 0 1 5 -20A27 27 0 0 0 -20 5Z' : 'M17 -17A24 24 0 0 1 -17 17A31.5 31.5 0 0 0 17 -17Z'}" style="fill:var(--${mine ? 'ink-light' : 'paper-shade'})"/>${extra}`;
  }
  const at = ({ x, y }, inner, attrs = '') => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" ${attrs}>${inner}</g>`;

  const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  function die(n, x, mine, used) {
    const [face, dot] = mine ? ['ink', 'paper'] : ['paper', 'ink'];
    return `<g transform="translate(${x} ${H / 2})" opacity="${used ? .35 : 1}"><rect x="-27" y="-27" width="54" height="54" rx="5" style="fill:var(--${face});stroke:var(--${dot})" stroke-width="3"/>${
      PIPS[n].map(([a, b]) => `<circle cx="${a * 13}" cy="${b * 13}" r="5" style="fill:var(--${dot})"/>`).join('')}</g>`;
  }

  // Where die i of count lies: on the right for the person, on the left for the other side
  const dieSpot = (mine, i, count) => ({ x: (mine ? barX + BARW / 2 : SIDE) + 3 * PW + (i - (count - 1) / 2) * 66, y: H / 2 });

  // An arrow, the coach's in red or in ink for a move that was played: from the edge
  // of the checker that moves to the edge of a ring where it lands, on a pale rim so
  // that it shows in any light. It bows
  // toward the middle of the board. When several go the same way, it says how many.
  const LAND = R - 6, HEAD = 21;
  function arrow(a, b, n, colour = 'var(--coach)') {
    const reach = Math.hypot(b.x - a.x, b.y - a.y), up = a.y > H / 2 ? -1 : 1, across = up !== (b.y > H / 2 ? -1 : 1) || (b.y - a.y) * up > Math.abs(b.x - a.x); // or steeply up a stack
    const bow = across ? Math.min(50, reach * .14) : Math.max(66, Math.min(190, reach * .42)), side = up;
    const mid = across ? { x: (a.x + b.x) / 2 - (b.y - a.y) / reach * bow, y: (a.y + b.y) / 2 + (b.x - a.x) / reach * bow } : { x: (a.x + b.x) / 2, y: (side < 0 ? Math.min(a.y, b.y) : Math.max(a.y, b.y)) + side * bow };
    const on = t => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * mid.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * mid.y + t * t * b.y });
    const when = (from, step, c, far) => { let t = from; while (t > 0 && t < 1 && Math.hypot(on(t).x - c.x, on(t).y - c.y) < far) t += step; return t; };
    const start = when(.005, .005, a, R + 3), end = when(.995, -.005, b, LAND + 7), neck = when(end, -.005, b, LAND + 7 + HEAD * .8);
    const xy = q => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`, tip = on(end), turn = Math.atan2(b.y - tip.y, b.x - tip.x), ux = Math.cos(turn), uy = Math.sin(turn); // the head points into the ring
    const wing = k => xy({ x: tip.x - ux * HEAD - uy * 13 * k, y: tip.y - uy * HEAD + ux * 13 * k });
    const line = `M${Array.from({ length: 25 }, (_, i) => xy(on(start + (Math.max(start, neck) - start) * i / 24))).join('L')}L${xy({ x: tip.x - ux * HEAD * .7, y: tip.y - uy * HEAD * .7 })}`, head = `M${xy(tip)}L${wing(1)}L${wing(-1)}Z`, top = on((start + neck) / 2);
    const red = `stroke:${colour}`, pale = 'stroke:var(--coach-halo)', ring = `<circle cx="${b.x}" cy="${b.y}" r="${LAND}"`;
    return [`${ring} style="${pale}" stroke-width="9"/><path d="${line}" style="${pale}" stroke-width="13"/><path d="${head}" style="${pale};fill:var(--coach-halo)" stroke-width="7"/>`,
      `${ring} style="${red}" stroke-width="4.5"/><path d="${line}" style="${red}" stroke-width="7"/><path d="${head}" style="${red};fill:${colour}" stroke-width="1"/>${
        n > 1 ? at(top, `<circle r="20" style="fill:${colour};${pale}" stroke-width="3"/><text y="7" text-anchor="middle" style="fill:var(--coach-halo);font:700 21px var(--body)">×${n}</text>`) : ''}`];
  }

  // Marks for where the chosen checker can go
  function marks(pos, targets, clear = 40) {
    return targets.map(to => {
      if (to === 0) return `<rect x="${TRAY + 17}" y="${H / 2 + clear}" width="${W - TRAY - 30}" height="${H / 2 - TOP - clear}" rx="4" fill="none" style="stroke:var(--on-water)" stroke-width="4" stroke-dasharray="8 7"/>`;
      const n = pos[to] > 0 ? pos[to] : 0;
      return at(spot(to, n, n + 1), pos[to] < 0
        ? `<circle r="${R + 3}" fill="none" style="stroke:var(--on-water)" stroke-width="5"/>`
        : `<circle r="11" style="fill:var(--ink);stroke:var(--paper)" stroke-width="4"/>`);
    }).join('');
  }

  // The arrows for a move, one for all the checkers that go the same way
  function ways(pos, steps, colour) {
    const now = [...pos], out = new Map(); // follow the steps so that later ones start and land on the right spot
    for (const { from, to: end } of steps) {
      const to = end === 'off' ? 0 : end, a = spot(placeOf(from), Math.max(0, now[from] - 1), Math.max(1, now[from]));
      now[from]--;
      if (now[to] < 0 && to > 0) now[to] = 0;
      const b = to === 0 ? { x: trayX, y: H * .75 } : spot(to, now[to], now[to] + 1);
      if (to > 0) now[to]++;
      const way = out.get(`${from}-${to}`);
      if (way) way.n++; else out.set(`${from}-${to}`, { a, b, n: 1 });
    }
    return [...out.values()].map(w => arrow(w.a, w.b, w.n, colour));
  }

  // The doubling cube lies flat like the dice, with a number instead of pips: what the game is
  // worth. It rests beside the board: in the middle at first, then on the side of whoever may
  // double next. An offer lies on the board, in front of the player who has to answer it.
  const cubeSpot = c => c.offered ? { x: dieSpot(c.side > 0, 0, 1).x, y: H / 2, k: 1.5 } : { x: trayX, y: H / 2 + c.side * 72, k: 1 };
  function cube(c) {
    const { x, y, k } = cubeSpot(c), n = c.stake * (c.offered ? 2 : 1);
    return `<g class="cube" transform="translate(${x} ${y})" ${c.ask ? 'data-do="double"' : ''}><title>${c.ask ? 'Offer to double' : `This game is worth ${n}`}</title><g>${c.ask ? '<rect x="-32" y="-38" width="64" height="76" fill="transparent"/>' : ''}<g transform="scale(${k})">
      <rect x="-21" y="-19" width="46" height="46" rx="6" fill="#141a2b" opacity=".22"/><rect class="glow" x="-23" y="-23" width="46" height="46" rx="6" style="stroke:var(--ink)" stroke-width="3"/>
      <text y="${n > 9 ? 10 : 12}" text-anchor="middle" style="fill:var(--ink);font:700 ${n > 9 ? 28 : 35}px var(--head)">${n}</text></g></g></g>`;
  }
  // Slide the cube to where it lies now from where it was
  function moveCube(svg, was, ms) {
    const el = svg.querySelector('.cube > g'), a = cubeSpot(was), k = el && a.k / Number(el.lastElementChild.getAttribute('transform').match(/[\d.]+/)[0]);
    if (!el || !el.animate || !ms) return;
    const [x, y] = el.parentNode.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
    el.animate([{ transform: `translate(${a.x - x}px, ${a.y - y}px) scale(${k})` }, { transform: 'translate(0px, 0px) scale(1)' }], { duration: ms, easing: glide });
    if (!document.hidden) ripple(svg, { x, y }, ms * .75);
  }

  // table: { position, off: [mine, theirs], dice: [{ n, used }], diceMine,
  //   sources: [index], selected: index|null, targets: [index] (0 = bear off),
  //   last: [{ from, to }] in this viewer's numbering, lastMine, hint: [{ from, to }],
  //   played: [{ from, to }], a move to show in ink beside the hint,
  //   cube: { stake, side: 1 | 0 | -1 (mine, middle, theirs), offered, ask } }
  function draw(t) {
    const pos = t.position, hole = `M18 24H${barX - BARW / 2 - 2}V656H18ZM${barX + BARW / 2 + 2} 24H954V656H${barX + BARW / 2 + 2}ZM962 24H1010V656H962Z`;
    // a wooden frame around the water, with its front edge just below the picture's own box
    let s = `<rect x="4" y="10" width="1012" height="684" rx="8" style="fill:var(--edge)"/><path d="M10 0H1010Q1016 0 1016 6V674Q1016 680 1010 680H10Q4 680 4 674V6Q4 0 10 0Z" style="fill:var(--wood)" data-dock="0 1"/><path d="${hole}" style="fill:var(--deep1)"/><path d="${hole.replaceAll('656', '30')}" style="fill:var(--below)"/>`;
    for (let p = 1; p <= 24; p++) {
      const up = p > 12, x = pointX(p);
      s += `<path d="M7 0H${PW - 7}L${PW / 2} ${PH}Z" transform="translate(${x} ${up ? TOP : H - TOP})${up ? '' : ' scale(1 -1)'}" style="fill:var(--p${p % 2 + 1})"/>
        <text class="num" x="${x + PW / 2}" y="${up ? 18 : H - 8}">${p}</text>`;
    }
    // ripples, on the water and under the checkers
    s += `<clipPath id="bg-hole"><path d="${hole}"/></clipPath><g class="rings" clip-path="url(#bg-hole)"></g>`;

    // checkers already borne off, as a stack of edges
    t.off.forEach((n, who) => {
      const [thick, gap] = t.cube ? [12, 14] : [15, 17]; // the cube needs room between the two stacks
      for (let i = 0; i < n; i++) {
        const y = who === 0 ? H - TOP - thick - i * gap : TOP + i * gap;
        s += `<rect class="off${who}" x="${trayX - 22}" y="${y}" width="44" height="${thick}" rx="3" style="fill:var(--${who ? 'paper' : 'ink'});stroke:var(--${who ? 'ink' : 'paper'})" stroke-width="2"/>`;
      }
    });

    for (const { from } of t.last || []) { // where the last move came from
      const place = placeOf(from), n = Math.abs(pos[from]);
      if (typeof place === 'number' && n < 5) s += at(spot(place, n, n + 1), `<circle r="${R - 5}" fill="none" style="stroke:var(--on-water)" stroke-width="2.5" stroke-dasharray="5 6"/>`);
    }

    for (let i = 0; i < 26; i++) {
      const n = Math.abs(pos[i]), mine = pos[i] > 0;
      for (let k = 0; k < n; k++) {
        const top = k === n - 1;
        let extra = '';
        if (top && t.selected === i) extra = `<circle r="${R - 9}" fill="none" style="stroke:var(--paper)" stroke-width="5"/>`;
        else if (top && mine && t.selected == null && t.sources.includes(i)) extra = '<circle r="6" style="fill:var(--paper)"/>';
        else if (top && mine === Boolean(t.lastMine) && (t.last || []).some(m => m.to === i)) extra = `<circle r="${R - 10}" fill="none" style="stroke:var(--${mine ? 'paper' : 'ink'})" stroke-width="3"/>`;
        s += at(spot(placeOf(i), k, n), `<g>${checker(mine, extra)}</g>`, top ? `data-top="${i}"` : '');
      }
    }

    s += marks(pos, t.targets, t.cube ? 112 : 40);

    (t.dice || []).forEach(({ n, used }, i) => { s += die(n, dieSpot(t.diceMine, i, t.dice.length).x, t.diceMine, used); });

    const drawn = [...ways(pos, t.played || [], 'var(--ink)'), ...ways(pos, t.hint || [])];
    if (drawn.length) s += `<g class="arrows" fill="none" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">${[0, 1].map(k => drawn.map(d => d[k]).join('')).join('')}</g>`; // every rim lies under every arrow

    // clear areas on top that take the taps: a whole half-column per point
    const hit = (i, x, y, w, h, name) => {
      const canGo = t.targets.includes(i), canPick = t.sources.includes(i);
      const on = canGo || canPick || t.selected === i;
      const label = canGo ? `Move to ${name}` : t.selected === i ? `Put back the checker from ${name}` : `Choose the checker on ${name}`;
      return `<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" data-i="${i}" ${on ? `role="button" tabindex="0" aria-label="${label}"` : ''}/>`;
    };
    for (let p = 1; p <= 24; p++) s += hit(p, pointX(p), p > 12 ? 0 : H / 2, PW, H / 2, `the ${p}-point`);
    s += hit(25, barX - BARW / 2, H / 2, BARW, H / 2, 'the bar');
    s += hit(0, TRAY, H / 2, W - TRAY, H / 2, 'the tray, off the board');
    for (const i of t.sources) s += at(spot(placeOf(i), pos[i] - 1, pos[i]), `<circle class="grab" r="${R + 5}" data-i="${i}"/>`);

    const list = sign => pos.map((n, i) => [i, n * sign]).filter(([i, n]) => n > 0).map(([i, n]) => `${n} on ${i % 25 ? i : 'the bar'}`).join(', ');
    if (t.cube) s += cube(t.cube);
    return `<svg class="bg-board" viewBox="0 0 ${W} ${H}" role="group" aria-label="Board. Your checkers: ${list(1)}. Theirs: ${list(-1)}.">${s}</svg>`;
  }

  // ---- movement ----
  const topOf = (pos, i) => { const n = Math.max(1, Math.abs(pos[i])); return spot(placeOf(i), n - 1, n); };
  const glide = 'cubic-bezier(.3,.7,.3,1)';

  // Bring the top checker of place i to where it lies, from point a
  function bring(svg, i, a, frames, options) {
    const el = svg.querySelector(`[data-top="${i}"] > g`);
    if (!el || !el.animate) return;
    const [x, y] = el.parentNode.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
    svg.insertBefore(el.parentNode, svg.querySelector('.hit')); // over the others while it moves, under the tap areas
    el.animate(frames(a.x - x, a.y - y), options);
  }
  const slide = (svg, to, a, ms) => ms && bring(svg, to, a, (x, y) => [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: ms, easing: glide });

  // A checker that was hit: it waits for the blow, jumps, and tumbles to the bar
  function knock(svg, bar, from, wait) {
    const a = spot(from, 0, 1), kick = from > 12 ? 46 : -46;
    bring(svg, bar, a, (x, y) => [
      { transform: `translate(${x}px, ${y}px)` },
      { transform: `translate(${x * .82}px, ${y + kick}px) scale(1.18)`, offset: .3, easing: 'ease-in-out' },
      { transform: 'none' }], { duration: 460, delay: wait, fill: 'backwards', easing: 'ease-out' });
    ripple(svg, a, wait, true);
  }

  // A ring on the water: wide where a checker is hit, faint where one lands
  function ripple(svg, a, wait, wide) {
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    ring.setAttribute('class', 'lk-ring');
    ring.innerHTML = at(a, `<circle r="${R}" fill="none" style="stroke:var(--on-water)" stroke-width="${wide ? 5 : 2}"/>`);
    svg.querySelector('.rings').append(ring);
    const go = ring.querySelector('circle').animate([{ r: `${R}px`, opacity: wide ? 1 : .5 }, { r: `${wide ? 96 : 50}px`, opacity: 0 }], { duration: wide ? 620 : 1100, delay: wait, fill: 'both', easing: 'ease-out' });
    go.onfinish = go.oncancel = () => ring.remove();
  }
  // Redraw the board without losing the rings on it
  function keep(el, redraw) {
    const rings = [...el.querySelectorAll('.lk-ring')];
    redraw();
    if (rings.length) el.querySelector('.rings').append(...rings);
  }

  // A checker on its way into the tray
  function bearOff(svg, a, mine, ms) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.innerHTML = checker(mine);
    svg.append(g);
    const b = { x: trayX, y: mine ? H * .72 : H * .28 };
    const go = g.animate([{ transform: `translate(${a.x}px, ${a.y}px)` }, { transform: `translate(${b.x}px, ${b.y}px) scale(.75)` }], { duration: ms, easing: glide });
    go.onfinish = go.oncancel = () => g.remove();
  }

  // The end: the finished stack stirs from the bottom up, and if it is yours the
  // water rolls out from the tray over the whole board
  function home(svg, mine, show) {
    svg.querySelectorAll(mine ? '.off0' : '.off1').forEach((el, i) => show.move(el, [{ transform: 'none' }, { transform: `translate(${mine ? -9 : 0}px, 0) scale(1.06)` }, { transform: 'none' }], { duration: 300, delay: 420 + i * 38, easing: 'ease-in-out' }));
    if (!mine) return;
    for (let i = 0; i < 3; i++) {
      const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      for (const [k, v] of Object.entries({ cx: trayX, cy: H - TOP - 130, fill: 'none', 'stroke-width': 4 - i, style: 'stroke:var(--on-water)' })) ring.setAttribute(k, v);
      show.add(ring, svg.querySelector('.rings'));
      show.move(ring, [{ r: '30px', opacity: 0 }, { opacity: .5, offset: .08 }, { r: '1080px', opacity: 0 }], { duration: 1900, delay: 620 + i * 300, fill: 'both', easing: 'cubic-bezier(.25, .5, .6, 1)' });
    }
  }

  // The place under a point on the board, as a tap would find it; null beside the board
  function placeAt({ x, y }) {
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) return null;
    if (x > TRAY) return 0;
    if (Math.abs(x - barX) < BARW / 2) return 25;
    const c = Math.max(0, Math.min(11, Math.floor((x - SIDE - (x > barX ? BARW : 0)) / PW)));
    return y < H / 2 ? 13 + c : 12 - c;
  }

  return { draw, moveCube, marks, checker, topOf, slide, knock, ripple, keep, bearOff, home, placeAt, dieSpot, die };
})();
