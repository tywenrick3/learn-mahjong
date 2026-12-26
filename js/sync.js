// sync.js — keeps your finished games, lessons and settings the same on every device where
// you are signed in. people.js loads it once you are; without an account it never runs.
//
// The browser's own copy stays the one the games use, so they work the same with no
// connection. From time to time it is compared with what was last sent, and the
// differences go to the server, which answers with what other devices brought.
//
// ts-sync is what this browser knows: { id: whose games these are, rev: up to where it has
// heard, had: { name: mark of the value last agreed on }, sent: { name: [games sent] },
// apart: true when the games of another account were put aside under "aside:" }

const sync = (() => {
  const GAMES = { mahjong: 'mahjong', backgammon: 'bg', cribbage: 'cribbage', hanafuda: 'hanafuda', go: 'go', chess: 'chess', durak: 'durak' };
  const LESSONS = { mahjong: 20, backgammon: 12, cribbage: 12, hanafuda: 10, go: 16, chess: 16, durak: 17 }; // how many each game has
  const FINISHED = ['bg-finished', 'chess-finished', 'cribbage-finished', 'durak-finished', 'go-finished', 'hanafuda-finished'];
  const LEARN = Object.keys(GAMES).map(g => `learn-${g}`);
  const SOLVED = ['chess-solved'];
  const SETTINGS = ['bg-prefs', 'bg-score', 'cribbage-prefs', 'hanafuda-prefs', 'go-prefs', 'chess-prefs', 'durak-prefs', 'mahjong-prefs', 'mj-coach']; // light and sound are about where you are, so each device has its own
  const YOURS = /^(mj-name|ts-name|ts-played|ts-learn-\w+|ts-mj-coach|ts-(?!last-)\w+-(finished|prefs|score|solved|game|reviews|opening|table-last))$/; // everything here that is about one person
  // ts-played holds games finished, until the account has counted them
  const KEEP = 20, ONCE = 200000; // games of each kind, and letters in one go

  const read = key => { try { return localStorage.getItem(key); } catch (err) { return null; } };
  const write = (key, text) => { try { localStorage.setItem(key, text); return true; } catch (err) { return false; } };
  const drop = key => { try { localStorage.removeItem(key); } catch (err) { /* off */ } };
  const parse = text => { try { return JSON.parse(text); } catch (err) { return null; } };
  const list = what => { const l = parse(read(`ts-${what}`)); return Array.isArray(l) ? l.filter(x => x && (typeof x === 'string' || Number.isSafeInteger(x.when))) : []; };
  const lesson = l => ({ at: l && Number.isInteger(l.at) && l.at >= 0 ? l.at : 0, done: l && Array.isArray(l.done) ? l.done.filter(i => Number.isInteger(i) && i >= 0) : [], rest: Boolean(l && l.rest === true) });
  const state = () => { const s = parse(read('ts-sync')); return s && s.id ? s : null; };
  const mine = () => { const s = state(), { me } = people; return s && me && me.id === s.id ? s : null; }; // only while that account is signed in
  const save = s => write('ts-sync', JSON.stringify(s));
  // Short, and different for different texts. It only has to notice a change
  function mark(text) {
    let a = 0x811c9dc5, b = text.length;
    for (let i = 0; i < text.length; i++) { a = Math.imul(a ^ text.charCodeAt(i), 0x01000193); b = Math.imul(b ^ a, 0x5bd1e995) + 1 | 0; }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36);
  }

  // What the server has not been given yet, as much as fits in one go
  function changes(s) {
    const put = [], sent = [];
    let room = ONCE, more = false;
    const add = (what, body, note) => {
      const size = JSON.stringify(body).length;
      if (size > room && put.length) { more = true; return; }
      room -= size;
      put.push({ what, body });
      sent.push(note);
    };
    for (const what of [...LEARN, ...SOLVED, ...SETTINGS]) {
      const raw = read(`ts-${what}`);
      if (raw === null || mark(raw) === s.had[what]) continue;
      add(what, SETTINGS.includes(what) ? raw : SOLVED.includes(what) ? list(what) : lesson(parse(raw)), { what, mark: mark(raw) });
    }
    for (const what of FINISHED) for (const g of list(what)) if (!(s.sent[what] || []).includes(g.when)) add(what, g, { what, when: g.when });
    for (const g of list('played')) add('played', g, { played: g.when });
    return { put, sent, more };
  }

  // Take in what came from other devices. was: this browser's values when it asked, so that
  // anything changed here in the meantime stays. Returns whether something new came
  function take(rows, s, was, joining) {
    const came = {};
    let fresh = false;
    for (const { what, body } of rows) {
      const key = `ts-${what}`, v = parse(body), raw = read(key), touched = raw !== was[what];
      if (FINISHED.includes(what)) { if (v && Number.isSafeInteger(v.when)) (came[what] ||= []).push(v); continue; }
      let text;
      if (LEARN.includes(what)) {
        const theirs = lesson(v), mine = lesson(parse(raw)), place = touched ? mine : theirs;
        const done = [...new Set([...theirs.done, ...mine.done])].sort((a, b) => a - b);
        text = JSON.stringify({ at: place.at, done, rest: place.rest });
        s.had[what] = mark(JSON.stringify(theirs));
      } else if (SOLVED.includes(what)) {
        text = JSON.stringify([...new Set([...(Array.isArray(v) ? v : []), ...list(what)])].slice(-200));
        s.had[what] = mark(body);
      } else if (SETTINGS.includes(what) && typeof v === 'string') {
        const mine = parse(raw), theirs = parse(v);
        // points won in this browser before it belonged to the account are added to the account's
        text = joining && what === 'bg-score' && Array.isArray(mine) && Array.isArray(theirs) ? JSON.stringify([0, 1].map(i => (Number.isSafeInteger(mine[i]) ? mine[i] : 0) + (Number.isSafeInteger(theirs[i]) ? theirs[i] : 0))) : touched ? raw : v;
        s.had[what] = mark(v);
      } else continue;
      if (text !== raw && text !== null) { write(key, text); fresh = true; }
    }
    for (const [what, games] of Object.entries(came)) {
      const here = list(what), had = new Set(here.map(g => g.when)), extra = games.filter(g => !had.has(g.when));
      s.sent[what] = [...new Set([...(s.sent[what] || []), ...games.map(g => g.when)])].slice(-200);
      if (!extra.length) continue;
      write(`ts-${what}`, JSON.stringify([...here, ...extra].sort((a, b) => a.when - b.when).slice(-KEEP)));
      fresh = true;
    }
    return fresh;
  }

  const all = [...LEARN, ...SOLVED, ...SETTINGS];
  let running = null, last = 0, touched = false, failed = false;
  async function exchange(joining, leaving) {
    let fresh = false, begin = joining;
    for (let i = 0; i < 40; i++) {
      const s = mine();
      if (!s) return false;
      const was = Object.fromEntries(all.map(w => [w, read(`ts-${w}`)]));
      // the first time, listen before saying anything: what the account has goes before this browser's settings
      const { put, sent, more } = s.rev === null ? { put: [], sent: [], more: true } : changes(s);
      const text = { id: s.id, rev: s.rev || 0, put };
      const r = await people.ask('sync', text, leaving && JSON.stringify(text).length < 20000);
      const now = state();
      if (!now || now.id !== s.id) return false; // signed out, or somebody else, in another tab
      if (r.again) { save({ ...s, rev: 0, had: {}, sent: {} }); continue; }
      const counted = new Set(sent.map(n => n.played).filter(Boolean));
      if (counted.size) write('ts-played', JSON.stringify(list('played').filter(g => !counted.has(g.when))));
      for (const n of sent) if (n.played) continue; else if (n.when) s.sent[n.what] = [...(s.sent[n.what] || []), n.when].slice(-200); else s.had[n.what] = n.mark;
      if (take(r.rows, s, was, begin)) fresh = true;
      begin = false;
      s.rev = r.rev;
      save(s);
      if (!more) break;
    }
    return fresh;
  }
  // One at a time. Resolves to whether it went well
  function run(joining = false, leaving = false) {
    if (running && joining) return running.then(() => run(true));
    return running ||= exchange(joining, leaving).then(fresh => {
      last = Date.now();
      failed = false;
      // a page that only shows what is kept, and that nobody has touched yet, starts again with the new
      if (fresh && !touched && !document.hidden && /\/(learn|review)(\.html)?$/.test(location.pathname)) location.reload();
      return true;
    }, err => {
      failed = true;
      if (err.code === 401 || err.code === 409) return people.check().then(() => false);
      return false;
    }).finally(() => { running = null; });
  }
  const waiting = () => { const s = state(); if (!s || s.rev === null) return Boolean(s); const { put } = changes(s); return put.length > 0; };

  const yours = () => { try { return Object.keys(localStorage).filter(k => YOURS.test(k)); } catch (err) { return []; } };
  const aside = () => { try { return Object.keys(localStorage).filter(k => k.startsWith('aside:')); } catch (err) { return []; } };
  function move(keys, name) { for (const k of keys) { const v = read(k); drop(k); if (!write(name(k), v)) write(k, v); } }
  const clear = () => yours().forEach(drop);

  const it = {
    // What you have played and learned, for the page about you: games finished, those of them that can
    // still be reviewed, and lessons. count is the account's own tally, which knows about every
    // device; the games it has not been told of yet are added
    holds(count = {}) {
      const played = list('played');
      return Object.entries(GAMES).map(([game, id]) => {
        const review = FINISHED.includes(`${id}-finished`) ? list(`${id}-finished`).length : 0, { done, at } = lesson(parse(read(`ts-learn-${game}`)));
        return { game, review, finished: Math.max(review, (Number.isSafeInteger(count[game]) ? count[game] : 0) + played.filter(g => g.game === game).length), lessons: done.filter(i => i < LESSONS[game]).length, of: LESSONS[game], at: Math.min(at, LESSONS[game] - 1) };
      }).filter(g => g.finished || g.lessons || g.at);
    },
    // Whether these games belong to the account signed in
    joined: me => { const s = state(); return Boolean(s && s.id === me.id); },
    get apart() { const s = state(); return Boolean(s && s.apart); },
    get failed() { return failed; },
    waiting,
    now: () => run(),

    // Whatever is in this browser goes to the account that signs in, unless it belongs to another
    // account already: that one's games are put aside until this one signs out
    settle() {
      const { me } = people, s = state();
      if (!me || !me.id) return Promise.resolve(false);
      return s && s.id === me.id ? run() : this.join(me, Boolean(s));
    },
    async join(me, apart = false) {
      if (apart) { move(yours(), k => `aside:${k}`); write('aside:ts-sync', read('ts-sync')); }
      save({ id: me.id, rev: null, had: {}, sent: {}, ...(apart && { apart: true }) });
      return run(true);
    },
    // Signed out: here, or from another device. Games put aside come back; otherwise these
    // stay, unless they should be cleared
    left(clearing = false) {
      const s = state();
      if (s && (s.apart || clearing)) { clear(); drop('ts-sync'); }
      if (s && s.apart) move(aside(), k => k.slice(6));
    },
    // The account is gone, so nothing here belongs to it
    forget() { const { apart } = this; this.left(); if (!apart) drop('ts-sync'); },
  };

  if (typeof window !== 'undefined') {
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = true; }, { capture: true, passive: true });
    const look = every => { if (people.me && people.me.id && !mine()) it.settle(); else if (mine() && (Date.now() - last > every || waiting())) run(); };
    const begin = () => setTimeout(() => look(0), 400);
    if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
    setInterval(() => { if (!document.hidden) look(5 * 60000); }, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) look(60000); else if (mine() && waiting()) run(false, true); });
  }
  return it;
})();
if (typeof module !== 'undefined') module.exports = sync;
