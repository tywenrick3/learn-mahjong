// heron.js — the coach is a heron. It stands on the coach's paper where there is room, looks
// out of a small window where there is not, and sits on the Hint button of a phone's strip
// (see strip.js, which says what the coach is doing).
//
// A pose is only numbers, so the bird can move from any pose to any other:
//   neck   a centre line of two curves, from the chest up to the head
//   head   where it sits, and how far it is turned
//   beak   0 shut, 1 open      crest  how far the black feathers are raised, in degrees
const heron = (() => {
  const POSES = {
    wait:  { neck: [79, 92, 97, 80, 90, 66, 76, 62, 64, 58, 66, 46, 78, 44], head: [80, 42, 4], beak: 0, crest: 0 },
    speak: { neck: [78, 92, 94, 78, 86, 62, 74, 52, 62, 41, 66, 27, 78, 24], head: [80, 22, -4], beak: 0, crest: 0 },
    think: { neck: [78, 92, 96, 80, 90, 64, 80, 54, 70, 42, 78, 32, 88, 34], head: [90, 34, 32], beak: 0, crest: 0 },
    glad:  { neck: [78, 92, 93, 79, 87, 64, 77, 53, 67, 41, 67, 30, 76, 25], head: [78, 24, -22], beak: .25, crest: 4 },
    doubt: { neck: [78, 92, 97, 82, 86, 68, 70, 62, 54, 55, 56, 38, 68, 36], head: [70, 35, 17], beak: 0, crest: 42 },
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), f = n => n.toFixed(1);
  const mix = (a, b, t) => ({ neck: a.neck.map((v, i) => v + (b.neck[i] - v) * t), head: a.head.map((v, i) => v + (b.head[i] - v) * t), beak: a.beak + (b.beak - a.beak) * t, crest: a.crest + (b.crest - a.crest) * t });

  // The neck is a ribbon round its centre line, wide at the chest and narrow at the head
  function ribbon(n) {
    const pts = [], L = [], R = [];
    for (const k of [0, 6]) for (let i = k ? 1 : 0; i <= 12; i++) {
      const t = i / 12, u = 1 - t, at = j => u * u * u * n[k + j] + 3 * u * u * t * n[k + j + 2] + 3 * u * t * t * n[k + j + 4] + t * t * t * n[k + j + 6];
      pts.push([at(0), at(1)]);
    }
    pts.forEach(([x, y], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(24, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 4.3 + 5.2 * (1 - i / 24) ** 1.8, nx = (a[1] - b[1]) / d * w, ny = (b[0] - a[0]) / d * w;
      L.push(`${f(x + nx)} ${f(y + ny)}`);
      R.unshift(`${f(x - nx)} ${f(y - ny)}`);
    });
    const marks = [6, 9, 12, 14].map(i => `M${f(pts[i][0] + 1.6)} ${f(pts[i][1])}l${f((pts[i + 1][0] - pts[i][0]) * .9)} ${f((pts[i + 1][1] - pts[i][1]) * .9)}`).join('');
    return [`M${L.join('L')}L${R.join('L')}Z`, marks];
  }

  const CHEST = 'M86 80C90 90 86 104 74 111C70 104 66 98 69 86Z', HEAD = 'M-7 3C-9 -5 -1 -9 5 -7.5C10 -6.5 12 -3 11 0C10 4 5 6.5 0 6.5C-4 6.5 -6 6 -7 3Z';
  const birds = [];
  // box: how much of the bird you see; a window has a bit of the lake behind it
  function make(cls, box, window) {
    const el = document.createElement('span');
    el.className = `heron ${cls}`;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<svg viewBox="${box}">${window ? '<path fill="#a9cdd0" d="M0 0H140V60H0Z"/><circle cx="106" cy="58" r="12" fill="#fff4da"/><path fill="#64a0a6" d="M0 60H140V130H0Z"/>'
      : '<path class="leg" d="M52 112L50 134L51 153L62 157M51 153L56 158M51 153L43 156"/><path class="leg" d="M62 110L66 126L60 140L65 145M60 140L59 147"/>'}
      <path fill="#5f8ba3" d="M88 86C90 102 72 116 50 114C38 114 24 118 10 126C16 110 26 86 50 77C66 71 86 74 88 86Z"/>
      <g class="rim"><path class="n"/><path d="${CHEST}"/><g class="h"><path d="${HEAD}"/></g></g>
      <g class="pale"><path class="n"/><path d="${CHEST}"/></g>
      <path class="m" fill="none" stroke="#22304a" stroke-width="1.7" stroke-linecap="round"/>
      <path fill="#3d5a78" d="M72 80C70 98 46 106 6 130C14 108 28 88 48 80C58 76 70 74 72 80Z"/>
      <path fill="none" stroke="#5f8ba3" stroke-width="1.8" stroke-linecap="round" d="M58 92C46 101 30 108 14 118M64 86C52 95 36 100 22 107"/>
      <g class="h"><path class="up" fill="#dfa63f"/><path class="low" fill="#dfa63f"/><path class="pale" d="${HEAD}"/>
        <path class="c" fill="#22304a" d="M6 -5.5C-1 -10 -10 -8 -27 2C-17 0 -9 -1 -1 -2.5C3 -3.2 6 -3.5 6 -5.5Z"/>
        <g class="eye"><circle cx="6" cy="-1.6" r="2.3" fill="#dfa63f"/><circle cx="6.5" cy="-1.6" r="1.25" fill="#22304a"/></g></g></svg>`;
    const all = s => [...el.querySelectorAll(s)], bird = { el, n: all('.n'), h: all('.h'), m: all('.m')[0], up: all('.up')[0], low: all('.low')[0], c: all('.c')[0] };
    draw(bird, POSES.wait);
    birds.push(bird);
    return el;
  }
  function draw(b, p) {
    const [neck, marks] = ribbon(p.neck), o = p.beak;
    b.n.forEach(e => e.setAttribute('d', neck));
    b.m.setAttribute('d', marks);
    b.h.forEach(e => e.setAttribute('transform', `translate(${f(p.head[0])} ${f(p.head[1])}) rotate(${f(p.head[2])})`));
    b.up.setAttribute('d', `M7 -4.4C18 ${f(-3.2 - 1.8 * o)} 29 ${f(-.8 - 4.2 * o)} ${f(42 - 3 * o)} ${f(1.8 - 5.8 * o)}L20 ${f(1.6 - o)}L7 1.6Z`);
    b.low.setAttribute('d', `M7 1.2L20 ${f(1.4 + 3.2 * o)}L${f(41 - 8 * o)} ${f(2 + 8.5 * o)}C${f(28 - 6 * o)} ${f(4 + 5.5 * o)} 12 ${f(4.8 + 2.7 * o)} 4 5.5Z`);
    b.c.setAttribute('transform', `rotate(${f(p.crest)} 3 -4.5)`);
  }

  const stage = make('heron-perch', '0 0 126 160'), face = make('heron-face', '50 7 72 72', true), badge = make('heron-badge', '52 22 64 64', true);
  const moving = birds.filter(b => b.el !== badge); // the one on the button only waits
  let pose = 'wait', at = POSES.wait, run = 0, words = null, idle = 0;

  const show = p => { at = p; moving.forEach(b => draw(b, p)); };
  const chatter = t => t < 0 || t > 1500 ? 0 : Math.abs(Math.sin(t / 1500 * Math.PI * 4.5)) * (1 - t / 1900); // the beak while it talks
  function go(next, talk) {
    cancelAnimationFrame(run);
    clearTimeout(idle);
    pose = next;
    const from = at, to = POSES[next];
    if (calm.matches) return show(next === 'speak' ? { ...to, beak: 1 } : to);
    const t0 = performance.now(), step = now => {
      const t = now - t0, k = Math.min(1, Math.max(0, t / 420)), p = mix(from, to, 1 - (1 - k) ** 3);
      if (talk) p.beak = Math.max(p.beak * (k < 1 ? 1 - k : 1), chatter(t - 260));
      show(p);
      if (k < 1 || (talk && t < 1800)) run = requestAnimationFrame(step); else rest();
    };
    run = requestAnimationFrame(step);
  }
  // Now and then, while nothing happens, it blinks, or looks down at the water and up again
  function rest() {
    clearTimeout(idle);
    if (calm.matches) return;
    idle = setTimeout(() => {
      const home = POSES[pose];
      if (document.hidden || !moving.some(b => b.el.offsetParent)) return rest();
      if (pose !== 'wait' || Math.random() < .6) {
        moving.forEach(b => { b.el.classList.remove('blink'); void b.el.offsetWidth; b.el.classList.add('blink'); });
        return rest();
      }
      const t0 = performance.now(), low = mix(home, POSES.think, .3), step = now => {
        const t = (now - t0) / 2400;
        show(mix(home, low, t >= 1 ? 0 : Math.sin(Math.min(1, t) * Math.PI) ** 2));
        if (t < 1) run = requestAnimationFrame(step); else rest();
      };
      run = requestAnimationFrame(step);
    }, 5000 + Math.random() * 8000);
  }

  // coach: there is one now. talking: it has been asked, and you can see the answer.
  function update({ coach, talking, thinking }) {
    const panel = document.getElementById('coach');
    document.body.classList.toggle('has-heron', !!coach);
    if (!coach) { face.remove(); stage.remove(); badge.hidden = true; return; }
    badge.hidden = false;
    if (panel.firstElementChild !== face) panel.prepend(face); // the panel is written afresh every time
    if (!panel.parentElement.classList.contains('strip')) { if (panel.previousElementSibling !== stage) panel.before(stage); } else stage.remove();
    const said = panel.querySelector('.verdict, .said'), good = said && (said.matches('.good') || said.textContent.trim() === '✓');
    const next = thinking ? 'think' : said ? (good ? 'glad' : 'doubt') : talking ? 'speak' : 'wait', text = panel.textContent;
    if (next !== pose || (text !== words && next === 'speak')) go(next, next === 'speak');
    words = text;
  }
  rest();
  return { update, badge, POSES };
})();
