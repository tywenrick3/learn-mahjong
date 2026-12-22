// lake.js — the light and scenery shared by every game. Load it in <head>, so
// the right time of day is set before anything is drawn.

const lake = {
  drawn: 0,
  calm: matchMedia('(prefers-reduced-motion: reduce)'),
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
    const c = this.choice(), root = document.documentElement, playing = this.part !== null && Date.now() - this.since < 3 * 3600000;
    // during a game the light it began with stays, and drifts from there
    const light = root.dataset.light = c !== 'auto' ? c : playing ? this.began : this.byClock();
    const shades = c === 'auto' && this.part ? this.drift(this.shades(light), this.shades(this.NEXT[light]), this.part, light) : {};
    for (const k of this.SHADES) if (shades[k]) root.style.setProperty(k, shades[k]); else root.style.removeProperty(k);
  },

  // ---- the light moves on as a game does ----
  NEXT: { morning: 'noon', noon: 'dusk', dusk: 'night', night: 'morning' },
  SHADES: ['--sky1', '--sky2', '--far', '--near', '--snow', '--sun', '--sun-y', '--water', '--p1', '--p2'],
  REACH: .55,   // how far towards the next light a whole game goes
  part: null,   // how much of the game is behind us, 0 to 1. null: no game here
  began: null,  // the light when it started
  since: 0,
  along(part) {
    if (part !== null) {
      part = Math.max(0, Math.min(1, part || 0));
      if (this.part === null || (part < .04 && this.part > part)) { this.began = this.byClock(); this.since = Date.now(); }
    }
    if (part === this.part) return;
    this.part = part;
    this.apply();
  },
  // The colours of a light, as lake.css has them
  shades(light) {
    if (!this.known) this.known = {};
    if (!this.known[light]) {
      const el = document.createElement('i');
      el.dataset.light = light;
      el.hidden = true;
      document.documentElement.append(el);
      const css = getComputedStyle(el);
      this.known[light] = Object.fromEntries([...this.SHADES, '--on-water'].map(k => [k, css.getPropertyValue(k).trim()]));
      el.remove();
    }
    return this.known[light];
  },
  // Scenery goes part of the way to the next light. The water has words on it, so it goes
  // less far, and only while they stay easy to read. The sun or moon sets rather than turn into the other.
  drift(a, b, part, light) {
    part *= this.REACH;
    const rgb = h => [1, 3, 5].map(i => parseInt((h.length === 4 ? h.replace(/\w/g, '$&$&') : h).slice(i, i + 2), 16));
    const mix = (x, y, k) => { const p = rgb(x), q = rgb(y); return `#${p.map((n, i) => Math.round(n + (q[i] - n) * k).toString(16).padStart(2, '0')).join('')}`; };
    const bright = h => rgb(h).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((s, n, i) => s + n * [.2126, .7152, .0722][i], 0);
    const clear = (x, y) => { const [p, q] = [bright(x), bright(y)].sort((m, n) => n - m); return (p + .05) / (q + .05); };
    const sets = light === 'dusk' || light === 'night', out = {};
    let wet = part * .6;
    while (wet > .01 && clear(mix(a['--water'], b['--water'], wet), a['--on-water']) < 4.6) wet -= .01;
    if (wet <= .01) wet = 0;
    for (const k of this.SHADES) {
      if (k === '--sun-y') out[k] = `${(parseFloat(a[k]) + ((sets ? 165 : parseFloat(b[k])) - parseFloat(a[k])) * part).toFixed(1)}px`;
      else out[k] = mix(a[k], k === '--sun' && sets ? a[k] : b[k], ['--water', '--p1', '--p2'].includes(k) ? wet : part);
    }
    return out;
  },

  // ---- a ring on the water where a piece has landed ----
  // find() gives the piece, or its box, once it lies still; host is the selector of the
  // stretch of water it lies on (position and isolation set, so the ring stays below the pieces)
  ripple(find, host, delay = 0) {
    if (this.calm.matches || document.hidden) return;
    setTimeout(() => {
      const water = document.querySelector(host), piece = water && find();
      if (!piece) return;
      const r = piece.getBoundingClientRect ? piece.getBoundingClientRect() : piece, w = water.getBoundingClientRect(), grow = Math.min(r.width, r.height) * .35;
      const x = r.left - w.left + water.scrollLeft - water.clientLeft, y = r.top - w.top + water.scrollTop - water.clientTop, at = g => ({ left: `${x - g}px`, top: `${y - g}px`, width: `${r.width + g * 2}px`, height: `${r.height + g * 2}px` });
      const el = document.createElement('i'), round = r.round ? '50%' : '6px';
      el.className = 'lk-ripple';
      el.dataset.water = host;
      water.prepend(el);
      const go = el.animate([{ ...at(0), opacity: .5, borderRadius: round }, { ...at(grow), opacity: 0, borderRadius: r.round ? '50%' : `${grow + 6}px` }], { duration: 1100, easing: 'cubic-bezier(.3, .5, .6, 1)' });
      go.onfinish = go.oncancel = () => el.remove();
    }, delay);
  },
  // Redraw a table without losing the rings on it
  keep(el, redraw) {
    const rings = [...el.querySelectorAll('.lk-ripple')];
    redraw();
    for (const r of rings) { const water = document.querySelector(r.dataset.water); if (water) water.prepend(r); }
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

  // A junk under sail. Its waterline is a little above y
  sail: (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-112Q48-82 42-22L0-16ZM-6-96Q-40-66-36-20L-6-16Z" style="fill:var(--snow)"/><path d="M-46-8H52L38 14H-32Z" style="fill:var(--near)"/>
      <path d="M0-90L43-58M0-52L46-36M-6-74L-32-54M-6-42L-37-34" style="stroke:var(--near)" stroke-width="2.5"/></g>`,

  // What stands on the water in Go, here and on the home page: steep round peaks,
  // a pavilion to play in, and a pine that leans over the water
  river: {
    peak: (base, x, w, h, c) => `<path d="M${x - w} ${base}C${x - w * .56} ${base - h * .12} ${x - w * .66} ${base - h} ${x - w * .06} ${base - h}S${x + w * .5} ${base - h * .16} ${x + w} ${base}Z" style="fill:var(--${c})"/>`,
    pavilion: (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-21-25H21V0H-21Z" style="fill:var(--snow)"/><path d="M-6-17H6V0H-6Z" style="fill:var(--sun)"/>
      <path d="M-21-25H-17V0H-21ZM17-25H21V0H17ZM-27-3H27V3H-27ZM-35-30Q-13-31-4-48H4Q13-31 35-30Q30-23 24-23H-24Q-30-23-35-30ZM-2-54H2V-46H-2Z" style="fill:var(--near)"/></g>`,
    pine: (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" style="fill:var(--near)"><path d="M-4 2Q-8-20 6-31T22-54" fill="none" style="stroke:var(--near)" stroke-width="5"/>
      <path d="M4-52Q8-65 24-64T46-52ZM18-34Q24-46 40-44T60-33ZM-26-31Q-20-42-8-40T8-30Z"/></g>`,
  },

  // The castle in chess: towers with rook tops on a rock. It stands on (x, y), 128 wide
  castle: (x, y, k) => {
    const top = (l, w, t) => { const n = Math.round(w / 8), s = w / (n * 2 - 1); return Array.from({ length: n }, (_, i) => `M${l + i * s * 2} ${t - 7}h${s}v8h${-s}Z`).join(''); };
    const tower = (l, w, h) => `M${l} 0V${-h}H${l + w}V0ZM${l - 3} ${-h}h${w + 6}v-7h${-w - 6}Z${top(l - 3, w + 6, -h - 7)}`;
    return `<g transform="translate(${x} ${y}) scale(${k})"><g class="lk-flag"><path d="M0-128V-98" style="stroke:var(--near)" stroke-width="2.5"/><path d="M1-128L23-120L1-112Z" style="fill:var(--sun)"/></g>
      <path d="${tower(-17, 34, 88)}${tower(-60, 22, 50)}${tower(38, 22, 58)}M-40 0V-30H40V0Z${top(-38, 76, -30)}" style="fill:var(--snow)"/>
      <path d="M-9 0V-14Q-9-23 0-23T9-14V0ZM-51-24h4v-11h-4ZM47-30h4v-11h-4ZM-8-46h4v-12h-4ZM4-46h4v-12h-4Z" style="fill:var(--near)"/><path class="lk-lamp" d="M-3-66h6v-12h-6Z" style="fill:var(--near)"/></g>`;
  },
  // An arched stone bridge from x to z, its road h above the water
  bridge(x, z, y, h, n) {
    const w = (z - x) / n, arch = Array.from({ length: n }, (_, i) => `H${x + i * w + 4}V${y - 2}Q${x + i * w + 5} ${y - h + 5} ${x + (i + .5) * w} ${y - h + 5}T${x + (i + 1) * w - 4} ${y - 2}V${y}`).join('');
    return `<path d="M${x} ${y}${arch}H${z}V${y - h}H${x}Z" style="fill:var(--snow)"/><path d="M${x} ${y - h}H${z}" style="stroke:var(--near)" stroke-width="2.5"/>`;
  },

  // Scenery as an SVG that fills its box, cropped from the bottom up.
  // place: 'lake' (backgammon), 'harbour' (mahjong), 'pier' (cribbage), 'hill' (hanafuda), 'isles' (go) or 'keep' (chess)
  scene(place) {
    const p = (d, c) => `<path d="${d}" style="fill:var(--${c})"/>`;
    const id = `lk-sky-${++this.drawn}`; // each drawing needs its own sky
    const pine = (x, y, h) => p(`M${x} ${y - h}L${x + h * .24} ${y}H${x - h * .24}Z`, 'near');
    const { sail } = this;
    const river = this.river;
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
        ${p('M0 122Q160 140 330 126T700 132T1020 112V150H0Z', 'far')}${p('M0 146H1020V170H0Z', 'water')}
        ${p('M110 170Q190 134 290 134T470 170Z', 'near')}<g transform="translate(278 138) scale(.46) translate(-278 -116)">${p('M258 116L265 48H291L298 116Z', 'snow')}${p('M262 78H294L296 98H260Z', 'near')}${p('M260 48V40H296V48ZM267 40V24H289V40ZM263 24L278 11L293 24Z', 'near')}
        <rect class="lk-lamp" x="271" y="27" width="14" height="12" style="fill:var(--sun)"/></g>${sail(860, 150, .5)}`,
      hill: `<circle cx="510" r="24" style="fill:var(--sun);cy:calc(var(--sun-y) * .35 + 90px)"/>
        ${p('M0 128Q180 96 380 118T760 104T1020 120V170H0Z', 'far')}${p('M-20 170Q200 84 420 122T820 118T1040 170Z', 'near')}
        ${[[96, 60, -14], [116, 76, 4], [138, 62, 16], [852, 58, -12], [874, 74, 6], [896, 60, 16]].map(([x, h, l]) => `<path d="M${x} 170Q${x + l * .2} ${170 - h * .6} ${x + l} ${170 - h}" fill="none" style="stroke:var(--snow)" stroke-width="2.5"/><path d="M${x + l} ${170 - h}q${l > 0 ? 8 : -8} 3 ${l > 0 ? 12 : -12} 14" fill="none" style="stroke:var(--snow)" stroke-width="5" stroke-linecap="round"/>`).join('')}`,
      isles: `<circle cx="548" r="22" style="fill:var(--sun);cy:calc(var(--sun-y) * .35 + 88px)"/>
        ${[[60, 74, 42], [196, 60, 58], [452, 84, 30], [676, 62, 46], [892, 84, 62], [1000, 70, 42]].map(a => river.peak(150, ...a, 'far')).join('')}${p('M0 146H1020V170H0Z', 'water')}
        ${[[56, 50, 32], [116, 40, 52], [764, 46, 40], [824, 52, 60], [886, 38, 30]].map(a => river.peak(150, ...a, 'near')).join('')}
        ${p('M212 152Q240 136 300 136H372Q424 138 446 152Z', 'near')}${river.pavilion(310, 137, .86)}${river.pine(368, 139, .74)}`,
      keep: `<circle cx="604" r="22" style="fill:var(--sun);cy:calc(var(--sun-y) * .35 + 90px)"/>
        ${p('M0 118L90 92L176 116L262 78L352 118L470 96L560 122L690 90L790 118L896 84L1020 116V150H0Z', 'far')}${p('M0 146H1020V170H0Z', 'water')}
        ${this.bridge(424, 706, 152, 12, 9)}${p('M0 170V134Q70 118 128 136T214 170Z', 'near')}${p('M690 170Q716 128 800 126T1020 104V170Z', 'near')}
        ${p('M282 154L300 142L318 139L330 133H392L406 138L428 140L450 154Z', 'near')}${this.castle(361, 134, .5)}
        ${[[824, 128, 26], [846, 126, 38], [872, 125, 30], [946, 118, 40], [970, 116, 28]].map(a => pine(...a)).join('')}`,
    };
    return `<svg class="lk-scene" viewBox="0 0 1020 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="170"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect width="1020" height="150" fill="url(#${id})"/>${views[place]}</svg>`;
  },
};

lake.apply();
setInterval(() => lake.apply(), 60000);
