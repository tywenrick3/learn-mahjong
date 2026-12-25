// react.js — quick reactions at a table with friends: a duck that says Hello, Ouch, Oops,
// Thinking or, once the game is over, Good game. There is nothing to type. A reaction is
// only its number in the list in ducks.js, sent past the game to everyone at the table (net.js).
//
// The duck comes up large beside whoever sent it, for everyone to see, with a sound of its own.
// A game marks each player on the page with data-duck="seat", and says in its stylesheet where
// that player's duck goes, as --duck: how, which end, how large at most:
//   ledge right 104px   up from behind the edge of what has data-dock="seat" (a board, a line), or
//                       of the cards inside what has data-hand="seat". A fourth word, named, adds the name
//   swim left 104px     in the water just above the player's plate
//   over left 70px      in the player's own place, where nothing is free above it; after: just past it
//   (nothing)           a player on each side of a board that has an empty data-dock, as in chess and Go
// If a player has no place at the moment, the duck swims in front of the scenery. When that is out of
// sight too, somebody else's is a small note, and your own button says Sent.
// Nothing is kept. Anyone can hide a person's reactions; nobody is told.
//
// After drawing, a game calls
//   reactions.update({ others: [{ cid, name, seat }], me: seat, over })   or update(null) when you play alone
const reactions = (() => {
  const REST = 3000, SHOWN = 3400, HELLO = 0, GAME = 4, draw = ducks.tile, known = i => Number.isInteger(i) && i >= 0 && i < ducks.count;
  const safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  let others = [], me = 0, over = false, ready = false, said = null, thanked = false; // said: what you sent last, while the duck rests
  const heard = new Map(); // cid -> when we last showed something of theirs
  let hidden = new Set();
  try { hidden = new Set(JSON.parse(sessionStorage.getItem('ts-quiet')) || []); } catch (err) { /* off */ }

  // ---- your own: a row of ducks beside the table, or on the strip of a phone (strip.js) ----
  const tray = document.createElement('section'), row = document.createElement('div'), quiet = document.createElement('div'), badge = document.createElement('span'), water = document.createElement('div'), stage = document.createElement('div');
  tray.className = 'lk-paper rx';
  tray.setAttribute('aria-label', 'Reactions');
  badge.className = 'rx-badge';
  row.className = 'rx-row';
  quiet.className = 'rx-hide';
  tray.append(row, quiet);
  water.className = 'rx-water';
  stage.className = 'rx-stage';
  stage.setAttribute('role', 'status');
  water.setAttribute('role', 'status');
  const here = () => others.filter(o => net.peers.includes(o.cid));
  const on = () => here().length > 0;
  let drawn = '';
  function show() {
    const first = over ? GAME : HELLO, list = on() ? [first, 6, 5, 1, 2, 3] : [];
    const html = list.map(i => `<button type="button" data-react="${i}"${said !== null ? ' aria-disabled="true"' : ''}>${draw(i)}<span>${said === i ? 'Sent' : ducks.word(i)}</span></button>`).join('');
    const hide = list.length ? here().map(o => `<button type="button" data-quiet="${safe(o.cid)}">${hidden.has(o.cid) ? 'Show' : 'Hide'} ${safe(o.name)}’s reactions</button>`).join('') : '';
    if (html + hide === drawn) return;
    drawn = html + hide;
    const was = [row, quiet].some(el => el.contains(document.activeElement)) && document.activeElement, key = was && (was.dataset.react ? `[data-react="${was.dataset.react}"]` : `[data-quiet="${was.dataset.quiet}"]`);
    row.innerHTML = html;
    quiet.innerHTML = hide;
    tray.hidden = !html;
    badge.innerHTML = html && draw(HELLO);
    const next = key && (row.querySelector(key) || quiet.querySelector(key));
    if (next) next.focus({ preventScroll: true });
  }
  function update(now) {
    others = now ? now.others.filter(o => o.cid) : [];
    if (!now || !now.over) thanked = false;
    over = Boolean(now && now.over);
    me = now ? now.me : 0;
    if (now && !ready && typeof sfx !== 'undefined') { ready = true; sfx.prepare('duck'); }
    if (!now) { water.innerHTML = ''; clear(); }
    show();
  }
  function say(i) {
    if (said !== null || !known(i) || !on()) return;
    said = i;
    net.send(null, { type: 'react', n: i });
    appear(me, i);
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

  // ---- a large duck beside a player ----
  const up = new Map(); // seat -> its duck
  const covered = () => { document.body.dataset.ducks = [...up].filter(([, el]) => el.dataset.behind).map(([s]) => s).join(' '); }; // whose words are behind a duck
  function clear(seat) {
    for (const [s, el] of up) if (seat === undefined || s === seat) { el.remove(); up.delete(s); }
    covered();
  }
  const box = el => el.getBoundingClientRect(), css = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
  const inside = el => { const r = document.createRange(); r.selectNodeContents(el); return box(r); }; // the words or cards, without the empty room beside them
  // Where the duck of a seat goes: { left, base, size } with base the water line, or null if there is no room on the screen
  function spot(seat, tall) {
    const who = [...document.querySelectorAll('[data-duck]')].find(el => el.dataset.duck === String(seat)), mine = seat === me, seen = p => (p.base >= 50 && p.base - p.size * tall < innerHeight - 70 ? p : null);
    const paper = document.querySelector('.result:not(.waiting) .result-card'); // the end of a round of mahjong, over the whole page or the whole board
    if (paper) {
      const p = box(paper), size = Math.min(80, (p.width - 40) / (others.length + 1)), i = others.findIndex(o => o.seat === seat), base = p.top >= 50 ? p.top : innerHeight;
      return { base, size, left: mine ? p.right - size - 10 : p.left + 10 + i * (size + 10), named: true, high: true };
    }
    if (!who) return null;
    const w = box(who), [how, end = 'right', most = 118, named] = css(who, '--duck').split(/\s+/), large = parseFloat(most) || 118;
    const at = (r, size) => (end === 'left' ? r.left : end === 'mid' ? r.left + (r.width - size) / 2 : r.right - size);
    if (how === 'over' || how === 'after') return seen({ base: w.top + large * tall, size: large, left: how === 'after' ? w.right + 8 : at(w, large), rings: true });
    if (how === 'swim') {
      const base = w.top - 14, size = Math.min(large, Math.max(60, base / tall));
      return seen({ base, size, left: at(w, size), rings: true });
    }
    if (how === 'ledge') {
      const hand = document.querySelector(`[data-hand~="${seat}"]`), dock = hand || document.querySelector(`[data-dock~="${seat}"]`);
      if (!dock) return null;
      const all = box(dock), size = Math.min(large, Math.max(60, all.top / tall));
      let r = all, base = all.top, row = [];
      if (hand) {
        const cards = [...hand.querySelectorAll('.card, .tile')].map(box).filter(c => c.width && c.top > all.top - 12 && c.top < all.bottom), top = Math.min(...cards.map(c => c.top)); // not the ones still in the air
        row = cards.filter(c => c.top < top + 14); // a hand may take two rows, and a chosen card is a little higher
        if (row.length) { const from = Math.min(...row.map(c => c.left)), to = Math.max(...row.map(c => c.right)); r = { left: from, right: to, width: to - from }; }
      }
      const left = Math.max(all.left, Math.min(all.right - size, at(r, size))), under = row.filter(c => c.right > left && c.left < left + size);
      if (row.length) base = Math.max(...(under.length ? under : row).map(c => c.top));
      return seen({ base, size, left, rings: Boolean(hand && (!row.length || r.width < size)), named });
    }
    // Above the board there is half the width for each player, and the duck stands behind the board's edge.
    // Beside it each has a column, and the duck swims in that, below the name at the top and above the one at the bottom
    const dock = document.querySelector('[data-dock=""]');
    if (!dock) return null;
    const b = box(dock), parts = [...who.children].filter(el => el.firstChild !== null).map(inside).filter(r => r.height && r.width);
    if (!parts.length) return null;
    if (parts[0].bottom < b.top) {
      const base = b.top - (parseFloat(css(dock, '--rim')) || 0), free = Math.max(w.right - parts[0].right - 6, (base - parts[0].bottom) / tall), size = Math.min(Math.max(64, Math.min(118, free)), Math.max(60, base / tall)); // beside the name or below it, and smaller when the page has scrolled, as at the end of a game
      return seen({ base, size, left: w.right - size });
    }
    const size = Math.min(150, w.width);
    return seen({ size, left: w.left + w.width / 2 > b.left + b.width / 2 ? w.right - size : w.left, rings: true,
      base: mine ? Math.min(...parts.map(r => r.top)) - size * .2 : Math.max(...parts.map(r => r.bottom)) + 12 + size * tall });
  }
  // In front of the scenery: the others from the left, you on the right
  function shore(seat, tall) {
    const r = box(document.querySelector('#scene, #shore')), size = Math.min(96, r.bottom / tall), i = others.findIndex(o => o.seat === seat);
    return !r.width || r.bottom < 52 ? null : { base: r.bottom, size, left: seat === me ? r.right - size - 14 : r.left + 14 + i * (size + 6), rings: true, named: true };
  }
  function appear(seat, i, name) {
    const tall = ducks.high(i) / 64, p = spot(seat, tall) || shore(seat, tall), mine = seat === me;
    if (!p) return false;
    const { left, base, size } = p, top = base - size * tall, table = [...document.querySelectorAll('#table, #board, #board > .table')].map(box).find(r => r.width) || { left: 0, width: innerWidth }, // mahjong's outer box has no size of its own on a phone
      who = document.querySelector(`[data-duck="${seat}"]`);
    clear(seat);
    const el = document.createElement('div');
    el.className = `rx-big rx-${ducks.sound(i)}${left + size / 2 > table.left + table.width / 2 + 4 ? ' turned' : ''}${p.named ? ' named' : ''}${p.high ? ' high' : ''}`;
    Object.assign(el.style, { left: `${left + scrollX}px`, top: `${top + scrollY}px`, width: `${size}px` });
    el.innerHTML = `<div class="rx-cut">${ducks.big(i)}</div>${p.rings ? ducks.rings : ''}${mine ? '' : `<span class="rx-word">${safe(name)}<span>: ${ducks.word(i)}</span></span>`}`;
    if (who && [...who.children].slice(1).map(inside).some(r => r.width && r.right > left && r.left < left + size && r.bottom > top && r.top < base)) el.dataset.behind = 'true';
    up.set(seat, el);
    covered();
    stage.append(el);
    if (typeof sfx !== 'undefined') sfx.play('duck', { option: ducks.sound(i) });
    setTimeout(() => { if (up.get(seat) === el) clear(seat); }, SHOWN);
    return true;
  }
  addEventListener('resize', () => clear()); // the players have moved

  // ---- theirs ----
  function hear(cid, i) {
    const from = others.find(o => o.cid === cid), now = Date.now();
    if (!from || !known(i) || hidden.has(cid) || now - (heard.get(cid) || 0) < REST - 500) return;
    heard.set(cid, now);
    if (appear(from.seat, i, from.name)) return;
    const el = document.createElement('p');
    el.className = 'rx-said';
    el.innerHTML = `${draw(i)}<span><strong>${safe(from.name)}</strong> ${ducks.word(i)}</span>`;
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
  document.body.append(water, stage);
  tray.hidden = true;
  document.getElementById('coach').after(tray);
  return { update, hear, thanks, on, tray, row, quiet, badge, get resting() { return said !== null && !up.has(me); } };
})();
