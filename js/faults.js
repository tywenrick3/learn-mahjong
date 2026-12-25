// faults.js — first on every page, so that it is there when something goes wrong.
//
// A file of ours that does not arrive is fetched once more, on the spot: the files after it
// need it. What still fails, and any mistake in our own code, goes on the owner's page (stats/).

(() => {
  const version = ((document.currentScript.src.match(/[?&]v=(\w+)/) || [])[1]) || '';
  const path = location.pathname.split('/').filter(Boolean), file = (path[path.length - 1] || '').replace(/\.html$/, '');
  const game = ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak'].find(g => path.includes(g)) || '';
  const page = !game ? 'home' : ['learn', 'history', 'review'].includes(file) ? file : 'play';
  const read = key => { try { return localStorage.getItem(key); } catch (err) { return null; } };
  const off = () => read('ts-uncounted') === 'yes' || (navigator.webdriver && read('ts-count-tests') !== 'yes'); // as in count.js

  // A few times a page at most. Only faults in our own files: extensions have theirs
  const told = new Set();
  let lost = false; // a file is missing for good
  function tell(text, file, line) {
    if (!text || !file || !file.startsWith(location.origin) || told.size >= 4 || off()) return;
    const at = `${new URL(file).pathname.slice(1) || 'index.html'}${line ? `:${line}` : ''}`;
    if (told.has(text + at)) return;
    told.add(text + at);
    fetch('/api/note', { method: 'POST', keepalive: true, body: JSON.stringify({ what: 'problem', text, at, game, page, version }) }).catch(() => {});
  }
  function broke(err, file, line) {
    if (lost) return; // most likely only what the missing file would have brought
    if (!file && err && err.stack) { const m = String(err.stack).match(/(https?:\/\/[^\s)]+?):(\d+)(:\d+)?\)?(\n|$)/); if (m) [, file, line] = m; }
    tell(String((err && err.message) || err || '').slice(0, 160), file, line);
  }
  const missing = url => { lost = true; tell('This file did not arrive, twice', url); };

  // The page waits for this, as it would have for the file. It then runs in the file's place,
  // under the file's own address, which some of them ask for
  function again(el) {
    const ask = new XMLHttpRequest();
    try { ask.open('GET', el.src, false); ask.send(); } catch (err) { return false; }
    if (ask.status !== 200 || !/javascript/.test(ask.getResponseHeader('Content-Type') || '')) return false;
    const s = document.createElement('script');
    Object.assign(s.dataset, el.dataset);
    Object.defineProperty(s, 'src', { value: el.src });
    s.textContent = `${ask.responseText}\n//# sourceURL=${el.src}`;
    el.after(s);
    return true;
  }

  addEventListener('error', e => {
    const el = e.target;
    if (el instanceof HTMLScriptElement && el.src.startsWith(location.origin)) {
      if (!again(el)) return missing(el.src);
      e.stopImmediatePropagation();
      el.dispatchEvent(new Event('load')); // for whoever waits for it
    } else if (el instanceof HTMLLinkElement && el.rel === 'stylesheet' && el.href.startsWith(location.origin)) {
      if (el.dataset.again) return missing(el.href);
      const l = el.cloneNode();
      l.dataset.again = 'yes';
      el.after(l);
    } else if (e.message) broke(e.error || e.message, e.filename, e.lineno);
  }, true);
  addEventListener('unhandledrejection', e => { if (e.reason instanceof Error) broke(e.reason); });
})();
