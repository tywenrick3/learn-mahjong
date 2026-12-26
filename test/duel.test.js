// A table for two over a line that drops out: both sides must always agree, and
// the guest must never be told anything hidden. Plays every card game we have.
// Run from the project folder:  node test/duel.test.js
const fs = require('fs'), path = require('path');
const { Duel, cleanName } = require('../js/duel.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 12) console.log('FAIL:', msg); } };

// A relay that delivers in order and can lose people
function relay() {
  const room = { host: null, on: new Map(), queue: [] };
  const roster = () => { for (const p of room.on.values()) { p.net.peers = [...room.on.keys()]; p.net.host = room.host; p.h.onRoster(); } };
  room.join = (id, make) => {
    const net = { id, peers: [], host: null, isHost: () => net.host === id, send: (to, data) => { if (room.on.has(id)) room.queue.push({ from: id, to, data: JSON.parse(JSON.stringify(data)) }); } };
    const duel = make(net), h = duel.handlers();
    if (!room.on.size) room.host = id;
    room.on.set(id, { net, h });
    h.onOpen(); roster();
    return duel;
  };
  room.drop = id => { const p = room.on.get(id); room.on.delete(id); room.queue = room.queue.filter(m => m.to !== id); if (p) p.h.onDown(); if (room.on.size) roster(); };
  room.run = () => { let n = 0; while (room.queue.length && n++ < 500) { const m = room.queue.shift(); for (const [id, p] of [...room.on]) if (id !== m.from && (!m.to || m.to === id)) p.h.onMessage(m.from, m.data); } };
  return room;
}

for (const game of ['cribbage', 'hanafuda', 'go', 'chess', 'durak']) {
  const dir = path.join(__dirname, '..', game, 'js');
  if (!fs.existsSync(path.join(dir, 'rules.js'))) continue;
  const rules = require(path.join(dir, 'rules.js')), coach = require(path.join(dir, 'coach.js'));
  let drops = 0, games = 0, moves = 0;
  const until = Date.now() + 12000;
  while (Date.now() < until && games < 60) {
    const room = relay(), kept = {}, last = {}, opts = name => net => new Duel({ id: game, rules, net, name, saved: kept[name] ? JSON.parse(kept[name]) : null, keep: t => { kept[name] = JSON.stringify(t); }, show: f => { last[name] = f[f.length - 1].v; } });
    let host = room.join('h', opts('Ana')), guest = room.join('g', opts('Bo'));
    room.run();
    assert(host.playing && guest.playing && host.them === 'Bo' && guest.them === 'Ana', 'both sit down');
    let turns = 0;
    while (!rules.over(host.t.s) && turns++ < 3000) {
      const seat = rules.waiting(host.t.s)[0], p = seat ? guest : host;
      p.act(coach.choose(p.view, false));
      if (Math.random() < .02) { // a dropout, sometimes with a message still on its way
        if (Math.random() < .5) room.run();
        drops++;
        const who = Math.random() < .5 ? 'g' : 'h';
        room.drop(who);
        room.run();
        if (who === 'g') guest = room.join('g', opts('Bo')); else host = room.join('h', opts('Ana'));
      }
      room.run();
      moves++;
      const truth = rules.view(host.t.s, 1);
      assert(JSON.stringify(guest.view) === JSON.stringify(truth), 'the guest sees exactly their view');
      assert(JSON.stringify(last.Bo) === JSON.stringify(truth) && JSON.stringify(last.Ana) === JSON.stringify(rules.view(host.t.s, 0)), 'both screens are up to date');
    }
    assert(rules.over(host.t.s), 'the game ends');
    const won = rules.winner(host.t.s);
    assert(host.t.wins[0] + host.t.wins[1] === (won === null ? 0 : rules.worth ? rules.worth(host.t.s) : 1), 'the tally counts what the win was worth');
    host.act({ type: 'again' }); room.run();
    assert(rules.over(host.t.s) && guest.again[1], 'one yes is not enough');
    guest.act({ type: 'again' }); room.run();
    assert(!rules.over(host.t.s) && !rules.over(guest.view) && host.t.wins[0] === guest.wins[1], 'a new game starts and the wins agree');

    // strangers
    const third = room.join('x', opts('Cy'));
    room.run();
    assert(third.full && !third.playing, 'a third person is told the table is full');
    const before = JSON.stringify(host.t.s);
    room.on.get('h').h.onMessage('x', { type: 'duel', game, do: 'act', n: host.t.n, action: coach.choose(rules.view(host.t.s, 1), false) });
    assert(JSON.stringify(host.t.s) === before, 'a stranger cannot play');
    const seen = JSON.stringify(guest.view);
    room.on.get('g').h.onMessage('x', { type: 'duel', game, do: 'table', n: 1e6, other: 'x', wins: [0, 0], again: [false, false], first: true, frames: [{ e: null, v: rules.view(rules.start(Math.random), 1) }] });
    assert(JSON.stringify(guest.view) === seen, 'only the host describes the table');
    room.on.get('g').h.onMessage('h', { type: 'duel', game, do: 'table', n: 1e6, other: 'x', wins: [0, 0], again: [false, false], first: true, frames: [{ e: null, v: { me: 1, phase: '<img>' } }] });
    assert(JSON.stringify(guest.view) === seen, 'a badly shaped table is ignored');
    room.drop('g'); room.run();
    assert(!third.full && third.waiting && host.knock && host.knock.name === 'Cy', 'someone told the table is full asks again when a player leaves');
    room.drop('x');
    let fourth = room.join('y', opts('Di')); room.run();
    assert(host.knock && host.knock.name === 'Di' && !fourth.playing, 'the host is asked before a place is given away');
    const shown = host.offer;
    room.join('g', opts('Bo')); room.run();
    assert(!host.knock && fourth.full, 'nobody is asked to give away the place of someone who is back');
    host.letIn(true, shown); room.run();
    assert(host.them === 'Bo' && !fourth.playing, 'and a late yes gives nothing away');
    room.drop('g'); room.run(); room.drop('y');
    const fifth = room.join('v', opts('Eve')); room.run();
    host.letIn(true, shown); room.run();
    assert(host.knock && !fifth.playing, 'a yes is only for the person who was shown');
    room.drop('v'); room.run();
    fourth = room.join('y', opts('Di')); room.run();
    host.letIn(true, host.offer); room.run();
    assert(fourth.playing && host.them === 'Di', 'and can say yes');
    games++;
  }
  console.log(`${game}: ${games} games, ${moves} moves, ${drops} dropouts`);
}
// Both press at the same moment: neither press is lost, and an old one never counts for something new
{
  const load = g => [require(`../${g}/js/rules.js`), require(`../${g}/js/coach.js`)];
  const table = (rules, id) => { const room = relay(), opts = name => net => new Duel({ id, rules, net, name, keep() {}, show() {} }), host = room.join('h', opts('Ana')), guest = room.join('g', opts('Bo')); room.run(); return { room, host, guest }; };
  const both = ({ room, host, guest }, a, b) => { guest.act(b); host.act(a); room.run(); };
  for (let i = 0; i < 40; i++) {
    const [rules, coach] = load('cribbage'), at = table(rules, 'cribbage'), { room, host, guest } = at, say = p => coach.choose(p.view, false);
    let turns = 0, shows = 0;
    while (!rules.over(host.t.s) && turns++ < 2000) {
      const w = rules.waiting(host.t.s), { phase } = host.t.s, step = JSON.stringify([phase, host.t.s.show && host.t.s.show.at]);
      if (w.length === 2) {
        both(at, say(host), say(guest));
        if (phase === 'show') shows++;
        assert(rules.over(host.t.s) || JSON.stringify([host.t.s.phase, host.t.s.show && host.t.s.show.at]) !== step, `cribbage: both pressed at once in ${phase}, and both count`);
      } else { const p = w[0] ? guest : host; p.act(say(p)); room.run(); }
      assert(JSON.stringify(guest.view) === JSON.stringify(rules.view(host.t.s, 1)), 'and both see the same table');
    }
    assert(shows, 'the counting was tried too');
    const g = host.t.g;
    both(at, { type: 'again' }, { type: 'again' });
    assert(host.t.g === g + 1 && guest.round === g + 1, 'both want another game at once: there is one');
  }
  { // twice in a row on the same table: the second is not taken for the next step
    const [rules, coach] = load('cribbage'), { room, host, guest } = table(rules, 'cribbage');
    while (host.t.s.phase !== 'show') { const s = rules.waiting(host.t.s)[0], p = s ? guest : host; p.act(coach.choose(p.view, false)); room.run(); }
    const { at } = host.t.s.show;
    guest.act({ type: 'ready' }); guest.act({ type: 'ready' }); host.act({ type: 'ready' }); room.run();
    assert(host.t.s.phase !== 'show' || (host.t.s.show.at === at + 1 && !host.t.s.ready[1]), 'a double press is one press');
  }
  { // Go: a yes to one count is not a yes to another
    const [rules] = load('go'), at = table(rules, 'go'), { room, host, guest } = at;
    host.act({ type: 'play', p: 40 }); room.run();
    const turn = () => host.t.s.turn ? guest : host;
    if (host.t.s.phase === 'play' && !host.t.n) { guest.act({ type: 'play', p: 40 }); room.run(); }
    turn().act({ type: 'pass' }); room.run(); turn().act({ type: 'pass' }); room.run();
    host.act({ type: 'suggest', dead: [] }); room.run();
    assert(host.t.s.phase === 'count', 'Go: the count');
    guest.act({ type: 'agree' }); assert(host.act({ type: 'mark', p: 40 }), 'a mark'); room.run();
    assert(host.t.s.phase === 'count' && !host.t.s.agreed[1], 'Go: marked while the friend agreed, so they are asked again');
    both(at, { type: 'agree' }, { type: 'agree' });
    assert(rules.over(host.t.s), 'Go: both agree at once');
  }
}
assert(cleanName('<b onx="1">Eve</b>') === 'b onx=1Eve/b' && cleanName(7) === '', 'names are made harmless');
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
