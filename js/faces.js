// faces.js — friends on the start screen. Somebody signed in sees who is here, presses a
// face and picks a game: the table opens and the invitation goes out by itself (net.js and
// invites.js). Join a friend is for anybody who was told the word of a table (bring.js).

const faces = (() => {
  const GAMES = { mahjong: 'Mahjong', backgammon: 'Backgammon', cribbage: 'Cribbage', hanafuda: 'Hanafuda', go: 'Go', chess: 'Chess', durak: 'Durak' };
  const inText = g => (['go', 'durak'].includes(g) ? GAMES[g] : g);
  const clean = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const MOST = 12, EVERY = 20000, KEY = 'ts-faces'; // KEY: this browser showed friends last time, so leave room for them
  const list = () => document.getElementById('faces');
  let friends = [], last = 0;

  // ---- in words ----
  const midday = d => new Date(d).setHours(12, 0, 0, 0);
  function when(day, now = Date.now()) {
    const then = new Date(`${day}T12:00`), n = Math.round((midday(now) - then) / 864e5);
    return n < 1 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? then.toLocaleDateString('en', { weekday: 'long' }) : then.toLocaleDateString('en', { day: 'numeric', month: 'short' });
  }
  const doing = f => (!f.here ? (f.last ? when(f.last) : 'Away') : f.page === 'play' && GAMES[f.game] ? `Playing ${inText(f.game)}` : f.page === 'learn' && GAMES[f.game] ? `Learning ${inText(f.game)}` : 'Here now');
  // Those who are here come first, then whoever was here last
  const order = all => [...all].sort((a, b) => Boolean(b.here) - Boolean(a.here) || String(b.last || '').localeCompare(String(a.last || '')) || a.name.localeCompare(b.name)).slice(0, MOST);
  // The game two friends have finished together most often
  const usual = f => ((f.together || []).find(g => GAMES[g.game]) || {}).game;

  // ---- the row of faces ----
  function draw() {
    const el = list(), html = order(friends).map(f => `<li><button type="button" data-face="${clean(f.username)}"><span class="face ${f.here ? 'here' : ''}">${pictures.draw(f.picture)}</span><span><strong>${clean(f.name)}</strong><small>${doing(f)}</small></span></button></li>`).join('');
    show(Boolean(html));
    if (el.dataset.now === html) return; // nothing moves under your finger unless something has changed
    const on = el.contains(document.activeElement) && document.activeElement.dataset.face;
    el.innerHTML = html;
    el.dataset.now = html;
    const again = on && [...el.querySelectorAll('button')].find(b => b.dataset.face === on);
    if (again) again.focus({ preventScroll: true });
  }
  function show(on) {
    list().hidden = !on;
    document.body.classList.toggle('has-friends', on);
    try { if (on) localStorage.setItem(KEY, 'yes'); else localStorage.removeItem(KEY); } catch (err) { /* off */ }
  }
  async function look() {
    if (!people.me) { friends = []; draw(); return; }
    last = Date.now();
    try { ({ friends } = await people.ask('friends')); } catch (err) { if (err.code === 401) friends = []; else if (!list().dataset.now) { list().hidden = true; document.body.classList.remove('has-friends'); return; } else return; }
    draw();
  }

  // ---- one friend: which game? ----
  function dialog(name, label, html) {
    const d = document.createElement('dialog');
    d.className = `lk-ask lk-paper ${name}`;
    d.setAttribute('aria-label', label);
    d.innerHTML = html;
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    return d;
  }
  function choose(f) {
    const first = usual(f), rest = Object.keys(GAMES).filter(g => g !== first);
    const d = dialog('fc-ask', `Play with ${f.name}`, `<div class="fc-top">${pictures.draw(f.picture)}<div><h2>Play with ${clean(f.name)}</h2><p>${doing(f)}</p></div></div>
      ${f.here ? '' : `<p>${clean(f.name)} is not here now. They see your invitation if they come by in the next ten minutes, and you can send them the link as well.</p>`}
      <form method="dialog">${first ? `<button class="lk-btn primary wide" value="${first}">Play ${inText(first)}</button>` : ''}
        <div class="fc-games">${rest.map(g => `<button value="${g}"><img src="${people.root}icons/${g}.svg" alt="">${GAMES[g]}</button>`).join('')}</div><button class="lk-btn" value="">Cancel</button></form>`);
    d.addEventListener('close', () => {
      if (!GAMES[d.returnValue]) return;
      go(d.returnValue, { meet: f.username });
    });
    d.showModal();
  }
  // What was pressed goes along in this tab only, never in the address (net.js)
  function go(game, pressed, search = '') {
    try { sessionStorage.setItem('ts-pressed', JSON.stringify(pressed)); } catch (err) { /* they press once more there */ }
    location.href = `${people.root}${game}/${search}`;
  }

  // ---- a word from a friend ----
  const FAULTS = { nothing: 'No table is waiting under that word. Check it with your friend.', slow: 'That was a lot of words. Wait ten minutes, or ask your friend for the link.', short: 'The word has five letters.', offline: 'The site could not be reached. Try again in a moment.' };
  function join() {
    const d = dialog('fc-word', 'Join a friend', `<h2>Join a friend</h2><p>Your friend sees a word on their screen while they wait for you.</p>
      <form><label for="word">The word</label><input id="word" maxlength="12" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="word-fault"><p class="fault" id="word-fault" role="alert"></p>
      <button class="lk-btn primary">Find the table</button><button type="button" class="lk-btn">Cancel</button></form>`);
    const input = d.querySelector('input'), [find, cancel] = d.querySelectorAll('button'), fault = what => { d.querySelector('.fault').textContent = FAULTS[what]; input.focus(); input.select(); };
    cancel.addEventListener('click', () => d.close());
    input.addEventListener('input', () => { d.querySelector('.fault').textContent = ''; });
    d.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      const word = input.value.replace(/\s/g, '').toUpperCase();
      if (!/^[A-Z]{5}$/.test(word)) { fault('short'); return; }
      find.disabled = true;
      let r, t = {};
      try { r = await fetch(`${people.root}api/word/${word}`); t = await r.json(); } catch (err) { /* said below */ }
      find.disabled = false;
      if (r && r.ok && GAMES[t.game] && /^[A-Z]{5}$/.test(t.room)) go(t.game, { join: t.room }, `?room=${t.room}`);
      else fault(!r ? 'offline' : r.status === 429 ? 'slow' : r.status === 404 ? 'nothing' : 'offline');
    });
    d.showModal();
  }

  function begin() {
    let before = false;
    try { before = localStorage.getItem(KEY) === 'yes'; } catch (err) { /* off */ }
    if (people.me && before) { list().hidden = false; document.body.classList.add('has-friends'); }
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-face], [data-join]');
      if (!b) return;
      const f = b.dataset.face && friends.find(x => x.username === b.dataset.face);
      if (f) choose(f); else if (b.dataset.join !== undefined) join();
    });
    look();
    setInterval(() => { if (!document.hidden && people.me && Date.now() - last > EVERY - 1000) look(); }, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 3000) look(); });
    addEventListener('pageshow', e => { if (e.persisted) look(); });
  }
  return { begin, order, doing, usual, when };
})();

if (typeof module !== 'undefined') module.exports = faces;
else faces.begin();
