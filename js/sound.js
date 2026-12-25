// sound.js — the sounds of Table Sense. Every piece, tile, die and card is a knock on
// the same wooden table, and the tunes are on wooden bars (sounds/table/, made by
// docs/sounds/make.py, see sounds/SOURCES.md).

const sfx = (() => {
  // clips: how many takes there are, picked at random so that repeats sound natural.
  // whole: an entire throw of the dice; 'bounce' is one knock of a die.
  // file: takes shared by several options
  const one = (name, id, clips) => ({ [id]: { name, clips } });
  const LIFT = { clips: 3, file: 'piece' };
  const ACTIONS = {
    shuffle: { game: 'mahjong', name: 'Shuffle', options: one('Tiles stirred', 'tiles', 2) },
    deal: { game: 'mahjong', name: 'Deal', options: one('Three tiles', 'tiles', 3) },
    draw: { game: 'mahjong', name: 'Draw a tile', options: one('Tile', 'tile', 3) },
    discard: { game: 'mahjong', name: 'Discard', options: one('Tile', 'tile', 4) },
    call: { game: 'mahjong', name: 'Pon and kan', options: one('Three tiles', 'tiles', 3) },
    dice: { game: 'backgammon', name: 'Dice', options: { throw: { name: 'A throw', clips: 3, whole: true }, bounce: { name: 'Each bounce, for shaking them in the hand', clips: 5 } } },
    lift: { game: 'backgammon', name: 'Pick up a piece', options: { disc: { name: 'Wooden disc', ...LIFT }, go: { name: 'Go stone', ...LIFT }, chess: { name: 'Chess piece', ...LIFT } } },
    place: { game: 'backgammon', name: 'Set a piece down', options: { disc: { name: 'Wooden disc', clips: 4 }, go: { name: 'Go stone', clips: 4 }, chess: { name: 'Chess piece', clips: 4 } } },
    hit: { game: 'backgammon', name: 'Hit or capture', options: { disc: { name: 'Wooden discs', clips: 3 }, go: { name: 'Go stones', clips: 3 }, capture: { name: 'Chess capture', clips: 3 } } },
    off: { game: 'backgammon', name: 'Bear off', options: one('Wooden disc', 'disc', 3) },
    turn: { game: 'backgammon', name: 'Your turn', options: one('Wooden bars', 'bars', 1) },
    cardshuffle: { game: 'cards', name: 'Shuffle', options: one('Hand to hand', 'hand', 1) },
    card: { game: 'cards', name: 'Play a card, and very quietly each card of the deal', options: one('Card on a table', 'table', 4) },
    cardlift: { game: 'cards', name: 'Pick up a card', options: one('Paper brush', 'paper', 3) },
    cardturn: { game: 'cards', name: 'Turn over a card', options: one('Paper, then the table', 'over', 3) },
    cardtake: { game: 'cards', name: 'Take cards', options: one('Card on a table, twice', 'two', 3) },
    peg: { game: 'cards', name: 'Move a peg', options: one('Wooden tap', 'wood', 4) },
    duck: { game: 'friends', name: 'Reactions', options: { hello: { name: 'Hello', clips: 2 }, ouch: { name: 'Ouch', clips: 2 }, oops: { name: 'Oops', clips: 2 }, think: { name: 'Thinking', clips: 2 }, game: { name: 'Good game', clips: 1 }, wow: { name: 'Wow', clips: 2 }, haha: { name: 'Laughing', clips: 2 } } },
    win: { name: 'You win', options: one('Wooden bars', 'bars', 1) },
    lose: { name: 'You lose', options: one('Wooden bars', 'bars', 1) },
  };
  const SUGGESTED = Object.fromEntries(Object.entries(ACTIONS).map(([a, { options }]) => [a, Object.keys(options)[0]]));
  // What each page borrows from other games, and with which sounds
  const BORROWS = { cards: { turn: 'bars' }, go: { lift: 'go', place: 'go', hit: 'go', turn: 'bars' }, chess: { lift: 'chess', place: 'chess', hit: 'capture', turn: 'bars' } };
  const fileFor = (action, option, i) => `${action}-${ACTIONS[action].options[option].file || option}-${i + 1}.flac`;

  // ---- choices ----
  const KEY = 'ts-sound';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { /* no storage: use the suggestions */ }
  const prefs = { on: saved.on !== false };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (err) { /* lasts for this visit */ } };

  // ---- playing ----
  const GAME = typeof document === 'undefined' ? null : document.currentScript.dataset.game; // none: a page about every game
  const borrowed = BORROWS[GAME] || {};
  const needed = Object.keys(ACTIONS).filter(a => !GAME || !ACTIONS[a].game || ACTIONS[a].game === GAME || a in borrowed);
  const picked = a => borrowed[a] || SUGGESTED[a];
  const HERE = typeof document === 'undefined' ? '' : new URL('../sounds/table/', document.currentScript.src).href;
  let ctx = null, thrown = null, clock = null; // clock: { at, time }, to notice an engine that has stopped
  const loaded = {}; // 'place-go' -> promise of its buffers; ready ones are also in `ready`
  const ready = {};
  // The files themselves are kept too. Asking the browser for them again means a trip to the
  // server for each one, and on a phone that takes so long that the first sounds are missed
  const files = {};
  const file = name => files[name] ||= fetch(HERE + name).then(r => { if (!r.ok) throw new Error(`sound ${name}: ${r.status}`); return r.arrayBuffer(); }).catch(err => { delete files[name]; throw err; });
  const everything = [...needed.map(a => [a, picked(a)]), ...(needed.includes('dice') ? [['dice', 'bounce']] : [])];
  function load(action, option) {
    const o = ACTIONS[action].options[option], key = `${action}-${option}`;
    if (!o || !ctx) return Promise.resolve();
    if (loaded[key]) return loaded[key];
    const get = async i => ctx.decodeAudioData((await file(fileFor(action, option, i))).slice(0)); // a copy: decoding uses it up
    return loaded[key] = Promise.all(Array.from({ length: o.clips }, (_, i) => get(i))).then(b => { ready[key] = b; }, err => { delete loaded[key]; throw err; });
  }
  const loadAll = () => { for (const one of everything) load(...one).catch(() => {}); };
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
    if (ctx && stuck()) { // the output changed (headphones, a call): start again, what was fetched still works
      ctx.close().catch(() => {});
      ctx = new Audio();
      clock = null;
    }
    if (!ctx) {
      ctx = new Audio();
      if (prefs.on) loadAll();
    }
    if (ctx.state !== 'running') await ctx.resume();
  }
  if (typeof document !== 'undefined') for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(e, () => { wake().catch(() => {}); }, true);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx) wake().catch(() => {}); });

  // Fetch the sounds early, so that even the first throw is heard
  if (typeof window !== 'undefined' && prefs.on) window.addEventListener('load', () => {
    for (const [a, pick] of everything) for (let i = 0; i < ACTIONS[a].options[pick].clips; i++) file(fileFor(a, pick, i)).catch(() => {});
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

  // Sounds that only some tables need (the ducks): from now on they are kept ready too
  function prepare(action) {
    for (const [pick, o] of Object.entries(ACTIONS[action].options)) {
      if (everything.some(([a, p]) => a === action && p === pick)) continue;
      everything.push([action, pick]);
      if (!prefs.on) continue;
      for (let i = 0; i < o.clips; i++) file(fileFor(action, pick, i)).catch(() => {});
      load(action, pick).catch(() => {});
    }
  }

  // The Sound box: turning it on plays a sample, so you know that it works
  function box(el, sample) {
    el.checked = prefs.on;
    el.addEventListener('change', () => {
      prefs.on = el.checked;
      save();
      if (prefs.on) wake().then(() => { loadAll(); return load(sample, picked(sample)); }).then(() => play(sample)).catch(() => {});
    });
  }

  return { box, ACTIONS, SUGGESTED, prefs, save, wake, load, prepare, play, lasts, hush, fileFor };
})();

if (typeof module !== 'undefined') module.exports = sfx;
