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
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
