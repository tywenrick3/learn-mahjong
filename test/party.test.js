// A friends' table for two to four over a line that drops out, delays and reorders who
// speaks first. Everyone must agree, nobody may see a hidden card, and it never gets stuck.
// Run from the project folder:  node test/party.test.js
const { cleanName } = require('../js/duel.js'), { Party } = require('../js/party.js');
const rules = require('../durak/js/rules.js'), coach = require('../durak/js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok && failures++ < 12) console.log('FAIL:', msg); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), pick = l => l[Math.floor(Math.random() * l.length)];

// Messages from one person arrive in order, but people overtake each other
function relay() {
  const room = { host: null, on: new Map(), queue: [], secret: 0 };
  const roster = () => { for (const p of [...room.on.values()]) { p.net.peers = [...room.on.keys()]; p.net.host = room.host; } for (const p of [...room.on.values()]) p.h.onRoster(); };
  room.join = (id, make) => {
    const net = { id, peers: [], host: null, isHost: () => net.host === id, sent: async () => {}, send: (to, data) => { if (room.on.has(id) && room.on.get(id).net === net) room.queue.push({ from: id, to, data: JSON.parse(JSON.stringify(data)) }); } };
    const table = make(net), h = table.handlers();
    if (!room.host) room.host = id;
    room.on.set(id, { net, h, table });
    h.onOpen(); roster();
    return table;
  };
  room.drop = id => { const p = room.on.get(id); room.on.delete(id); room.queue = room.queue.filter(m => m.to !== id); if (p) p.h.onDown(); if (room.on.size) roster(); };
  room.step = () => {
    if (!room.queue.length) return false;
    const { from } = pick(room.queue), m = room.queue.splice(room.queue.findIndex(m => m.from === from), 1)[0];
    for (const [id, p] of [...room.on]) if (id !== m.from && (!m.to || m.to === id)) p.h.onMessage(m.from, m.data);
    return true;
  };
  room.run = () => { let n = 0; while (room.step() && n++ < 2000); assert(n < 2000, 'the messages settle down'); };
  return room;
}

function table(opts, guests) {
  const room = relay(), kept = {}, last = {}, make = name => net => new Party({ id: 'durak', rules, net, name, grace: 0, options: () => opts, bots: ['Vera', 'Misha', 'Olya'], first: o => o.teams ? [2, 1, 3] : [1, 2, 3],
    saved: kept[name] ? JSON.parse(kept[name]) : null, keep: t => { kept[name] = JSON.stringify(t); }, show: f => { last[name] = f[f.length - 1].v; } });
  const names = { h: 'Ana', a: 'Bo', b: 'Cy', c: 'Di' }, sit = id => room.join(id, make(names[id]));
  sit('h'); room.run();
  for (const id of ['a', 'b', 'c'].slice(0, guests)) { sit(id); room.run(); }
  room.run();
  return { room, kept, last, names, sit, make, at: id => room.on.get(id) && room.on.get(id).table, get host() { return this.at('h'); } };
}
const agree = (g, msg) => {
  const { t } = g.host;
  for (const [id, { table: p }] of g.room.on) if (p.me !== null && p.playing) {
    assert(same(p.view, rules.view(t.s, p.me)) && same(g.last[g.names[id]], p.view), `${msg}: ${id} sees the right table`);
    assert(p.view.hands.every((h, i) => i === p.me || rules.over(t.s) || h.every(c => c === null)), 'no hidden card is told');
    assert(same(p.everyone, g.host.everyone) && same(p.tally, t.tally), `${msg}: everyone agrees who is there`);
  }
};

const kinds = [{ players: 2 }, { players: 2, transfer: true }, { players: 3 }, { players: 3, transfer: true }, { players: 4 }, { players: 4, teams: true }].map(o => ({ swap: true, ...o }));
let games = 0, drops = 0, moves = 0;
const until = Date.now() + 12000;
for (let k = 0; Date.now() < until; k++) {
  const opts = kinds[k % kinds.length], n = opts.players, guests = n === 2 ? 1 : 1 + Math.floor(Math.random() * (n - 1)), g = table(opts, guests), { room } = g;
  if (n > 2) {
    assert(!g.host.playing && !g.at('a').playing && g.at('a').everyone.length === n, 'more than two wait for the host');
    if (opts.teams) { assert(g.at('a').me === 2, 'the first friend is your partner'); g.host.shift(); room.run(); assert(g.at('a').me === 3, 'and partners can be changed'); }
    g.at('a').start(); room.run(); assert(!g.host.playing, 'a guest cannot start it');
    g.host.start(); room.run();
  }
  assert(g.host.playing && g.at('a').playing, 'the game begins');
  const seatOf = id => id === 'h' ? 0 : g.host.t.seats.findIndex(p => p.cid === id), ids = ['h', 'a', 'b', 'c'].slice(0, guests + 1);
  for (let round = 0; round < 2; round++) {
    let turns = 0;
    while (!rules.over(g.host.t.s) && turns++ < 4000) {
      const { s } = g.host.t, seat = rules.waiting(s)[0], id = ids.find(i => seatOf(i) === seat);
      if (s.six !== null && rules.canSwap(s, s.six) && Math.random() < .5) { const who = ids.find(i => seatOf(i) === s.six); if (g.host.minds(s.six)) g.host.answer({ type: 'swap' }, s.six); else if (g.at(who)) g.at(who).act({ type: 'swap' }); } // while someone else may be moving
      if (g.host.minds(seat)) g.host.answer(coach.choose(rules.view(g.host.t.s, seat), false), seat);
      else if (g.at(id) && g.at(id).playing) g.at(id).act(coach.choose(g.at(id).view, false));
      if (Math.random() < .5) room.step(); else room.run();
      if (Math.random() < .02) {
        drops++;
        const who = pick(ids);
        if (g.at(who)) room.drop(who);
        if (who === 'h' || n === 2 || Math.random() < .5) { room.run(); if (!g.at(who)) g.sit(who); }
      }
      if (Math.random() < .05) for (const i of ids) if (!g.at(i)) g.sit(i);
      moves++;
      if (g.host && !room.queue.length) agree(g, 'in play');
    }
    assert(rules.over(g.host.t.s), 'the game ends');
    for (const i of ids) if (!g.at(i)) g.sit(i);
    room.run();
    agree(g, 'at the end');
    const { t } = g.host, games0 = t.g;
    assert(t.tally.reduce((a, b) => a + b, 0) <= (round + 1) * (opts.teams ? 2 : 1) && rules.tally(t.s).every(i => t.tally[i] > 0), 'the game is counted once');
    // everyone at once, sometimes with one person dropping out instead of answering
    const gone = n > 2 && guests > 1 && Math.random() < .4 ? 'b' : null;
    for (const i of ids) if (i !== gone) g.at(i).act({ type: 'again' });
    if (gone) { room.run(); assert(rules.over(g.host.t.s) && g.at('a').votes.no.includes('Cy') && g.at('a').votes.mine, 'it waits for everyone who is here'); room.drop(gone); }
    room.run();
    assert(!rules.over(g.host.t.s) && g.host.t.g === games0 + 1 && g.host.t.again.every(x => !x), 'the next game starts, once');
    if (gone) { g.sit(gone); room.run(); }
    agree(g, 'after play again');
    games++;
  }

  // strangers, forged moves and forged tables
  const { t } = g.host, act = (from, data) => room.on.get('h').h.onMessage(from, { type: 'duel', game: 'durak', ...data }), before = () => JSON.stringify(t.s), was = before();
  const turn = rules.waiting(t.s)[0], move = rules.moves(t.s)[0];
  act('z', { do: 'act', m: t.m, g: t.g, action: move });
  for (const i of ids.slice(1)) if (seatOf(i) !== turn) act(i, { do: 'act', m: t.m, g: t.g, action: move });
  const mover = ids.slice(1).find(i => seatOf(i) === turn);
  if (mover) for (const bad of [{ m: t.m - 1, g: t.g, action: move }, { m: t.m, g: t.g, action: 'x' }, { m: t.m, g: t.g }, { m: t.m, g: t.g, action: { type: 'attack', cards: [99] } }]) act(mover, { do: 'act', ...bad });
  assert(before() === was, 'nobody can play for someone else, or make up a move');
  room.run();
  const a = g.at('a'), seen = () => JSON.stringify([a.view, a.everyone, a.tally]), saw = seen(), say = (from, d) => room.on.get('a').h.onMessage(from, { type: 'duel', game: 'durak', ...d });
  const good = { do: 'table', seat: a.me, n: 1e6, m: 1, g: 1, first: true, frames: [{ e: null, v: rules.view(rules.start(Math.random, 0, opts), a.me) }] }, folk = { do: 'people', people: a.everyone, seat: a.me, tally: Array(n).fill(5), again: Array(n).fill(false) };
  say('z', good); say('z', folk);
  for (const x of [{ seat: 0 }, { n: 'x' }, { frames: [] }, { frames: [{ e: null, v: { me: a.me, phase: '<img>' } }] }, { frames: [{ e: null, v: rules.view(rules.start(Math.random, 0, { players: n === 2 ? 3 : 2 }), 1) }] }]) say('h', { ...good, ...x });
  for (const x of [{ people: 'x' }, { people: a.everyone.map(p => ({ ...p, is: '<b>' })) }, { seat: n }, { seat: 0 }, { tally: ['<img>'] }, { again: [1] }]) say('h', { ...folk, ...x });
  assert(seen() === saw, 'forged and badly shaped messages are ignored');

  // someone new
  g.names.z = 'Zoe';
  const z = room.join('z', g.make('Bo')); room.run();
  if (n === 2 || guests === n - 1) {
    assert(z.full && !z.playing && !g.host.knock, 'no place is free');
    room.drop('a'); room.run(); room.drop('z'); room.join('z', g.make('Bo')); room.run();
  }
  assert(g.host.knock && g.at('z').waiting && !g.at('z').playing, 'the host is asked first');
  if (k % 2) { g.host.letIn(false); room.run(); assert(g.at('z').full && !g.host.knock, 'the host can say no'); }
  else { g.host.letIn(true); room.run(); assert(g.at('z').playing && new Set(g.host.everyone.map(p => p.name)).size === n, 'or yes, and names stay apart'); }
  // the host closes the table; a guest who leaves hands over at once
  if (n > 2 && guests > 1) { g.at('b').leave(); room.run(); assert(g.host.everyone[seatOf('b')].is === 'left' && g.host.minds(seatOf('b')), 'the computer plays for someone who left'); }
  g.host.leave(); room.run();
  assert(g.at('z').left || g.at('z').full, 'everyone is told that the table is closed');
}
{ // before the game: a full table, someone who goes away again, the same name, the computer's names
  const g = table({ players: 3, swap: true }, 2); g.names.z = 'x';
  const z = g.room.join('z', g.make('Eve')); g.room.run(); assert(z.full, 'no more than the seats there are');
  g.room.drop('a'); g.room.run(); assert(!z.full && g.host.everyone[1].name === 'Eve', 'somebody told the table is full gets the place that comes free');
  g.room.drop('z'); g.room.run(); assert(g.host.everyone[1].is === 'computer', 'an empty seat goes back to the computer');
  const w = g.room.join('w', g.make('Vera')); g.room.run(); assert(w.everyone[1].name === 'Vera' && new Set(w.everyone.map(p => p.name)).size === 3, 'names stay apart');
}
{ // a short dropout does not hand your cards over
  const g = table({ players: 3, swap: true }, 1); g.host.grace = 1e4; g.host.start(); g.room.run(); g.room.drop('a'); g.room.run();
  assert(g.host.everyone[1].is === 'away' && !g.host.minds(1) && g.host.minds(2), 'the computer waits a little before playing for you');
  g.sit('a'); g.room.run(); assert(g.host.everyone[1].is === 'here' && !g.host.minds(1), 'and you are back');
}
{ // someone asks for a place, and things change before the host answers
  const g = table({ players: 4, swap: true }, 3), { room } = g; g.host.start(); room.run();
  const ask = (id, name) => { g.names[id] = name; const p = room.join(id, g.make(name)); room.run(); return p; };
  room.drop('a'); room.run(); const z = ask('z', 'Zoe'), first = g.host.offer;
  g.sit('a'); room.run(); assert(!g.host.knock && !g.host.offer && z.full, 'the player is back, so nobody is asked');
  g.host.letIn(true, first); room.run(); assert(!z.playing && g.at('a').playing && g.host.everyone[1].name === 'Bo', 'and a late yes gives nothing away');
  room.drop('z'); room.drop('a'); room.run(); const y = ask('y', 'Yan'), w = ask('w', 'Wim'), shown = g.host.offer;
  room.drop('y'); room.run(); g.host.letIn(true, shown); room.run(); assert(!w.playing && g.host.knock && g.host.knock.name === 'Wim', 'a yes is only for the person who was shown');
  room.drop('b'); room.run(); const other = g.host.offer; g.sit('a'); room.run();
  g.host.letIn(true, other); room.run(); assert(!w.playing && g.host.offer.seat === 2, 'and only for the seat that was shown');
  g.host.letIn(true, g.host.offer); room.run(); assert(w.playing && w.me === 2 && !g.host.knock, 'then it works'); agree(g, 'after letting someone in');
}
console.log(`${games} games, ${moves} moves, ${drops} dropouts`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
