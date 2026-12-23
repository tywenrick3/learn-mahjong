// ending.js — the short moment between the last move and the result card. Each
// game stages its own; this keeps the time, clears up, and lets a press skip it.
//
//   const show = ending.begin();     null when motion is off or nobody is looking
//   show.at(ms, fn)                  do something later
//   show.move(el, frames, options)   animate something that stays on the table
//   show.add(el, host)               put in something that is gone afterwards
//   show.end(ms, last)               the card may come at ms; all is cleared by last
//   show.over                        resolves when the card may come
//   ending.back()                    the page was reloaded or gone back to, so a result
//                                    you were reading should still be there

const ending = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let now = null;

  function begin() {
    stop();
    if (calm.matches || document.hidden) return null;
    const timers = [], moves = [], things = [];
    let settle, open = true;
    const finish = () => { open = false; settle(); };
    const show = {
      over: new Promise(done => { settle = done; }),
      playing: () => open,
      at(ms, fn) { timers.push(setTimeout(fn, ms)); },
      move(el, frames, options) { if (el) moves.push(el.animate(frames, { fill: 'backwards', ...options })); },
      add(el, host) { el.setAttribute('aria-hidden', 'true'); host.append(el); things.push(el); return el; },
      end(ms, last = ms) { show.at(ms, finish); show.at(last, show.skip); },
      skip() {
        timers.forEach(clearTimeout);
        moves.forEach(m => m.cancel());
        things.forEach(t => t.remove());
        if (now === show) now = null;
        finish();
      },
    };
    return now = show;
  }
  const back = () => { const [n] = performance.getEntriesByType('navigation'); return Boolean(n) && n.type !== 'navigate'; };
  const stop = () => { if (now) now.skip(); };

  // A press ends it, and does nothing else
  const press = e => {
    if (!now || !now.playing()) return;
    stop();
    if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
  };
  for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, press, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  // A sheet over the table for things that drift across it
  function sheet(show, host) {
    const el = document.createElement('div');
    el.className = 'lk-show';
    show.add(el, host);
    if (!host.getBoundingClientRect().width) { // a phone held sideways: only the board has a place of its own
      const t = host.querySelector('#table').getBoundingClientRect(), was = el.getBoundingClientRect();
      Object.assign(el.style, { inset: 'auto', left: `${t.left - was.left}px`, top: `${t.top - was.top}px`, width: `${t.width}px`, height: `${t.height}px` });
    }
    return el;
  }
  // Petals or leaves drift down over the table, each an <i> of the class given
  function drift(show, host, kind) {
    const el = sheet(show, host), { width, height } = el.getBoundingClientRect(), n = Math.round(Math.min(26, 10 + width / 50)), any = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < n; i++) {
      const leaf = document.createElement('i'), size = any(13, 22), x = (i + Math.random()) / n * width, along = any(30, 110), turn = any(-180, 180), sway = any(14, 34);
      leaf.className = kind;
      leaf.style.cssText = `left:${x - along / 2}px;width:${size}px;height:${size}px`;
      el.append(leaf);
      const down = q => `translate(${along * q + Math.sin(q * 9) * sway}px, ${-30 + (height + 60) * q}px) rotate(${turn + 260 * q}deg) scaleX(${.7 + .3 * Math.cos(q * 11)})`;
      show.move(leaf, Array.from({ length: 13 }, (_, k) => ({ transform: down(k / 12) })), { duration: any(2300, 3300), delay: any(0, 900), fill: 'both' });
    }
  }
  return { begin, back, stop, sheet, drift };
})();
