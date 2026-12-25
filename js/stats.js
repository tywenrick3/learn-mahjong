// stats.js — the owner's page. It opens for the owner's account, or with the private link: its key is the part of the link after #, which browsers
// keep to themselves: it is not in any address the server or another site gets to see.

(() => {
  const main = document.getElementById('main'), key = location.hash.slice(1), auth = key ? { Authorization: `Bearer ${encodeURIComponent(key)}` } : {};
  const signedIn = Boolean(people.me);
  const NAMES = { mahjong: 'Mahjong', backgammon: 'Backgammon', cribbage: 'Cribbage', hanafuda: 'Hanafuda', go: 'Go', chess: 'Chess', durak: 'Durak' };
  const many = (n, one, more = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : more}`;
  const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
  const date = (d, o = { day: 'numeric', month: 'long' }) => (d instanceof Date ? d : new Date(`${d}T12:00`)).toLocaleDateString(undefined, o);
  const moment = at => { const d = new Date(at * 1000); return `${date(d)}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`; };
  const percent = x => x > 0 && x < .01 ? 'under 1%' : `${Math.round(x * 100)}%`;
  const ago = s => s < 5400 ? many(Math.max(1, Math.round(s / 60)), 'minute') : s < 129600 ? many(Math.round(s / 3600), 'hour') : many(Math.round(s / 86400), 'day');
  lake.picker(document.getElementById('light'));

  function top(title, text) {
    return `<header class="st-top"><div class="st-scene" aria-hidden="true">${lake.scene('lake')}</div><div class="st-words"><h1>${title}</h1><p>${text}</p></div></header>`;
  }

  // A round number at or above n that halves evenly, for the scale
  function ceiling(n) { for (let p = 1; ; p *= 10) for (const k of [2, 4, 6, 10]) if (k * p >= n) return k * p; }
  function chart(id, days, what, say) {
    const most = ceiling(Math.max(...days.map(d => d[what])));
    return `<div class="st-chart" id="${id}"><div class="st-scale" aria-hidden="true"><span style="bottom:0">0</span><span style="bottom:50%">${most / 2}</span><span style="bottom:100%">${most.toLocaleString()}</span></div>
      <div class="st-days"><i style="bottom:50%"></i><i style="bottom:100%"></i>${days.map(d => `<button type="button" aria-label="${date(d.day)}: ${say(d)}" data-day="${d.day}"><span style="height:${d[what] / most * 100}%"></span></button>`).join('')}</div>
      <div class="st-ends" aria-hidden="true"><span>${date(days[0].day)}</span><span>Today</span></div></div>`;
  }
  // The day pointed at, or today
  function pointing(id, days, say) {
    const el = document.getElementById(id), told = el.nextElementSibling;
    const tell = day => { const d = days.find(x => x.day === day) || days[days.length - 1]; told.textContent = `${d === days[days.length - 1] ? 'Today' : date(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${say(d)}`; };
    for (const e of ['pointerover', 'focusin', 'click']) el.addEventListener(e, ev => { const b = ev.target.closest('[data-day]'); if (b) tell(b.dataset.day); });
    for (const e of ['pointerleave', 'focusout']) el.addEventListener(e, () => tell());
    tell();
  }

  const TABS = { today: 'Today', people: 'People', games: 'Games', health: 'Health' };
  const page = { tab: 'today', game: '', find: '', found: null, s: null };
  try { if (TABS[sessionStorage.getItem('ts-stats-tab')]) page.tab = sessionStorage.getItem('ts-stats-tab'); } catch (err) { /* off */ }
  const plain = t => { const d = document.createElement('div'); d.textContent = t; return d.innerHTML.replace(/"/g, '&quot;'); };
  const sheet = (title, inside, note = '') => `<section class="lk-paper"><h2>${title}</h2>${note ? `<p class="st-note">${note}</p>` : ''}${inside}</section>`;
  const numbers = l => `<dl class="st-people">${l.map(([what, n]) => `<div><dt>${what}</dt><dd>${typeof n === 'number' ? n.toLocaleString() : n}</dd></div>`).join('')}</dl>`;
  const facts = l => `<ul class="st-list">${l.map(([what, n, more]) => `<li>${what} <b>${n}</b>${more ? `<br><span class="st-note">${more}</span>` : ''}</li>`).join('')}</ul>`;
  const table = (heads, rows) => `<div class="st-wide"><table><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([h, ...cells]) => `<tr><th scope="row">${h}</th>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const visitors = d => `${many(d.people, 'visitor')}${d.new ? `, ${d.new} of them new` : ''}`, games = d => many(d.games, 'game'), made = d => many(d.made, 'new account');

  // What deserves a look, if anything
  function worries(s) {
    const { machine: m, tables: t, accounts: a, backup: b } = s, now = Date.now() / 1000;
    const tight = [t.open > t.most * .7 && 'tables for friends', m.busy > .7 && 'the processor', m.memory > .8 && 'memory', m.heat >= 75 && 'keeping cool'].filter(Boolean);
    return [
      s.broke && `Something broke on a page ${s.broke === 1 ? 'once' : `${s.broke.toLocaleString()} times`} in the last day.`,
      !a && 'Nobody can sign in at the moment.',
      a && a.mails.failed && `${many(a.mails.failed, 'sign-in email')} could not be sent since yesterday.`,
      a && a.mails.full && 'The limit on sign-in emails was reached since yesterday, and some people were turned away.',
      a && !a.mails.full && a.mails.today >= a.mails.most * .8 && `${a.mails.today} of today's ${a.mails.most} sign-in emails are used up.`,
      b.late && `The last backup was ${ago(now - b.at)} ago.`,
      tight.length && `The Pi is getting close to its limit: ${list(tight)}.`,
      m.disk > .8 && `The Pi's storage is filling up, with ${(m.free / 1e9).toFixed(1)} GB left.`,
    ].filter(Boolean);
  }

  const VIEWS = {
    today(s) {
      const { now } = s, d = s.days[s.days.length - 1], w = worries(s);
      const at = Object.entries(now.playing).map(([g, n]) => [NAMES[g], many(n.solo + n.friend, 'person', 'people')]);
      return `${w.length ? sheet('Worth a look', `<ul class="st-worries">${w.map(x => `<li>${x}</li>`).join('')}</ul><button type="button" class="lk-btn" data-tab="health">Open Health</button>`) : ''}
        ${sheet('Today', numbers([['visitors', d.people], ['of them new', d.new], ['games begun', d.games], ['new accounts', s.accounts ? s.accounts.days[s.accounts.days.length - 1].made : 0]]))}
        ${sheet('Here now', at.length ? facts(at) : '', now.people ? `${many(now.people, 'person', 'people')} on the site${now.learning ? `, ${now.learning} in a lesson` : ''}.${at.length ? '' : ' Nobody is at a table.'}` : 'Nobody just now.')}`;
    },
    people(s) {
      const a = s.accounts, weeks = s.returns.filter(w => w.new);
      const back = weeks.length ? table(['New in the week of', 'New visitors', 'Came back', ''], weeks.slice().reverse().map(w => [date(w.from), w.new, w.back, percent(w.back / w.new)])) : '';
      const came = s.sources && s.sources.length ? table(['Link', 'New people', 'Began a game', 'Finished one', 'Came back', 'In week two'], s.sources.map(x => [x.from === 'invite' ? 'A friend’s table' : plain(x.from), x.new, x.began, x.ended, x.back, x.ripe ? `${x.second} of ${x.ripe}` : ''])) : '';
      const invites = Object.values(s.games).reduce((l, g) => [l[0] + (g.invite || 0), l[1] + (g['invite-begin'] || 0)], [0, 0]);
      const step = (what, n, of) => [what, n.toLocaleString(), of ? `${percent(Math.min(1, n / of))} of the step before` : ''];
      return `${sheet('Visitors', numbers([['today', s.today.people], ['in the last 7 days', s.week], ['in the last 30 days', s.month], [s.since ? `since ${date(s.since)}` : 'in all', s.everyone]]) + chart('people', s.days, 'people', visitors) + '<p class="st-told"></p>')}
        ${sheet('Do they come back?', back, weeks.length ? 'Within seven days of their first visit.' : 'The first answer comes about a week after counting starts.')}
        ${sheet('Where new people came from', came + (invites[0] ? facts([['Links to a friend’s table opened in the last 30 days', invites[0].toLocaleString()], ['Games that began from one', invites[1].toLocaleString()]]) : ''), `Links we posted, and links to a friend’s table. To tell a link apart, end it with ?from= and a short name, like tablesense.twenrick.com/cribbage/?from=reddit. ${came ? 'The second week is only counted once it is over.' : 'Nobody new has come by one yet.'}`)}
        ${!a ? '' : `${sheet('Accounts', numbers([['in all', a.all], ['here in the last 7 days', a.week], ['made in the last 30 days', a.steps.made], ['deleted in the last 30 days', a.steps.left]]) + chart('made', a.days, 'made', made) + '<p class="st-told"></p>')}
        ${sheet('Making an account', facts([step('Asked for a code', a.steps.asked), step('Typed the right one', a.steps.new + a.steps.back, a.steps.asked), ['Of those, people with an account already', a.steps.back.toLocaleString()], ['And new people', a.steps.new.toLocaleString()], ['New people who finished their account', a.steps.made.toLocaleString(), a.steps.new ? `${percent(Math.min(1, a.steps.made / a.steps.new))} of them` : '']]), 'The last 30 days.')}
        ${!s.owner ? sheet('All accounts', '', 'Only your own account can see these. Open this page from it.') : sheet('All accounts', `${a.all > 20 ? `<form class="st-find" data-find><label for="find">Username</label><div><input id="find" maxlength="21" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="${plain(page.find)}"><button class="lk-btn primary">Find</button></div></form>` : ''}<div id="found" tabindex="-1" aria-live="polite">${found()}</div>`, 'Everyone with an account, the newest first.')}`}`;
    },
    games(s) {
      const rows = Object.entries(s.games).map(([g, n]) => ({ g, solo: n.solo || 0, friend: n.friend || 0, end: n.end || 0, learn: n.learn || 0 })).map(r => ({ ...r, all: r.solo + r.friend })).sort((a, b) => b.all - a.all);
      const most = Math.max(1, ...rows.map(r => r.all)), taught = Object.keys(NAMES).filter(g => s.lessons[g]), sum = (g, k) => s.lessons[g].reduce((n, l) => n + l[k], 0);
      const part = (g, kind, label) => { const n = (s.games[g] || {})[`${kind}-begin`]; return n ? [[label, n.toLocaleString(), `${percent(Math.min(1, (s.games[g][`${kind}-end`] || 0) / n))} played to the end. Counted since 24 December 2026.`]] : []; };
      const parts = [...part('mahjong', 'full', 'Mahjong games that were full riichi'), ...part('go', 'capture', 'Go games that were the capture game')], kinds = parts.length ? facts(parts) : '';
      if (!taught.includes(page.game)) page.game = [...taught].sort((a, b) => sum(b, 'begun') - sum(a, 'begun'))[0] || '';
      return `${sheet('Games begun each day', chart('games', s.days, 'games', games) + '<p class="st-told"></p>')}
        ${sheet('What gets played', `<div class="st-wide"><table><thead><tr><th scope="col">Game</th><th class="st-bar" aria-hidden="true"></th><th scope="col">Games</th><th scope="col">With a friend</th><th scope="col">Played to the end</th></tr></thead>
        <tbody>${rows.map(r => `<tr><th scope="row">${NAMES[r.g]}</th><td class="st-bar" aria-hidden="true">${r.all ? `<div style="width:${r.all / most * 100}%"></div>` : ''}</td><td>${r.all}</td><td>${r.friend}</td><td>${r.all ? percent(Math.min(1, r.end / r.all)) : ''}</td></tr>`).join('')}</tbody></table></div>${kinds}`, 'The last 30 days. A game counts from the first move.')}
        ${sheet('Lessons', !taught.length ? '' : `<div class="st-pick" role="group" aria-label="Game">${taught.map(g => `<button type="button" data-game="${g}" aria-pressed="${g === page.game}">${NAMES[g]}</button>`).join('')}</div>
          ${table(['Lesson', 'Begun', 'Finished', ''], s.lessons[page.game].map(l => [`${l.at}. ${plain(l.title)}`, l.begun, l.done, l.begun ? percent(Math.min(1, l.done / l.begun)) : '']))}`, taught.length ? 'The last 30 days. Each lesson counts once in a browser.' : 'Nobody has begun a lesson since counting started.')}`;
    },
    health(s) {
      const { machine: m, tables: t, peaks, accounts: a, backup: b } = s, w = worries(s), now = Date.now() / 1000;
      const row = (label, value, part) => `<li>${label} <b>${value}</b><div class="st-meter"><div style="width:${Math.min(100, Math.max(1, part * 100))}%"></div></div></li>`;
      const off = (() => { try { return localStorage.getItem('ts-uncounted') === 'yes'; } catch (err) { return false; } })();
      return `${w.length ? sheet('Worth a look', `<ul class="st-worries">${w.map(x => `<li>${x}</li>`).join('')}</ul>`) : ''}
        ${sheet('What broke', s.problems.length ? `<ul class="st-broke">${s.problems.map(p => `<li><strong>${plain(p.text)}</strong><span>${many(p.n, 'time')}, last ${moment(p.when)}</span><span>${plain([p.pages.split(',').map(x => { const [g, ...k] = x.split(' '); return NAMES[g] ? `${NAMES[g]}, ${k[0]}` : 'Start screen or your page'; }).join('; '), p.browsers.split(',').join(', ')].join('. '))}</span><code>${plain(p.at || '')}${p.versions ? ` in version ${plain(p.versions.split(',').join(', '))}` : ''}</code></li>`).join('')}</ul>` : '', s.problems.length ? 'Errors in people\'s browsers in the last two weeks, newest first. Ask Claude about any of them.' : 'No errors in people\'s browsers in the last two weeks.')}
        <div class="st-two">
        ${sheet('Looking after itself', facts([['Last backup', b.at ? `${ago(now - b.at)} ago` : 'not known yet'], ...(a ? [['Sign-in emails today', `${a.mails.today} of ${a.mails.most}`], ['Emails that failed since yesterday', a.mails.failed]] : [['Signing in', 'off']]), ['Site last restarted', `${ago(now - s.started)} ago`]]))}
        ${sheet('Busiest so far', facts([['People at once', peaks.people ? peaks.people.n : 0, peaks.people && moment(peaks.people.at)], ['Tables of friends at once', peaks.tables ? peaks.tables.n : 0, peaks.tables && moment(peaks.tables.at)], ['Friends at tables now', t.people]]))}</div>
        ${sheet('Room on the Pi', `<ul class="st-room">${row('Tables for friends', `${t.open} of ${t.most}`, t.open / t.most)}
          ${m.busy === undefined ? '' : row('Processor', percent(m.busy), m.busy)}
          ${m.memory === undefined ? '' : row('Memory', percent(m.memory), m.memory)}
          ${m.heat === undefined ? '' : row('Temperature, slows down at 80 °C', `${m.heat} °C`, m.heat / 80)}
          ${row('Storage', percent(m.disk), m.disk)}</ul>`)}
        <div class="st-foot"><p class="st-note">Visits from your home internet are not counted, nor yours anywhere else while you are signed in, and neither are automated tests or the search engines and other robots that say what they are. A game you play with someone from outside does count. A visitor is one browser, so a phone and a laptop count as two. Someone who clears their browser's storage counts again.</p>
          <label class="st-me"><input type="checkbox" id="me" ${off ? 'checked' : ''}> Leave this browser out everywhere</label>${s.key && signedIn && s.accounts && !s.accounts.claimed ? '<button type="button" class="lk-btn" data-do="claim">Let my account open this page</button>' : ''}</div>`;
    },
  };

  const found = () => !page.found ? '' : !page.found.length ? '<p>No account begins like that.</p>' : `<ul class="st-accounts">${page.found.map(p => `<li>${pictures.draw(p.picture)}<div><strong>${plain(p.name)}</strong><span>@${plain(p.username)}, since ${new Date(`${p.since}-15T12:00`).toLocaleDateString('en', { month: 'long', year: 'numeric' })}. ${p.seen ? `Last here ${date(p.seen)}.` : 'Signed out.'}</span></div>
      ${p.owner ? '<span class="st-note">You</span>' : `<div class="st-does"><button type="button" class="lk-btn" data-do="rename" data-who="${plain(p.username)}">Take away name</button><button type="button" class="lk-btn" data-do="remove" data-who="${plain(p.username)}">Remove</button></div>`}</li>`).join('')}</ul>`;

  function draw(s = page.s) {
    page.s = s;
    const w = worries(s), focus = document.activeElement && document.activeElement.id;
    main.innerHTML = `${top(w.length ? `${many(w.length, 'thing')} worth a look` : 'All is well', s.now.people ? `${many(s.now.people, 'person', 'people')} here now.` : 'Nobody here right now.')}
      <nav class="lk-tabs st-tabs" aria-label="Pages">${Object.entries(TABS).map(([k, t]) => `<button type="button" data-tab="${k}" ${k === page.tab ? 'aria-current="page"' : ''}>${t}</button>`).join('')}</nav>${VIEWS[page.tab](s)}`;
    if (document.getElementById('people')) pointing('people', s.days, visitors);
    if (document.getElementById('games')) pointing('games', s.days, games);
    if (document.getElementById('made')) pointing('made', s.accounts.days, made);
    if (page.tab === 'people' && s.owner) find(false, true);
    if (focus === 'me' && document.getElementById('me')) document.getElementById('me').focus({ preventScroll: true });
  }

  async function manage(what, body, quiet) {
    const r = await fetch(`/api/owner/${what}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...auth }, body: JSON.stringify(body) }).catch(() => null);
    if (r && r.ok) return r.json();
    if (quiet) return null;
    const why = r ? (await r.json().catch(() => ({}))).error : '';
    await lake.tell(why === 'out' ? 'Sign in first, then open this page with the private link again.' : why === 'claimed' ? 'Another account opens this page already.' : why === 'nobody' ? 'That account is not there any more.' : 'That did not work. Try again in a moment.');
    return null;
  }
  async function find(focus, quiet) {
    const was = found(), r = await manage('find', { text: page.find }, quiet);
    if (!r) return;
    page.found = r.people;
    const el = document.getElementById('found');
    if (el && found() !== was) el.innerHTML = found();
    if (focus && el) (document.getElementById('find') || el).focus();
  }
  const DO = {
    async claim() { if (await manage('claim', {})) { look(); await lake.tell('Done. Your page now has a button that opens this one.'); } },
    async rename(who) { if (await lake.ask({ title: `Take away the name @${who}?`, text: 'They become “Player” with a made-up username, and can choose another.', yes: 'Take it away', no: 'Leave it' }) && await manage('rename', { username: who })) find(true); },
    async remove(who) { if (await lake.ask({ title: `Remove @${who}?`, text: 'Their account and everything saved with it will be deleted for good.', yes: 'Remove the account', no: 'Keep it' }) && await manage('remove', { username: who })) find(true); },
  };
  main.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tab) {
      page.tab = b.dataset.tab;
      try { sessionStorage.setItem('ts-stats-tab', page.tab); } catch (err) { /* off */ }
      draw();
      main.querySelector('.st-tabs [aria-current]').focus({ preventScroll: true });
    } else if (b.dataset.game) { page.game = b.dataset.game; draw(); main.querySelector('.st-pick [aria-pressed=true]').focus({ preventScroll: true }); } else if (b.dataset.do) DO[b.dataset.do](b.dataset.who);
  });
  main.addEventListener('submit', e => { e.preventDefault(); page.find = document.getElementById('find').value; find(); });
  main.addEventListener('change', e => { if (e.target.id === 'me') try { if (e.target.checked) localStorage.setItem('ts-uncounted', 'yes'); else localStorage.removeItem('ts-uncounted'); } catch (err) { /* storage is off */ } });

  let shown = false;
  const closed = () => { main.innerHTML = top('This page is for the owner', 'Open it from your own page after signing in, or with the full private link, including the part after the # sign.'); };
  async function look() {
    try {
      const r = await fetch('/api/stats', { headers: auth, cache: 'no-store' });
      if (r.status === 404) { closed(); shown = false; return; }
      if (!r.ok) throw new Error(r.status);
      const s = await r.json(), on = document.activeElement;
      if (!shown || !main.contains(on) || on.id === 'me' || on.matches('[data-tab], [data-game]')) { // not while someone is typing, or reading a chart by keyboard
        const at = on && main.contains(on) && (on.dataset.tab ? `.st-tabs [data-tab="${on.dataset.tab}"]` : on.dataset.game ? `[data-game="${on.dataset.game}"]` : '');
        draw(s);
        if (at && main.querySelector(at)) main.querySelector(at).focus({ preventScroll: true });
      }
      shown = true;
    } catch (err) {
      if (!shown) main.innerHTML = top('The numbers did not arrive', 'The site may be restarting. This page tries again every half minute.');
    }
  }
  look();
  setInterval(() => { if (!document.hidden && !document.querySelector('dialog[open]')) look(); }, 30000);
  addEventListener('hashchange', () => location.reload());
})();
