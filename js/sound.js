// sound.js — the sounds of Table Sense. Most are recordings of real pieces,
// boards and dice (sounds/, all public domain, see sounds/SOURCES.md). "Felt"
// is made here from a few fading tones. Each action has one chosen option.

const sfx = (() => {
  // clips: how many recordings, picked at random so repeats sound natural.
  // whole: a recording of an entire throw; the others play once per bounce.
  const FELT = { name: 'Felt', felt: true };
  const MOVE = { chess: { name: 'Chess piece', clips: 1 }, crisp: { name: 'Game piece, crisp', clips: 3 }, soft: { name: 'Game piece, soft', clips: 4 },
    low: { name: 'Deep wooden tap', clips: 5 }, disc: { name: 'Wooden disc', clips: 6 }, go: { name: 'Go stone', clips: 5 }, domino: { name: 'Domino', clips: 3 }, felt: FELT };
  const TILE = { go: { name: 'Go stone', clips: 5 }, domino: { name: 'Domino', clips: 4 }, crisp: { name: 'Game piece, crisp', clips: 3 }, chess: { name: 'Chess piece', clips: 1 }, low: { name: 'Deep wooden tap', clips: 5 }, felt: FELT };
  const ACTIONS = {
    shuffle: { game: 'mahjong', name: 'Shuffle', about: 'Tiles washed around the table', options: {
      go: { name: 'Stones and dominoes', clips: 2 }, domino: { name: 'Dominoes', clips: 2 }, pieces: { name: 'Game pieces', clips: 2 }, felt: FELT } },
    deal: { game: 'mahjong', name: 'Deal', about: 'Tiles arriving a few at a time', options: {
      go: { name: 'Go stones', clips: 3 }, domino: { name: 'Dominoes', clips: 3 }, pieces: { name: 'Game pieces', clips: 3 }, felt: FELT } },
    draw: { game: 'mahjong', name: 'Draw a tile', about: 'Light, as it comes every turn', options: TILE },
    discard: { game: 'mahjong', name: 'Discard', about: 'The one you hear most', options: TILE },
    call: { game: 'mahjong', name: 'Pon and kan', about: 'A set snaps together', options: {
      go: { name: 'Go stones', clips: 2 }, domino: { name: 'Dominoes', clips: 2 }, pieces: { name: 'Game pieces', clips: 2 }, capture: { name: 'Chess capture', clips: 1 }, felt: FELT } },
    dice: { game: 'backgammon', name: 'Dice', about: 'A throw across the board', options: {
      wood: { name: 'Throw on wood', clips: 6, whole: true }, tumble: { name: 'Long tumble', clips: 1, whole: true }, hand: { name: 'Quick drop', clips: 3, whole: true }, rattle: { name: 'Loose rattle', clips: 2, whole: true },
      bounce: { name: 'Each bounce, dice', clips: 5 }, cube: { name: 'Each bounce, wooden cube', clips: 6 }, felt: FELT } },
    lift: { game: 'backgammon', name: 'Pick up a checker', about: 'A light touch', options: MOVE },
    place: { game: 'backgammon', name: 'Set a checker down', about: 'The one you hear most', options: MOVE },
    hit: { game: 'backgammon', name: 'Hit', about: 'A checker is knocked to the bar', options: {
      capture: { name: 'Chess capture', clips: 1 }, pair: { name: 'Two chess pieces', clips: 1 }, disc: { name: 'Disc strikes disc', clips: 2 }, clatter: { name: 'Clatter', clips: 2 },
      crisp: { name: 'Knock and roll', clips: 2 }, go: { name: 'Go stones', clips: 2 }, felt: FELT } },
    off: { game: 'backgammon', name: 'Bear off', about: 'A checker drops into the tray', options: {
      box: { name: 'Pieces on a board', clips: 1 }, disc: { name: 'Wooden disc', clips: 2 }, crisp: { name: 'Bouncing piece, crisp', clips: 1 }, low: { name: 'Bouncing piece, deep', clips: 1 },
      go: { name: 'Go stone', clips: 1 }, domino: { name: 'Dominoes', clips: 2 }, felt: FELT } },
    turn: { game: 'backgammon', name: 'Your turn', about: 'When the computer has finished', options: {
      knock: { name: 'Two soft knocks', clips: 1 }, marimba: { name: 'Marimba', clips: 1 }, thumb: { name: 'Thumb piano', clips: 1 }, kalimba: { name: 'Kalimba', clips: 1 }, felt: FELT } },
    // cards: paper and a table, and one shuffle made from nothing but noise and fading tones
    cardshuffle: { game: 'cards', name: 'Shuffle', about: 'Small packets, hand to hand', options: { hand: { name: 'Hand to hand', clips: 1 } } },
    card: { game: 'cards', name: 'Play a card', about: 'Also each card of the deal, very quietly', options: { table: { name: 'Card on a table', clips: 4 } } },
    cardlift: { game: 'cards', name: 'Pick up a card', about: 'Nearly silent', options: { paper: { name: 'Paper brush', clips: 1 } } },
    cardturn: { game: 'cards', name: 'Turn over a card', about: 'From the deck', options: { page: { name: 'Thick page', clips: 1 } } },
    cardtake: { game: 'cards', name: 'Take cards', about: 'One card takes another', options: { two: { name: 'Card on a table, twice', clips: 4 } } },
    peg: { game: 'cards', name: 'Move a peg', about: 'Points in cribbage', options: { wood: { name: 'Deep wooden tap', clips: 5 } } },
    win: { name: 'You win', about: 'In both games', options: {
      marimba: { name: 'Marimba', clips: 1 }, thumb: { name: 'Thumb piano', clips: 1 }, kalimba: { name: 'Kalimba', clips: 1 }, felt: FELT } },
    lose: { name: 'You lose', about: 'In both games', options: {
      marimba: { name: 'Marimba', clips: 1 }, thumb: { name: 'Thumb piano', clips: 1 }, kalimba: { name: 'Kalimba', clips: 1 }, felt: FELT } },
  };
  const SUGGESTED = { shuffle: 'go', deal: 'domino', draw: 'domino', discard: 'domino', call: 'go', dice: 'wood', lift: 'disc', place: 'disc', hit: 'crisp', off: 'crisp', turn: 'felt', win: 'felt', lose: 'felt',
    cardshuffle: 'hand', card: 'table', cardlift: 'paper', cardturn: 'page', cardtake: 'two', peg: 'wood' };
  // What each page borrows from other games, and with which recordings
  const BORROWS = { cards: { turn: 'felt' }, go: { lift: 'go', place: 'go', hit: 'go', turn: 'felt' }, chess: { lift: 'chess', place: 'chess', hit: 'capture', turn: 'felt' } };
  const fileFor = (action, option, i) => `${action}-${option}-${i + 1}.wav`;

  // ---- Felt: worked out as plain numbers (also runs in Node, for the test) ----
  const TONES = [[1, 1, .055], [1.9, .3, .03]], NOTE = [[1, 1, .6], [2, .18, .3], [3, .05, .12]];
  const LEVEL = { shuffle: [.1, 1.2], deal: [.1, .3], draw: [.05, .2], discard: [.14, .3], call: [.19, .45], dice: [.15, .22], lift: [.035, .15], place: [.15, .35], hit: [.24, .6], off: [.16, .7], turn: [.055, .9], win: [.13, 2.6], lose: [.09, 1.9] }; // loudness, seconds
  function strike(out, rate, { at = 0, pitch = 1, amp = 1, fade = 1, click = 1, body = 1 }, random) {
    const from = Math.floor(at * rate), add = (hz, loud, seconds) => {
      const end = Math.min(out.length, from + Math.floor(seconds * 8 * rate)), w = 2 * Math.PI * hz / rate, attack = rate * .0008;
      for (let i = from; i < end; i++) { const n = i - from; out[i] += Math.sin(w * n) * Math.exp(-n / (seconds * rate)) * Math.min(1, n / attack) * loud * amp; }
    };
    for (const [ratio, loud, seconds] of TONES) add(235 * pitch * ratio * (1 + (random() - .5) * .02), loud, seconds * fade);
    add(105 * (1 + (random() - .5) * .04), .9 * body, .07);
    let low = 0;
    for (let i = from; i < Math.min(out.length, from + .096 * rate); i++) {
      low += (random() * 2 - 1 - low) * .112;
      out[i] += low * Math.exp(-(i - from) / (.012 * rate)) * .5 * click * amp;
    }
  }
  function note(out, rate, at, hz, amp) {
    const from = Math.floor(at * rate);
    for (const [ratio, loud, seconds] of NOTE) {
      const w = Math.PI * hz * ratio / rate; // an octave down
      for (let i = from; i < out.length; i++) { const n = i - from; out[i] += Math.sin(w * n) * Math.exp(-n / (seconds * rate)) * Math.min(1, n / (rate * .004)) * loud * amp; }
    }
  }
  const RECIPES = {
    shuffle: (o, r, q) => { for (let i = 0; i < 40; i++) { const u = q(); strike(o, r, { at: u, pitch: 1.2 + q() * .7, fade: .5, body: .2, amp: (.2 + .8 * q()) * Math.sin(Math.PI * (.05 + u * .9)) }, q); } },
    deal: (o, r, q) => [0, .034, .07].forEach((at, i) => strike(o, r, { at, pitch: 1.3 + i * .06, fade: .7, body: .5, amp: .8 ** i }, q)),
    draw: (o, r, q) => strike(o, r, { pitch: 1.35 + q() * .1, fade: .6, body: .2 }, q),
    discard: (o, r, q) => strike(o, r, { pitch: 1.12 + q() * .08 }, q),
    call: (o, r, q) => [0, .055, .11].forEach((at, i) => strike(o, r, { at, pitch: 1 + i * .12, body: 1.2 }, q)),
    dice: (o, r, q) => strike(o, r, { pitch: 1.55 + q() * .3, fade: .6, body: .35 }, q),
    lift: (o, r, q) => strike(o, r, { pitch: 1.3 + q() * .1, fade: .5, body: .1, click: 1.3 }, q),
    place: (o, r, q) => { strike(o, r, { pitch: .97 + q() * .07 }, q); strike(o, r, { at: .017 + q() * .008, amp: .3, pitch: 1.12 }, q); },
    hit: (o, r, q) => {
      strike(o, r, { pitch: .86, body: 1.6, click: 1.5 }, q);
      strike(o, r, { at: .035, pitch: 1.28, amp: .7 }, q);
      [.15, .235, .295, .335].forEach((at, i) => strike(o, r, { at, pitch: 1.18 + i * .04, amp: .3 * .68 ** i, body: .4 }, q));
    },
    off: (o, r, q) => [0, .11, .18, .225, .255].forEach((at, i) => strike(o, r, { at, pitch: 1.05 + i * .03, amp: .52 ** i, fade: 1.2, body: 1.2 }, q)),
    turn: (o, r) => { note(o, r, 0, 440, 1); note(o, r, .11, 587.3, .8); },
    win: (o, r) => [[0, 392], [.13, 493.9], [.26, 587.3], [.42, 784], [.42, 493.9], [.72, 987.8]].forEach(([at, hz]) => note(o, r, at, hz, at > .7 ? .55 : .8)),
    lose: (o, r) => [[0, 440], [.2, 392], [.42, 293.7]].forEach(([at, hz]) => note(o, r, at, hz, .9)),
  };
  function felt(action, rate, random = Math.random) {
    const [level, length] = LEVEL[action], out = new Float32Array(Math.floor(length * rate));
    RECIPES[action](out, rate, random);
    const size = Math.floor(rate * .03);
    let peak = 0, loudest = 0, sum = 0;
    for (let i = 0; i < out.length; i++) {
      peak = Math.max(peak, Math.abs(out[i]));
      sum += out[i] ** 2 - (i >= size ? out[i - size] ** 2 : 0);
      loudest = Math.max(loudest, sum / size);
    }
    const k = Math.min(level / Math.sqrt(loudest), .9 / peak), tail = Math.floor(rate * .02);
    for (let i = 0; i < out.length; i++) out[i] *= k * Math.min(1, (out.length - 1 - i) / tail);
    return out;
  }

  // ---- choices ----
  const KEY = 'ts-sound';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { /* no storage: use the suggestions */ }
  const prefs = { on: saved.on !== false, picks: { ...SUGGESTED } };
  // 'none' is silence by choice; 'retry' means that no option was good enough yet, and is silent too
  for (const a of Object.keys(ACTIONS)) { const p = (saved.picks || {})[a]; if (p === 'none' || p === 'retry' || Object.hasOwn(ACTIONS[a].options, p || '')) prefs.picks[a] = p; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (err) { /* lasts for this visit */ } };

  // ---- playing ----
  const GAME = typeof document === 'undefined' ? null : document.currentScript.dataset.game; // none: a page about every game
  const borrowed = BORROWS[GAME] || {};
  const needed = Object.keys(ACTIONS).filter(a => !GAME || !ACTIONS[a].game || ACTIONS[a].game === GAME || a in borrowed);
  const picked = a => borrowed[a] || prefs.picks[a];
  const HERE = typeof document === 'undefined' ? '' : new URL('../sounds/', document.currentScript.src).href;
  let ctx = null, thrown = null, clock = null; // clock: { at, time }, to notice an engine that has stopped
  const loaded = {}; // 'place-go' -> promise of its buffers; ready ones are also in `ready`
  const ready = {};
  function load(action, option) {
    const o = ACTIONS[action].options[option], key = `${action}-${option}`;
    if (!o || !ctx) return Promise.resolve();
    if (loaded[key]) return loaded[key];
    const one = o.felt
      ? async () => { const d = felt(action, ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); return b; }
      : async i => { const r = await fetch(HERE + fileFor(action, option, i)); if (!r.ok) throw new Error(`sound ${key}: ${r.status}`); return ctx.decodeAudioData(await r.arrayBuffer()); };
    const count = o.felt ? (LEVEL[action][1] < 1 ? 4 : 1) : o.clips;
    return loaded[key] = Promise.all(Array.from({ length: count }, (_, i) => one(i))).then(b => { ready[key] = b; }, err => { delete loaded[key]; throw err; });
  }
  // "Running" while its clock stands still means that nothing reaches the speakers
  function stuck() {
    if (ctx.state === 'closed') return true;
    if (ctx.state !== 'running') { clock = null; return false; }
    const now = performance.now(), still = clock && now - clock.at > 400 && ctx.currentTime === clock.time;
    if (!clock || now - clock.at > 400) clock = { at: now, time: ctx.currentTime };
    return Boolean(still);
  }
  async function wake() { // browsers allow sound only after a tap or key press
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (ctx && stuck()) { // the output changed (headphones, a call): start again, the recordings still work
      ctx.close().catch(() => {});
      ctx = new Audio();
      clock = null;
    }
    if (!ctx) {
      ctx = new Audio();
      if (prefs.on) { // fetch what the game will need
        for (const a of needed) load(a, picked(a)).catch(() => {});
        if (needed.includes('dice')) load('dice', 'bounce').catch(() => {});
      }
    }
    if (ctx.state !== 'running') await ctx.resume();
  }
  if (typeof document !== 'undefined') for (const e of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(e, () => { wake().catch(() => {}); }, true);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx) wake().catch(() => {}); });

  // Fetch the chosen recordings early, so that even the first throw is heard
  if (typeof window !== 'undefined' && prefs.on) window.addEventListener('load', () => {
    for (const [a, pick] of [...needed.map(a => [a, picked(a)]), ...(needed.includes('dice') ? [['dice', 'bounce']] : [])]) {
      const o = ACTIONS[a].options[pick];
      for (let i = 0; o && !o.felt && i < o.clips; i++) fetch(HERE + fileFor(a, pick, i)).catch(() => {});
    }
  });

  // what: an action, or for dice: 'throw' (a throw begins), 'dice' (one bounce)
  // or 'rattle' (dice shaken in the hand). option: try one in place of the pick.
  function play(what, settings = {}) {
    const { strength = 1, option, after = 0, force = false, asked = performance.now() } = settings;
    const action = what === 'throw' || what === 'rattle' ? 'dice' : what;
    let pick = option || picked(action);
    const o = ACTIONS[action].options[pick];
    if (!o || (!prefs.on && !force) || !ctx) return;
    if (what === 'throw' ? !o.whole : what === 'dice' && o.whole) return; // the other kind of dice sound covers it
    if (what === 'rattle' && o.whole) pick = 'bounce';
    const list = ready[`${action}-${pick}`];
    if (!list || ctx.state !== 'running') { // sound is still starting up: play it a moment late, or not at all
      Promise.all([load(action, pick), ctx.resume()]).then(() => { if (performance.now() - asked < 350 && ready[`${action}-${pick}`]) play(what, { ...settings, asked }); }, () => {});
      return;
    }
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    if (['dice', 'lift', 'place', 'deal', 'draw', 'discard', 'card', 'cardlift', 'cardturn', 'cardtake', 'peg'].includes(what)) src.playbackRate.value = .97 + Math.random() * .06;
    gain.gain.value = strength;
    src.connect(gain).connect(ctx.destination);
    src.start(ctx.currentTime + after);
    if (what === 'throw' || what === 'shuffle' || what === 'cardshuffle') thrown = gain;
  }
  // Would this be heard right now, and for how many seconds? 0 if not
  const lasts = what => { const list = ready[`${what}-${picked(what)}`]; return prefs.on && ctx && ctx.state === 'running' && list ? list[0].duration : 0; };
  function hush() { // a skipped throw or shuffle stops sounding too
    if (thrown) thrown.gain.setTargetAtTime(0, ctx.currentTime, .03);
    thrown = null;
  }

  // The Sound box: turning it on plays a sample, so you know that it works
  function box(el, sample) {
    el.checked = prefs.on;
    el.addEventListener('change', () => {
      prefs.on = el.checked;
      save();
      if (prefs.on) wake().then(() => load(sample, picked(sample))).then(() => play(sample)).catch(() => {});
    });
  }

  return { box, ACTIONS, SUGGESTED, prefs, save, wake, load, play, lasts, hush, felt, fileFor };
})();

if (typeof module !== 'undefined') module.exports = sfx;
