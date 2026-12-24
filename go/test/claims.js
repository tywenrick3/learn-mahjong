// claims.js — is what the Go coach says true? Each sentence is checked here against the board
// and against what KataGo made of it, and never by asking the coach how it chose its words.
//
// read(text, c) returns one entry for every sentence: { text, ok, says }
//   ok     true, false, or null when nothing here knows how to check the words
//   says   whether it tells you something about this position. "It is worth the most just now"
//          could follow any move, so it says nothing
//
// New wording comes back as null until someone adds a line to SENTENCES that checks it.
// Write the check from what the words mean to a player, not from how the coach found them.
//
// What can be seen on the board (stones taken, joined, short of room) is worked out from the
// rules. What can't, such as which stones will live, goes by KataGo's own forecast: for each
// crossing, how sure it is to end as black's (1) or white's (-1).
const LETTERS = 'ABCDEFGHJ', SIZE = 9, ALL = Array.from({ length: SIZE * SIZE }, (_, p) => p);
const at = name => LETTERS.indexOf(name[0]) + (SIZE - name[1]) * SIZE, named = p => LETTERS[p % SIZE] + (SIZE - Math.floor(p / SIZE));
const beside = p => [p % SIZE ? p - 1 : -1, p % SIZE < SIZE - 1 ? p + 1 : -1, p - SIZE, p + SIZE].filter(q => q >= 0 && q < SIZE * SIZE);
function group(b, p) { const l = [p]; for (const q of l) for (const n of beside(q)) if (b[n] === b[p] && !l.includes(n)) l.push(n); return l; }
const room = (b, g) => new Set(g.flatMap(beside).filter(n => !b[n])).size;
const groups = (b, colour) => { const seen = new Set(); return ALL.filter(p => b[p] === colour && !seen.has(p)).map(p => { if (seen.has(p)) return null; const g = group(b, p); g.forEach(q => seen.add(q)); return g; }).filter(Boolean); };
// A stone goes down: the board after it, and what came off
function put(b, p, colour) {
  const d = [...b], off = [];
  d[p] = colour;
  for (const n of beside(p)) if (d[n] === 3 - colour) { const g = group(d, n); if (!room(d, g)) for (const q of g) { d[q] = 0; off.push(q); } }
  return { b: d, off };
}
function board(moves) { let b = Array(SIZE * SIZE).fill(0); moves.forEach((p, i) => { if (p >= 0) b = put(b, p, i % 2 + 1).b; }); return b; }

// The nine places the coach has names for, each three crossings by three
const PLACES = { 'the upper left corner': [0, 0], 'the top': [1, 0], 'the upper right corner': [2, 0], 'the left side': [0, 1], 'the centre': [1, 1], 'the right side': [2, 1], 'the lower left corner': [0, 2], 'the bottom': [1, 2], 'the lower right corner': [2, 2] };
const inside = place => { const [x, y] = PLACES[place]; return ALL.filter(p => Math.floor(p % SIZE / 3) === x && Math.floor(p / SIZE / 3) === y); };

