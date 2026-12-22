// lake.js — the light and scenery shared by every game. Load it in <head>, so
// the right time of day is set before anything is drawn.

const lake = {
  drawn: 0,
  LIGHTS: ['morning', 'noon', 'dusk', 'night'],

  // 'auto' follows the player's clock; otherwise their own choice is kept.
  choice() {
    let c = null;
    try { c = localStorage.getItem('ts-light'); } catch (err) { /* storage is off */ }
    return this.LIGHTS.includes(c) ? c : 'auto';
  },
  byClock(hour = new Date().getHours()) {
    if (hour >= 5 && hour < 10) return 'morning';
    if (hour >= 10 && hour < 17) return 'noon';
    if (hour >= 17 && hour < 21) return 'dusk';
    return 'night';
  },
  apply() {
    const c = this.choice();
    document.documentElement.dataset.light = c === 'auto' ? this.byClock() : c;
  },
  set(choice) {
    try { localStorage.setItem('ts-light', choice); } catch (err) { /* storage is off */ }
    this.apply();
  },

  // Fill in a .lk-light holder with the picker.
  picker(holder) {
    const names = { auto: 'Follow the clock', morning: 'Morning', noon: 'Noon', dusk: 'Dusk', night: 'Night' };
    holder.innerHTML = `<label for="lk-light">Light</label><select id="lk-light">${
      Object.keys(names).map(k => `<option value="${k}">${names[k]}</option>`).join('')}</select>`;
    const select = holder.querySelector('select');
    select.value = this.choice();
    select.addEventListener('change', () => this.set(select.value));
  },

  // Scenery as an SVG that fills its box, cropped from the bottom up.
  // place: 'lake' (backgammon) or 'harbour' (mahjong)
  scene(place) {
    const p = (d, c) => `<path d="${d}" style="fill:var(--${c})"/>`;
    const id = `lk-sky-${++this.drawn}`; // each drawing needs its own sky
    const pine = (x, y, h) => p(`M${x} ${y - h}L${x + h * .24} ${y}H${x - h * .24}Z`, 'near');
    const sail = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${
      p('M0-112Q48-82 42-22L0-16Z', 'snow')}${p('M-6-96Q-40-66-36-20L-6-16Z', 'snow')}${p('M-46-8H52L38 14H-32Z', 'near')}
      <path d="M0-90L43-58M0-52L46-36M-6-74L-32-54M-6-42L-37-34" style="stroke:var(--near)" stroke-width="2.5"/></g>`;
    const views = {
      lake: `<circle cx="744" r="34" style="fill:var(--sun);cy:var(--sun-y)"/>
        ${p('M0 132L96 104L180 126L318 84L446 128L574 100L690 134L840 96L935 122L1020 104V170H0Z', 'far')}
        ${p('M-40 170L74 96L136 120L278 14L378 92L420 78L552 170Z', 'near')}
        ${p('M278 14L342 64L323 62L304 82L280 58L255 78L240 62L217 60Z', 'snow')}
        ${p('M640 170Q800 128 1020 142V170Z', 'near')}
        ${[[862, 142, 30], [884, 141, 42], [908, 141, 34], [936, 141, 48], [962, 142, 36]].map(a => pine(...a)).join('')}`,
      harbour: `<circle cx="236" r="34" style="fill:var(--sun);cy:var(--sun-y)"/>
        ${p('M0 128Q130 88 280 116T560 98T800 118T1020 92V150H0Z', 'far')}
        ${p('M0 140H1020V170H0Z', 'water')}
        ${sail(742, 150, 1.05)}${sail(876, 144, .5)}${sail(560, 142, .36)}
        ${p('M0 170V126Q60 112 118 134T230 170Z', 'near')}`,
    };
    return `<svg class="lk-scene" viewBox="0 0 1020 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect width="1020" height="170" fill="url(#${id})"/>${views[place]}</svg>`;
  },
};

lake.apply();
setInterval(() => lake.apply(), 60000);
