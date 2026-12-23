// count.js — tells the site's own server that a page was opened, that someone is still
// there, and that a game began or ended, for the owner's page (stats/). A browser is known
// by a random number it makes up here. Nothing about the person or their moves is sent.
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
  return {
    // id tells one table of friends from another
    begun(how, id = 'on') { if (!same(how, id)) { keep(how, id); send('begin', how); } },
    ended(how, id = 'on') { if (same(how, id)) { keep(how); send('end', how); } },
    // a new game against the computer, before the first move
    fresh() { if (`${game}-solo` in open) keep('solo'); },
  };
})();
