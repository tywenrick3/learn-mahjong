// lasting.js — two people who stay together from game to game: today's score between them,
// and "Another game" once a game is over, which takes them both to another table without a link.
//
// Each browser counts for itself, under the name the server gives it, which stays the same from
// page to page (net.js). Another game goes like this: ask, yes, go. Whoever asks picks the code of
// the new table and will run it; the other is not moved before they have said yes.
//
// While drawing, a game calls
//   lasting.update({ cid, name, mine, key, over, won })   or update(null) when it is not two people
// cid, name: the other person. mine: your own name here. key: what net.keep() knows this table by.
// over: the game is finished, a whole match if it is one. won: true, false or null for neither.
// The result card then shows lasting.card(), lasting.score() and lasting.button(). When a page
// opens, lasting.arriving(code) says whether you came here together, and lasting.coming is the
// name of a friend who is still on the way.

const lasting = (() => {
  const GAMES = { mahjong: 'Mahjong', backgammon: 'Backgammon', cribbage: 'Cribbage', hanafuda: 'Hanafuda', go: 'Go', chess: 'Chess', durak: 'Durak' };
  const inText = g => (['go', 'durak'].includes(g) ? GAMES[g] : g);
  const KEY = 'ts-today', DAY = 12 * 3600e3, PATIENCE = 6000, LATE = 25000;
  const clean = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const here = Object.keys(GAMES).find(g => location.pathname.split('/').includes(g));
  const known = g => typeof g === 'string' && Object.hasOwn(GAMES, g) && g !== here, room = c => typeof c === 'string' && /^[A-Z]{5}$/.test(c);
  let now = null;      // what the game last said
  let score = null;    // { cid, me, them, on, at }: on, a game is under way that will count
  let sent = null;     // what you asked: { game, room }
  let asked = null;    // what your friend asked, { game, room }, and yes once you have agreed
  let said = '';       // the game they did not want just now
  let greeted = false; // they know that this page has just opened
  let going = false, late = 0, waiting = null; // waiting: { name, until } after you came here together

  const say = (what, more) => net.send(now.cid, { type: 'lasting', do: what, ...more });
  const redraw = () => { if (net.handlers && net.handlers.onWho) net.handlers.onWho(); };
  const there = () => Boolean(now) && net.peers.includes(now.cid);

  // ---- today's score. It starts even when you sit down with somebody else ----
  const all = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (err) { return {}; } };
  const sound = s => Boolean(s) && typeof s.cid === 'string' && [s.me, s.them].every(n => Number.isInteger(n) && n >= 0) && Date.now() - s.at < DAY;
  function keep() {
    score.at = Date.now();
    const o = Object.fromEntries(Object.entries(all()).filter(([, s]) => sound(s)));
    try { localStorage.setItem(KEY, JSON.stringify({ ...o, [net.id]: score })); } catch (err) { /* full or off: it lasts as long as the page */ }
  }
  function count({ cid, over, won }) {
    if (!net.id) return;
    if (!score || score.cid !== cid) { const old = all()[net.id]; score = sound(old) && old.cid === cid ? old : { cid, me: 0, them: 0, n: 0, on: false, at: Date.now() }; }
    if (over !== score.on) return; // under way as before, or counted already
    if (over) { score.n = (score.n || 0) + 1; if (won !== null) score[won ? 'me' : 'them']++; }
    score.on = !over;
    keep();
  }

  function update(next) {
    if (going) return;
    if (!next || !next.cid) { now = sent = asked = null; greeted = false; said = ''; lake.call('ask', ''); return; }
    if (now && now.cid !== next.cid) { sent = asked = null; greeted = false; said = ''; }
    const fresh = now && now.over && !next.over;
    now = next;
    waiting = null;
    count(next);
    if (fresh) { if (sent) say('drop'); sent = asked = null; said = ''; lake.call('ask', ''); } // you both chose to play this one again
    if (sent && !there()) sent = null;
    if (!greeted && there()) { greeted = true; if (next.over) say('back'); } // reloaded after the game: what they asked, if they did, is forgotten here
  }

  // ---- for the result card ----
  const face = html => (html ? `<i>${html}</i>` : '');
  const tally = () => (!now || !score || !score.n ? '' : `<div class="lt-score">${face(net.account() && pictures.draw(net.account().picture))}<span>You</span><strong><small>Today</small>${score.me} to ${score.them}</strong><span>${clean(now.name)}</span>${face(net.friends('picture', now.cid))}</div>`);
  // The same in words, for the panel beside the table
  const line = () => (now && score && score.n ? `Today: you ${score.me}, ${clean(now.name)} ${score.them}.` : '');
  const ready = () => Boolean(now && now.over);
  // What the card says instead of the result: { title, text, buttons }, with buttons null for the usual ones
  function card() {
    if (!ready()) return null;
    const name = clean(now.name), b = (what, text, first) => `<button type="button" class="lk-btn ${first ? 'primary' : ''}" data-lasting="${what}">${text}</button>`;
    if (asked && asked.yes) return { title: `Going to ${inText(asked.game)}…`, text: `Taking you there with ${name}.`, buttons: '' };
    if (asked && there()) return { title: `${name} would like to play ${inText(asked.game)} next`, text: '', buttons: b('yes', `Go to ${inText(asked.game)}`, true) + b('no', 'Not now') };
    if (sent) return { title: `Asking ${name}`, text: `Waiting for ${name} to say yes to ${inText(sent.game)}…`, buttons: b('pick', 'Pick something else') };
    if (said) return { title: `Not ${inText(said)} just now`, text: `${name} said not now. You are both still at the table.`, buttons: null };
    return null;
  }
  const button = () => (ready() && there() ? '<button type="button" class="lk-btn" data-lasting="pick">Another game</button>' : '');

  // ---- which game next ----
  function pick() {
    if (sent) { say('drop'); sent = null; }
    said = '';
    redraw();
    const f = net.who[now.cid], friend = Boolean(net.account() && f && f.how === 'friend'), d = document.createElement('dialog'), name = clean(now.name), { cid } = now;
    d.className = 'lk-ask lk-paper fc-ask lt-ask';
    d.setAttribute('aria-label', `What next with ${now.name}?`);
    d.innerHTML = `<h2>What next with ${name}?</h2><p>${friend ? 'Under each game is how you two stand over time, with your wins first.' : `${name} is asked before you go.`}</p>
      <form method="dialog"><div class="fc-games">${Object.keys(GAMES).filter(g => g !== here).map(g => `<button value="${g}"><img src="${NET_ROOT}icons/${g}.svg" alt="">${GAMES[g]}${friend ? `<small data-stand="${g}">&nbsp;</small>` : ''}</button>`).join('')}</div><button class="lk-btn" value="">Cancel</button></form>`;
    d.addEventListener('close', () => {
      d.remove();
      if (d.returnValue && ready() && there() && now.cid === cid && !asked) ask(d.returnValue);
      focus();
    });
    document.body.append(d);
    d.showModal();
    if (friend) people.ask('friends').then(({ friends }) => {
      const old = (friends.find(x => x.username === f.username) || {}).together || [];
      for (const el of d.querySelectorAll('[data-stand]')) { const g = old.find(x => x.game === el.dataset.stand); el.textContent = g ? `${g.won} to ${g.lost}` : 'Not yet'; }
    }).catch(() => { d.querySelector('p').textContent = `${now ? now.name : 'Your friend'} is asked before you go.`; });
  }
  function ask(game) {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    sent = { game, room: Array.from(crypto.getRandomValues(new Uint8Array(5)), b => letters[b % letters.length]).join('') };
    say('ask', sent);
    redraw();
  }
  function agree() {
    asked.yes = true;
    say('yes', { room: asked.room });
    clearTimeout(late);
    late = setTimeout(() => { if (going || !asked || !asked.yes) return; asked = null; redraw(); }, PATIENCE); // they have gone, or changed their mind
    lake.call('ask', '');
    redraw();
  }
  function refuse() { say('no', { room: asked.room }); asked = null; lake.call('ask', ''); redraw(); }

  // ---- what the other browser says ----
  function hear(from, m) {
    if (going || !now || from !== now.cid) return;
    if (m.do === 'ask' && known(m.game) && room(m.room)) {
      const theirs = { game: m.game, room: m.room };
      if (sent && net.id < from) { // both asked at once: the same one of the two gives way in both browsers
        return;
      }
      const same = sent && sent.game === m.game;
      sent = null;
      asked = theirs;
      if (same) { agree(); return; } // no need to be asked for what you wanted too
      const text = `${now.name} would like to play ${inText(m.game)} next`;
      lake.call('ask', text);
      status(text);
      const open = document.querySelector('.lt-ask');
      if (open) open.close('');
    } else if (m.do === 'back') {
      if (sent) { say('ask', sent); return; }
      if (!asked) return;
      asked = null; // and they no longer know what they asked
      lake.call('ask', '');
    } else if (m.do === 'drop') { asked = null; lake.call('ask', ''); } else if (m.do === 'no' && sent && m.room === sent.room) {
      said = sent.game;
      sent = null;
      status(`${now.name} said not now to ${inText(said)}`);
    } else if (m.do === 'yes') {
      if (!sent || m.room !== sent.room) { say('drop'); return; } // you had changed your mind
      const { game, room: code } = sent;
      say('go', { room: code });
      net.sent().then(() => move(game, code, net.id));
      going = true;
      return;
    } else if (m.do === 'go' && asked && asked.yes && m.room === asked.room) { going = true; move(asked.game, asked.room, from); return; }
    redraw();
    const b = asked && document.querySelector('[data-lasting]');
    if (b) b.scrollIntoView({ block: 'nearest', behavior: lake.calm.matches ? 'auto' : 'smooth' }); // the result may be longer than the screen
  }
  // To the new table. Only this tab knows that it was agreed (net.pressed)
  function move(game, code, host) {
    const { mine, name, key } = now;
    try { sessionStorage.setItem('ts-pressed', JSON.stringify({ move: { room: code, host, mine, name } })); } catch (err) { /* they are asked to join there */ }
    net.keep(key, null);
    net.leave();
    location.replace(`${NET_ROOT}${game}/?room=${code}`);
  }

  // ---- the page you both came to ----
  // Did you come to this table together? { name, host }: your own name, and who runs the table
  function arriving(code) {
    const m = net.pressed && net.pressed.move;
    if (!m || m.room !== code || typeof m.host !== 'string' || typeof m.mine !== 'string') return null;
    net.pressed = null;
    waiting = { name: String(m.name), until: Date.now() + LATE };
    setTimeout(redraw, LATE + 50); // they are not coming: show the link after all
    return { name: m.mine, host: m.host };
  }

  // ---- on the page ----
  let live = null;
  function status(text) {
    if (!live) { live = document.createElement('p'); live.className = 'lt-live'; live.setAttribute('role', 'status'); document.body.append(live); }
    live.textContent = '';
    setTimeout(() => { live.textContent = text; }, 50);
  }
  // The button that was pressed is gone: go on from the new ones
  function focus() { if (document.activeElement && document.activeElement !== document.body) return; const b = document.querySelector('[data-lasting]'); if (b) b.focus({ preventScroll: true }); }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-lasting]');
    if (!b || !now || going) return;
    const what = b.dataset.lasting;
    if (what === 'pick') { if (ready() && there()) pick(); } else if (asked && !asked.yes) { if (what === 'yes') agree(); else refuse(); focus(); }
  });
  const alone = () => { waiting = null; }; // you gave up waiting for them
  return { update, alone, card, score: tally, line, button, hear, arriving, get coming() { return waiting && Date.now() < waiting.until ? clean(waiting.name) : ''; } };
})();
