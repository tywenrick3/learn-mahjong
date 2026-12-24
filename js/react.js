// react.js — quick reactions at a table with friends: a duck that says Hello, Ouch, Oops,
// Thinking or, once the game is over, Good game. There is nothing to type. A reaction is
// only its number in the list below, sent past the game to everyone at the table (net.js).
// It comes up on the water above the table, beside the sender's name, for three seconds.
// It makes no sound and is not kept. Anyone can hide a person's reactions; nobody is told.
//
// After drawing, a game calls
//   reactions.update({ others: [{ cid, name }], over })   or update(null) when you play alone
const reactions = (() => {
  // ---- the ducks. Each: its word, the sky, how high the water is, the duck, and what is on the water ----
  const p = (d, c) => `<path d="${d}" fill="${c}"/>`, dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, at = (t, s) => `<g transform="${t}">${s}</g>`;
  const INK = '#22304a', PAPER = '#fbf5e6', BEAK = '#dfa63f', RUST = '#a8482b', RIPPLE = '#d3e6e4', WATER = '#7fb0b8';
  const eye = dot(3, -2, 3.3, PAPER) + dot(4, -2, 1.8, INK), round = (c = '#2f6b57', dark = '#235344') => dot(0, 0, 10, c) + p('M-3 -9.5A10 10 0 1 0 3 9.5Q-9 6 -3 -9.5Z', dark);
  const open = p('M8 -4L20 -7Q20 -3 9 1Z', BEAK) + p('M8 1L17 6Q15 10 7 5Z', '#b9803a'), shut = p('M8 -3L20 1Q20 5 15 5L8 4Z', BEAK);
  const body = (breast = RUST) => p('M6 30Q12 36 19 34Q28 28 40 31Q50 35 49 44Q47 54 37 54H22Q9 51 6 30Z', '#efe4cb') + p('M39 31Q50 35 49 44Q47 54 38 54Q34 42 39 31Z', breast) + p('M6 30Q12 36 19 34L16 42Q8 40 6 30Z', INK);
  const wing = p('M18 41Q28 33 38 40Q33 50 24 48Q19 46 18 41Z', '#8d7a62') + p('M22 47Q29 47 35 44Q31 51 24 48Z', '#4d7f99'), neck = (d, c = '#2f6b57') => line(d, c, 10);
  const band = line('M37.5 34.5L46.5 33.5', PAPER, 3.2), calmly = (breast, c, dark) => body(breast) + wing + neck('M42 38L43 26', c) + band + at('translate(43 19)', shut + round(c, dark) + eye);
  const petals = [0, 72, 144, 216, 288].map(a => at(`translate(32 12) rotate(${a})`, '<ellipse cy="-4.5" rx="3.2" ry="4.2" fill="#d2562f"/>')).join('');
  const ALL = [
    ['Hello', '#cfe3e0', 47, body() + neck('M42 38L43 26') + band + at('translate(43 19) rotate(-6)', open + round() + eye)
      + p('M34 45Q20 43 16 30Q12 20 15 8Q19 10 20 14Q23 9 26 13Q28 12 29 17Q38 30 34 45Z', '#8d7a62') + p('M34 45Q26 38 25 24L29 17Q38 30 34 45Z', '#6f5f4b') + line('M8 22Q5 15 8 9', INK, 2.2)],
    ['Ouch', '#f3cfae', 49, at('translate(-3 3)', body() + wing + neck('M42 38L36 22') + line('M37 36L46 32', PAPER, 3.2) + at('translate(35 20) rotate(-34)', open + round() + at('rotate(34 3 -2)', line('M0 -5L6 -2L0 1', PAPER, 2.4))))
      + line('M55 28L61 25M54 35H62M52 21L56 15', RUST, 2.8) + at('translate(13 14) rotate(-30)', p('M-7 0Q0 -6 8 0Q0 5 -7 0Z', PAPER) + line('M-9 0H5', INK, 1.2)) + at('translate(9 27) rotate(25)', p('M-5 0Q0 -4 6 0Q0 4 -5 0Z', '#8d7a62'))],
    ['Oops', '#cfe3e0', 48, p('M17 50Q15 28 27 16L31 6L35 15L41 9L41 19Q50 32 47 50Z', '#efe4cb') + p('M41 19Q50 32 47 50H36Q42 34 35 15L41 9Z', '#d8c8a4') + p('M27 16L31 6L35 15L41 9L41 19Q34 25 27 16Z', INK)
      + line('M20 38L10 29M46 36L55 26', BEAK, 3.2) + p('M12 32L2 28L7 25L6 19L13 25ZM53 29L62 26L58 22L60 16L52 21Z', BEAK) + p('M9 45Q6 41 10 37Q13 42 9 45ZM55 44Q52 40 55 36Q59 41 55 44Z', '#4d8fa3'),
      line('M12 50Q32 43 52 50M7 56Q32 65 57 56', PAPER, 2.2)],
    ['Thinking', '#a9c4cf', 46, at('translate(24 35) scale(1.35) rotate(-14)', shut + round() + dot(3, -2, 3.3, PAPER) + dot(4.5, -3.6, 1.8, INK)) + dot(42, 18, 2.6, INK) + dot(49, 12.5, 3.3, INK) + dot(57, 6.5, 4, INK),
      line('M7 47Q24 51 43 47', PAPER, 2.2) + line('M42 53H58M24 56H34', RIPPLE, 1.8)],
    ['Good game', '#f3cfae', 50, at('translate(-2 20) scale(.6)', calmly()) + at('translate(66 20) scale(-.6 .6)', calmly('#b99468', '#9a7650', '#775a3c')) + petals + dot(32, 12, 2.2, BEAK)],
  ];
  // The duck has a window of its own that ends at the water, so it can come up out of it
  const draw = i => {
    const [, sky, high, duck, on = line(`M6 ${high + 6}H20M42 ${high + 9}H58M24 ${high + 12}H34`, RIPPLE, 1.8)] = ALL[i];
    return `<svg class="duck" viewBox="0 0 64 64" aria-hidden="true"><path d="M0 0H64V64H0Z" fill="${sky}"/><path d="M0 ${high}H64V64H0Z" fill="${WATER}"/><svg width="64" height="${high}"><g>${duck}</g></svg>${on}</svg>`;
  };

  const REST = 3000, SHOWN = 3400, HELLO = 0, GAME = 4;
  const safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  let others = [], over = false, said = null, thanked = false; // said: what you sent last, while the duck rests
  const heard = new Map(); // cid -> when we last showed something of theirs
  let hidden = new Set();
  try { hidden = new Set(JSON.parse(sessionStorage.getItem('ts-quiet')) || []); } catch (err) { /* off */ }

  // ---- your own: a row of ducks beside the table, or on the strip of a phone (strip.js) ----
  const tray = document.createElement('section'), badge = document.createElement('span'), water = document.createElement('div');
  tray.className = 'lk-paper rx';
  tray.setAttribute('aria-label', 'Reactions');
  badge.className = 'rx-badge';
  water.className = 'rx-water';
  water.setAttribute('role', 'status');
  const here = () => others.filter(o => net.peers.includes(o.cid));
  const on = () => here().length > 0;
  let drawn = '';
  function show() {
    const list = on() ? [over ? GAME : HELLO, 1, 2, 3] : [];
    const html = !list.length ? '' : `<div class="rx-row">${list.map(i => `<button type="button" data-react="${i}"${said !== null ? ' aria-disabled="true"' : ''}>${draw(i)}<span>${said === i ? 'Sent' : ALL[i][0]}</span></button>`).join('')}</div>
      <div class="rx-hide">${here().map(o => `<button type="button" data-quiet="${safe(o.cid)}">${hidden.has(o.cid) ? 'Show' : 'Hide'} ${safe(o.name)}’s reactions</button>`).join('')}</div>`;
    if (html === drawn) return;
    drawn = html;
    const was = tray.contains(document.activeElement) && document.activeElement, key = was && (was.dataset.react ? `[data-react="${was.dataset.react}"]` : `[data-quiet="${was.dataset.quiet}"]`);
    tray.innerHTML = html;
    tray.hidden = !html;
    badge.innerHTML = html && draw(said === null ? HELLO : said);
    const next = key && tray.querySelector(key);
    if (next) next.focus({ preventScroll: true });
  }
  function update(now) {
    others = now ? now.others.filter(o => o.cid) : [];
    if (!now || !now.over) thanked = false;
    over = Boolean(now && now.over);
    if (!now) water.innerHTML = '';
    show();
  }
  function say(i) {
    if (said !== null || !ALL[i] || !on()) return;
    said = i;
    net.send(null, { type: 'react', n: i });
    show();
    strip.done();
    setTimeout(() => { said = null; show(); strip.show(); }, REST);
  }
  // Good game, beside Play again. If the duck is still resting it goes out right after
  const thanks = () => (on() && !thanked ? `<button type="button" class="lk-btn" data-react="${GAME}" data-thanks>Say good game</button>` : '');
  function thank() {
    if (thanked) return;
    thanked = true;
    document.querySelectorAll('[data-thanks]').forEach(b => { b.disabled = true; b.textContent = 'Sent'; });
    if (said === null) say(GAME); else setTimeout(() => { if (over) say(GAME); }, REST);
  }

  // ---- theirs ----
  function hear(cid, i) {
    const from = others.find(o => o.cid === cid), now = Date.now();
    if (!from || !Number.isInteger(i) || !ALL[i] || hidden.has(cid) || now - (heard.get(cid) || 0) < REST - 500) return;
    heard.set(cid, now);
    const el = document.createElement('p');
    el.className = 'rx-said';
    el.innerHTML = `${draw(i)}<span><strong>${safe(from.name)}</strong> ${ALL[i][0]}</span>`;
    water.append(el);
    place();
    while (water.children.length > 1 && water.scrollWidth > water.clientWidth + 1) water.firstChild.remove();
    setTimeout(() => el.remove(), SHOWN);
  }
  // On the water above the table. When you have scrolled past that, over the words on the strip
  // of a phone, or else in the column beside the table: never on the board
  function place() {
    const r = document.querySelector('#scene, #shore').getBoundingClientRect(), row = document.querySelector('.has-strip .strip'), low = r.bottom < 52 || !r.width, side = tray.getBoundingClientRect();
    water.classList.toggle('low', low);
    water.classList.toggle('beside', low && !row);
    Object.assign(water.style, low && row ? { left: '8px', width: `${innerWidth - 16}px`, top: `${row.getBoundingClientRect().top + 9}px` }
      : low ? { left: `${side.left}px`, width: `${side.width}px`, top: `${Math.max(8, Math.min(innerHeight - 56, side.top))}px` }
      : { left: `${r.left + scrollX + 10}px`, width: `${r.width - 20}px`, top: `${Math.max(r.bottom, 52) + scrollY - 52}px` });
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-react], [data-quiet]');
    if (!b) return;
    if (b.dataset.thanks !== undefined) { thank(); return; }
    if (b.dataset.react) { say(Number(b.dataset.react)); return; }
    const cid = b.dataset.quiet;
    if (!hidden.delete(cid)) hidden.add(cid);
    try { sessionStorage.setItem('ts-quiet', JSON.stringify([...hidden])); } catch (err) { /* it lasts until you leave */ }
    show();
  });
  document.body.append(water);
  tray.hidden = true;
  document.getElementById('coach').after(tray);
  return { update, hear, thanks, on, tray, badge, draw, get resting() { return said !== null; } };
})();
