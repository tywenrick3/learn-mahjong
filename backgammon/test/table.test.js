// Two people at a table, with messages lost, connections dropped and pages
// reloaded. Run from the project folder:  node backgammon/test/table.test.js
const { Table } = require('../js/table.js');
const { BackgammonGame } = require('../js/game.js');
let failures = 0;
const GAMES = Number(process.argv[2]) || 60;
const assert = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'ok:' : 'FAILED:', msg); };
function seeded(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const settle = async () => { for (let i = 0; i < 25; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); };

// A stand-in for the relay in server.py and js/net.js
class Relay {
  constructor() { this.nets = new Map(); this.host = null; }
  roster() { for (const n of this.nets.values()) { n.peers = [...this.nets.keys()]; n.host = this.host; } for (const n of [...this.nets.values()]) n.h.onRoster(); }
  net(id) {
    const relay = this;
    return { id, peers: [], host: null, h: null, box: [],
      isHost() { return this.host === this.id; },
      up() { if (relay.nets.has(id)) return; if (!relay.nets.size) relay.host = relay.kept || id; relay.nets.set(id, this); this.h.onOpen(); relay.roster(); for (const m of this.box.splice(0)) this.pass(m); },
      down() { relay.nets.delete(id); this.h.onDown(); relay.roster(); },
      send(to, data) { const m = { to, data: JSON.parse(JSON.stringify(data)) }; if (relay.nets.has(id)) this.pass(m); else this.box.push(m); },
      pass({ to, data }) { for (const [pid, n] of relay.nets) if (pid !== id && (to === null || to === pid)) n.h.onMessage(id, data); } };
  }
}
function person(relay, id, name, random, saved = null, cubed = false, match = 0) {
  const p = { id, name, random, jumps: 0, shown: [], saved, net: relay.net(id) };
  p.sit = () => {
    p.table = new Table({ net: p.net, name, random, cubed, match, saved: p.saved, keep: t => { p.saved = JSON.parse(JSON.stringify(t)); },
      view: { jump: () => p.jumps++, refresh() {}, show: async (act, mine) => { p.shown.push([act.what, mine]); } } });
    p.net.h = p.table.handlers();
    p.net.up();
  };
  p.reload = () => { p.table.stop(); if (relay.nets.has(id)) p.net.down(); p.net.box = []; p.sit(); };
  return p;
}
// One thing the player on turn could do
function step(p, random) {
  const t = p.table, g = t.t && t.t.game;
  if (!t.playing || t.asking || g.phase === 'over') return false;
  if (t.t.opening) { t.roll({ x: 900, y: -100 }); return true; }
  if (g.phase === 'offer') return g.turn !== t.me && t.act(random() < .8 ? 'take' : 'drop');
  if (g.turn !== t.me) return false;
  if (g.canDouble() && random() < .15) return t.act('double');
  if (g.phase === 'roll') { t.roll(null); return true; }
  if (g.steps.length && random() < .08) return t.act('undo');
  const o = g.options();
  if (!o.length) return t.act('finish');
  const s = o[Math.floor(random() * o.length)];
  return t.act('play', { from: s.from, to: s.to });
}
const equal = (a, b) => JSON.stringify(a.table.pack()) === JSON.stringify(b.table.pack());

(async () => {
  // --- packing ---
  { const r = seeded(3), g = new BackgammonGame({ random: r });
    while (g.phase !== 'over') { if (g.phase === 'roll') g.roll(); while (!g.canFinish()) { const o = g.options(), s = o[Math.floor(r() * o.length)]; g.play(s.from, s.to); } g.finish(); }
    const packed = JSON.parse(JSON.stringify(g.pack())), t0 = Date.now(), back = BackgammonGame.unpack(packed);
    assert(back && JSON.stringify(back.toJSON()) === JSON.stringify(g.toJSON()), `a ${g.record.length}-turn game packs into ${JSON.stringify(packed).length} bytes and comes back the same (${Date.now() - t0} ms)`);
    packed.turns[4][2] = 26; assert(BackgammonGame.unpack(packed) === null, 'an illegal step is refused');
    assert(BackgammonGame.unpack({ opening: [6, 1], turns: [], now: [5, 5] }) === null, 'the first turn must use the opening dice'); }

  // --- sitting down ---
  { // the friend's page can be the first to load, when both come from another game: the table still belongs to the one who asked
    const relay = new Relay(), a = person(relay, 'A', 'Ann', seeded(5), null, false, 3), b = person(relay, 'B', 'Ben', seeded(6));
    relay.kept = 'A'; b.sit(); await settle(); assert(!b.table.playing && !b.table.t, 'the friend who came first opens no table');
    a.sit(); await settle();
    assert(a.table.playing && b.table.playing && equal(a, b) && b.table.t.match === 3 && a.table.me === 0, 'and is seated as soon as the other comes');
    a.table.stop(); b.table.stop(); }
  { const r = seeded(1), relay = new Relay(), a = person(relay, 'A', 'Ann', r), b = person(relay, 'B', '<b>Ben', r), c = person(relay, 'C', 'Cy', r);
    a.sit(); await settle(); assert(!a.table.playing, 'one person waits');
    b.sit(); await settle(); assert(a.table.playing && b.table.playing && equal(a, b) && a.table.me === 0 && b.table.me === 1, 'a second person starts the game');
    assert(a.table.t.seats[1].name === 'bBen', 'names are cleaned');
    c.sit(); await settle(); assert(c.table.full && !c.table.playing, 'a third person is told the table is full');
    b.table.roll({ x: 1000, y: 5 }); await settle();
    assert(a.shown.join() === 'open,false' && b.shown.join() === 'open,true' && equal(a, b), 'the opening throw is seen by both');
    const turn = a.table.t.game.turn, off = [a, b][1 - turn];
    off.net.send(null, { type: 'bg', do: 'act', what: 'finish', n: off.table.t.n, id: off.table.t.id });
    const s = [a, b][turn].table.t.game.options()[0];
    off.net.send(null, { type: 'bg', do: 'act', what: 'play', from: s.from, to: s.to, n: off.table.t.n, id: off.table.t.id });
    c.net.send(null, { type: 'bg', do: 'act', what: 'play', from: s.from, to: s.to, n: off.table.t.n, id: off.table.t.id });
    await settle(); assert(!a.table.t.game.steps.length && !b.table.t.game.steps.length, 'nobody can move out of turn, or from outside');
    const on = [a, b][turn]; on.net.send(null, { type: 'bg', do: 'act', what: 'play', from: 3, to: 1, n: on.table.t.n, id: on.table.t.id }); await settle();
    assert(!off.table.t.game.steps.length && equal(a, b), 'an illegal move is refused');
    b.net.down(); await settle(); c.net.down(); c.sit(); await settle();
    assert(!c.table.playing && c.table.knocking && a.table.knock.name === 'Cy' && a.table.t.seats[1].cid === 'B', 'a newcomer has to ask for the place of someone who dropped out');
    a.table.answer(false); await settle(); assert(c.table.full && !c.table.playing, 'and can be turned away');
    c.net.down(); c.sit(); await settle(); b.net.up(); await settle();
    assert(b.table.playing && b.table.me === 1 && !a.table.knock && c.table.full && equal(a, b), 'the player who dropped out gets their place back');
    b.net.down(); c.net.down(); c.sit(); await settle(); a.table.answer(true); await settle();
    assert(c.table.playing && c.table.me === 1 && equal(a, c), 'if you say yes, the game goes on with the newcomer'); }

  // --- a rematch needs both of us, and starts from an untouched board ---
  { const r = seeded(12), relay = new Relay(), a = person(relay, 'A', 'Ann', r), b = person(relay, 'B', 'Ben', r);
    a.sit(); b.sit(); await settle();
    for (let i = 0; i < 6000 && a.table.t.game.phase !== 'over'; i++) { for (const p of [a, b]) step(p, r); await settle(); }
    const over = a.table.t.id, send = async change => {
      const t = JSON.parse(JSON.stringify(b.table.pack()));
      Object.assign(t, { id: 77, n: 0, opening: true, again: [false, false], game: new BackgammonGame({ random: seeded(3) }).pack() }); change(t);
      b.net.send(null, { type: 'bg', do: 'hello', name: 'Ben', table: t }); b.net.send(null, { type: 'bg', do: 'table', table: t }); await settle();
    };
    // Ben's browser passes for the keeper, as it would after Ann had been away
    a.table.keeper = () => 'B';
    await send(() => {});
    const unasked = a.table.t.id === over;
    a.table.t.again[0] = true;
    await send(t => { const g = BackgammonGame.unpack(t.game); while (g.options().length) { const o = g.options()[0]; g.play(o.from, o.to); } t.game = g.pack(); });
    const started = a.table.t.id === over;
    await send(t => { t.seats.reverse(); });
    const swapped = a.table.t.id === over;
    await send(() => {});
    assert(unasked && started && swapped && a.table.t.id === 77, 'a rematch is refused unless we asked, on an untouched board, from the same side'); }

  // --- "Play again" pressed by both at once, or the new game missed while away ---
  { const stuck = [];
    for (const how of ['both at once', 'the other way round', 'away for the deal', 'away for the opening throw', 'away for a whole turn', 'reloaded after a whole turn']) for (const [cubed, match] of [[false, 0], [true, 0], [true, 3]]) for (const seed of [31, 32, 33, 34, 35, 36]) {
      const r = seeded(seed), relay = new Relay(), a = person(relay, 'A', 'Ann', r, null, cubed, match), b = person(relay, 'B', 'Ben', r);
      a.sit(); b.sit(); await settle();
      for (let i = 0; i < 6000 && a.table.t.game.phase !== 'over'; i++) { for (const p of [a, b]) step(p, r); await settle(); }
      const last = a.table.t.id, total = a.table.t.score.join(), next = JSON.stringify(match ? a.table.nextMatch() : null);
      if (how === 'both at once') { a.table.again(); b.table.again(); await settle(); }
      else if (how === 'the other way round') { b.table.again(); a.table.again(); await settle(); }
      else {
        b.table.again(); b.net.down(); a.table.again(); await settle();
        if (how !== 'away for the deal') { a.table.roll(null); await settle(); }
        if (how.includes('whole turn')) for (let i = 0; i < 9 && a.table.t.game.turn === 0 && !a.table.t.game.record.length; i++) { step(a, r); await settle(); }
        if (how.startsWith('reloaded')) b.reload(); else { b.net.box = []; b.net.up(); }
        await settle();
      }
      if (a.table.t.id === last || !equal(a, b) || a.table.t.score.join() !== total || JSON.stringify(a.table.t.game.match) !== next) stuck.push(`${how}${cubed ? ' with the cube' : ''} ${seed}`);
      a.table.stop(); b.table.stop();
    }
    assert(!stuck.length, `a rematch starts for both, whoever presses first or drops out ${stuck.length ? `(${stuck.length} stuck: ${stuck.filter((x, i) => i % 6 === 0).join(', ')})` : ''}`); }

  // --- a whole match, and a friend who says the score is something else ---
  { let wrong = 0, games = 0, lied = 0;
    for (const seed of [41, 42, 43]) {
      const r = seeded(seed), relay = new Relay(), a = person(relay, 'A', 'Ann', r, null, true, 5), b = person(relay, 'B', 'Ben', r);
      a.sit(); b.sit(); await settle();
      for (let more = true; more;) {
        for (let i = 0; i < 6000 && a.table.t.game.phase !== 'over'; i++) { for (const p of [a, b]) step(p, r); await settle(); }
        games++;
        const g = a.table.t.game, kept = JSON.stringify(a.table.pack()), t = JSON.parse(kept);
        if (!equal(a, b) || a.table.t.score.reduce((x, y) => x + y) !== Number(g.matchWon())) wrong++;
        t.n++; t.game.match.score = t.game.match.score.map(n => (n + 1) % 4); t.game.match.crawford = false;
        b.net.send(null, { type: 'bg', do: 'table', table: t }); await settle();
        if (JSON.stringify(a.table.pack()) !== kept) lied++;
        more = !g.matchWon();
        const last = g.tally();
        a.table.again(); b.table.again(); await settle();
        if (a.table.t.game.match.score.join() !== (more ? last : [0, 0]).join() || !equal(a, b)) wrong++;
      }
      a.table.stop(); b.table.stop();
    }
    assert(!wrong && !lied, `three matches of ${games} games add up on both sides, and a false score is refused (${wrong} wrong, ${lied} let in)`); }

  // --- nor can the other side press it for us, or play our turn in it ---
  { const r = seeded(12), relay = new Relay(), a = person(relay, 'A', 'Ann', r), b = person(relay, 'B', 'Ben', r);
    a.sit(); b.sit(); await settle();
    for (let i = 0; i < 6000 && a.table.t.game.phase !== 'over'; i++) { for (const p of [a, b]) step(p, r); await settle(); }
    a.table.keeper = () => 'B';
    const over = a.table.t.id, t = JSON.parse(JSON.stringify(b.table.pack())); t.n = a.table.t.n + 1; t.again = [true, true];
    b.net.send(null, { type: 'bg', do: 'table', table: t }); await settle();
    const pressed = a.table.t.again[0]; a.table.t.again[0] = true;
    const refused = [];
    for (let seed = 1; seed < 40; seed++) { // new games in which something of ours has been played already
      const g = new BackgammonGame({ random: seeded(seed) }), q = seeded(seed);
      const go = () => { if (g.phase === 'roll') g.roll(); while (!g.canFinish()) { const o = g.options(); g.play(o[0].from, o[0].to); } };
      go(); if (g.turn === 1) { g.finish(); go(); } if (!g.steps.length) continue; if (q() < .5) g.finish();
      b.net.send(null, { type: 'bg', do: 'table', table: { ...t, id: 77 + seed, n: 5, opening: false, again: [false, false], game: g.pack() } }); await settle();
      refused.push(a.table.t.id === over);
    }
    assert(!pressed && refused.length > 20 && refused.every(Boolean), `nobody can press it for us, or play our turn in the new game (${refused.length} tries)`); }

  // --- told "full" because the dropout had not been noticed yet: asks again when it is ---
  { const r = seeded(4), relay = new Relay(), a = person(relay, 'A', 'Ann', r), b = person(relay, 'B', 'Ben', r), c = person(relay, 'C', 'Cy', r);
    a.sit(); b.sit(); await settle(); c.sit(); await settle();
    const full = c.table.full; b.net.down(); await settle();
    assert(full && c.table.knocking && !c.table.full && a.table.knock, 'someone told the table is full asks again when a player leaves'); }

  // --- away while the place was given to somebody else ---
  { const r = seeded(7), relay = new Relay(), a = person(relay, 'A', 'Ann', r), b = person(relay, 'B', 'Ben', r), c = person(relay, 'C', 'Cy', r);
    a.sit(); b.sit(); await settle(); b.table.roll({ x: 1000, y: 5 }); await settle();
    b.net.down(); c.sit(); await settle(); a.table.answer(true); await settle();
    const taken = c.table.playing; b.reload(); await settle();
    assert(taken && b.table.full && !b.table.playing && !b.saved, 'someone whose place was given away is told so, and has no dead game left');
    assert(a.table.playing && c.table.playing && equal(a, c), 'and the other two play on');
    c.table.hear('B', { type: 'bg', do: 'full' }); await settle();
    assert(c.table.playing, 'nobody without a place can put a player out');
    const kept = JSON.stringify(c.table.pack());
    await c.table.hear('A', { type: 'bg', do: 'full' }); await settle();
    c.net.down(); c.net.up(); await settle(); await c.table.hear('A', { type: 'bg', do: 'full' }); await settle();
    assert(c.table.playing && !c.table.full && JSON.stringify(c.table.pack()) === kept, 'nor can the other player, in the middle of a game or once they have answered'); }

  // --- a table that rewrites the game is refused ---
  { const r = seeded(9), relay = new Relay(), a = person(relay, 'A', 'Ann', r), b = person(relay, 'B', 'Ben', r);
    a.sit(); b.sit(); await settle();
    for (let i = 0; i < 90; i++) { for (const p of [a, b]) step(p, r); await settle(); }
    const before = JSON.stringify(a.table.pack()), real = () => JSON.parse(JSON.stringify(b.table.pack()));
    const other = new BackgammonGame({ random: seeded(5) });
    const forged = {
      'another game under the same number': t => { t.game = other.pack(); },
      'fewer turns than were played': t => { t.game.turns.pop(); t.game.now = null; },
      'a new game in the middle of this one': t => { t.id = 5; t.n = 0; t.game = other.pack(); t.opening = true; },
      'the two of us on each other’s side': t => { t.seats.reverse(); },
      'a huge count': t => { t.n = Number.MAX_SAFE_INTEGER; },
    };
    for (const [name, change] of Object.entries(forged)) for (const how of ['table', 'hello']) {
      const t = real(); t.n += 5; change(t);
      b.net.send(null, { type: 'bg', do: how, name: 'Ben', table: t }); await settle();
      if (JSON.stringify(a.table.pack()) !== before) { failures++; console.log('FAILED: accepted', name, how); }
    }
    const t = real(); t.n += 1; t.score = [0, 99];
    b.net.send(null, { type: 'bg', do: 'table', table: t }); await settle();
    assert(JSON.stringify(a.table.t.score) === '[0,0]', 'a forged score is ignored, and rewritten games are refused'); }

  // --- doubling: each side only answers for itself ---
  { const forge = async (name, cubed, until, tries) => { // tries: name -> change to Ben's copy of the table; all must be refused by Ann
      const r = seeded(21), relay = new Relay(), a = person(relay, 'A', 'Ann', r, null, cubed), b = person(relay, 'B', 'Ben', r);
      a.sit(); b.sit(); await settle();
      const there = () => !a.table.t.opening && a.table.t.game.record.length > 3 && until(a.table.t.game);
      for (let i = 0; i < 400 && !there(); i++) for (const p of [a, b]) if (!there()) { const g = a.table.t.game; if (g.phase === 'offer') [a, b][1 - g.turn].table.act('take'); else step(p, g.canDouble() && g.turn === a.table.me ? () => .5 : r); await settle(); }
      if (!there()) { assert(false, `${name}: the situation came up`); return null; }
      const kept = JSON.stringify(a.table.pack()), let_in = [];
      a.table.keeper = () => 'B';
      for (const [what, change] of Object.entries(tries(a.table.t.game))) for (const how of ['table', 'hello']) {
        const t = JSON.parse(kept); t.n++; if (!t.game.now) t.game.now = null; change(t);
        b.net.send(null, { type: 'bg', do: how, name: 'Ben', table: t }); await settle();
        if (JSON.stringify(a.table.pack()) !== kept) { let_in.push(`${what} (${how})`); a.table.t = Table.read(JSON.parse(kept), r); }
      }
      assert(!let_in.length, `${name}: forged tables are refused ${let_in.join(', ')}`);
      return { a, b, r, kept };
    };
    const at = g => g.record.length, bens = g => g.phase === 'roll' && g.turn === 1, last = t => t.game.doubles[t.game.doubles.length - 1];
    await forge('a table without the cube', false, bens, g => ({ 'given up for us': t => { t.game.doubles = [[at(g), false]]; }, 'the cube slipped in': t => { t.cubed = true; t.game.doubles = []; }, 'an offer': t => { t.cubed = true; t.game.doubles = [[at(g), null]]; }, 'doubles alone': t => { t.game.doubles = [[at(g), null]]; } }));
    const theirs = await forge('their turn', true, g => bens(g) && g.canDouble(), g => ({ 'given up for us': t => { t.game.doubles.push([at(g), false]); }, 'taken for us': t => { t.game.doubles.push([at(g), true]); }, 'an old double': t => { t.game.doubles.unshift([2, true]); }, 'the cube taken away': t => { t.cubed = false; delete t.game.doubles; } }));
    if (theirs) { // but an offer of their own that we missed comes through, once
      const t = JSON.parse(theirs.kept); t.n++; t.game.doubles.push([t.game.turns.length, null]);
      theirs.b.net.send(null, { type: 'bg', do: 'table', table: t }); await settle();
      const { a, b } = theirs;
      assert(a.table.t.game.phase === 'offer' && a.table.t.game.turn === 1, 'an offer that was missed is caught up');
      const n = a.table.t.n, id = a.table.t.id, now = () => a.table.t.game.phase;
      for (const what of ['take', 'drop', 'double', 'finish']) b.net.send(null, { type: 'bg', do: 'act', what, n, id });
      await settle(); assert(now() === 'offer', 'whoever doubled cannot answer it');
      const s = JSON.parse(JSON.stringify(a.table.pack()));
      for (const taken of [true, false]) { const f = JSON.parse(JSON.stringify(s)); f.n++; last(f)[1] = taken; b.net.send(null, { type: 'bg', do: 'table', table: f }); await settle(); }
      assert(now() === 'offer', 'nor by sending a whole table');
      assert(a.table.act('take') && a.table.t.game.stake === 2 ** a.table.t.game.doubles.length, 'we can');
    }
    const ours = await forge('our turn', true, g => g.phase === 'roll' && g.turn === 0 && g.canDouble(), g => ({ 'an offer we did not make': t => { t.game.doubles.push([at(g), null]); }, 'one we made and they took': t => { t.game.doubles.push([at(g), true]); } }));
    if (ours) {
      const { a, b } = ours; delete a.table.keeper; a.table.t = Table.read(JSON.parse(ours.kept), ours.r); b.table.t = Table.read(JSON.parse(ours.kept), ours.r);
      a.table.act('double'); await settle();
      const stake = a.table.t.game.stake; assert(b.table.t.game.phase === 'offer' && equal(a, b), 'an offer reaches the other side');
      b.net.down(); await settle(); b.table.act('drop'); b.net.box = []; b.net.up(); await settle();
      assert(a.table.t.game.phase === 'over' && equal(a, b) && a.table.t.score.join() === `${stake},0`, 'an answer lost on the way is caught up, and the points are counted once');
    } }

  // --- whole games through trouble ---
  let trouble = 0, done = 0, stuck = 0, differ = 0, turned = 0, passed = 0, uncounted = 0;
  for (let seed = 0; seed < GAMES; seed++) {
    const r = seeded(100 + seed), relay = new Relay(), a = person(relay, 'A', 'Ann', r, null, seed % 2 === 0), b = person(relay, 'B', 'Ben', r), both = [a, b];
    a.sit(); b.sit(); await settle();
    let idle = 0, i = 0;
    for (; i < 6000 && !both.every(p => p.table.t && p.table.t.game.phase === 'over'); i++) {
      const x = r();
      if (x < .02) { const p = both[r() < .5 ? 0 : 1]; trouble++; if (r() < .5) p.reload(); else if (relay.nets.has(p.id)) { p.net.down(); p.back = 1 + Math.floor(r() * 6); } }
      for (const p of both) if (p.back && !--p.back) p.net.up();
      const moved = both.map(p => step(p, r)).some(Boolean);
      await settle();
      idle = moved ? 0 : idle + 1;
      if (idle > 12) for (const p of both) if (p.table.asking) { p.table.unask(); p.table.hello(); } // what the timer does
      if (idle > 60) break;
    }
    for (const p of both) if (!relay.nets.has(p.id)) p.net.up();
    await settle();
    if (both.every(p => p.table.t.game.phase === 'over')) done++; else stuck++;
    if (!equal(a, b)) differ++;
    const end = a.table.t.game, worth = end.cubed ? end.points() : 1;
    if (end.stake > 1) turned++;
    if (end.result && end.result.passed) passed++;
    if (end.cubed !== (seed % 2 === 0) || a.table.t.score[0] + a.table.t.score[1] !== worth) uncounted++;
    if (seed < 4) { // and another
      a.table.again(); await settle(); const waits = a.table.t.game.phase === 'over' && b.table.t.again[0];
      b.table.again(); await settle();
      if (!(waits && a.table.t.opening && equal(a, b) && a.table.t.score[0] + a.table.t.score[1] === worth && a.table.t.game.cubed === end.cubed)) { failures++; console.log('FAILED: rematch', seed); }
    }
    both.forEach(p => p.table.stop());
  }
  assert(done === GAMES && !stuck && !differ, `${GAMES} games finished the same on both sides through ${trouble} dropouts and reloads (${stuck} stuck, ${differ} different)`);
  assert(turned > 5 && passed > 2 && !uncounted, `half of them with the cube: ${turned} were doubled, ${passed} were given up, and every score adds up (${uncounted} wrong)`);
  console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
})();
