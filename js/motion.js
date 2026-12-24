// motion.js — brings the mahjong table to life. It watches each new picture of
// the table, works out what just happened, and flies tiles from where they
// were to where they now are. It never changes the game: the table is always
// drawn first, and a tile in flight is only hidden at its new place until it
// lands. So it works the same for a host, a guest, and a game on your own.

const motion = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => calm.matches || document.hidden;
  const $ = sel => document.querySelector(`#board ${sel}`);
  const DEAL_MS = 2500;

  let air = null;       // the layer that tiles fly in
  let seen = null;      // what the last picture showed
  let old = {};         // where things were just before it was redrawn
  let veils = [];       // tiles hidden until their flight lands: { find, until }
  let clear = 0;        // when the last flight lands, so that events follow each other
  let gone = null;      // the tile you just let go of: { tile, rect, ghost, sent }
  let dealing = null;

  const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; };
  const seatEl = i => ui.posOf(i) === 'bottom' ? $('.you') : $(`.seat-${ui.posOf(i)}`);
  // Where a seat's hidden tiles are, or its name plate on small screens
  function handOf(i) {
    const seat = seatEl(i), last = seat && (i === ui.seat ? seat.querySelector('.hand .tile:last-child') : seat.querySelector('.backs .tile:last-child'));
    const r = box(last);
    if (r) return r;
    const p = box(seat && seat.querySelector('.wind'));
    return p && { ...p, w: p.w * .6, h: p.w * .8 };
  }
  const wall = () => { const r = box($('.compass')); return r && { x: r.x + r.w / 2 - 11, y: r.y + r.h / 2 - 15, w: 22 }; };

  function layer() {
    if (!air) { air = document.createElement('div'); air.id = 'air'; air.setAttribute('aria-hidden', 'true'); document.body.append(air); }
    return air;
  }
  // A loose tile of a given width; with both sides if it will turn over
  function loose(tile, w, turning) {
    const el = document.createElement('div');
    el.className = 'loose';
    el.style.setProperty('--tw', `${w}px`);
    el.innerHTML = (tile ? tileHTML(tile) : '') + (!tile || turning ? tileBackHTML() : '');
    layer().append(el);
    return el;
  }

  function veil(find, until) {
    veils.push({ find, until });
    const el = find();
    if (el) el.style.visibility = 'hidden';
  }
  function lift(find) {
    veils = veils.filter(v => v.find !== find);
    const el = find();
    if (el) el.style.visibility = '';
  }
  const keepVeils = () => { const now = performance.now(); veils = veils.filter(v => v.until > now); for (const v of veils) { const el = v.find(); if (el) el.style.visibility = 'hidden'; } };

  // Fly a tile. find() gives the real tile at its new place, whenever asked.
  function fly({ tile, from, find, to = box(find()), start, ms = 280, turning, spin = 0, landed }) {
    if (!from || !to) { if (landed) landed(); return start; }
    const now = performance.now(), wait = Math.max(0, start - now), end = start + ms;
    if (find) veil(find, end + 400);
    const el = loose(tile, to.w, turning), k = from.w / to.w;
    const a = `translate(${from.x}px, ${from.y}px) scale(${k}) rotate(${spin}deg)`, b = `translate(${to.x}px, ${to.y}px)`;
    const go = el.animate([{ transform: a }, { transform: b }], { duration: ms, delay: wait, fill: 'both', easing: 'cubic-bezier(.25,.7,.3,1)' });
    if (wait) el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: wait });
    if (turning) {
      const [face, back] = el.children, t = { duration: ms, delay: wait, fill: 'both' };
      face.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(0)', offset: .45 }, { transform: 'scaleX(1)', offset: .8 }, { transform: 'scaleX(1)' }], t);
      back.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(1)', offset: .15 }, { transform: 'scaleX(0)', offset: .45 }, { transform: 'scaleX(0)' }], t);
    }
    go.onfinish = go.oncancel = () => { el.remove(); if (find) lift(find); };
    if (landed) setTimeout(landed, Math.max(0, wait + ms * .75));
    clear = Math.max(clear, end);
    return end;
  }

  // A word at a seat: Pon! Kan! Ron! Tsumo!
  function shout(i, word, start, big) {
    const p = box(seatEl(i) && seatEl(i).querySelector('.plate'));
    if (!p) return;
    const el = document.createElement('div');
    el.className = `shout lk-paper${big ? ' big' : ''}`;
    el.textContent = word;
    layer().append(el);
    const w = el.offsetWidth, h = el.offsetHeight, pos = ui.posOf(i);
    const x = Math.min(innerWidth - w - 8, Math.max(8, p.x + p.w / 2 - w / 2)), y = Math.max(8, pos === 'bottom' ? p.y - h - 8 : p.y + p.h + 6);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .14 }, { transform: 'scale(1)', opacity: 1, offset: .22 }, { transform: 'scale(1)', opacity: 1, offset: .85 }, { transform: 'scale(1)', opacity: 0 }],
      { duration: big ? 1500 : 1000, delay: Math.max(0, start - performance.now()), fill: 'both' }).onfinish = () => el.remove();
  }

  // ---- called by ui.js around every redraw ----
  function before() {
    if (!seen || still()) { old = {}; return; }
    old = { ponds: [0, 1, 2, 3].map(i => box($(`.pond-${ui.posOf(i)} .tile:last-child`))), hands: [0, 1, 2, 3].map(handOf),
      mine: Object.fromEntries([...document.querySelectorAll('#board .hand .tile')].map(el => [el.dataset.tile, box(el)])) };
  }

  const picture = v => ({ seat: ui.seat, round: v.roundNum, over: v.roundOver, from: v.lastDiscard ? v.lastDiscard.from : null,
    hands: v.players.map(p => p.hand.length), melds: v.players.map(p => p.melds.length), kans: v.players.map(p => p.melds.filter(m => m.type === 'kan').length), riichi: v.players.map(p => p.riichi), signs: (v.dora || []).length, ponds: v.players.map(p => p.discards.length) });

  // Returns how long the result card should wait, in ms.
  function after(v) {
    const was = seen, now = performance.now();
    seen = picture(v);
    if (!v.players.some(p => p.discards.length || p.melds.length) && !v.roundOver && (!was || was.round !== v.roundNum || was.seat !== ui.seat)) { deal(v); return 0; }
    if (dealing) { if (seen.ponds.some(n => n) || v.roundOver) dealing.end(); else dealing.veil(); }
    keepVeils();
    if (!was || was.seat !== ui.seat || was.round !== v.roundNum) { drop(); return 0; }
    const quiet = still();

    // a discard
    v.players.forEach((p, i) => {
      if (p.discards.length !== was.ponds[i] + 1) return;
      const n = p.discards.length, tile = p.discards[n - 1], find = () => $(`.pond-${ui.posOf(i)} .tile:nth-child(${n})`);
      let from = old.hands && old.hands[i], start = now, spin = 0;
      if (i === ui.seat) {
        veils = [];
        for (const el of document.querySelectorAll('#board .hand .tile')) el.style.visibility = '';
        if (gone && gone.tile === tile) { from = gone.rect; spin = gone.ghost ? 6 : 0; }
        drop();
      } else start = Math.max(now, clear - 60);
      if (p.riichi && !was.riichi[i] && !quiet) shout(i, 'Riichi!', start);
      const water = `.pond-${ui.posOf(i)}`;
      if (quiet) { sfx.play('discard'); return; }
      const to = box(find()), far = from && to ? Math.hypot(from.x - to.x, from.y - to.y) : 0;
      fly({ tile, from, find, start, spin, ms: Math.min(340, 190 + far * .25), landed: () => { sfx.play('discard'); lake.ripple(find, water, 80); } });
    });

    // a set called from someone's discard
    let called = -1;
    v.players.forEach((p, i) => {
      if (p.melds.length !== was.melds[i] + 1) return;
      called = i;
      const meld = p.melds[p.melds.length - 1], word = { chi: 'Chi!', pon: 'Pon!', kan: 'Kan!' }[meld.type], took = meld.taken ?? 0, start = Math.max(now, clear);
      if (quiet) { sfx.play('call'); return; }
      shout(i, word, start);
      const k = p.melds.length, claimed = was.from !== null && old.ponds ? old.ponds[was.from] : null;
      const own = old.mine && i === ui.seat && old.mine[meld.tiles[0]];
      meld.tiles.forEach((tile, j) => fly({ tile, from: j === took && claimed && !meld.closed ? claimed : own || (old.hands && old.hands[i]), start: start + 260 + j * 55, ms: 260, turning: j !== took && i !== ui.seat,
        find: () => { const s = seatEl(i); return s && s.querySelector(`.melds .meld:nth-child(${k}) .tile:nth-child(${j + 1})`); },
        landed: j === 0 ? () => sfx.play('call') : null }));
    });
    // a kan of your own: from four in the hand (above), or a fourth tile added to a pon
    const kan = v.players.findIndex((p, i) => p.melds.filter(m => m.type === 'kan').length > was.kans[i]);
    if (kan >= 0 && called < 0) { if (!quiet) shout(kan, 'Kan!', Math.max(now, clear)); sfx.play('call'); }
    if ((v.dora || []).length > was.signs && !quiet) { // one more dora is turned over
      const el = $('.r-dora .tile:last-child');
      if (el) el.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 260, delay: Math.max(0, clear - now) + 200, fill: 'backwards', easing: 'ease-out' });
    }

    // a tile from the wall
    if (!v.roundOver) v.players.forEach((p, i) => {
      const more = p.hand.length + p.melds.length * 3 - was.hands[i] - was.melds[i] * 3;
      if ((more !== 1 && kan !== i) || (called === i && p.melds[p.melds.length - 1].type !== 'kan')) return;
      if (quiet) { if (i === ui.seat) sfx.play('draw'); return; }
      const mine = i === ui.seat, start = Math.max(now, clear - 40);
      const find = mine ? () => $('.hand .tile.drawn') : () => { const s = seatEl(i); return s && s.querySelector('.backs .tile:last-child'); };
      fly({ tile: mine ? v.drawnTile : null, from: wall(), find, to: box(find()) || handOf(i), start, ms: mine ? 300 : 220, turning: mine, landed: () => sfx.play('draw', { strength: mine ? 1 : .45 }) });
    });

    // the end of the round
    if (v.roundOver && !was.over) {
      const start = Math.max(now, clear), w = v.winner;
      if (w) sfx.play(w.idx === ui.seat ? 'win' : 'lose', { after: (start - now) / 1000 + (quiet ? 0 : .5) });
      if (quiet) return 0;
      return start - now + (w ? finale(v, w, start, start - now) : 500);
    }
    return 0;
  }

  // A win: the call, the winning tile going home, and the hand stirring from end to end.
  // If it wins you the whole game, a junk comes by. Returns how long the card waits.
  function finale(v, w, start, wait) {
    const mine = w.idx === ui.seat, best = Math.max(...v.scores), first = v.gameOver && v.scores[ui.seat] === best && v.scores.filter(n => n === best).length === 1;
    const show = ending.begin(), long = first ? 3500 : 1450;
    for (const other of (v.winners || []).slice(1)) shout(other.idx, 'Ron!', start, true);
    shout(w.idx, w.type === 'ron' ? 'Ron!' : 'Tsumo!', start, true);
    const seat = seatEl(w.idx), tiles = seat ? [...seat.querySelectorAll(mine ? '.hand .tile' : '.backs .tile')] : [];
    const last = mine ? tiles.find(el => el.dataset.tile === w.tile) : null;
    if (w.type === 'ron' && w.tile && old.ponds && old.ponds[w.from]) fly({ tile: w.tile, from: old.ponds[w.from], find: last ? () => last : null, to: box(last) || handOf(w.idx), start: start + 250, ms: 420, landed: () => sfx.play('call') });
    if (!show) return long;
    tiles.forEach((el, i) => show.move(el, [{ transform: 'none' }, { transform: `translateY(${mine ? -10 : -4}px)` }, { transform: 'none' }], { duration: 300, delay: wait + 700 + i * 28, easing: 'ease-in-out' }));
    if (first) show.at(wait + 1250, () => junk(show));
    show.end(wait + long);
    show.over.then(() => { if (seen && seen.over) { stop(); ui.reveal(); } });
    return long;
  }
  function junk(show) {
    const area = box($('.center')) || box(document.getElementById('board')), sheet = ending.sheet(show, layer()), k = Math.min(1.5, area.w / 330), y = area.y + area.h * .62, svg = document.createElement('div');
    svg.className = 'junk';
    svg.innerHTML = `<svg width="${110 * k}" height="${135 * k}" viewBox="-52 -116 110 135">${lake.sail(0, 0, 1)}</svg>`;
    sheet.append(svg);
    const from = Math.max(0, area.x - 60) - 110 * k, to = Math.min(innerWidth, area.x + area.w + 60), at = q => `translate(${from + (to - from) * q}px, ${y - 100 * k + Math.sin(q * 12) * 4}px) rotate(${Math.sin(q * 9) * 2.5}deg)`;
    show.move(svg, Array.from({ length: 21 }, (_, i) => ({ transform: at(i / 20), opacity: i === 0 || i === 20 ? 0 : 1 })), { duration: 2200, fill: 'both' });
  }

  // ---- the shuffle, the walls and the deal ----
  function deal(v) {
    stop();
    if (still()) { sfx.play('shuffle'); return; }
    const area = box($('.center'));
    if (!area) return;
    const S = Math.min(area.w * .96, Math.max(area.h, 230), 330), tw = S / 20.5, th = tw * 1.34;
    const cx = area.x + area.w / 2, bar = box(document.querySelector('.lk-bar')), timers = [], tiles = [];
    const cy = Math.max(area.y + area.h / 2, bar ? bar.y + bar.h + S / 2 + 4 : 0); // on a short screen, keep clear of the bar at the top
    let ended = false, dealt = 0; // how many tiles each hand shows so far
    const veilHands = () => {
      const cover = (els, n) => els.forEach((el, k) => { el.style.visibility = k < n ? '' : 'hidden'; });
      cover(document.querySelectorAll('#board .hand .tile'), dealt);
      document.querySelectorAll('#board .backs').forEach(b => cover(b.querySelectorAll('.tile'), dealt));
      const c = $('.compass');
      if (c) c.style.visibility = 'hidden';
    };
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const spot = (x, y, r, s = 1) => `translate(${cx + x - tw / 2}px, ${cy + y - th / 2}px) rotate(${r}deg) scale(${s})`;
    const BUILD = 900, READY = 1330, WAVE = 270;

    for (let i = 0; i < 68; i++) { // four walls of seventeen, face down
      const side = i % 4, k = Math.floor(i / 4), el = loose(null, tw), rnd = () => Math.random() - .5;
      el.style.transformOrigin = '50% 50%';
      const along = (k - 8) * (tw + 1), edge = S / 2 - th / 2;
      const home = [[along, edge, 0], [edge, -along, 90], [-along, -edge, 0], [-edge, along, 90]][side];
      const a = Math.random() * 7, d = Math.sqrt(Math.random()) * S * .42, turnBy = 1.1 + Math.random() * 1.5, r = rnd() * 360;
      const ring = q => spot(Math.cos(a + turnBy * q) * d * (1 + rnd() * .3), Math.sin(a + turnBy * q) * d * .8 * (1 + rnd() * .3), r + q * 160);
      el.animate([{ transform: ring(0), opacity: 0 }, { transform: ring(.3), opacity: 1, offset: .12 }, { transform: ring(1), offset: .45 }, { transform: ring(1.6), offset: .62, easing: 'cubic-bezier(.3,.8,.3,1)' }, { transform: spot(...home), opacity: 1 }],
        { duration: READY - 60, fill: 'both', easing: 'linear' });
      tiles.push({ el, home });
    }
    sfx.play('shuffle');
    at(BUILD + 260, () => sfx.play('deal'));

    // four at a time, as at a real table: three rounds of four, then one each
    const seats = [0, 1, 2, 3].map(j => (v.dealer + j) % 4);
    let next = 0;
    [4, 4, 4, 1].forEach((count, wave) => seats.forEach((i, j) => at(READY + wave * WAVE + j * 45, () => {
      const target = i === ui.seat ? box(document.querySelectorAll('#board .hand .tile')[Math.min(12, wave * 4 + 1)]) : box(seatEl(i) && seatEl(i).querySelectorAll('.backs .tile')[Math.min(12, wave * 4 + 1)]) || handOf(i);
      for (let n = 0; n < count; n++) {
        const t = tiles[next++];
        if (!t || !target) continue;
        const there = spot(target.x + (n + .5) * target.w * .9 - cx, target.y + target.h / 2 - cy, 0, target.w / tw);
        t.el.animate([{ transform: spot(...t.home) }, { transform: there, opacity: 1, offset: .9 }, { transform: there, opacity: 0 }],
          { duration: 230, fill: 'forwards', easing: 'cubic-bezier(.3,.7,.4,1)' }).onfinish = () => t.el.remove();
      }
    })));
    [4, 8, 12, 14].forEach((n, wave) => at(READY + wave * WAVE + 290, () => {
      dealt = n;
      veilHands();
      sfx.play('deal', { strength: .85 });
      document.querySelectorAll('#board .hand .tile').forEach((el, k) => { // your tiles turn face up as they arrive
        if (k < n && k >= n - 4) el.animate([{ transform: 'scaleX(.05)' }, { transform: 'none' }], { duration: 150, easing: 'ease-out' });
      });
    }));
    at(READY + 3 * WAVE + 300, () => tiles.forEach(t => t.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' })));

    const end = () => {
      if (ended) return;
      ended = true;
      dealing = null;
      timers.forEach(clearTimeout);
      tiles.forEach(t => t.el.remove());
      document.getElementById('game-view').classList.remove('dealing');
      sfx.hush();
      document.querySelectorAll('#board .hand .tile, #board .backs .tile, #board .compass').forEach(el => { el.style.visibility = ''; });
      if (ui.engine && !ui.shared && ui.engine.roundNum === v.roundNum) ui.engine.nudge(ui.engine.current); // nobody else to wait for
      ui.refocus();
    };
    dealing = { end, veil: veilHands };
    document.getElementById('game-view').classList.add('dealing');
    at(DEAL_MS, end);
    veilHands();
  }

  // ---- letting go of a tile ----
  // Remember where a clicked tile was, so that its flight starts there
  function release(el) { drop(); gone = { tile: el.dataset.tile, rect: box(el) }; }
  function drop() { if (gone && gone.ghost) gone.ghost.remove(); if (gone && gone.timer) clearTimeout(gone.timer); gone = null; }

  // Pick up a tile from your hand; flick it or carry it up to throw it away
  function mount(area, discard) {
    let hold = null;
    area.addEventListener('pointerdown', e => {
      if (dealing) { dealing.end(); return; }
      const el = e.target.closest('.hand button.tile');
      if (el && !hold && !e.button) hold = { id: e.pointerId, tile: el.dataset.tile, el, r: box(el), x: e.clientX, y: e.clientY, trail: [] };
    });
    window.addEventListener('pointermove', e => {
      if (!hold || e.pointerId !== hold.id) return;
      const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
      if (!hold.ghost) {
        if (Math.hypot(dx, dy) < 6) return;
        if (!hold.el.isConnected) { hold = null; return; } // the table moved on
        area.setPointerCapture(e.pointerId);
        hold.ghost = loose(hold.tile, hold.r.w);
        hold.el.style.visibility = 'hidden';
        document.body.classList.add('carrying');
      }
      hold.trail.push({ y: e.clientY, t: e.timeStamp });
      while (hold.trail.length > 2 && e.timeStamp - hold.trail[0].t > 90) hold.trail.shift();
      hold.at = { x: hold.r.x + dx, y: hold.r.y + dy - 6, w: hold.r.w * 1.08 };
      hold.ghost.style.transform = `translate(${hold.at.x}px, ${hold.at.y}px) scale(1.08) rotate(${Math.max(-8, Math.min(8, dx * .04))}deg)`;
    });
    const finish = (e, ok) => {
      if (!hold || e.pointerId !== hold.id) return;
      const h = hold;
      hold = null;
      if (!h.ghost) return;
      document.body.classList.remove('carrying');
      const a = h.trail[0], b = h.trail[h.trail.length - 1], speed = (a.y - b.y) / Math.max(16, e.timeStamp - a.t); // px per ms, upwards
      const up = h.r.y - h.at.y;
      const home = () => {
        h.ghost.animate([{ transform: h.ghost.style.transform }, { transform: `translate(${h.r.x}px, ${h.r.y}px)` }], { duration: 160, easing: 'ease-out' })
          .onfinish = () => { h.ghost.remove(); if (h.el.isConnected) h.el.style.visibility = ''; };
      };
      if (!ok || !(up > h.r.h * .9 || (speed > .45 && up > 12))) { home(); return; }
      drop();
      const mine = gone = { tile: h.tile, rect: h.at, ghost: h.ghost };
      if (discard(h.tile) === false) { gone = null; home(); return; }
      // a guest waits for the host to agree; if nothing comes, the tile goes back
      mine.timer = setTimeout(() => { if (gone === mine) { gone = null; home(); } }, 2500);
    };
    window.addEventListener('pointerup', e => finish(e, true));
    window.addEventListener('pointercancel', e => finish(e, false));
    document.addEventListener('keydown', () => { if (dealing) dealing.end(); });
  }

  function stop() { // forget everything in the air
    if (dealing) dealing.end();
    for (const { find } of veils) { const el = find(); if (el) el.style.visibility = ''; }
    veils = [];
    clear = 0;
    drop();
    if (air) air.replaceChildren();
  }
  const reset = () => { stop(); seen = null; };
  const jump = v => { stop(); seen = picture(v); }; // the next picture is not a move: just show it

  return { before, after, release, mount, reset, jump, DEAL_MS, busy: () => Boolean(dealing) || clear > performance.now() };
})();
