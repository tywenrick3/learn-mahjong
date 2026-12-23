// dice.js — dice you can pick up and throw. The numbers are decided by the
// game before anything moves: the throw is worked out first, then each die is
// turned at the start so that it comes to rest on its number.

const dice = (() => {
  const HALF = 27, STEP = 1 / 120, SLOW = 1500, FLAT = 130; // below FLAT speed a die lies flat and only slides
  const EDGE = { left: 62, right: 900, top: 64, bottom: 616 };

  // ---- turning: 3x3 matrices as rows ----
  const mul = (a, b) => a.map(r => [0, 1, 2].map(c => r[0] * b[0][c] + r[1] * b[1][c] + r[2] * b[2][c]));
  const flipOver = a => [0, 1, 2].map(r => a.map(row => row[r]));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function turn(x, y, z) { // rotate by the length of (x, y, z) about it
    const t = Math.hypot(x, y, z);
    if (!t) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    x /= t; y /= t; z /= t;
    const c = Math.cos(t), s = Math.sin(t), k = 1 - c;
    return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
  }
  // z points at the viewer; opposite faces add up to seven
  const NORMAL = { 1: [0, 0, 1], 6: [0, 0, -1], 2: [0, 1, 0], 5: [0, -1, 0], 3: [1, 0, 0], 4: [-1, 0, 0] };
  const FACE = {};
  for (const n of Object.keys(NORMAL)) {
    const u = NORMAL[n][2] ? [1, 0, 0] : [0, 0, 1];
    FACE[n] = [u, cross(NORMAL[n], u), NORMAL[n]]; // as a matrix, this shows face n upright
  }
  const showing = m => Number(Object.keys(NORMAL).reduce((best, n) => {
    const z = k => m[2][0] * NORMAL[k][0] + m[2][1] * NORMAL[k][1] + m[2][2] * NORMAL[k][2];
    return z(n) > z(best) ? n : best;
  }));

  // ---- the throw ----
  // list: [{ n, x, y, vx, vy }]. Returns { frames: [[{ x, y, z, m }]], knocks: [{ at, strength }], yaw }
  function simulate(list, random = Math.random) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const body = list.map(d => ({ x: clamp(d.x, EDGE.left, EDGE.right), y: clamp(d.y, EDGE.top, EDGE.bottom), vx: d.vx, vy: d.vy,
      z: 30, vz: 260 + random() * 160, spin: (random() - .5) * 9, m: turn(0, 0, 0), rolling: true }));
    const frames = [], knocks = [];
    for (let i = 0; i < 400; i++) {
      frames.push(body.map(({ x, y, z, m }) => ({ x, y, z, m })));
      const knock = s => knocks.push({ at: i * STEP, strength: clamp(s, .08, 1) });
      for (const b of body) {
        const v = Math.hypot(b.vx, b.vy), next = Math.max(0, v - SLOW * STEP);
        if (v) { b.vx *= next / v; b.vy *= next / v; }
        b.x += b.vx * STEP; b.y += b.vy * STEP;
        for (const [p, q, lo, hi] of [['x', 'vx', EDGE.left, EDGE.right], ['y', 'vy', EDGE.top, EDGE.bottom]]) {
          if (b[p] < lo || b[p] > hi) { knock(Math.abs(b[q]) / 1300); b[p] = clamp(b[p], lo, hi); b[q] *= -.62; }
        }
        b.vz -= 3200 * STEP; b.z += b.vz * STEP;
        if (b.z < 0) { b.z = 0; if (b.vz < -90) { knock(-b.vz / 520); b.vz *= -.45; } else b.vz = 0; }
        if (next > FLAT) {
          const k = .62 / HALF * STEP;
          b.m = mul(turn(-b.vy * k, b.vx * k, b.spin * STEP), b.m);
          b.rolling = true;
        } else if (b.rolling) { b.rolling = false; knock(.3); }
      }
      if (body.length > 1) {
        const [a, b] = body, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, near = 78;
        if (d < near) {
          const nx = dx / d, ny = dy / d, push = (near - d) / 2;
          a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
          for (const q of body) { q.x = clamp(q.x, EDGE.left, EDGE.right); q.y = clamp(q.y, EDGE.top, EDGE.bottom); }
          const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (speed > 0) {
            const j = speed * .85;
            a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
            if (speed > 60) knock(speed / 900);
          }
        }
      }
      if (body.every(b => !b.vx && !b.vy && !b.z && !b.vz)) break;
    }
    frames.push(body.map(({ x, y, z, m }) => ({ x, y, z, m }))); // at rest
    // Now turn every die at the start so that it ends on its number.
    const yaw = list.map(() => (random() - .5) * .9);
    body.forEach((b, i) => {
      const start = mul(flipOver(b.m), mul(turn(0, 0, yaw[i]), FACE[list[i].n]));
      for (const f of frames) f[i].m = mul(f[i].m, start);
    });
    return { frames, knocks, yaw };
  }

  // ---- drawing ----
  const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  function draw({ x, y, z = 0, m, mine }) {
    const [face, dot] = mine ? ['ink', 'paper'] : ['paper', 'ink'];
    const f = v => v.toFixed(3);
    let s = '';
    for (const n of Object.keys(FACE)) {
      const [u, w, N] = FACE[n].map(v => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]));
      if (N[2] < .02) continue;
      s += `<g transform="matrix(${f(u[0])} ${f(u[1])} ${f(w[0])} ${f(w[1])} ${f(N[0] * HALF)} ${f(N[1] * HALF)})">
        <rect x="-27" y="-27" width="54" height="54" rx="5" style="fill:var(--${face});stroke:var(--${dot})" stroke-width="3"/>
        <rect x="-25" y="-25" width="50" height="50" rx="4" fill="${mine ? '#fff' : '#22304a'}" opacity="${f((1 - N[2]) * .22)}"/>
        ${PIPS[n].map(([a, b]) => `<circle cx="${a * 13}" cy="${b * 13}" r="5" style="fill:var(--${dot})"/>`).join('')}</g>`;
    }
    const size = 1 + z / 420;
    return `<ellipse cx="${f(x + z * .35)}" cy="${f(y + 12 + z * .5)}" rx="33" ry="27" fill="#141a2b" opacity="${z || m[2].every(v => Math.abs(v) < .99) ? .22 : 0}"/>
      <g transform="translate(${f(x)} ${f(y - z)}) scale(${f(size)})">${s}</g>`;
  }

  // ---- on the page ----
  let layer, grab, toBoard, waiting = null, held = null, playing = null;
  const TILT = turn(-.62, .5, 0);
  const paint = list => { layer.innerHTML = list.map(draw).join(''); };

  function mount(svg, convert) {
    layer = svg.querySelector('#dice-layer');
    grab = svg.querySelector('#dice-grab'); // stays in the page while dice are redrawn, so a finger is never lost
    toBoard = convert;
    grab.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); // as in drag.js
    grab.addEventListener('pointerdown', e => {
      if (!waiting || held || e.button) return;
      e.preventDefault();
      grab.setPointerCapture(e.pointerId);
      const p = toBoard(e);
      held = { id: e.pointerId, trail: [{ ...p, t: e.timeStamp }], far: 0, dir: { x: 0, y: 0 } };
      grab.classList.add('held');
    });
    grab.addEventListener('pointermove', e => {
      if (!held || e.pointerId !== held.id) return;
      const p = toBoard(e), last = held.trail[held.trail.length - 1], dx = p.x - last.x, dy = p.y - last.y;
      held.far += Math.hypot(dx, dy);
      held.trail.push({ ...p, t: e.timeStamp });
      while (held.trail.length > 2 && e.timeStamp - held.trail[0].t > 90) held.trail.shift();
      if (dx * held.dir.x + dy * held.dir.y < -20) sfx.play('rattle', { strength: .3 }); // they rattle when shaken
      held.dir = { x: dx, y: dy };
      const mine = waiting.list.filter(d => d.mine);
      mine.forEach((d, i) => {
        const side = mine.length > 1 ? (i ? 36 : -36) : 0;
        Object.assign(d, { x: p.x + side, y: p.y + (i ? 8 : -8), z: 26, m: mul(turn(-dy * .02, dx * .02, (i ? 1 : -1) * dx * .006), d.m) });
      });
      paint(waiting.list);
    });
    const drop = (e, thrown) => {
      if (!held || e.pointerId !== held.id) return;
      const [a, b] = [held.trail[0], held.trail[held.trail.length - 1]], ms = Math.max(16, e.timeStamp - a.t);
      const far = held.far, w = waiting;
      held = null;
      grab.classList.remove('held');
      if (!thrown) { waiting = null; wait(w.home, w.onThrow); return; }
      const v = { x: (b.x - a.x) / ms * 1000, y: (b.y - a.y) / ms * 1000 };
      w.onThrow(far > 8 ? v : null);
    };
    grab.addEventListener('pointerup', e => drop(e, true));
    grab.addEventListener('pointercancel', e => drop(e, false));
  }

  // Lay out dice to be picked up: [{ x, y, mine }]. onThrow gets the flick, or null for a tap.
  function wait(home, onThrow) {
    if (waiting) return;
    waiting = { home, onThrow, list: home.map((d, i) => ({ ...d, m: mul(TILT, FACE[i ? 5 : 3]) })) };
    paint(waiting.list);
    const mine = home.filter(d => d.mine), xs = mine.map(d => d.x);
    const box = { x: Math.min(...xs) - 66, y: mine[0].y - 66, width: Math.max(...xs) - Math.min(...xs) + 132, height: 132 };
    for (const k of Object.keys(box)) grab.setAttribute(k, box[k]);
    grab.style.display = '';
  }

  function clear() {
    waiting = held = null;
    if (grab) grab.style.display = 'none';
    if (playing) { const p = playing; playing = null; cancelAnimationFrame(p.frame); p.done(); }
    if (layer) layer.innerHTML = '';
  }

  // Throw dice for everyone to see. list: [{ n, mine }]; flick: { x, y } or null.
  // homes: where each ends up, [[{ x, y }]] (two places each after a double).
  function roll(list, flick, homes, calm) {
    const from = waiting ? waiting.list.map(({ x, y }) => ({ x, y })) : null;
    clear();
    if (calm || document.hidden) { sfx.play('rattle', { strength: .8 }); return Promise.resolve(); }
    const thrown = list.map((d, i) => {
      const left = !d.mine;
      const at = from ? from[i] : { x: left ? 70 : 880, y: 300 + i * 80 };
      let v = d.flick || (d.mine ? flick : null), speed = v ? Math.hypot(v.x, v.y) : 0;
      if (speed < 120) { const a = (Math.random() - .5) * 1.1; v = { x: (left ? 1 : -1) * Math.cos(a), y: Math.sin(a) }; speed = 1; }
      const want = speed === 1 ? 1050 + Math.random() * 250 : Math.min(1900, Math.max(750, speed));
      const a = (Math.random() - .5) * .3, k = want / speed;
      return { n: d.n, ...at, vx: (v.x * Math.cos(a) - v.y * Math.sin(a)) * k, vy: (v.x * Math.sin(a) + v.y * Math.cos(a)) * k };
    });
    const { frames, knocks, yaw } = simulate(thrown);
    sfx.play('throw', { strength: Math.min(1, .6 + Math.hypot(thrown[0].vx, thrown[0].vy) / 4000) });
    const end = frames[frames.length - 1], rest = (frames.length - 1) * STEP, PAUSE = .16, TIDY = .26;
    return new Promise(done => {
      const p = playing = { done, start: null };
      const tick = now => {
        if (playing !== p) return;
        if (p.start === null) p.start = now;
        const t = p.skip ? Infinity : (now - p.start) / 1000;
        while (knocks.length && knocks[0].at <= t) { const k = knocks.shift(); if (!p.skip) sfx.play('dice', k); }
        if (t < rest + PAUSE) paint(frames[Math.min(frames.length - 1, Math.floor(t / STEP))].map((f, i) => ({ ...f, mine: list[i].mine })));
        else if (t < rest + PAUSE + TIDY) { // slide out of the way, to where the used dice are kept
          const q = (t - rest - PAUSE) / TIDY, k = q * q * (3 - 2 * q);
          paint(list.flatMap((d, i) => homes[i].map(h => ({ mine: d.mine, x: end[i].x + (h.x - end[i].x) * k, y: end[i].y + (h.y - end[i].y) * k,
            m: mul(turn(0, 0, yaw[i] * (1 - k)), FACE[d.n]) }))));
        } else { playing = null; done(); layer.innerHTML = ''; return; }
        p.frame = requestAnimationFrame(tick);
      };
      p.frame = requestAnimationFrame(tick);
    });
  }

  const skip = () => { if (playing) { playing.skip = true; sfx.hush(); } };
  return { mount, wait, clear, roll, skip, simulate, showing, EDGE };
})();

if (typeof module !== 'undefined') module.exports = dice;
