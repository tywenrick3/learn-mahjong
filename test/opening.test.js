// How a game of mahjong begins: straight at the table alone, greeted once, and with friends everyone sees the seats from their own
const fs = require('fs');
let failures = 0;
globalThis.table = { on: v => v.rules === 'riichi' }; // full riichi greets nobody
const assert = (ok, what) => { if (ok) console.log('ok  ', what); else { failures++; console.log('FAIL', what); } };
const read = f => fs.readFileSync(f, 'utf8');

const net = { id: 'a', host: 'a', called: (id, n) => n, friends: () => '' };
const mp = new Function('net', 'esc', 'tileBackHTML', 'WINDS', 'localStorage', `${read('js/lobby.js')}; return mp;`)(net, s => s, () => '', ['E', 'S', 'W', 'N'].map(key => ({ key, symbol: key })), {});
const places = () => [...mp.around('').matchAll(/<li class="lb-(\w+)( lb-empty)?".*?<strong>(.*?)<\/strong>/g)].map(m => `${m[1]}:${m[2] ? 'empty' : m[3]}`).sort().join();
mp.seats = [{ name: 'Ty', cid: 'a' }, { name: 'Ana', cid: 'b' }, { name: 'Kenji', cid: null }, { name: 'Hana', cid: null }];
assert(places() === 'left:empty,right:Ana,top:empty,you:You', 'whoever opened the table has the next player on the right');
net.id = 'b';
assert(places() === 'left:Ty,right:empty,top:empty,you:You', 'a guest has them on the left');
assert(/Kenji will play/.test(mp.around('')), 'an empty seat says who plays it');
mp.seats = [];
assert(!/<ul/.test(mp.around('card')), 'no seats are shown before they are known');

const kept = {}, store = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
const body = read('js/ui.js').match(/\n  greet\(engine\) \{[\s\S]*?\n  \},/)[0];
const ui = new Function('localStorage', `return {${body} seat: 0, on: 'comments', help() { return this.on; } };`)(store);
const at = (roundNum, discards) => ({ roundNum, players: [{ discards }] });
assert(ui.greet(at(1, [])), 'a new player is told what the game is about');
ui.on = 'off';
assert(!ui.greet(at(1, [])) && !kept['ts-mahjong-met'], 'not with the coach off');
ui.on = 'comments';
assert(!ui.greet(at(1, ['m1'])) && !ui.greet(at(1, [])), 'and never again after the first discard');

// For the owner's page, a game is counted once
{
  const told = [], say = k => (...a) => told.push([k, ...a.filter(x => x !== undefined)].join(' '));
  const table = new Function('net', 'counting', `${read('js/lobby.js')}; return mp;`)(net, { begun: say('begun'), ended: say('ended'), fresh: say('fresh') });
  const seat = (discards = [], melds = []) => ({ discards, melds }), game = (players, more = {}) => ({ roundNum: 1, players, ...more }), rest = [seat(), seat(), seat()];
  table.count(game([seat(), ...rest]), 'solo'); table.count(game([seat(['m1']), ...rest]), 'solo'); table.count(game([seat(), seat([], [{}]), seat(), seat()]), 'solo'); table.count(game([seat(), ...rest], { roundNum: 2 }), 'solo'); table.count(game(rest, { gameOver: true }), 'solo');
  assert(told.join() === 'fresh solo,begun solo,begun solo,ended solo'.replace('fresh solo', 'fresh'), 'a game is not new again when your first discard is called');
}

// What a friend's browser sends is written into the page, so a table that is not checked is refused
const full = new Function('net', 'esc', 'ui', `${['js/tiles.js', 'js/hand.js', 'js/game.js', 'js/lobby.js'].map(read).join('\n')}; return { mp, MahjongEngine, tileHTML };`)(net, x => x, { seat: 0 });
const sent = () => JSON.parse(JSON.stringify(new full.MahjongEngine({ seats: [0, 1, 2, 3].map(i => ({ name: `P${i}`, human: true })) }).view(0)));
const bad = '"><img src=x onerror=alert(1)>';
assert(full.mp.validView(sent()), 'a real shared table is shown');
assert(!full.mp.validView({ ...sent(), rules: 'riichi', dora: [bad], dealer: bad }), 'one that claims to be full riichi is not');
{ const v = sent(); v.players[1].discards = [bad]; assert(!full.mp.validView(v), 'nor one with a tile that does not exist'); }
assert(full.tileHTML(bad) === '' && /data-tile="m1"/.test(full.tileHTML('m1')), 'and only real tiles are ever drawn');
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
