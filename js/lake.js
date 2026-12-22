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

  // A question before something is lost. Resolves to true for yes.
  ask({ title, text, yes, no }) {
    return new Promise(done => {
      const d = document.createElement('dialog');
      d.className = 'lk-ask lk-paper';
      d.setAttribute('aria-label', title);
      d.innerHTML = `<h2>${title}</h2><p>${text}</p><form method="dialog"><button class="lk-btn primary" value="no">${no}</button><button class="lk-btn" value="yes">${yes}</button></form>`;
      d.addEventListener('close', () => { d.remove(); done(d.returnValue === 'yes'); });
      document.body.append(d);
      d.showModal();
    });
  },

  // Scenery as an SVG that fills its box, cropped from the bottom up.
  // place: 'lake' (backgammon), 'harbour' (mahjong), 'pier' (cribbage), 'hill' (hanafuda) or 'isles' (go)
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
        <g class="lk-tall">${sail(742, 150, .8)}</g>${sail(876, 144, .5)}${sail(560, 142, .36)}
        ${p('M0 170V126Q60 112 118 134T230 170Z', 'near')}`,
      pier: `<circle cx="640" r="22" style="fill:var(--sun);cy:calc(var(--sun-y) * .35 + 94px)"/>
        ${p('M0 122Q160 140 330 126T700 132T1020 112V170H0Z', 'far')}${p('M0 146H1020V170H0Z', 'water')}
        ${p('M110 170Q190 134 290 134T470 170Z', 'near')}<g transform="translate(278 138) scale(.46) translate(-278 -116)">${p('M258 116L265 48H291L298 116Z', 'snow')}${p('M262 78H294L296 98H260Z', 'near')}${p('M260 48V40H296V48ZM267 40V24H289V40ZM263 24L278 11L293 24Z', 'near')}
        <rect x="271" y="27" width="14" height="12" style="fill:var(--sun)"/></g>${sail(860, 150, .5)}`,
      hill: `<circle cx="510" r="24" style="fill:var(--sun);cy:calc(var(--sun-y) * .35 + 90px)"/>
        ${p('M0 128Q180 96 380 118T760 104T1020 120V170H0Z', 'far')}${p('M-20 170Q200 84 420 122T820 118T1040 170Z', 'near')}
        ${[[96, 60, -14], [116, 76, 4], [138, 62, 16], [852, 58, -12], [874, 74, 6], [896, 60, 16]].map(([x, h, l]) => `<path d="M${x} 170Q${x + l * .2} ${170 - h * .6} ${x + l} ${170 - h}" fill="none" style="stroke:var(--snow)" stroke-width="2.5"/><path d="M${x + l} ${170 - h}q${l > 0 ? 8 : -8} 3 ${l > 0 ? 12 : -12} 14" fill="none" style="stroke:var(--snow)" stroke-width="5" stroke-linecap="round"/>`).join('')}`,
      isles: `<circle cx="372" r="30" style="fill:var(--sun);cy:var(--sun-y)"/>
        ${p('M0 130Q170 104 340 122T690 112T1020 126V170H0Z', 'far')}${p('M0 146H1020V170H0Z', 'water')}
        ${[[150, 92, 40], [352, 40, 20], [560, 66, 30], [806, 118, 50], [968, 34, 16]].map(([x, w, h]) => p(`M${x - w} 152Q${x - w * .94} ${152 - h} ${x - w * .2} ${152 - h}T${x + w} 152Z`, 'near')).join('')}
        ${[[118, 116, 34], [140, 114, 46], [164, 116, 30], [548, 124, 34], [566, 125, 24], [760, 108, 42], [786, 104, 56], [814, 106, 38], [352, 134, 22]].map(a => pine(...a)).join('')}`,
    };
    return `<svg class="lk-scene" viewBox="0 0 1020 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect width="1020" height="170" fill="url(#${id})"/>${views[place]}</svg>`;
  },
};

lake.apply();
setInterval(() => lake.apply(), 60000);
