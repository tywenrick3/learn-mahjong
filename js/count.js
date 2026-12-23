// count.js — tells the site's own server that a page was opened, that someone is still
// there, that a game or a lesson began or ended, and what broke, for the owner's page
// (stats/). A browser is known by a random number it makes up here. Nothing about the person or their moves is sent.
//
// A game counts as begun at the person's first move, and is remembered as open until it
// ends, so that coming back to it later does not count it again.

const counting = (() => {
  const path = location.pathname.split('/').filter(Boolean), file = (path[path.length - 1] || '').replace(/\.html$/, '');
  const GAMES = ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak'], game = GAMES.find(g => path.includes(g)) || '';
  const page = !game ? 'home' : ['learn', 'history', 'review'].includes(file) ? file : 'play';
  const read = key => { try { return localStorage.getItem(key); } catch (err) { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); return true; } catch (err) { return false; } };
  const off = () => read('ts-uncounted') === 'yes' || (navigator.webdriver && read('ts-count-tests') !== 'yes'); // the owner may leave themselves out, and so do our own tests

  let who = read('ts-visitor');
  if (!who && !off()) {
    who = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    if (!write('ts-visitor', who)) who = null; // cannot be remembered, so it would look like someone new every time
  }
  // What breaks, a few times a page at most. Only faults in our own files: extensions have theirs
  const told = new Set(), version = ((document.currentScript.src.match(/[?&]v=(\w+)/) || [])[1]) || '';
  function broke(err, file, line) {
    const text = String((err && err.message) || err || '').slice(0, 160);
    if (!file && err && err.stack) { const m = String(err.stack).match(/(https?:\/\/[^\s)]+?):(\d+)(:\d+)?\)?(\n|$)/); if (m) [, file, line] = m; }
    if (!text || !file || !file.startsWith(location.origin) || told.size >= 4 || off()) return;
    const at = `${new URL(file).pathname.slice(1) || 'index.html'}${line ? `:${line}` : ''}`;
    if (told.has(text + at)) return;
    told.add(text + at);
    fetch('/api/note', { method: 'POST', keepalive: true, body: JSON.stringify({ what: 'problem', text, at, game, page, version }) }).catch(() => {});
  }
  addEventListener('error', e => { if (e.message) broke(e.error || e.message, e.filename, e.lineno); });
  addEventListener('unhandledrejection', e => { if (e.reason instanceof Error) broke(e.reason); });

  const friend = () => document.body && document.body.classList.contains('with-friend') && !document.body.classList.contains('inviting');
  function send(what, how = friend() ? 'friend' : 'solo') {
    if (off()) return;
    fetch('/api/note', { method: 'POST', keepalive: true, body: JSON.stringify({ what, who, game, how, page }) }).catch(() => {}); // it does not matter if one is lost
  }

  // Still here: once a minute, while the page is in view and has been touched lately
  let touched = Date.now();
  for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { touched = Date.now(); }, { capture: true, passive: true });
  setInterval(() => { if (!document.hidden && Date.now() - touched < 5 * 60000) send('here'); }, 60000);
  send('open');

  let open = {};
  try { open = JSON.parse(read('ts-open-games')) || {}; } catch (err) { /* start again */ }
  const keep = (how, id) => { const k = `${game}-${how}`; if (id === undefined) delete open[k]; else open[k] = id; write('ts-open-games', JSON.stringify(open)); };
  const same = (how, id) => open[`${game}-${how}`] === id;
  let lessons = {};
  try { lessons = JSON.parse(read('ts-counted-lessons')) || {}; } catch (err) { /* start again */ }
  return {
    // a lesson counts once in each browser, as begun when its first step has been read
    lesson(n, title, done) {
      const k = `${game} ${n}`;
      if (off() || lessons[k] === 'done' || (!done && lessons[k])) return;
      const tell = what => fetch('/api/note', { method: 'POST', keepalive: true, body: JSON.stringify({ what, game, lesson: `${n} ${title.replace(/<[^>]*>|[<>]/g, '')}`.slice(0, 72) }) }).catch(() => {});
      if (!lessons[k]) tell('lesson');
      if (done) tell('lesson-done');
      lessons[k] = done ? 'done' : 'begun';
      write('ts-counted-lessons', JSON.stringify(lessons));
    },
    // id tells one table of friends from another
    begun(how, id = 'on') { if (!same(how, id)) { keep(how, id); send('begin', how); } },
    ended(how, id = 'on') { if (same(how, id)) { keep(how); send('end', how); } },
    // a game was finished here, whoever you are: for the games you play most, if you have an account
    played() {
      if (typeof people === 'undefined' || !people.me || !game) return;
      let l = [];
      try { l = JSON.parse(read('ts-played')) || []; } catch (err) { /* start again */ }
      write('ts-played', JSON.stringify([...l, { when: Date.now(), game }].slice(-200)));
    },
    // a new game against the computer, before the first move
    fresh() { if (`${game}-solo` in open) keep('solo'); },
  };
})();
