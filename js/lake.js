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
    // stars and the moon's light on the water fade as a night game nears dawn
    if (shades['--sky1'] && light === 'night') root.style.setProperty('--night', (1 - this.part * .8).toFixed(2)); else root.style.removeProperty('--night');
  },

  // ---- the light moves on as a game does ----
  NEXT: { morning: 'noon', noon: 'dusk', dusk: 'night', night: 'morning' },
  SHADES: ['--sky1', '--sky2', '--far', '--near', '--snow', '--sun', '--sun-y', '--water', '--p1', '--p2',
    '--shade', '--bloom', '--petal', '--fresh', '--lush', '--gold', '--pale', '--rust', '--straw', '--iris'],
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
  // ---- the scenery stirs now and then: boats rock, leaves sway, birds go by ----
  // Called when you have made your move and the turn passes on, so that it never starts
  // while you are working something out. How each thing moves is in lake.css
  stirred: 0,
  stir() {
    const drawn = document.querySelectorAll('#scene .lk-scene, #shore .lk-scene'); // the strip, and the low one that may stand in for it
    if (!drawn.length || this.calm.matches || document.hidden || Date.now() - this.stirred < 25000) return;
    this.stirred = Date.now();
    drawn.forEach(svg => svg.classList.add('lk-stir'));
    setTimeout(() => drawn.forEach(svg => svg.classList.remove('lk-stir')), 3600);
  },
  // Fetch what the game itself will need while someone is still reading its lessons
  early(files) {
    if (navigator.connection && navigator.connection.saveData) return;
    const go = async () => { for (const f of files) try { await (await fetch(f, { priority: 'low' })).arrayBuffer(); } catch (err) { return; } }; // the game asks again
    addEventListener('load', () => setTimeout(go, 1500));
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
    if (typeof people !== 'undefined') people.button(holder);
  },

  // How much the coach says, the same three choices in every game: 'comments' (it comments on
  // your moves, and gives hints when asked), 'quiet' (only when asked) or 'off'. Until December
  // 2026 there was a box for the comments instead, so a choice made then is carried over
  help: prefs => ['comments', 'quiet', 'off'].includes(prefs.coach) ? prefs.coach : prefs.comments === false ? 'quiet' : 'comments',

  // Something to know, with one button
  tell(text) {
    return new Promise(done => {
      const d = document.createElement('dialog');
      d.className = 'lk-ask lk-paper';
      d.innerHTML = '<p></p><form method="dialog"><button class="lk-btn primary">Close</button></form>';
      d.querySelector('p').textContent = text;
      d.addEventListener('close', () => { d.remove(); done(); });
      document.body.append(d);
      d.showModal();
    });
  },

  // The name of the browser's tab says so while you are looking at something else:
  // call('turn', 'Your turn') or call('invite', 'Ana invites you') or call('ask', …), and '' once it is over
  // A game against the computer may be open in two tabs. The one that was played on last is right, so the
  // other stops, and takes the game up from there once you come back to it.
  // key(): where the game on this page is kept, or null while it is not that kind of game
  twin({ key, stop, reopen }) {
    let behind = false;
    const back = () => { if (!behind) return; behind = false; if (key()) reopen(); };
    addEventListener('storage', e => {
      if (!e.newValue || !key() || e.key !== key()) return;
      behind = true;
      stop();
      if (document.hasFocus()) back();
    });
    addEventListener('focus', back);
    addEventListener('pointerdown', back, true);
  },

  calls: { ask: '', turn: '', invite: '' },
  title: null,
  call(what, text) {
    this.calls[what] = text;
    if (this.title === null) { this.title = document.title; document.addEventListener('visibilitychange', () => this.named()); }
    this.named();
  },
  named() {
    const says = document.hidden && (this.calls.ask || this.calls.turn || this.calls.invite), name = says ? `${says} | ${this.title}` : this.title;
    if (document.title !== name) document.title = name;
  },

  // A question before something is lost. Resolves to true for yes, false for no, and null if it was closed without an answer.
  ask({ title, text, yes, no }) {
    return new Promise(done => {
      const d = document.createElement('dialog');
      d.className = 'lk-ask lk-paper';
      d.setAttribute('aria-label', title);
      d.innerHTML = `<h2>${title}</h2><p>${text}</p><form method="dialog"><button class="lk-btn primary" value="no">${no}</button><button class="lk-btn" value="yes">${yes}</button></form>`;
      d.addEventListener('close', () => { d.remove(); done(d.returnValue ? d.returnValue === 'yes' : null); });
      document.body.append(d);
      d.showModal();
    });
  },

  // ---- the season, by the calendar where you are. 'ts-season' in this browser's storage shows another ----
  // js/seasons.js draws them, on the start screen and above every table. It sets snowy in winter, and
  // the History scenes, which are of one place at one time, put it out again
  snowy: false,
  sides: false, // and it asks for buildings with a side in the shade
  side(d) { return this.sides ? `<path d="${d}" style="fill:var(--shade)"/>` : ''; },
  SEASONS: ['winter', 'spring', 'summer', 'autumn'],
  SOUTH: /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Chatham|Easter|Fiji|Tongatapu|Noumea)|^America\/(Argentina|Sao_Paulo|Santiago|Montevideo|Asuncion|La_Paz|Lima|Punta_Arenas|Buenos_Aires|Campo_Grande|Cuiaba)|^Africa\/(Johannesburg|Harare|Maputo|Windhoek|Gaborone|Maseru|Mbabane|Lusaka)|^Indian\/(Mauritius|Reunion|Antananarivo)/,
  season(date = new Date(), zone) {
    try { const s = localStorage.getItem('ts-season'); if (this.SEASONS.includes(s)) return s; } catch (err) { /* off */ }
    if (zone === undefined) try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (err) { /* the north, then */ }
    return this.SEASONS[(Math.floor((date.getMonth() + 1) % 12 / 3) + (this.SOUTH.test(zone || '') ? 2 : 0)) % 4];
  },
  // Only in winter: snow, shaped as d
  snow(d) { return this.snowy ? `<path d="${d}" style="fill:var(--snow)"/>` : ''; },

  // A junk under sail. Its waterline is a little above y
  sail: (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="lk-boat"><path d="M0-112Q48-82 42-22L0-16ZM-6-96Q-40-66-36-20L-6-16Z" style="fill:var(--snow)"/><path d="M-46-8H52L38 14H-32Z" style="fill:var(--near)"/>
      <path d="M0-90L43-58M0-52L46-36M-6-74L-32-54M-6-42L-37-34" style="stroke:var(--near)" stroke-width="2.5"/>${lake.snow('M-45-8Q-40-13-30-11T-10-12T14-11T36-12T51-8Z')}${lake.lantern(45, -15)}</g></g>`,
  // Only at night: a lantern, a sky of stars, and the moon's light on the water below it
  lantern: (x, y) => `<circle class="lk-night" cx="${x}" cy="${y}" r="4.5" style="fill:var(--lamp)"/>`,
  // n stars, scattered but the same each time, over a sky w wide from y down to y + h
  stars: (n, w, y, h) => `<g class="lk-night" style="fill:var(--sun)">${Array.from({ length: n }, (_, i) => `<circle cx="${((i * .618034 + .13) % 1 * w).toFixed(1)}" cy="${(y + (i * .754878 + .4) % 1 * h).toFixed(1)}" r="${[1.1, .8, 1.5, .8, 1.1, .7][i % 6]}" opacity="${[.9, .6, 1, .7, .5][i % 5]}"/>`).join('')}</g>`,
  glint: (x, y) => `<path class="lk-night" d="M${x - 17} ${y}H${x + 15}M${x - 9} ${y + 6}H${x + 19}M${x - 13} ${y + 12}H${x + 5}" fill="none" stroke-width="2" stroke-linecap="round" style="stroke:var(--sun)"/>`,

  // What stands on the water in Go, here and on the home page: steep round peaks,
  // a pavilion to play in, and a pine that leans over the water
  river: {
    peak: (base, x, w, h, c) => `<path d="M${x - w} ${base}C${x - w * .56} ${base - h * .12} ${x - w * .66} ${base - h} ${x - w * .06} ${base - h}S${x + w * .5} ${base - h * .16} ${x + w} ${base}Z" style="fill:var(--${c})"/>`,
    pavilion: (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-21-25H21V0H-21Z" style="fill:var(--snow)"/><path d="M-6-17H6V0H-6Z" style="fill:var(--lamp)"/>
      <path d="M-21-25H-17V0H-21ZM17-25H21V0H17ZM-27-3H27V3H-27ZM-35-30Q-13-31-4-48H4Q13-31 35-30Q30-23 24-23H-24Q-30-23-35-30ZM-2-54H2V-46H-2Z" style="fill:var(--near)"/>${lake.snow('M-35-31Q-13-32-5-49H5Q13-32 35-31Q26-36 18-37Q12-33 6-38Q1-34-5-38Q-11-33-18-37Q-26-36-35-31Z')}</g>`,
    pine: (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" style="fill:var(--near)"><g class="lk-lean"><path d="M-4 2Q-8-20 6-31T22-54" fill="none" style="stroke:var(--near)" stroke-width="5"/>
      <path d="M4-52Q8-65 24-64T46-52ZM18-34Q24-46 40-44T60-33ZM-26-31Q-20-42-8-40T8-30Z"/>${lake.snow('M4-52Q8-65 24-64T46-52Q36-58 25-58T4-52ZM18-34Q24-46 40-44T60-33Q50-39 40-39T18-34ZM-26-31Q-20-42-8-40T8-30Q0-35-8-35T-26-31Z')}</g></g>`,
  },

  // The castle in chess: a tall keep, a tower topped like a rook, and a small one.
  // It stands on (x, y), about 116 wide, and its walls run on below so the rock can rise in front
  castle: (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="lk-flag"><path d="M1-151L25-143L1-135Z" style="fill:var(--sun)"/><path d="M0-152V-124" style="stroke:var(--near)" stroke-width="2.5"/></g>
      <path d="M-15 24V-94H15V24ZM-52 24V-46H-57V-68H-48V-59H-42V-68H-33V-59H-27V-68H-18V-46H-23V-26H34V-52H54V24Z" style="fill:var(--snow)"/>${lake.side('M7 24V-94H15V24ZM-31 24V-46H-27V-68H-18V-46H-23V24ZM47 24V-52H54V24Z')}
      <path d="M-21-92L0-134L21-92ZM29-50L44-80L59-50Z" style="fill:var(--near)"/>${lake.snow('M0-135L13-108L7-112L2-103L-4-111L-8-106L-13-108ZM44-81L54-60L48-64L44-56L40-63L34-60Z')}<path class="lk-lamp" d="M-5-58V-70Q-5-76 0-76T5-70V-58Z" style="fill:var(--near)"/></g>`,

  // Durak: white birches, and a wooden house with carved eaves. A birch grows from
  // (x, y) to h above it, leaning, with n marks; the house stands on (x, y), 84 wide
  grove: {
    birch: (x, y, h, lean, w, n = 10) => {
      const at = t => x + lean * t * t, wide = t => w * (1 - t * .45) / 2, steps = [0, .25, .5, .75, 1];
      const side = (k, l) => l.map(t => `${(at(t) + k * wide(t)).toFixed(1)} ${(y - h * t).toFixed(1)}`).join('L');
      const marks = Array.from({ length: n }, (_, i) => { const t = (i + .7 + [0, .2, -.2, 0, -.15][i % 5]) / n; const e = wide(t), from = at(t) + (i % 2 ? -e : e), to = from + (i % 2 ? 1 : -1) * e * (i % 3 ? .9 : 1.4); return `M${from.toFixed(1)} ${(y - h * t).toFixed(1)}H${to.toFixed(1)}`; }).join('');
      return `<path d="M${side(-1, steps)}L${side(1, [...steps].reverse())}Z" style="fill:var(--snow)"/><path d="${marks}" fill="none" style="stroke:var(--near)" stroke-width="${(w * .2).toFixed(1)}"/>`;
    },
    // a hanging branch with leaves down both sides
    leaves: (x, y, reach, drop, n, size, c = 'near') => {
      const p = t => [x + reach * t, y + drop * t * t];
      return `<path d="M${x} ${y}Q${x + reach / 2} ${y} ${x + reach} ${y + drop}" fill="none" style="stroke:var(--near)" stroke-width="${size * .22}"/>${lake.snowy ? lake.grove.twigs(p, n, size, reach) : Array.from({ length: n }, (_, i) => { const [a, b] = p((i + 1) / n), up = i % 2 ? 1 : -1; return `<path d="M0 0Q${size * .55} ${size * .45} 0 ${size * 1.25}Q${-size * .55} ${size * .45} 0 0Z" transform="translate(${a.toFixed(1)} ${b.toFixed(1)}) rotate(${up * 26 - (reach > 0 ? 12 : -12)})" style="fill:var(--${[c].flat()[i % [c].flat().length]})"/>`; }).join('')}`;
    },
    // the same branch in winter: bare twigs, with a little snow along it
    twigs: (p, n, size, reach) => {
      const some = Array.from({ length: n }, (_, i) => { const [a, b] = p((i + .9) / n), k = size * [1.5, .8, 1.9, 1.1, 1.4, .7][i % 6] * (1 - i / n * .45), out = Math.sign(reach); return `M${a.toFixed(1)} ${b.toFixed(1)}q${(out * k * .32).toFixed(1)} ${(k * .25).toFixed(1)} ${(out * k * .3).toFixed(1)} ${k.toFixed(1)}`; }).join('');
      const top = [.08, .2, .34, .48, .62].map(t => p(t).map((v, i) => i ? (v - size * .13).toFixed(1) : v.toFixed(1)).join(' ')).join('L');
      return `<path d="${some}" fill="none" stroke-linecap="round" style="stroke:var(--near)" stroke-width="${size * .11}"/><path d="M${top}" fill="none" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--snow)" stroke-width="${size * .17}"/>`;
    },
    house: (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M17-86H27V-50H17ZM-34 6V-40H34V6Z" style="fill:var(--near)"/><path d="M-43-36L0-79L43-36Z" style="fill:var(--near)"/>
      <path d="M-44-34L0-78L44-34" fill="none" style="stroke:var(--snow)" stroke-width="5"/>${lake.side('M0-81.5L45.8-35.8L42.2-32.2L0-74.5Z')}${lake.snow('M-50-31Q-51-37-46-40L-4-82Q0-86 4-82L46-40Q51-37 50-31Q45-28 41-33L0-73L-41-33Q-45-28-50-31ZM14-86Q15-92 22-92T30-86V-83H14Z')}${lake.snowy ? lake.side('M0-85Q2-84 4-82L46-40Q51-37 50-31Q45-28 41-33L0-73Z') : ''}<path d="M-36-34H36" style="stroke:var(--snow)" stroke-width="3"/><path d="${[-30, -20, -10, 0, 10, 20, 30].map(a => `M${a - 4}-33L${a}-26L${a + 4}-33Z`).join('')}" style="fill:var(--snow)"/>
      <path d="M-5-46H5V-58L0-63L-5-58Z" style="fill:var(--snow)"/>${[-20, 0, 20].map(a => `<path d="M${a - 7}-5V-19L${a}-25L${a + 7}-19V-5Z" style="fill:var(--snow)"/><rect ${a ? 'class="lk-lamp"' : ''} x="${a - 4}" y="-18" width="8" height="10.500" style="fill:var(--${a ? 'near' : 'lamp'})"/><path d="M${a}-18V-7.500" style="stroke:var(--near)" stroke-width="1.4"/>`).join('')}</g>`.replace(/\.500/g, '.5'),
  },

  // Only seen when the scenery stirs: three birds that start from (x, y)
  birds: (x, y) => `<g transform="translate(${x} ${y})"><path class="lk-birds" d="M-9-3Q-4-6 0 0Q4-6 9-3M13 5Q17 2 20 7Q23 2 27 5M-26 8Q-22 5-19 10Q-16 5-12 8" fill="none" style="stroke:var(--near)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`,
};

// The water under a table: flat bands that deepen away from the shore, and a few strokes of light
lake.water = host => {
  const wave = (y, a, n) => `M0 ${y}${Array.from({ length: n }, (_, i) => `Q${(i + .5) * 100 / n} ${y + (i % 2 ? -a : a)} ${(i + 1) * 100 / n} ${y}`).join('')}V100H0Z`;
  host.classList.add('lk-deep');
  host.insertAdjacentHTML('afterbegin', `<svg class="lk-water" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${
    [[31, 1.1, 3], [58, -1.4, 2], [85, 1.1, 3]].map(([y, a, n], i) => `<path d="${wave(y, a, n)}" style="fill:var(--deep${i + 1})"/>`).join('')}<path class="light" d="M3 61H9M5.5 63H8.5M92 41H98M94 43H97"/></svg>`);
};
if (document.addEventListener) document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('.dl-table, .bg-water, .stage, .ln-stage:not(.bg-table)').forEach(lake.water));

lake.apply();
setInterval(() => lake.apply(), 60000);

// The start screen opens at the game you were at last
try { const at = location.pathname.match(/\/(mahjong|backgammon|cribbage|hanafuda|go|chess|durak)\//); if (at) localStorage.setItem('ts-last-game', at[1]); } catch (err) { /* off */ }

// ---- the panel you press on the start screen opens out into that game's table, and folds
// back when you return. Only between those pages, and only where the browser can carry a
// picture from one page to the next: anywhere else the page simply opens ----
if ('onpagereveal' in globalThis) (() => {
  const SCENE = { mahjong: 'harbour', backgammon: 'lake', cribbage: 'pier', hanafuda: 'hill', go: 'isles', chess: 'keep', durak: 'birch' };
  const root = new URL('../', document.currentScript.src).href;
  // '' for the start screen, the game's name for its Play and Learn pages, null for anything else
  const where = url => {
    if (!url || !url.startsWith(root)) return null;
    const [game, page = ''] = url.slice(root.length).split(/[?#]/)[0].split('/');
    if (!page && (game === '' || game === 'index.html')) return '';
    return SCENE[game] && ['', 'index.html', 'learn.html'].includes(page) ? game : null;
  };
  const here = where(location.href);
  if (here === null) return;
  const table = () => { const scene = document.querySelector('#scene, #shore'); return scene && scene.parentElement; };
  const panel = game => { const play = document.querySelector(`.hm-panel a[href="${game}/"]`); return play && play.closest('.hm-panel'); };
  // whether enough of it is on the screen. For what you have just left, any of it will do
  const inSight = (el, part) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight * (1 - part) && r.bottom > innerHeight * part; };
  // other is the page at the far end: exactly one of the two is the start screen
  const carry = (e, other) => {
    if (!e.viewTransition) return;
    e.viewTransition.ready.catch(() => {}); // skipping it is not a fault
    const el = other === null || (here === '') === (other === '') ? null : here === '' ? panel(other) : table();
    if (!el || !inSight(el, e.type === 'pageswap' ? 0 : .2) || lake.calm.matches) return e.viewTransition.skipTransition();
    el.style.viewTransitionName = 'place';
    const done = () => { el.style.viewTransitionName = ''; };
    e.viewTransition.finished.then(done, done);
  };
  let pressed = null; // for browsers that do not say where a page is going
  addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a) pressed = a.href; }, true);
  addEventListener('pageswap', e => carry(e, where(e.activation && e.activation.entry ? e.activation.entry.url : pressed)));
  const from = () => { const n = globalThis.navigation && navigation.activation; return where(n && n.from ? n.from.url : document.referrer); };
  addEventListener('pagereveal', e => carry(e, from()));

  // The games draw their scenery last. Coming from the start screen, have it there from the first moment
  if (here && from() === '' && !lake.calm.matches) {
    const wait = document.createElement('link');
    wait.rel = 'expect';
    wait.href = here === 'mahjong' ? '#shore' : '#scene';
    wait.setAttribute('blocking', 'render');
    document.head.append(wait);
    const watch = new MutationObserver(() => {
      const el = document.querySelector('#scene, #shore');
      if (!el) return;
      watch.disconnect();
      if (!el.firstChild) el.innerHTML = lake.scene(SCENE[here]);
    });
    watch.observe(document.documentElement, { childList: true, subtree: true });
    addEventListener('DOMContentLoaded', () => watch.disconnect());
  }
})();