// ---- one moment ----
// x: a row of positions.json. b: the board before the move, me: your colour, p: the move the words
// are about, best: the best one, and forecasts seen from your side (1 is yours):
//   a hint      with after the best move, without after you play nowhere, gain in points between them
//   a mistake   before and after it, reply their best answer
function moment(x, best) {
  const b = board(x.moves), me = x.moves.length % 2 + 1, k = me === 1 ? 1 : -1, seen = l => l.own.map(o => o * k), p = x.p === undefined ? best : x.p, r = p >= 0 ? put(b, p, me) : { b, off: [] };
  const m = { x, b, me, k, p, best, now: r.b, off: r.off, before: seen(x.look || x.before) };
  if (x.best) Object.assign(m, { with: seen(x.best), without: seen(x.pass), gain: k * (x.best.lead - x.pass.lead) });
  if (x.after) Object.assign(m, { after: seen(x.after), lost: k * (x.before.lead - x.after.lead), reply: (x.after.best[0] || { p: -1 }).p });
  return m;
}
const theirs = m => 3 - m.me, sum = (own, l) => l.reduce((a, p) => a + own[p], 0), mean = (own, l) => sum(own, l) / l.length;
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], amount = w => /^\d+$/.test(w) ? +w : NUMBERS.indexOf(w.toLowerCase());
const N = `(\\d+|${NUMBERS.join('|')})`, S = '([A-HJ][1-9])', PLACE = `(${Object.keys(PLACES).join('|')})`;
// Your groups or theirs that a stone at p touches
const touched = (b, p, colour) => groups(b, colour).filter(g => g.some(q => beside(p).includes(q)));
const has = (l, s) => l.some(g => g.includes(at(s))), whole = (m, s, n, b = m.b) => group(b, at(s)).length === amount(n);
// The place where two forecasts differ most, in your favour in the first
const swing = (a, b) => Object.keys(PLACES).map(k => [k, sum(a, inside(k)) - sum(b, inside(k))]).sort((x, y) => y[1] - x[1]);
const most = (a, b, place) => { const l = swing(a, b), mine = l.find(x => x[0] === place)[1]; return mine > .5 && mine >= l[0][1] * .55; };
const near = (n, x) => Math.abs(amount(n) - x) <= .55;

