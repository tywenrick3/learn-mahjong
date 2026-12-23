// stats.js — the owner's page. The key is the part of the link after #, which browsers
// keep to themselves: it is not in any address the server or another site gets to see.

(() => {
  const main = document.getElementById('main'), key = location.hash.slice(1);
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

  function draw(s) {
    const { now, machine: m, tables: t, peaks, days } = s;
    const at = Object.entries(now.playing).map(([g, n]) => `${many(n.solo + n.friend, 'person', 'people')} at ${NAMES[g]}`);
    const people = d => `${many(d.people, 'visitor')}${d.new ? `, ${d.new} of them new` : ''}`, games = d => many(d.games, 'game');
    const rows = Object.entries(s.games).map(([g, n]) => ({ g, solo: n.solo || 0, friend: n.friend || 0, end: n.end || 0, learn: n.learn || 0 })).map(r => ({ ...r, all: r.solo + r.friend })).sort((a, b) => b.all - a.all);
    const most = Math.max(1, ...rows.map(r => r.all));
    // what is running short, if anything
    const tight = [t.open > t.most * .7 && 'tables for friends', m.busy > .7 && 'the processor', m.memory > .8 && 'memory', m.heat >= 75 && 'keeping cool'].filter(Boolean);
    const verdict = tight.length ? `Getting close to its limit: ${list(tight)}.` : 'Plenty of room for more players.';
    const storage = m.disk > .8 ? ` Its storage is filling up, with ${(m.free / 1e9).toFixed(1)} GB left.` : '';
    const row = (label, value, part) => `<li>${label} <b>${value}</b><div class="st-meter"><div style="width:${Math.min(100, Math.max(1, part * 100))}%"></div></div></li>`;
    const off = (() => { try { return localStorage.getItem('ts-uncounted') === 'yes'; } catch (err) { return false; } })();
    const opened = [...main.querySelectorAll('details')].map(d => d.open), focus = document.activeElement && document.activeElement.id;

    main.innerHTML = `${top(now.people ? `${many(now.people, 'person', 'people')} here now` : 'Nobody here right now', at.length ? `${list(at)}.` : now.people ? 'Nobody is at a table.' : 'This fills in as people arrive.')}
      <section class="lk-paper"><dl class="st-people">
        <div><dt>visitors today</dt><dd>${s.today.people.toLocaleString()}</dd></div><div><dt>in the last 7 days</dt><dd>${s.week.toLocaleString()}</dd></div>
        <div><dt>in the last 30 days</dt><dd>${s.month.toLocaleString()}</dd></div><div><dt>${s.since ? `since ${date(s.since)}` : 'in all'}</dt><dd>${s.everyone.toLocaleString()}</dd></div></dl></section>
      <div class="st-two">
        <section class="lk-paper"><h2>Visitors each day</h2>${chart('people', days, 'people', people)}<p class="st-told"></p></section>
        <section class="lk-paper"><h2>Games begun each day</h2>${chart('games', days, 'games', games)}<p class="st-told"></p></section>
      </div>
      <section class="lk-paper"><h2>What gets played</h2><p class="st-note">The last 30 days. A game counts from the first move.</p>
        <div class="st-wide"><table><thead><tr><th scope="col">Game</th><th class="st-bar" aria-hidden="true"></th><th scope="col">Games</th><th scope="col">With a friend</th><th scope="col">Played to the end</th><th scope="col">Learn opened</th></tr></thead>
        <tbody>${rows.map(r => `<tr><th scope="row">${NAMES[r.g]}</th><td class="st-bar" aria-hidden="true">${r.all ? `<div style="width:${r.all / most * 100}%"></div>` : ''}</td><td>${r.all}</td><td>${r.friend}</td><td>${r.all ? percent(Math.min(1, r.end / r.all)) : ''}</td><td>${r.learn}</td></tr>`).join('')}</tbody></table></div></section>
      <div class="st-two">
        <section class="lk-paper"><h2>Room on the Pi</h2><p class="st-note">${verdict}${storage}</p><ul class="st-room">
          ${row('Tables for friends', `${t.open} of ${t.most}`, t.open / t.most)}
          ${m.busy === undefined ? '' : row('Processor', percent(m.busy), m.busy)}
          ${m.memory === undefined ? '' : row('Memory', percent(m.memory), m.memory)}
          ${m.heat === undefined ? '' : row('Temperature, slows down at 80 °C', `${m.heat} °C`, m.heat / 80)}
          ${row('Storage', percent(m.disk), m.disk)}</ul></section>
        <section class="lk-paper"><h2>Busiest so far</h2><ul class="st-list">
          <li>People at once <b>${peaks.people ? peaks.people.n : 0}</b>${peaks.people ? `<br><span class="st-note">${moment(peaks.people.at)}</span>` : ''}</li>
          <li>Tables of friends at once <b>${peaks.tables ? peaks.tables.n : 0}</b>${peaks.tables ? `<br><span class="st-note">${moment(peaks.tables.at)}</span>` : ''}</li>
          <li>Friends at tables now <b>${t.people}</b></li>
          ${s.accounts === null || s.accounts === undefined ? '' : `<li>Accounts <b>${s.accounts.toLocaleString()}</b></li>`}
          <li>Site last restarted <b>${ago(Date.now() / 1000 - s.started)} ago</b></li></ul></section>
      </div>
      <section class="lk-paper"><h2>Day by day</h2><details><summary>Show the numbers</summary><div class="st-wide"><table><thead><tr><th scope="col">Day</th><th scope="col">Visitors</th><th scope="col">New</th><th scope="col">Games</th></tr></thead>
        <tbody>${[...days].reverse().map(d => `<tr><th scope="row">${date(d.day)}</th><td>${d.people}</td><td>${d.new}</td><td>${d.games}</td></tr>`).join('')}</tbody></table></div></details></section>
      <div class="st-foot"><label class="st-me"><input type="checkbox" id="me" ${off ? 'checked' : ''}> Leave this browser out of the count</label>
        <p class="st-note">A visitor is one browser, so a phone and a laptop count as two. Someone who clears their browser's storage counts again. No names or internet addresses are kept.</p></div>`;
    main.querySelectorAll('details').forEach((d, i) => { d.open = Boolean(opened[i]); });
    pointing('people', days, people);
    pointing('games', days, games);
    const me = document.getElementById('me');
    me.addEventListener('change', () => { try { if (me.checked) localStorage.setItem('ts-uncounted', 'yes'); else localStorage.removeItem('ts-uncounted'); } catch (err) { /* storage is off */ } });
    if (focus === 'me') me.focus({ preventScroll: true });
  }

  let shown = false;
  async function look() {
    try {
      const r = await fetch('/api/stats', { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' });
      if (r.status === 404) { main.innerHTML = top('This page needs its own link', 'Open it with the full private link, including the part after the # sign.'); return; }
      if (!r.ok) throw new Error(r.status);
      if (!main.contains(document.activeElement) || document.activeElement.id === 'me' || !shown) draw(await r.json()); // not while someone is reading the chart by keyboard
      shown = true;
    } catch (err) {
      if (!shown) main.innerHTML = top('The numbers did not arrive', 'The site may be restarting. This page tries again every half minute.');
    }
  }
  if (!/^[\w-]{20,}$/.test(key)) main.innerHTML = top('This page needs its own link', 'Open it with the full private link, including the part after the # sign.');
  else { look(); setInterval(() => { if (!document.hidden) look(); }, 30000); }
  addEventListener('hashchange', () => location.reload());
})();
