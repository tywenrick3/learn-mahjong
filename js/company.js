// company.js — while you are signed in and looking at a page, tells the server that you are
// here, so that friends can see it, and marks the button at the top when somebody is
// waiting for an answer from you. people.js loads it. What friends may see is chosen on
// the You page and decided by the server.

const company = (() => {
  const path = location.pathname.split('/').filter(Boolean), GAMES = ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak'];
  const game = GAMES.find(g => path.includes(g)) || '', page = /learn(\.html)?$/.test(location.pathname) ? 'learn' : /(review|history)(\.html)?$/.test(location.pathname) || !game ? '' : 'play';
  const heard = []; // told after every answer
  let last = 0, every = 15000, left = Date.now(), away = document.hidden; // left: when you turned to something else
  // While you look at something else it only asks, for two minutes or as long as an invitation
  // stands, so that the tab can say so (lake.js). Your friends do not see you as here for that
  const asks = () => !document.hidden || Date.now() - left < 120000 || people.invites.length > 0;
  async function beat() {
    if (!people.me || !asks()) return;
    last = Date.now();
    away = document.hidden;
    try {
      const r = await people.ask('here', away ? { away } : { game: page && game, page });
      people.waiting = r.waiting;
      people.invites = r.invites || [];
      people.mark();
      every = r.friends ? 15000 : 60000; // nobody is looking out for you yet
    } catch (err) { if (err.code === 401) people.check().catch(() => {}); }
    heard.forEach(f => f());
  }
  setTimeout(beat, 300);
  setInterval(() => { if (Date.now() - last > every - 1000) beat(); }, 5000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) left = Date.now(); else if (away || Date.now() - last > 5000) beat(); });
  return { heard, beat };
})();
