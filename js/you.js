// you.js — the page about yourself: signing in, your profile, and leaving

(() => {
  const main = document.getElementById('main');
  const clean = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const GAMES = { mahjong: 'Mahjong', backgammon: 'Backgammon', cribbage: 'Cribbage', hanafuda: 'Hanafuda', go: 'Go', chess: 'Chess', durak: 'Durak' };
  const page = { step: 'wait', email: '', me: null, editing: false, wrong: '' };
  const OFFLINE = 'The site could not be reached. Check your connection and try again.';

  const field = (id, label, input, note = '') => `<div class="yo-field"><label for="${id}">${label}</label>${note ? `<small id="${id}-note">${note}</small>` : ''}${input}</div>`;
  const wrong = () => `<p class="yo-wrong" role="alert">${clean(page.wrong)}</p>`;
  const tick = (name, on, words) => `<label class="yo-tick"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> <span>${words}</span></label>`;
  // Name, username and picture: the same for a new account and for a change
  const about = ({ name = '', username = '', picture = 'boat' }) => `
    ${field('name', 'Name', `<input id="name" name="name" maxlength="16" autocomplete="nickname" required value="${clean(name)}" aria-describedby="name-note">`, 'What people see when you play.')}
    ${field('username', 'Username', `<input id="username" name="username" minlength="3" maxlength="20" pattern="[A-Za-z0-9]+" title="3 to 20 letters and numbers" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" required value="${clean(username)}" aria-describedby="username-note">`, 'So that friends can find you. 3 to 20 letters and numbers.')}
    <fieldset class="yo-field"><legend>Picture</legend><div class="yo-pics">${pictures.keys.map(k => `<label><input type="radio" name="picture" value="${k}" aria-label="${pictures.name(k)}" ${k === picture ? 'checked' : ''}>${pictures.draw(k)}</label>`).join('')}</div></fieldset>`;

  const STEPS = {
    wait: () => '',
    email: () => `<div class="yo-from">${from()}</div><h1>Sign in</h1><p>Type your email address and we will send you a code. If you are new here, this makes you an account.</p>
      <form class="yo-form" data-form="email">${field('email', 'Email', `<input id="email" name="email" type="email" maxlength="200" autocomplete="email" required value="${clean(page.email)}">`)}
      ${wrong()}<div class="yo-buttons"><button class="lk-btn primary">Send me a code</button></div>
      <p class="yo-small">An account keeps your finished games, lessons and settings, so that you find them on every device, and lets you add friends. Everything on the site also works without an account. <a href="../privacy/">What we keep about you</a></p></form>`,
    code: () => `<h1>Check your email</h1><p>${page.known ? `If <strong>${clean(page.email)}</strong> has an account, a code is on its way there. We cannot make any more new accounts today. If you do not have one yet, please try again tomorrow. You can play without signing in.` : `We sent a code to <strong>${clean(page.email)}</strong>. It works for 10 minutes. If it is not there, look in your spam folder.`}</p>
      <form class="yo-form" data-form="code">${field('code', 'Six-digit code', '<input id="code" class="code" name="code" inputmode="numeric" pattern="[0-9 ]{6,7}" title="Six digits" maxlength="7" autocomplete="one-time-code" required>')}
      ${wrong()}<div class="yo-buttons"><button class="lk-btn primary">Sign in</button></div>
      <div class="yo-links"><button type="button" class="yo-link" data-do="again">Send another code</button><button type="button" class="yo-link" data-do="other">Use another address</button></div></form>`,
    new: () => `<h1>Set up your account</h1><p>You can change all of this later.</p>
      <form class="yo-form" data-form="new">${about({ name: people.said() })}
      <label class="yo-tick"><input type="checkbox" name="age" required> <span>I am 13 or older</span></label>
      ${wrong()}<div class="yo-buttons"><button class="lk-btn primary">Make my account</button></div></form>`,
  };

  const month = when => new Date(`${when}-15T12:00`).toLocaleDateString('en', { month: 'long', year: 'numeric' });
  // What this browser holds, which is the same as the account once it has been joined
  function games() {
    const here = sync.holds(page.me.finished), games = k => `${k.toLocaleString()} ${k === 1 ? 'game' : 'games'}`;
    const how = sync.failed ? 'Your latest games are safe in this browser. They could not be saved to your account just now, and it will be tried again.'
      : here.length ? 'Saved in your account. You find them on every device where you sign in.' : 'Finish a game or a lesson and it is saved in your account. You find it on every device where you sign in.';
    const line = g => [g.finished && `${games(g.finished)} finished`, g.lessons ? `${g.lessons} of ${g.of} lessons done` : g.at && `At lesson ${g.at + 1} of ${g.of}`].filter(Boolean).map(t => `<span>${t}</span>`).join('');
    return `<h2>Your games</h2><p>${how}</p>
      ${here.length ? `<ul class="yo-games">${here.map(g => `<li><img src="../icons/${g.game}.svg" alt=""><div><a href="../${g.game}/"><strong>${GAMES[g.game]}</strong></a>${line(g)}${g.review ? `<a class="again" href="../${g.game}/review.html">Review ${g.review === g.finished ? (g.review === 1 ? 'it' : 'them') : `the last ${g.review}`}</a>` : g.lessons && g.lessons < g.of ? `<a class="again" href="../${g.game}/learn.html">Carry on learning</a>` : ''}</div></li>`).join('')}</ul>` : ''}`;
  }
  // The games in this browser go to your account
  async function settle() {
    const { me } = page;
    await sync.settle();
    refresh(); // the account has counted what this browser brought
    people.say(me.name);
    if (page.me !== me) return;
    if (!people.me) go('email'); else if (!page.editing) render();
  }

  // ---- friends ----
  const day = d => { const then = new Date(`${d}T12:00`), n = Math.round((new Date().setHours(12, 0, 0, 0) - then) / 864e5); return n < 1 ? 'today' : n === 1 ? 'yesterday' : `on ${then.toLocaleDateString('en', { day: 'numeric', month: 'long' })}`; };
  const doing = f => (f.here ? (GAMES[f.game] ? `${f.page === 'learn' ? 'Learning' : 'Playing'} ${GAMES[f.game].toLowerCase().replace(/^go$/, 'Go')}` : 'On the site now') : f.last ? `Last here ${day(f.last)}` : `@${f.username}`);
  const most = l => (l || []).filter(g => GAMES[g.game]).map(g => GAMES[g.game]).join(', ');
  const tally = f => (f.together || []).filter(g => GAMES[g.game]).map(g => `${GAMES[g.game]}: ${[g.won && `you won ${g.won}`, g.lost && `${f.name} won ${g.lost}`, g.neither && `${g.neither} ${g.game === 'mahjong' || g.game === 'durak' ? 'with neither ahead' : 'drawn'}`].filter(Boolean).join(', ')}`);
  const invite = f => (f.here ? `<button type="button" class="lk-btn" data-do="play" data-who="${clean(f.username)}" aria-label="Invite ${clean(f.name)}">Invite</button>` : '');
  const person = (f, line, more = '') => `<li><span class="${f.here ? 'here' : ''}">${pictures.draw(f.picture)}</span><button type="button" class="name" data-do="open" data-who="${clean(f.username)}"><strong>${clean(f.name)}</strong><span>${clean(line)}</span></button>${more}</li>`;
  const answers = f => `<span class="yo-buttons"><button type="button" class="lk-btn primary" data-do="yes" data-who="${clean(f.username)}">Yes</button><button type="button" class="lk-btn" data-do="no" data-who="${clean(f.username)}">No</button></span>`;
  const company_ = () => {
    const { me } = page;
    if (!me.friends) return page.alone ? `<section><h2>Friends</h2><p>${OFFLINE}</p></section>` : '';
    return `${me.asks.length ? `<section><h2>Friend requests</h2><ul class="yo-list">${me.asks.map(f => person(f, `@${f.username} would like to be friends`, answers(f))).join('')}</ul></section>` : ''}
      <section><h2>Friends</h2>${me.friends.length ? `<ul class="yo-list">${me.friends.map(f => person(f, doing(f), invite(f))).join('')}</ul>` : '<p>You have not added anyone yet. Send someone your friend link, or look them up by username.</p>'}
      ${me.asked.length ? `<p class="yo-asked">Waiting for an answer from ${me.asked.map(f => `${clean(f.name)}${f.username ? ` (@${clean(f.username)})` : ''}`).join(', ')}.</p>` : ''}</section>`;
  };
  // Only what has changed is drawn again, so that nothing moves under your finger
  function redraw() {
    const box = document.getElementById('people'), html = company_();
    if (!box || box.dataset.now === html) return;
    const at = document.activeElement, who = box.contains(at) && [at.dataset.do, at.dataset.who];
    box.innerHTML = html;
    box.dataset.now = html;
    const again = who && [...box.querySelectorAll('button')].find(b => b.dataset.do === who[0] && b.dataset.who === who[1]);
    if (again) again.focus({ preventScroll: true });
  }
  const PEOPLE = ['friends', 'asks', 'asked', 'blocked', 'link', 'findable', 'online', 'favourites', 'finished'];
  // r: what the server says about you and others
  function know(r, me = page.me) {
    if (page.me !== me || !me) return;
    const first = !me.friends;
    for (const k of PEOPLE) me[k] = r[k];
    page.alone = false;
    people.waiting = me.asks.length;
    if (first) { if (!page.editing) render(); } else { redraw(); recount(); }
    people.mark();
  }
  const seen = me => `Friends see your name, username and picture${most(me.favourites) ? `, and the games you play most: ${most(me.favourites)}` : ', and the games you play most once you have finished some'}.`;
  function recount() {
    if (document.getElementById('seen')) document.getElementById('seen').textContent = seen(page.me);
    const box = document.getElementById('played'), html = games();
    if (box && box.dataset.now !== html) { box.innerHTML = html; box.dataset.now = html; }
  }
  async function refresh() {
    const { me } = page;
    if (!me) return;
    try { know(await people.ask('friends'), me); } catch (err) { if (!me.friends && page.me === me) { page.alone = true; redraw(); } }
  }
  const change = async (what, m) => { know(await people.ask(what, m)); if (what !== 'answer') render(); };

  // Somebody's card, with things to do. Resolves to what was pressed, or '' if it was closed
  function card(f, line, buttons, look = '') {
    return new Promise(done => {
      const d = document.createElement('dialog');
      d.className = `lk-ask lk-paper yo-card ${look}`;
      d.setAttribute('aria-label', f.name);
      d.innerHTML = `<div class="yo-face">${pictures.draw(f.picture)}<div><h2>${clean(f.name)}</h2><p>@${clean(f.username)}</p></div></div>${line.filter(l => l && l.length).map(l => (Array.isArray(l) ? `<ul>${l.map(x => `<li>${clean(x)}</li>`).join('')}</ul>` : `<p>${clean(l)}</p>`)).join('')}
        <form method="dialog">${buttons.filter(Boolean).map(([value, label], i) => `<button class="lk-btn ${i || look ? '' : 'primary'}" value="${value}">${label}</button>`).join('')}</form>`;
      d.addEventListener('close', () => { d.remove(); done(d.returnValue); });
      document.body.append(d);
      d.showModal();
    });
  }
  const sure = {
    unfriend: f => lake.ask({ title: `Remove ${clean(f.name)}?`, text: 'You will no longer be friends. They are not told.', yes: 'Remove', no: 'Stay friends' }),
    block: f => lake.ask({ title: `Block ${clean(f.name)}?`, text: 'They cannot find you, ask to be friends or see when you are here. They are not told, and you can undo it on this page.', yes: 'Block', no: 'Go back' }),
  };
  // how: what you are to each other, as the server says
  async function show(f, how) {
    const CARD = {
      friend: [[doing(f) !== `@${f.username}` && doing(f), most(f.favourites) && `Plays most: ${most(f.favourites)}`, tally(f).length && 'Games you two have finished', tally(f)], [f.here ? ['play', 'Invite to a game'] : null, ['', 'Close'], ['unfriend', 'Remove friend'], ['block', 'Block']]],
      asks: [['They would like to be friends.'], [['yes', 'Yes, be friends'], ['no', 'No'], ['block', 'Block']]],
      asked: [['You have asked to be friends. They have not answered yet.'], [['', 'Close']]],
      none: [[], [['ask', 'Ask to be friends'], ['', 'Close'], ['block', 'Block']]],
      blocked: [['You have blocked them.'], [['unblock', 'Unblock'], ['', 'Close']]],
      you: [['This is you.'], [['', 'Close']]],
    }[how], what = await card(f, ...CARD);
    if (what === 'play') { await DO.play(null, f.username); return; }
    if (!what || (sure[what] && !await sure[what](f))) return;
    if (what === 'yes' || what === 'no') await change('answer', { username: f.username, yes: what === 'yes' });
    else await change(what, { username: f.username });
    if (what === 'ask' && page.me.friends.some(g => g.username === f.username)) await lake.tell(`You and ${f.name} are friends now.`);
  }

  // ---- somebody sent you their friend link: /you/#friend=... ----
  const token = () => (location.hash.match(/^#friend=([\w-]{10,60})$/) || [])[1];
  const used = () => history.replaceState(null, '', location.pathname);
  async function invited() {
    const link = token();
    if (!link || !page.me) return;
    try {
      const { person: f } = await people.ask('find', { link });
      used();
      if (f.how === 'you') await lake.tell('This is your own friend link. Send it to somebody you know.');
      else if (f.how === 'friend') await lake.tell(`You and ${f.name} are friends already.`);
      else if (await card(f, ['Would you like to be friends? You will each see when the other is here, and which games they play most.'], [['yes', 'Yes, be friends'], ['', 'Not now']]) === 'yes') await change('befriend', { link });
    } catch (err) { if (err.code !== 0) used(); await lake.tell(say(err)); }
  }
  async function greet() {
    const link = token();
    if (!link) return;
    try { page.from = (await people.ask('find', { link })).person; } catch (err) { if (err.message === 'link') { used(); page.from = null; if (page.step === 'email') fault(main.querySelector('form'), FAULTS.link); } return; }
    const h = page.step === 'email' && main.querySelector('.yo-from');
    if (h) h.innerHTML = from();
  }
  const from = () => (page.from ? `<div class="yo-face">${pictures.draw(page.from.picture)}<p><strong>${clean(page.from.name)}</strong> would like to be friends. Sign in, or make an account, to say yes.</p></div>` : '');

  function mine() {
    const { me } = page;
    return `<div class="yo-top"><div class="yo-scene" aria-hidden="true">${lake.scene('lake')}</div>
      <div class="yo-who">${pictures.draw(me.picture)}<div><h1>${clean(me.name)}</h1><p>@${clean(me.username)}, here since ${month(me.since)}</p></div>${page.editing ? '' : '<button type="button" class="lk-btn" data-do="edit">Change</button>'}</div></div>
      ${page.editing ? `<div class="lk-paper yo-edit"><h2>Change your profile</h2><form class="yo-form" data-form="edit">${about(me)}${wrong()}<div class="yo-buttons"><button class="lk-btn primary">Save</button><button type="button" class="lk-btn" data-do="keep">Keep it as it was</button></div></form></div>` : ''}
      <div class="yo-cols"><div><div id="people"></div>
        <section id="played">${games()}</section>
      </div><div class="yo-side">
        ${me.friends ? `<section><h2>Add a friend</h2><p>Send them your link. You become friends when they open it and say yes.</p><div class="yo-buttons" style="margin-top:10px"><button type="button" class="lk-btn primary" data-do="copy">Copy my friend link</button><button type="button" class="yo-link" data-do="relink">Make a new link</button></div>
          <form data-form="find"><label class="head" for="find">Or look them up by username</label><div class="yo-row"><input id="find" name="friend" type="search" enterkeyhint="search" maxlength="21" required autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" data-1p-ignore data-lpignore="true"><button class="lk-btn">Look up</button></div>${wrong()}</form></section>
        <section><h2>What others see</h2><p id="seen">${seen(me)}</p><div class="yo-set">${tick('findable', me.findable, 'People can find me by my username')}${tick('online', me.online, 'Friends can see when I am here')}</div>
          ${me.blocked.length ? `<h3>Blocked</h3><ul class="yo-blocked">${me.blocked.map(f => `<li><span>${clean(f.name)} (@${clean(f.username)})</span><button type="button" class="yo-link" data-do="unblock" data-who="${clean(f.username)}">Unblock</button></li>`).join('')}</ul>` : ''}</section>` : ''}
        <section><h2>Your account</h2><div class="yo-acts">${me.owner ? '<a class="lk-btn" href="../stats/">Visitors and games</a>' : ''}<button type="button" class="lk-btn" data-do="out">Sign out</button><button type="button" class="lk-btn" data-do="download">Download my data</button><button type="button" class="lk-btn" data-do="remove">Delete my account</button></div>
          <p style="margin-top:14px"><a href="../privacy/">What we keep about you</a></p></section>
      </div></div>`;
  }

  function render(focus) {
    const signed = page.step === 'mine';
    main.innerHTML = signed ? mine() : `<div class="yo-sign"><div class="yo-scene" aria-hidden="true">${lake.scene('lake')}</div>${page.step === 'wait' ? '' : `<div class="lk-paper">${STEPS[page.step]()}</div>`}</div>`;
    if (signed) redraw();
    people.button(document.getElementById('light'));
    const el = focus && main.querySelector(focus);
    if (el) el.focus({ preventScroll: true });
  }
  // What was typed must survive an answer that something is wrong
  function fault(form, text, on) {
    page.wrong = text;
    form.querySelector('.yo-wrong').textContent = text;
    form.querySelectorAll('button').forEach(b => { b.disabled = false; });
    const el = on && form.querySelector(`[name=${on}]`);
    if (el) el.focus();
  }
  const go = (step, focus) => { Object.assign(page, { step, wrong: '' }); render(focus); };
  const signedIn = me => { Object.assign(page, { me: page.me && page.me.friends ? { ...Object.fromEntries(PEOPLE.map(k => [k, page.me[k]])), ...me } : me, editing: false }); if (sync.joined(me)) people.say(me.name); people.me = me; go('mine'); if (document.hidden) refresh(); else company.beat(); };
  const FAULTS = {
    address: 'That does not look like an email address.', code: 'That code is not right. Check it and try again.', old: 'That code no longer works. Send another one.',
    often: 'You have asked for several codes already. Wait a few minutes, then try again.', full: 'We cannot send any more emails today. Please try again tomorrow. You can play without signing in.',
    taken: 'Someone already has that username. Try another.', username: 'A username is 3 to 20 letters and numbers.', name: 'Type a name first.', mail: 'The email could not be sent. Try again in a moment.',
    nobody: 'Nobody has that username, or they cannot be found by it. Check the spelling, or ask for their friend link.', link: 'This friend link no longer works. Ask for a new one.', many: 'One of you has as many friends as an account can hold.',
    asked: 'You have asked a lot of people already. Wait for some of them to answer.', busy: 'They have too many requests waiting. Try again later, or ask for their friend link.', yourself: 'That is you.',
    off: 'Signing in is not working at the moment. Everything else on the site does.', slow: 'That was a lot of changes. Wait a few minutes, then try again.', out: 'You are no longer signed in. Load this page again to sign in.',
  };
  const say = err => (err.code === 0 ? OFFLINE : FAULTS[err.message] || 'Something went wrong. Try again in a moment.');
  const values = form => Object.fromEntries(new FormData(form));

  const SEND = {
    async email(v) { page.email = v.email.trim(); page.known = (await people.ask('code', { email: page.email })).known; go('code', '#code'); },
    async code(v) { const r = await people.ask('in', { code: v.code.replace(/\s/g, '') }); if (r.new) go('new', '#name'); else { signedIn(r.me); settle().then(invited); } },
    async new(v) { signedIn((await people.ask('new', { name: v.name.trim(), username: v.username.trim(), picture: v.picture, age: true })).me); settle().then(invited); },
    async edit(v) { signedIn((await people.ask('change', { name: v.name.trim(), username: v.username.trim(), picture: v.picture })).me); },
    async find(v, form) { const { person: f } = await people.ask('find', { username: v.friend }); form.reset(); form.querySelectorAll('button').forEach(b => { b.disabled = false; }); await show({ ...f, ...page.me.friends.find(g => g.username === f.username) }, f.how); },
  };
  main.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target, what = form.dataset.form;
    if (!SEND[what]) return;
    form.querySelectorAll('button').forEach(b => { b.disabled = true; });
    form.querySelector('.yo-wrong').textContent = '';
    try { await SEND[what](values(form), form); } catch (err) {
      if (what === 'new' && err.message === 'old') { go('email', '#email'); fault(main.querySelector('form'), 'That took a while, so your code has run out. Send yourself another one.'); return; } fault(form, say(err), { taken: 'username', username: what === 'find' ? 'friend' : 'username', name: 'name', code: 'code', address: 'email', nobody: 'friend' }[err.message]); }
  });

  const out = () => { people.me = null; page.me = null; go('email'); };
  const DO = {
    again: async form => { try { const { known } = await people.ask('code', { email: page.email }); if (known) { page.known = true; go('code', '#code'); form = main.querySelector('form'); } fault(form, `${known ? 'If this address has an account, another' : 'Another'} code is on its way. Only the newest one works.`, 'code'); } catch (err) { fault(form, say(err)); } },
    other: () => go('email', '#email'),
    edit: () => { page.editing = true; page.wrong = ''; render('#name'); },
    keep: () => { page.editing = false; render('[data-do=edit]'); },
    open: (_, who) => { const { me } = page, f = me.friends.find(g => g.username === who); return f ? show(f, 'friend') : show(me.asks.find(g => g.username === who), 'asks'); },
    // Open a table of the game chosen, and invite them from there
    play: async (_, who) => {
      const f = page.me.friends.find(g => g.username === who), game = f && await card(f, ['Which game would you like to play?'], Object.entries(GAMES), 'yo-which');
      if (!game) return;
      try { sessionStorage.setItem('ts-pressed', JSON.stringify({ meet: f.username })); } catch (err) { /* they press Play a friend there */ }
      location.href = `${people.root}${game}/`;
    },
    yes: (_, who) => change('answer', { username: who, yes: true }),
    no: (_, who) => change('answer', { username: who, yes: false }),
    unblock: (_, who) => change('unblock', { username: who }),
    copy: async (_, __, b) => {
      const link = `${people.root}you/#friend=${page.me.link}`;
      try { await navigator.clipboard.writeText(link); b.textContent = 'Link copied'; setTimeout(() => { b.textContent = 'Copy my friend link'; }, 1500); } catch (err) { await lake.tell(link); }
    },
    relink: async () => { if (await lake.ask({ title: 'Make a new friend link?', text: 'The link you have now stops working. The friends you have stay.', yes: 'Make a new link', no: 'Keep this one' })) { await change('link', {}); await lake.tell('You have a new friend link. The old one no longer works.'); } },
    out: async () => {
      const joined = sync.joined(page.me), saved = joined && await sync.now();
      let clear = false;
      if (joined && !people.me) return out();
      if (joined && !saved) {
        if (!await lake.ask({ title: 'Sign out anyway?', text: `Your latest games could not be saved to your account. ${sync.apart ? 'If you sign out now, they are lost.' : 'They stay in this browser.'}`, yes: 'Sign out', no: 'Stay signed in' })) return;
      } else if (joined && !sync.apart && sync.holds().length) {
        clear = await lake.ask({ title: 'Keep your games in this browser?', text: 'They are saved in your account either way. If other people use this browser, clear them. A game you have not finished is not saved in your account, so clearing loses it.', yes: 'Clear them and sign out', no: 'Keep them and sign out' });
        if (clear === null) return;
      }
      await people.ask('out', {});
      sync.left(clear);
      out();
    },
    download: () => { location.href = `${people.root}api/me/data`; },
    remove: async () => { if (await lake.ask({ title: 'Delete your account?', text: `Your profile and everything saved with it will be deleted for good. ${sync.apart ? 'Your games go from this browser too.' : 'The games kept in this browser stay here.'}`, yes: 'Delete my account', no: 'Keep my account' })) { await people.ask('delete', {}); sync.forget(); out(); } },
  };
  main.addEventListener('click', async e => {
    const b = e.target.closest('[data-do]');
    if (b) try { await DO[b.dataset.do](b.closest('form'), b.dataset.who, b); } catch (err) { await lake.tell(say(err)); }
  });

  main.addEventListener('change', async e => {
    const { name, checked } = e.target;
    if (!['findable', 'online'].includes(name)) return;
    try { know(await people.ask('set', { [name]: checked })); } catch (err) { e.target.checked = !checked; await lake.tell(say(err)); }
  });
  addEventListener('hashchange', () => (page.me ? invited() : greet()));
  company.heard.push(refresh);

  lake.picker(document.getElementById('light'));
  render();
  people.ask('').then(r => { if (r.me) { signedIn(r.me); settle().then(invited); } else { sync.left(); people.me = null; go(r.new ? 'new' : 'email'); greet(); } }, err => { go('email'); fault(main.querySelector('form'), say(err)); });
})();
