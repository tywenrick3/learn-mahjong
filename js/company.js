// company.js — while you are signed in and looking at a page, tells the server that you are
// here, so that friends can see it, and marks the button at the top when somebody is
// waiting for an answer from you. people.js loads it. What friends may see is chosen on
// the You page and decided by the server.

const company = (() => {
  const path = location.pathname.split('/').filter(Boolean), GAMES = ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak'];
  const game = GAMES.find(g => path.includes(g)) || '', page = /learn(\.html)?$/.test(location.pathname) ? 'learn' : /(review|history)(\.html)?$/.test(location.pathname) || !game ? '' : 'play';
  const heard = []; // told after every answer
  let last = 0, every = 15000;
  async function beat() {
    if (!people.me || document.hidden) return;
    last = Date.now();
    try {
      const r = await people.ask('here', { game: page && game, page });
      people.waiting = r.waiting;
      people.invites = r.invites || [];
      people.mark();
      every = r.friends ? 15000 : 60000; // nobody is looking out for you yet
    } catch (err) { if (err.code === 401) people.check().catch(() => {}); }
    heard.forEach(f => f());
  }
  setTimeout(beat, 300);
  setInterval(() => { if (Date.now() - last > every - 1000) beat(); }, 5000);
  document.addEventListener('visibilitychange', () => { if (Date.now() - last > 5000) beat(); });
  return { heard, beat };
})();
