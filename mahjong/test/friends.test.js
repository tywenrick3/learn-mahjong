// Full riichi with friends: what is sent to each seat, and what is believed when it arrives.  node mahjong/test/friends.test.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
let failures = 0, checks = 0;
const assert = (ok, what) => { checks++; if (!ok) { failures++; if (failures < 12) console.log('FAIL:', what); } };
let seed = 11; Math.random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
const net = { id: 'a', host: 'a', friends: () => '', called: (id, n) => n, account: () => null, peers: [] }, ui = { seat: 0, engine: null, seatAt: r => (ui.seat + r) % 4, posOf: i => i, nameOf: (v, i) => v.players[i].name };
const now = []; // timers, run by hand
const G = new Function('net', 'ui', 'esc', 'cleanName', 'setTimeout', 'coach', `${['js/tiles.js', 'js/hand.js', 'js/game.js', 'mahjong/js/think.js', 'mahjong/js/yaku.js', 'mahjong/js/riichi.js', 'mahjong/js/players.js', 'mahjong/js/table.js', 'js/lobby.js'].map(read).join('\n')};
  return { mp, table, RiichiEngine, MahjongEngine, players, plain, cleanRules, yaku };`)(net, ui, s => String(s).replace(/[&<>"']/g, '_'), n => String(n).replace(/[<>&"'`]/g, '').slice(0, 16), (f, ms) => { now.push(f); }, {});
const { mp, table } = G;

const TOP = 'roundNum rounds gameOver dealer scores current phase drawnTile lastDiscard claim roundOver winner ready wallLeft players rules winds red wind next bet repeats sticks dora signs kans winners drawn changes spare afterKan options'.split(' ');
const SEAT = 'name human seatWind hand melds discards thrown passed riichi turned ippatsu missed waits furiten'.split(' ');
const saw = {}, kept = {}; // what came up, and one table of each kind to try to break
function look(engine) {
  const v = engine.view(), kind = v.roundOver ? (v.winners.length > 1 ? 'two winners' : v.winner ? v.winner.type : 'drawn') : v.claim ? 'claim' : v.phase;
  for (let seat = 0; seat < 4; seat++) {
    const mine = mp.viewFor(v, seat), sent = JSON.parse(JSON.stringify(mine));
    ui.seat = seat;
    assert(mp.validView(sent), `${kind}: what seat ${seat} is sent is believed ${mp.validView(sent) ? '' : JSON.stringify(sent)}`);
    assert(Object.keys(sent).every(k => TOP.includes(k)) && sent.players.every(p => Object.keys(p).every(k => SEAT.includes(k))), `${kind}: nothing new is sent without a thought`);
    sent.players.forEach((p, q) => {
      if (q === seat) { assert(p.hand.join() === v.players[q].hand.join() && p.waits.join() === v.players[q].waits.join(), 'your own hand is whole'); return; }
      const open = v.roundOver && (v.winners.some(w => w.idx === q) || (v.drawn && v.drawn.near.includes(q)));
      assert(open || p.hand.every(t => t === null), `${kind}: another hand is hidden`);
      assert(!p.waits.length && !p.furiten && !p.missed, `${kind}: and what they wait for`);
      if (open) saw.shown = 1;
    });
    if (v.current !== seat) assert(sent.drawnTile === null && !sent.options.tsumo && !sent.options.kan.length && !sent.options.riichi.length && !sent.options.barred.length, `${kind}: and what they drew and may do`);
    if (sent.claim) assert(Object.keys(sent.claim).sort().join() === 'answers,from,offers,rob,tile' && [...Object.keys(sent.claim.offers), ...Object.keys(sent.claim.answers)].every(q => Number(q) === seat), 'nobody learns who could take a discard');
    // everything the page writes, for this seat
    const c = sent.claim, offer = c && c.offers[seat] && !(seat in c.answers) ? { tile: c.tile, from: c.from, options: c.offers[seat] } : null, mineNow = sent.phase === 'discard' && sent.current === seat;
    const key = [kind, offer && 'offer', offer && offer.options.chi.length && 'chi', mineNow && 'turn', mineNow && sent.options.riichi.length && 'riichi', mineNow && sent.options.kan.length && 'kan', sent.players.some(p => p.melds.length) && 'melds', sent.spare && 'spare'].filter(Boolean).join(' ');
    saw[key] = (saw[key] || 0) + 1;
    if (!kept[key]) kept[key] = { sent, seat };
    const html = draw(sent, seat);
    assert(!/undefined|NaN|\[object/.test(html), `${key}: whole words`);
  }
}
function draw(v, seat) {
  ui.seat = seat;
  const c = v.claim, offer = c && c.offers[seat] && !(seat in c.answers) ? { tile: c.tile, from: c.from, options: c.offers[seat] } : null, mine = v.phase === 'discard' && v.current === seat && !v.roundOver;
  return table.compass(v) + v.players.map(p => p.melds.map(m => table.meld(v, m)).join('')).join('') + table.prompt(v, offer, mine) + (v.roundOver ? table.result(v) : '') + JSON.stringify(v.players.map(p => p.discards));
}

// --- four people play, and every picture of the table goes to all of them ---
const until = Date.now() + 9000;
let rounds = 0, moves = 0;
while (rounds < 260 && Date.now() < until) {
  const e = new G.RiichiEngine({ winds: 1 + rounds % 2, red: rounds % 3 > 0, seats: ['Ty', 'Ana', 'Bo', 'Cy'].map(name => ({ name, human: true })) });
  if (rounds % 4 === 3) e.wall.splice(0, 40); // shorter rounds end drawn
  for (let n = 0; n < 400 && !e.roundOver; n++) {
    if (n % 3 === rounds % 3) look(e);
    if (e.phase === 'claim') { for (const q of Object.keys(e.claim.offers).map(Number)) if (e.claim && !(q in e.claim.answers)) { if (n % 5 === 0) look(e); const a = mp.cleanAct(JSON.parse(JSON.stringify(G.players.claim(e, q)))); assert(a && e.act(q, a), 'a call from another browser is played'); moves++; } }
    else if (e.phase === 'discard') { const a = mp.cleanAct(JSON.parse(JSON.stringify(G.players.turn(e, e.current)))); assert(a && e.act(e.current, a), 'and so is a turn'); moves++; }
    else if (now.length) now.splice(0).forEach(f => f()); else break;
  }
  look(e); now.length = 0; rounds++;
}
assert(rounds > 60 && ['tsumo', 'ron', 'drawn'].every(k => Object.keys(saw).some(x => x.startsWith(k))) && saw.shown && Object.keys(saw).some(k => / chi/.test(k)) && Object.keys(saw).some(k => / riichi/.test(k)), `enough came up: ${rounds} rounds, ${Object.keys(saw).length} kinds`);
{ // two winners on one tile, and bets left at the end
  const e = new G.RiichiEngine({ winds: 1, seats: [0, 1, 2, 3].map(i => ({ name: `P${i}`, human: true })) }), T = s => s.split(' ');
  e.players[1].hand = T('m2 m3 m4 p3 p4 p5 s4 s5 s6 s8 s8 p6 p7'); e.players[2].hand = T('m3 m4 m5 p2 p3 p4 s2 s3 s4 m8 m8 p6 p7'); e.players[0].hand[0] = 'p8'; e.players[0].hand = G.plain && e.players[0].hand;
  e.players[3].riichi = 1; e.sticks = 1; e.act(0, { type: 'discard', tile: 'p8' });
  for (const q of [1, 2]) e.act(q, 'ron');
  assert(e.winners.length === 2, 'two win on one discard'); look(e);
  e.spare = { n: 2, to: [0, 3] }; look(e);
}

// --- a table that has been tampered with ---
const BAD = '"><img src=x onerror=alert(1)>', odd = [BAD, [BAD], { a: BAD }, -1, 99999999999, null, 1.5];
const leaves = (x, at = []) => x !== null && typeof x === 'object' ? [at, ...Object.keys(x).flatMap(k => leaves(x[k], [...at, k]))] : [at];
let tried = 0; const passed = new Set();
for (const [key, { sent, seat }] of Object.entries(kept)) for (const at of leaves(sent).filter(a => a.length)) for (const x of odd) {
  if (/^players\.\d\.(discards|thrown|passed)\.\d+$/.test(at.join('.')) && Number(at[3]) > 1) continue;
  const v = JSON.parse(JSON.stringify(sent)); let o = v; for (const k of at.slice(0, -1)) o = o[k]; o[at[at.length - 1]] = x;
  tried++; ui.seat = seat;
  if (!mp.validView(v)) continue;
  v.players.forEach(p => { p.name = String(p.name || '').replace(/[<>&"'`]/g, '').slice(0, 16); }); // as js/ui.js does before drawing
  if (JSON.stringify(x).includes('onerror')) passed.add(at.map(k => /^\d+$/.test(k) ? '#' : k).join('.'));
  let html; try { html = draw(v, seat); } catch (err) { assert(false, `${key}: ${at.join('.')} = ${JSON.stringify(x)} is believed, and then breaks the page: ${err.message}`); continue; }
  assert(!/<img/.test(html), `${key}: ${at.join('.')} reaches the page`);
}
// what may still hold anything: names are cleaned first, text is escaped, and the rest is never written
const FINE = /^(players\.#\.(name|human|ippatsu)|winner\.yaku.*|winners?\.#?\.?(base|points|paid.*)|red|kans|afterKan|ready.*|claim\.(offers|answers).*|(winner|winners\.#)\.(yaku|bonus)\.#\.(name|ja|id)|(winner|winners\.#)\.fuList\.#\.#|(winner|winners\.#)\.limit|players\.#\.melds\.#\.(from|added)|players\.#\.hand\.#|drawn|roundResult)$/;
for (const p of passed) assert(FINE.test(p), `${p} can hold anything: is it safe?`);
assert(tried > 5000, `${tried} changes tried`);

// --- moves that make no sense ---
for (const a of [null, 1, 'deal', 'next ', {}, { type: 'chi' }, { type: 'chi', tiles: ['m1'] }, { type: 'chi', tiles: ['m1', BAD] }, { type: 'discard' }, { type: 'discard', tile: BAD }, { type: 'kan', tile: ['m1'] }, { type: 'next', tile: 'm1' }, ['pass']]) assert(mp.cleanAct(a) === null, `not a move: ${JSON.stringify(a)}`);
assert(JSON.stringify(G.cleanRules({ full: 'yes', winds: BAD, red: BAD })) === '{"full":false,"winds":1,"red":true}' && G.cleanRules({ full: true, winds: 2, red: false }).red === false && !G.cleanRules(undefined).full, 'rules are only ever these');
{ // the simple game as before
  const e = new G.MahjongEngine({ seats: [0, 1, 2, 3].map(i => ({ name: `P${i}`, human: true })) }), v = JSON.parse(JSON.stringify(mp.viewFor(e.view(), 2)));
  ui.seat = 2; assert(mp.validView(v) && v.players[0].hand.every(t => t === null) && v.rules === undefined, 'the simple game is still sent and believed');
  for (const rules of ['simple', BAD, 'riichi', 1]) assert(!mp.validView({ ...v, rules }), `not with rules ${rules}`);
}
if (process.argv[2]) console.log([...passed].join('\n'), saw);
console.log(failures ? `${failures} FAILED` : `ALL TESTS PASSED (${rounds} rounds, ${moves} moves, ${tried} changes, ${checks} checks)`);
process.exit(failures ? 1 : 0);
