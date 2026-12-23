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
    email: () => `<h1>Sign in</h1><p>Type your email address and we will send you a code. If you are new here, this makes you an account.</p>
      <form class="yo-form" data-form="email">${field('email', 'Email', `<input id="email" name="email" type="email" maxlength="200" autocomplete="email" required value="${clean(page.email)}">`)}
      ${wrong()}<div class="yo-buttons"><button class="lk-btn primary">Send me a code</button></div>
      <p class="yo-small">For now an account holds your name and picture. Having your games on every device, and adding friends, come next. Everything on the site also works without an account. <a href="../privacy/">What we keep about you</a></p></form>`,
    code: () => `<h1>Check your email</h1><p>We sent a code to <strong>${clean(page.email)}</strong>. It works for 10 minutes. If it is not there, look in your spam folder.</p>
      <form class="yo-form" data-form="code">${field('code', 'Six-digit code', '<input id="code" class="code" name="code" inputmode="numeric" pattern="[0-9 ]{6,7}" title="Six digits" maxlength="7" autocomplete="one-time-code" required>')}
      ${wrong()}<div class="yo-buttons"><button class="lk-btn primary">Sign in</button></div>
      <div class="yo-links"><button type="button" class="yo-link" data-do="again">Send another code</button><button type="button" class="yo-link" data-do="other">Use another address</button></div></form>`,
    new: () => `<h1>Set up your account</h1><p>You can change all of this later.</p>
      <form class="yo-form" data-form="new">${about({ name: people.said() })}
      <label class="yo-tick"><input type="checkbox" name="age" required> <span>I am 13 or older</span></label>
      ${wrong()}<div class="yo-buttons"><button class="lk-btn primary">Make my account</button></div></form>`,
  };

  const month = when => new Date(`${when}-15T12:00`).toLocaleDateString('en', { month: 'long', year: 'numeric' });
  function mine() {
    const { me } = page, most = (me.favourites || []).filter(f => GAMES[f.game]);
    const friend = f => `<li><span class="${f.here ? 'here' : ''}">${pictures.draw(f.picture)}</span><span class="name"><strong>${clean(f.name)}</strong><span>${clean(f.doing || `@${f.username}`)}</span></span>${f.here ? '<button type="button" class="lk-btn">Invite</button>' : ''}</li>`;
    const asked = f => `<li>${pictures.draw(f.picture)}<span class="name"><strong>${clean(f.name)}</strong><span>@${clean(f.username)} would like to be friends</span></span><button type="button" class="lk-btn primary">Yes</button><button type="button" class="lk-btn">No</button></li>`;
    return `<div class="yo-top"><div class="yo-scene" aria-hidden="true">${lake.scene('lake')}</div>
      <div class="yo-who">${pictures.draw(me.picture)}<div><h1>${clean(me.name)}</h1><p>@${clean(me.username)}, here since ${month(me.since)}</p></div>${page.editing ? '' : '<button type="button" class="lk-btn" data-do="edit">Change</button>'}</div></div>
      ${page.editing ? `<div class="lk-paper yo-edit"><h2>Change your profile</h2><form class="yo-form" data-form="edit">${about(me)}${wrong()}<div class="yo-buttons"><button class="lk-btn primary">Save</button><button type="button" class="lk-btn" data-do="keep">Keep it as it was</button></div></form></div>` : ''}
      <div class="yo-cols">${!me.friends && !me.favourites ? '' : `<div>
        ${me.asks && me.asks.length ? `<section><h2>Friend requests</h2><ul class="yo-list">${me.asks.map(asked).join('')}</ul></section>` : ''}
        ${me.friends ? `<section><h2>Friends</h2>${me.friends.length ? `<ul class="yo-list">${me.friends.map(friend).join('')}</ul>` : '<p>You have not added anyone yet. Send someone your friend link, or look them up by username.</p>'}</section>` : ''}
        ${!me.favourites ? '' : `<section><h2>Games you play most</h2>${most.length ? `<ul class="yo-games">${most.map(f => `<li><img src="../icons/${f.game}.svg" alt=""><div><strong>${GAMES[f.game]}</strong><span>${f.n === 1 ? '1 game' : `${f.n} games`}</span></div></li>`).join('')}</ul>` : '<p>Finish a few games and they will be listed here.</p>'}</section>`}
      </div>`}<div class="yo-side">
        ${me.friends ? `<section><h2>Add a friend</h2><p>Send them your link. You become friends when they open it and say yes.</p><div class="yo-buttons" style="margin-top:10px"><button type="button" class="lk-btn primary">Copy my friend link</button></div>
          <label class="head" for="find">Or look them up by username</label><form class="yo-row"><input id="find" maxlength="20" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off"><button class="lk-btn">Look up</button></form></section>
        <section><h2>Who can see you</h2><div class="yo-set">${tick('findable', me.findable, 'People can find me by my username')}${tick('online', me.online, 'Friends can see when I am here')}</div></section>` : ''}
        <section><h2>Your account</h2><div class="yo-acts">${me.owner ? '<a class="lk-btn" href="../stats/">Visitors and games</a>' : ''}<button type="button" class="lk-btn" data-do="out">Sign out</button><button type="button" class="lk-btn" data-do="outAll">Sign out on every device</button><button type="button" class="lk-btn" data-do="download">Download my data</button><button type="button" class="lk-btn" data-do="remove">Delete my account</button></div>
          <p style="margin-top:14px"><a href="../privacy/">What we keep about you</a></p></section>
      </div></div>`;
  }

  function render(focus) {
    const signed = page.step === 'mine';
    main.innerHTML = signed ? mine() : `<div class="yo-sign"><div class="yo-scene" aria-hidden="true">${lake.scene('lake')}</div>${page.step === 'wait' ? '' : `<div class="lk-paper">${STEPS[page.step]()}</div>`}</div>`;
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
  const signedIn = me => { Object.assign(page, { me, editing: false }); people.say(me.name); people.me = me; go('mine'); };
  const FAULTS = {
    address: 'That does not look like an email address.', code: 'That code is not right. Check it and try again.', old: 'That code no longer works. Send another one.',
    often: 'You have asked for several codes already. Wait a few minutes, then try again.', full: 'We cannot send any more emails today. Please try again tomorrow. You can play without signing in.',
    taken: 'Someone already has that username. Try another.', username: 'A username is 3 to 20 letters and numbers.', name: 'Type a name first.', mail: 'The email could not be sent. Try again in a moment.',
    off: 'Signing in is not working at the moment. Everything else on the site does.', slow: 'That was a lot of changes. Wait a few minutes, then try again.', out: 'You are no longer signed in. Load this page again to sign in.',
  };
  const say = err => (err.code === 0 ? OFFLINE : FAULTS[err.message] || 'Something went wrong. Try again in a moment.');
  const values = form => Object.fromEntries(new FormData(form));

  const SEND = {
    async email(v) { page.email = v.email.trim(); await people.ask('code', { email: page.email }); go('code', '#code'); },
    async code(v) { const r = await people.ask('in', { code: v.code.replace(/\s/g, '') }); if (r.new) go('new', '#name'); else signedIn(r.me); },
    async new(v) { signedIn((await people.ask('new', { name: v.name.trim(), username: v.username.trim(), picture: v.picture, age: true })).me); },
    async edit(v) { signedIn((await people.ask('change', { name: v.name.trim(), username: v.username.trim(), picture: v.picture })).me); },
  };
  main.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target, what = form.dataset.form;
    if (!SEND[what]) return;
    form.querySelectorAll('button').forEach(b => { b.disabled = true; });
    form.querySelector('.yo-wrong').textContent = '';
    try { await SEND[what](values(form)); } catch (err) {
      if (what === 'new' && err.message === 'old') { go('email', '#email'); fault(main.querySelector('form'), 'That took a while, so your code has run out. Send yourself another one.'); return; } fault(form, say(err), { taken: 'username', username: 'username', name: 'name', code: 'code', address: 'email' }[err.message]); }
  });

  const out = () => { people.me = null; page.me = null; go('email'); };
  const DO = {
    again: async form => { try { await people.ask('code', { email: page.email }); fault(form, 'Another code is on its way. Only the newest one works.', 'code'); } catch (err) { fault(form, say(err)); } },
    other: () => go('email', '#email'),
    edit: () => { page.editing = true; page.wrong = ''; render('#name'); },
    keep: () => { page.editing = false; render('[data-do=edit]'); },
    out: async () => { await people.ask('out', {}); out(); },
    outAll: async () => { if (await lake.ask({ title: 'Sign out on every device?', text: 'You will need a new code to sign in again on each of them, this one too.', yes: 'Sign out everywhere', no: 'Stay signed in' })) { await people.ask('out', { all: true }); out(); } },
    download: () => { location.href = `${people.root}api/me/data`; },
    remove: async () => { if (await lake.ask({ title: 'Delete your account?', text: 'Your profile and everything saved with it will be deleted for good. The games kept in this browser stay here.', yes: 'Delete my account', no: 'Keep my account' })) { await people.ask('delete', {}); out(); } },
  };
  main.addEventListener('click', async e => {
    const b = e.target.closest('[data-do]');
    if (b) try { await DO[b.dataset.do](b.closest('form')); } catch (err) { await lake.tell(say(err)); }
  });

  lake.picker(document.getElementById('light'));
  render();
  people.ask('').then(r => { if (r.me) signedIn(r.me); else { people.me = null; go(r.new ? 'new' : 'email'); } }, err => { go('email'); fault(main.querySelector('form'), say(err)); });
})();
