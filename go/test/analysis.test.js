// Looking back at a finished game, with made-up numbers in place of KataGo's.
// Run from the project folder:  node go/test/analysis.test.js
const G = require('../js/rules.js'), C = require('../js/coach.js'), A = require('../js/analysis.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const at = t => G.point(t, 9), flat = Array(81).fill(0), look = (lead, best = 'J1') => ({ lead, own: flat, best: [{ p: at(best), lead, visits: 50 }] });

// Whole games between beginners, with passes and play resumed in the middle, come back exactly
for (let n = 0; n < 40; n++) {
  const s = G.start(null, n % 2);
  let resumed = 0;
  for (let i = 0; s.phase !== 'over' && i < 700; i++) {
    const seat = G.waiting(s)[0];
    if (n % 3 === 0 && s.phase === 'play' && s.moves.length === 11 && !resumed) { G.act(s, seat, { type: 'pass' }); G.act(s, 1 - seat, { type: 'pass' }); G.act(s, seat, { type: 'resume' }); resumed = 1; continue; }
    G.act(s, seat, C.choose(G.view(s, seat)));
  }
  const views = A.replay({ size: 9, black: s.black, moves: s.moves }), last = views && views[views.length - 1];
  assert(views && views.length === s.moves.length + 1, 'every position is there');
  assert(last && last.board.join() === s.board.join() && last.took.join() === s.took.join(), 'the last board is the one that was played');
  assert(views.slice(0, -1).every((v, i) => v.phase === 'play' && v.moves.length === i && v.me === v.turn), 'each is seen by the player to move');
}
assert(A.replay({ size: 9, black: 0, moves: [at('E5'), at('E5')] }) === null && A.replay({}) === null && A.replay(null) === null && A.replay({ size: 9, black: 0, moves: ['x'] }) === null, 'damaged games are refused');

// Black E5, white A1, black B2 (costly), white J1 (KataGo's own choice)
const item = { size: 9, black: 0, me: 0, moves: ['E5', 'A1', 'B2', 'J1'].map(at), result: { why: 'count', winner: 1, by: 9.5 } }, views = A.replay(item);
const looks = [look(0), look(-1), look(3.5), look(-10), look(-9)];
let t = A.turns(views, looks);
assert(t.map(x => x.player).join() === '0,1,0,1', 'the players take turns');
assert(t[0].grade === 'fine' && Math.abs(t[0].cost - 1) < .01, 'a point is a small loss');
assert(t[1].grade === 'mistake' && Math.abs(t[1].cost - 4.5) < .01, 'white loses when black gains');
assert(t[2].grade === 'blunder' && t[2].best === at('J1'), 'a big loss is costly');
assert(t[3].grade === 'best', 'the move KataGo wanted is the best');
const late = A.turns(views, [...looks.slice(0, 4), look(20)])[3];
assert(late.grade === 'missed' && !A.bad(late), 'unless it only saw the trouble afterwards');
assert(A.turns(views, [looks[0], looks[1], undefined, looks[3], looks[4]]).length === 1, 'it stops at a gap');
let s = A.summary(t, 0);
assert(s.worst.join() === '2' && s.mine.slips === 1 && s.mine.costly === 1 && s.theirs.slips === 1 && s.theirs.points === 5, 'the summary counts each side');
assert(A.summary([], 0).worst.length === 0, 'an unread game has no summary yet');

const run = (...leads) => leads.map(lead => ({ lead })), say = (leads, r, me = 0) => A.headline(run(...leads), { black: 0, me, result: { why: 'count', ...r } }, 'the computer');
assert(say([1, 2, 3, 4, 5, 6, 7, 8, 9], { winner: 0 }) === 'You led for nearly the whole game', 'a lead from the start');
assert(say([1, 1, 1, 1, 1, 1, 1, 1, -2, -3], { winner: 1 }) === 'The computer took the lead for good at move 9', 'the turning point');
assert(say([-1, -1, -1, -1, -1, -1, -1, -1, 2, 3], { winner: 0 }) === 'You took the lead for good at move 9', 'or yours');
assert(say([1, 1, 5], { why: 'resign', winner: 1 }) === 'You were ahead when you gave up', 'giving up too soon');
assert(say([-1, -1, -1], { winner: 0 }) === 'You won a close game', 'the count can differ from KataGo');

const p = A.pack({ lead: 1.2345, own: [.123, -.98], best: Array(9).fill({ p: 1, lead: 2.222, visits: 5, extra: 1 }) });
assert(JSON.stringify(p.own) === '[0.1,-1]' && p.lead === 1.2 && p.best.length === 6 && !p.best[0].extra, 'answers are packed small');
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
