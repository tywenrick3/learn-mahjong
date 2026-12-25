// invites.js — playing friends who are signed in: the ones you can invite while you wait
// at a table, the invitation on your friend's screen, who is really sitting opposite you,
// and the result once a game is over. people.js loads it when you are signed in, so the
// games ask it through net.js, which copes without it.

const invites = (() => {
  const GAMES = { mahjong: 'mahjong', backgammon: 'backgammon', cribbage: 'cribbage', hanafuda: 'hanafuda', go: 'Go', chess: 'chess', durak: 'Durak' };
  const clean = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const table = typeof net === 'undefined' ? null : net; // only pages with a game have one
  const game = Object.keys(GAMES).find(g => location.pathname.split('/').includes(g));
  let friends = null, sent = false, closed = new Set();

  // ---- inviting: a place in the card that waits for a friend, <div data-friends> ----
  const doing = f => (f.page === 'play' && GAMES[f.game] ? `Playing ${GAMES[f.game]}` : f.page === 'learn' && GAMES[f.game] ? `Learning ${GAMES[f.game]}` : 'On the site now');
  function list() {
    const at = new Set(table.peers.map(p => (table.who[p] || {}).username).filter(Boolean)), here = friends.filter(f => f.here && !at.has(f.username));
    if (!friends.length) return '';
    if (!here.length) return at.size ? '' : '<p>None of your friends are on the site now, so send them the link.</p>';
    return `<ul class="lk-friends" aria-label="Friends who are here">${here.map(f => `<li>${pictures.draw(f.picture)}<span><strong>${clean(f.name)}</strong><small>${f.invited === 'no' ? 'Cannot play now' : f.invited ? 'Invited' : doing(f)}</small></span>${f.invited ? '' : `<button type="button" class="lk-btn" data-invite="${clean(f.username)}" aria-label="Invite ${clean(f.name)}">Invite</button>`}</li>`).join('')}</ul>`;
  }
  function draw() {
    const box = document.querySelector('[data-friends]');
    if (!box || !friends) return;
    const html = list();
    if (box.dataset.now === html) return;
    const on = box.contains(document.activeElement);
    box.innerHTML = html;
    box.dataset.now = html;
    const next = on && (box.querySelector('button') || box.parentElement.querySelector('button'));
    if (next) next.focus({ preventScroll: true });
  }
  async function ask() {
    if (!people.me || !document.querySelector('[data-friends]')) return;
    try { ({ friends } = await people.ask('friends')); } catch (err) { return; }
    if (friends.some(f => f.invited)) sent = true;
    draw();
  }
  async function send(username) {
    sent = true;
    const f = (friends || []).find(g => g.username === username);
    if (f) { f.invited = 'yes'; draw(); }
    try { await people.ask('invite', { username, game, room: table.code }); } catch (err) {
      if (f) { f.invited = ''; draw(); }
      await lake.tell(err.message === 'slow' ? 'You have sent a lot of invitations. Wait a few minutes, then try again.' : 'The invitation could not be sent. You can send your friend the link instead.');
    }
  }
  // The card may have just been drawn: put the friends in it
  function fill() {
    const box = document.querySelector('[data-friends]');
    if (!box || !table.id) return;
    if (table.wanted) { const who = table.wanted; table.wanted = null; send(who).then(ask); } // chosen on the You page
    else if (friends && box.dataset.now === undefined) draw();
    if (!box.dataset.asked) { box.dataset.asked = 'yes'; ask(); }
  }
  // The game has begun, or the table is closed
  function over() { if (sent) { sent = false; people.ask('uninvite', {}).catch(() => {}); } }

  // ---- being invited ----
  function show() {
    const now = (people.me && people.invites) || [], key = i => `${i.username} ${i.room}`, i = now.find(x => !closed.has(key(x)));
    lake.call('invite', i && GAMES[i.game] ? `${i.name} invites you` : '');
    const old = document.querySelector('.lk-invited');
    if (old && i && old.dataset.key === key(i)) return;
    if (old) old.remove();
    if (!i || !GAMES[i.game]) return;
    const el = document.createElement('section');
    el.className = 'lk-invited lk-paper';
    el.dataset.key = key(i);
    el.setAttribute('aria-label', 'An invitation');
    el.innerHTML = `${pictures.draw(i.picture)}<div><p role="status"></p><div class="row"><button type="button" class="lk-btn primary">Join</button><button type="button" class="lk-btn">Not now</button></div></div>`;
    document.body.append(el);
    el.querySelector('p').innerHTML = `<strong>${clean(i.name)}</strong> invites you to ${GAMES[i.game]}`; // after it is on the page, so that it is read out
    const [yes, no] = el.querySelectorAll('button');
    yes.addEventListener('click', async () => {
      const busy = document.body.classList.contains('with-friend') && !document.body.classList.contains('inviting') && table && table.es;
      if (busy && !await lake.ask({ title: 'Leave this table?', text: 'You are playing with friends. Your place is kept if you come back with the same link.', yes: `Go to ${i.name}’s table`, no: 'Stay here' })) return;
      try { sessionStorage.setItem('ts-pressed', JSON.stringify({ join: i.room })); } catch (err) { /* they press once more there */ }
      location.href = `${people.root}${i.game}/?room=${i.room}`;
    });
    no.addEventListener('click', () => { closed.add(key(i)); show(); people.ask('decline', { username: i.username }).catch(() => {}); });
  }

  // ---- who is at the table ----
  const button = (f, cid) => (f.how === 'none' ? `<button type="button" class="lk-btn" data-befriend="${cid}">Add friend</button>` : f.how === 'asks' ? `<button type="button" class="lk-btn" data-befriend="${cid}">Yes, be friends</button>` : '');
  function face(cid) {
    const f = cid && table.who[cid];
    if (!people.me || !cid) return '';
    if (!f) return '<p class="lk-face"><small>Playing without an account</small></p>';
    const line = { friend: `@${f.username}, your friend`, none: 'Signed in, not a friend yet', asked: 'You have asked to be friends', asks: 'Would like to be friends', you: 'Your own account' }[f.how] || '';
    return `<div class="lk-face">${pictures.draw(f.picture)}<small>${clean(line)}</small>${button(f, cid)}</div>`;
  }
  // After a name in a list
  const mark = cid => { const f = cid && people.me && table.who[cid]; return f && f.how === 'friend' ? ' <small>your friend</small>' : ''; };
  // Beside Play again. cids: everyone else at the table
  function after(cids) {
    return !people.me ? '' : cids.filter(c => table.who[c] && button(table.who[c], c)).map(c => `<button type="button" class="lk-btn" data-befriend="${c}">${table.who[c].how === 'asks' ? `Be friends with ${clean(table.who[c].name)}` : cids.length > 1 ? `Add ${clean(table.who[c].name)} as a friend` : 'Add friend'}</button>`).join('');
  }
  async function befriend(peer) {
    const f = table.who[peer], room = table.code;
    if (!f) return;
    try {
      if (f.how === 'asks') await people.ask('answer', { room, peer, yes: true }); else await people.ask('ask', { room, peer });
      if (table.who[peer]) { table.who[peer].how = f.how === 'none' ? 'asked' : f.how === 'asks' ? 'friend' : f.how; if (table.handlers && table.handlers.onWho) table.handlers.onWho(); }
    } catch (err) { await lake.tell({ asked: 'You have asked a lot of people already. Wait for some of them to answer.', busy: 'They have too many requests waiting. Try again later.', many: 'One of you has as many friends as an account can hold.' }[err.message] || 'That did not work. Try again in a moment.'); }
  }
  // A game is over. id: the same in every browser at the table. others: [[cid, 'me', 'them' or '']], who won
  function result(id, others) {
    const known = others.filter(([cid]) => cid && table.who[cid]);
    if (people.me && known.length) people.ask('result', { room: table.code, game, id: String(id), with: known }).catch(() => {});
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-invite], [data-befriend]');
    if (!b) return;
    b.disabled = true;
    if (b.dataset.invite) send(b.dataset.invite); else befriend(b.dataset.befriend).then(() => { b.disabled = false; });
  });
  // Once all of this can be asked
  function begin() {
    company.heard.push(show, ask);
    show();
    if (table) { fill(); if (table.handlers && table.handlers.onWho) table.handlers.onWho(); }
  }
  const picture = cid => { const f = cid && table && table.who[cid]; return f && f.picture ? pictures.draw(f.picture) : ''; }; // of somebody with an account
  return { begin, fill, over, face, picture, mark, after, result };
})();
invites.begin();