// ---- what the words claim ----
const MOVE = [ // follows "It", "That" or a point's name; for the move the words are about
  [`takes ${N} stones?`, (m, n) => m.off.length === amount(n)],
  [`gives your (?:stone|stones|group|${N} stones) at ${S} more room`, (m, n, s) => { m.last = m.last === undefined ? at(s) : -1; return m.b[at(s)] === m.me && room(m.b, group(m.b, at(s))) === 1 && room(m.now, group(m.now, at(s))) > 1 && (!n || whole(m, s, n)); }],
  [`leaves their (?:stone|stones|group|${N} stones) at ${S} with (?:only )?one free side`, (m, n, s) => { m.last = m.last === undefined ? at(s) : -1; return m.b[at(s)] === theirs(m) && m.now[at(s)] === theirs(m) && has(touched(m.b, m.p, theirs(m)), s) && room(m.now, group(m.now, at(s))) === 1 && (!n || whole(m, s, n)); }],
  ['joins your groups together', m => touched(m.b, m.p, m.me).length > 1],
  [`joins your stones at ${S} and ${S}`, (m, s, t) => has(touched(m.b, m.p, m.me), s) && has(touched(m.b, m.p, m.me), t) && !group(m.b, at(s)).includes(at(t))],
  [`keeps their stones at ${S} and ${S} apart`, (m, s, t) => has(touched(m.b, m.p, theirs(m)), s) && has(touched(m.b, m.p, theirs(m)), t) && !group(m.b, at(s)).includes(at(t)) && m.now[at(s)] && m.now[at(t)]],
  [`claims open space around ${PLACE}`, (m, l) => inside(l).includes(m.p) && beside(m.p).every(q => !m.b[q]) && inside(l).filter(q => m.b[q]).length < 3],
  [`decides who holds ${PLACE}`, (m, l) => sum(m.with, inside(l)) > 0 && sum(m.without, inside(l)) < 0],
  [`gains ground around ${PLACE}`, (m, l) => most(m.with, m.without, l)],
  [`makes ${PLACE} more surely yours`, (m, l) => sum(m.with, inside(l)) > 1 && most(m.with, m.without, l)],
  [`makes their hold on ${PLACE} smaller`, (m, l) => sum(m.with, inside(l)) < .5 && most(m.with, m.without, l)],
  [`is worth the most just now, around ${PLACE}`, (m, l) => inside(l).includes(m.p), false],
  [`claims space around ${PLACE} while there is still plenty to claim`, (m, l) => inside(l).includes(m.p) && m.x.moves.length < 12],
];
const SENTENCES = [
  // the answer
  // sure means sure: three chances in four or better. A forecast of .5 is three in four
  [`After this, their (?:stone|${N} stones) at ${S} cannot get away`, (m, n, s) => m.now[at(s)] === theirs(m) && mean(m.with, group(m.b, at(s))) > .6 && whole(m, s, n || 'one')],
  [`After this, their (?:stone|${N} stones) at ${S} will probably be caught`, (m, n, s) => m.now[at(s)] === theirs(m) && mean(m.with, group(m.b, at(s))) > .3 && whole(m, s, n || 'one')],
  ['(?:That stone|Those stones) cannot get away', m => m.last >= 0 && m.now[m.last] === theirs(m) && mean(m.with, group(m.b, m.last)) > .6],
  ['(?:That stone|Those stones) will probably be caught', m => m.last >= 0 && m.now[m.last] === theirs(m) && mean(m.with, group(m.b, m.last)) > .3],
  ['If you play elsewhere, (?:that stone|those stones) will probably be lost', m => m.last >= 0 && m.b[m.last] === m.me && mean(m.without, group(m.b, m.last)) < -.3 && mean(m.with, group(m.b, m.last)) > .2],
  [`If you play elsewhere, your (?:stone|${N} stones) at ${S} will probably be lost`, (m, n, s) => m.b[at(s)] === m.me && mean(m.without, group(m.b, at(s))) < -.3 && mean(m.with, group(m.b, at(s))) > .2 && whole(m, s, n || 'one')],
  [`Playing elsewhere would cost you about ${N} points?`, (m, n) => near(n, m.gain) && m.gain > 1.4, false], // how much, but not why
  [`That would cost you about ${N} points?`, (m, n) => near(n, m.gain) && m.gain > 1.4, false],
  ['Only small gains are left, and this is one of the largest', m => m.gain < 2.1],
  // the first hint
  ['You can take something', m => m.off.length > 0],
  ['Which of their groups has only one free side left', m => groups(m.b, theirs(m)).some(g => room(m.b, g) === 1), false],
  ['One of your groups has only one free side left', m => groups(m.b, m.me).some(g => room(m.b, g) === 1)],
  ['Can you give it more room', () => true, false],
  ['One of your groups will probably be lost if you leave it', m => groups(m.b, m.me).some(g => mean(m.without, g) < -.3 && mean(m.with, g) > .2)],
  ['Which one needs help', () => true, false],
  ['You can catch some of their stones', m => groups(m.now, theirs(m)).some(g => mean(m.with, g) > .3 && mean(m.without, g) < .1)],
  ['Which of their groups is short of room', () => true, false],
  [`Look around ${PLACE}`, (m, l) => inside(l).includes(m.best)],
  ['Can you leave one of their groups short of room', m => groups(m.now, theirs(m)).some(g => room(m.now, g) === 1 && g.some(q => beside(m.p).includes(q)))],
  ['Your stones there are stronger together', m => touched(m.b, m.p, m.me).length > 1],
  ['Your stones there are not joined yet', m => touched(m.b, m.p, m.me).length > 1],
  ['Their stones there are not joined yet', m => touched(m.b, m.p, theirs(m)).length > 1],
  ['There is still open space', m => m.b.filter(Boolean).length < 12, false],
  [`There is still open space around ${PLACE}`, (m, l) => inside(l).includes(m.best) && inside(l).filter(q => m.b[q]).length < 3],
  ['Where would a stone claim the most of it', () => true, false],
  [`The most important place now is around ${PLACE}`, (m, l) => inside(l).includes(m.best)],
  ['What would happen if they played there first', () => true, false],
  [`Only small gains are left, and one of the largest is around ${PLACE}`, (m, l) => inside(l).includes(m.best) && m.gain < 2.1],
  // after a mistake
  [`Your (stone|group) at ${S} has only one free side left, so it can be taken`, (m, w, s) => m.now[at(s)] === m.me && room(m.now, group(m.now, at(s))) === 1 && (w === 'stone') === (group(m.now, at(s)).length === 1)],
  [`They can now take (?:your stone|${N} of your stones)(?: at ${S})?`, (m, n, s) => { const r = m.reply >= 0 ? put(m.now, m.reply, theirs(m)).off : []; return r.length === amount(n || 'one') && (!s || r.includes(at(s))); }],
  [`Your stones around ${S} are now in danger`, (m, s) => m.now[at(s)] === m.me && m.before[at(s)] > .1 && m.after[at(s)] < -.1],
  [`Your (?:stone|${N} stones) at ${S} (?:was|were) safe, and now (?:it|they) will probably be lost`, (m, n, s) => m.b[at(s)] === m.me && mean(m.before, group(m.b, at(s))) > .5 && mean(m.after, group(m.b, at(s))) < -.3 && whole(m, s, n || 'one')],
  [`Your (?:stone|${N} stones) at ${S} could still have been saved, and now (?:it|they) will probably be lost`, (m, n, s) => m.b[at(s)] === m.me && mean(m.before, group(m.b, at(s))) > .1 && mean(m.after, group(m.b, at(s))) < -.3 && whole(m, s, n || 'one')],
  [`Their (?:stone|${N} stones) at ${S} (?:was|were) nearly caught, and now (?:it|they) can get away`, (m, n, s) => m.b[at(s)] === theirs(m) && mean(m.before, group(m.b, at(s))) > .5 && mean(m.after, group(m.b, at(s))) < 0 && whole(m, s, n || 'one')],
  [`You could have caught their (?:stone|${N} stones) at ${S}, and now (?:it|they) can get away`, (m, n, s) => m.b[at(s)] === theirs(m) && mean(m.before, group(m.b, at(s))) > .2 && mean(m.after, group(m.b, at(s))) < 0 && whole(m, s, n || 'one')],
  [`${S} is deep in their area, where a stone will have trouble finding room`, (m, s) => at(s) === m.p && m.after[m.p] < -.3],
  [`You already held ${S}, so a stone there gains nothing`, (m, s) => at(s) === m.p && m.before[m.p] > .75],
  [`They already held ${S}, and a stone there does not change that`, (m, s) => at(s) === m.p && m.before[m.p] < -.75 && m.after[m.p] < -.5],
  [`It lets them take over ${PLACE}`, (m, l) => sum(m.before, inside(l)) > 0 && sum(m.after, inside(l)) < 0],
  [`${S} is right on the edge, where a stone surrounds very little`, (m, s) => at(s) === m.p && beside(m.p).length < 4 && beside(m.p).every(q => !m.b[q])],
  [`It leaves ground around ${PLACE} for them to take`, (m, l) => most(m.before, m.after, l) && !inside(l).includes(m.p)],
  [`It gives up ground around ${PLACE}`, (m, l) => most(m.before, m.after, l)],
  ['There was more to gain elsewhere', () => true, false],
  ['It was not needed', () => true, false],
  ['There was a better point close by', () => true, false],
  [`A move around ${PLACE} was worth more`, (m, l) => inside(l).includes(m.best), false],
  [`It cost about ${N} points?`, (m, n) => near(n, m.lost), false],
  ['You can take it back and try again', () => true, false],
  // after a good move
  [`${S} was the most important point on the board`, (m, s) => at(s) === m.p && m.p === m.best],
].map(([p, f, says = true]) => [new RegExp(`^(?:${p})$`), f, says]);
const MOVES = MOVE.map(([p, f, says = true]) => [new RegExp(`^(?:${p})$`), f, says]);

function read(text, moment) {
  const m = { ...moment }; // it remembers which stones it has named: -1 once there are two lots, and "those" could be either
  const out = [];
  for (const s of text.trim().split(/(?<=[.?!])\s+/).filter(Boolean)) {
    const bare = s.replace(/[.?!]$/, ''), hit = (list, t) => { for (const [p, f, says] of list) { const got = p.exec(t); if (got) return { text: t, ok: !!f(m, ...got.slice(1)), says }; } return null; };
    const one = hit(SENTENCES, bare);
    if (one) { out.push(one); continue; }
    // "It does this and does that": two claims, split where the second verb starts
    const rest = /^(?:It|That|[A-J][1-9]) (.*)$/.exec(bare), parts = rest ? rest[1].split(/ and (?=(?:takes|gives|leaves|joins|keeps|claims|decides|makes) )/) : [bare];
    for (const t of parts) out.push((rest && hit(MOVES, t)) || { text: t, ok: null, says: false });
  }
  return out;
}
module.exports = { read, moment, board, put, group, groups, room, at, named, inside, PLACES };
