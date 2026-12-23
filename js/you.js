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
      <p class="yo-small">An account keeps your finished games, lessons and settings, so that you find them on every device. Adding friends comes next. Everything on the site also works without an account. <a href="../privacy/">What we keep about you</a></p></form>`,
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
  // What this browser holds, which is the same as the account once it has been joined
  function games() {
    const here = sync.holds(), n = (k, one, many) => (k ? [`${k} ${k === 1 ? one : many}`] : []);
    const how = !sync.joined(page.me) ? 'The games and lessons in this browser are not in your account yet.'
      : sync.failed ? 'Your latest games are safe in this browser. They could not be saved to your account just now, and it will be tried again.'
      : here.length ? 'Saved in your account. You find them on every device where you sign in.' : 'Finish a game or a lesson and it is saved in your account. You find it on every device where you sign in.';
    return `<section><h2>Your games</h2><p>${how}</p>${sync.joined(page.me) ? '' : '<div class="yo-buttons" style="margin-top:12px"><button type="button" class="lk-btn primary" data-do="join">Add them to my account</button></div>'}
      ${here.length ? `<ul class="yo-games">${here.map(g => `<li><img src="../icons/${g.game}.svg" alt=""><div><a href="../${g.game}/${g.finished ? 'review.html' : 'learn.html'}"><strong>${GAMES[g.game]}</strong></a><span>${[...n(g.finished, 'game to review', 'games to review'), ...n(g.lessons, 'lesson done', 'lessons done')].join(', ')}</span></div></li>`).join('')}</ul>` : ''}</section>`;
  }
  // Whose games are in this browser? Asked when you sign in and there are some
  async function settle(ask = true) {
    const { me } = page;
    let apart = false;
    if (sync.joined(me)) await sync.now();
    else {
      if (sync.holds().length) {
        if (!ask) return;
        const answer = await lake.ask({ title: 'Are the games in this browser yours?', text: 'If they are, they are added to your account. If somebody else uses this browser too, we keep their games apart. They come back when you sign out.', yes: 'No, keep them apart', no: 'Yes, add them' });
        if (answer === null) return;
        apart = answer;
      }
      await sync.join(me, apart);
      people.say(me.name);
    }
    if (page.me !== me) return;
    if (!people.me) go('email'); else if (!page.editing) render();
  }

  function mine() {
    const { me } = page, most = (me.favourites || []).filter(f => GAMES[f.game]);
    const friend = f => `<li><span class="${f.here ? 'here' : ''}">${pictures.draw(f.picture)}</span><span class="name"><strong>${clean(f.name)}</strong><span>${clean(f.doing || `@${f.username}`)}</span></span>${f.here ? '<button type="button" class="lk-btn">Invite</button>' : ''}</li>`;
    const asked = f => `<li>${pictures.draw(f.picture)}<span class="name"><strong>${clean(f.name)}</strong><span>@${clean(f.username)} would like to be friends</span></span><button type="button" class="lk-btn primary">Yes</button><button type="button" class="lk-btn">No</button></li>`;
    return `<div class="yo-top"><div class="yo-scene" aria-hidden="true">${lake.scene('lake')}</div>
      <div class="yo-who">${pictures.draw(me.picture)}<div><h1>${clean(me.name)}</h1><p>@${clean(me.username)}, here since ${month(me.since)}</p></div>${page.editing ? '' : '<button type="button" class="lk-btn" data-do="edit">Change</button>'}</div></div>
      ${page.editing ? `<div class="lk-paper yo-edit"><h2>Change your profile</h2><form class="yo-form" data-form="edit">${about(me)}${wrong()}<div class="yo-buttons"><button class="lk-btn primary">Save</button><button type="button" class="lk-btn" data-do="keep">Keep it as it was</button></div></form></div>` : ''}
      <div class="yo-cols"><div>
        ${games()}
        ${me.asks && me.asks.length ? `<section><h2>Friend requests</h2><ul class="yo-list">${me.asks.map(asked).join('')}</ul></section>` : ''}
        ${me.friends ? `<section><h2>Friends</h2>${me.friends.length ? `<ul class="yo-list">${me.friends.map(friend).join('')}</ul>` : '<p>You have not added anyone yet. Send someone your friend link, or look them up by username.</p>'}</section>` : ''}
        ${!me.favourites ? '' : `<section><h2>Games you play most</h2>${most.length ? `<ul class="yo-games">${most.map(f => `<li><img src="../icons/${f.game}.svg" alt=""><div><strong>${GAMES[f.game]}</strong><span>${f.n === 1 ? '1 game' : `${f.n} games`}</span></div></li>`).join('')}</ul>` : '<p>Finish a few games and they will be listed here.</p>'}</section>`}
      </div><div class="yo-side">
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
  const signedIn = me => { Object.assign(page, { me, editing: false }); if (sync.joined(me)) people.say(me.name); people.me = me; go('mine'); };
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
    async code(v) { const r = await people.ask('in', { code: v.code.replace(/\s/g, '') }); if (r.new) go('new', '#name'); else { signedIn(r.me); settle(); } },
    async new(v) { signedIn((await people.ask('new', { name: v.name.trim(), username: v.username.trim(), picture: v.picture, age: true })).me); settle(); },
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
    join: () => settle(),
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
    outAll: async () => { if (await lake.ask({ title: 'Sign out on every device?', text: 'You will need a new code to sign in again on each of them, this one too.', yes: 'Sign out everywhere', no: 'Stay signed in' })) { if (sync.joined(page.me)) await sync.now(); await people.ask('out', { all: true }); sync.left(); out(); } },
    download: () => { location.href = `${people.root}api/me/data`; },
    remove: async () => { if (await lake.ask({ title: 'Delete your account?', text: `Your profile and everything saved with it will be deleted for good. ${sync.apart ? 'Your games go from this browser too.' : 'The games kept in this browser stay here.'}`, yes: 'Delete my account', no: 'Keep my account' })) { await people.ask('delete', {}); sync.forget(); out(); } },
  };
  main.addEventListener('click', async e => {
    const b = e.target.closest('[data-do]');
    if (b) try { await DO[b.dataset.do](b.closest('form')); } catch (err) { await lake.tell(say(err)); }
  });

  lake.picker(document.getElementById('light'));
  render();
  people.ask('').then(r => { if (r.me) { signedIn(r.me); settle(false); } else { sync.left(); people.me = null; go(r.new ? 'new' : 'email'); } }, err => { go('email'); fault(main.querySelector('form'), say(err)); });
})();
