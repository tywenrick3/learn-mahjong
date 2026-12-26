// claims.js — is what the chess coach says true? Each sentence is taken apart into claims,
// and each claim is checked on the board by the code here. It uses the rules (board.js)
// and never the coach's own reasoning, so the coach can't agree with itself.
//
// read(text, c) returns one entry for every claim: { text, ok, says }
//   ok     true, false, or null when nothing here knows how to check the words
//   says   whether it tells you something about this position. "It gets your king out of
//          check" is true of every legal move, so it is true and says nothing
//
// New wording comes back as null until someone adds a line to CLAIMS that checks it.
// Write the check from what the words mean to a player, not from how the coach found them.
//
// c, the moment being talked about:
//   p       the position before the move, for whoever is to move ("you")
//   m       the move the words are about: the best one for a hint, the one played for a mistake
//   best    the best move, and score its score from your side
//   reply   after a mistake, their best answer, and then their score from their side

const B = require('../js/board.js'), { MATE } = require('../js/search.js');
const { Position, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING } = B;
const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'], WORTH = [0, 1, 3, 3, 5, 9, 100];
const PIECE = `(?:${NAMES.slice(1).join('|')})`, ON = `${PIECE} on [a-h][1-8]`, NUMBER = '(\\d+)';
const THING = `(?:${PIECE}|(?:two|three) ${PIECE}s)`, THINGS = `${THING}(?:, ${THING})* and ${THING}|(?:two|three) ${PIECE}s`;
const wide = text => B.wide(B.at(text)), piece = word => NAMES.indexOf(word.replace(/s$/, ''));

// ---- what is on the board ----
const legal = p => p.legal(), taking = (p, m) => B.kind(m) === B.EP ? PAWN : Math.abs(p.b[B.to(m)]);
const after = (p, m, ask) => { p.make(m); const x = ask(p); p.undo(); return x; };
const passed = (p, ask) => { p.pass(); const x = ask(p); p.unpass(); return x; };
const mates = (p, m) => after(p, m, q => q.check() && !legal(q).length);
// What the side to move gains on a square if both sides take there only while it pays. Tries every order.
function exchange(p, s) {
  let most = 0;
  for (const m of legal(p)) if (B.to(m) === s && p.b[s]) {
    const prize = WORTH[Math.abs(p.b[s])] + (B.becomes(m) ? WORTH[B.becomes(m)] - 1 : 0);
    most = Math.max(most, prize - after(p, m, q => exchange(q, s)));
  }
  return most;
}
// What a capture brings once the trades on that square are over
const net = (p, m) => taking(p, m) && WORTH[taking(p, m)] + (B.becomes(m) ? WORTH[B.becomes(m)] - 1 : 0) - after(p, m, q => exchange(q, B.to(m)));
// What `side` could lose now, if it were the other side's turn: [square]
function inDanger(p, side) {
  const seek = q => { const l = []; for (let s = 0; s < 128; s++) if (!(s & 0x88) && q.b[s] * side > 0 && Math.abs(q.b[s]) !== KING && exchange(q, s) > 0) l.push(s); return l; };
  return p.turn === side ? passed(p, seek) : seek(p);
}
// What the piece that just moved to z could really take next: [{ s, piece }]. A pinned piece takes nothing.
const threats = (p, z) => passed(p, q => {
  const l = [];
  for (const m of q.moves(true)) if (B.from(m) === z && q.b[B.to(m)]) {
    const allowed = q.make(m);
    q.undo();
    if (allowed) l.push({ s: B.to(m), piece: Math.abs(q.b[B.to(m)]) });
  }
  return l;
});
const safe = (p, m) => after(p, m, q => exchange(q, B.to(m)) === 0);
// Two or more things worth taking, by a piece that can't simply be taken itself
const forks = (p, m) => safe(p, m) && after(p, m, q => {
  const now = Math.abs(q.b[B.to(m)]);
  return threats(q, B.to(m)).filter(t => t.piece === KING || WORTH[t.piece] > WORTH[now] || !q.attacked(t.s, q.turn)).length > 1;
});
const stands = (p, text, side) => { const [name, , s] = text.split(' '); return p.b[wide(s)] === piece(name) * side; };
// "queen and two rooks" is a queen, a rook and a rook
const words = list => list.split(/, | and /).flatMap(x => { const [n, k] = x.split(' '); return k ? Array(n === 'two' ? 2 : 3).fill(piece(k.slice(0, -1))) : [piece(n)]; }).sort().join();
const own = (p, want) => { for (let s = 0; s < 128; s++) if (!(s & 0x88) && p.b[s] && want(p.b[s] * p.turn, s)) return true; return false; };
const home = (p, s) => { const row = s >> 4, col = s & 7; return row === (p.turn > 0 ? 7 : 0) && p.b[s] * p.turn === ([1, 6].includes(col) ? KNIGHT : [2, 5].includes(col) ? BISHOP : 0); };
const attacksThese = (p, m, list) => after(p, m, q => { const l = threats(q, B.to(m)).map(t => t.piece); return words(list).split(',').map(Number).every(x => { const i = l.indexOf(x); if (i < 0) return false; l.splice(i, 1); return true; }); });
const soon = score => Math.ceil((MATE - score) / 2); // moves until checkmate, for the side that gives it
const wins = score => score > MATE - 200;

// ---- what a move is for ----
const mateNext = p => legal(p).some(m => mates(p, m));
const sum = (p, side) => { let n = 0; for (let s = 0; s < 128; s++) if (!(s & 0x88) && Math.abs(p.b[s]) !== KING) n += WORTH[Math.abs(p.b[s])] * Math.sign(p.b[s]) * side; return n; };
// Squares a piece can go to by its own steps
const reach = (p, s) => { const l = q => q.moves().filter(m => B.from(m) === s).length; return p.b[s] * p.turn > 0 ? l(p) : passed(p, l); };
// Can no enemy pawn ever block or take the pawn of `side` on s?
const unstopped = (p, s, side) => { for (let q = 0; q < 128; q++) if (!(q & 0x88) && p.b[q] === -side && Math.abs((q & 7) - (s & 7)) < 2 && ((s >> 4) - (q >> 4)) * side > 0) return false; return true; };
const pawnless = (p, col) => { for (let y = 0; y < 8; y++) if (Math.abs(p.b[y * 16 + col]) === PAWN) return false; return true; };
const middle = s => Math.max(Math.abs((s & 7) - 3.5), Math.abs((s >> 4) - 3.5));
const few = p => { let n = 0; for (let s = 0; s < 128; s++) if (!(s & 0x88) && Math.abs(p.b[s]) > PAWN && Math.abs(p.b[s]) < KING) n++; return n < 5 && !p.b.includes(-QUEEN * p.turn); }; // and no queen to chase the king
const forking = (p, from) => legal(p).some(m => (from === undefined || B.from(m) === from) && forks(p, m));
const newDanger = (p, m) => { const had = inDanger(p, -p.turn); return after(p, m, q => inDanger(q, q.turn)).filter(s => !had.includes(s)); };
const wider = (p, m, s) => after(p, m, q => reach(q, s === B.from(m) ? B.to(m) : s)) - reach(p, s);
const pieces = p => { const l = []; for (let s = 0; s < 128; s++) if (!(s & 0x88) && p.b[s] * p.turn > PAWN && p.b[s] * p.turn < KING) l.push(s); return l; };
const threatensMate = (p, m) => after(p, m, q => !q.check() && passed(q, mateNext));
const goes = (c, x, z) => { const q = c.next, m = legal(q).find(n => B.from(n) === wide(x.slice(-2)) && B.to(n) === wide(z)); return m && stands(q, x, q.turn) ? m : 0; };
// What they are up by at the end of the line the search expects, once nothing is left to take
function comesTo(c) {
  const q = new Position(c.next.fen()), side = q.turn, start = sum(q, side);
  for (const t of c.line.slice(0, 8)) { const m = q.read(t); if (!m) break; q.make(m); }
  let most = 0;
  if (q.turn !== side) for (let s = 0; s < 128; s++) if (!(s & 0x88) && q.b[s] * side > 0 && Math.abs(q.b[s]) !== KING) most = Math.max(most, exchange(q, s));
  return sum(q, side) - start - most;
}

// ---- what the words claim ----
// [pattern, check(c, ...what the pattern caught), what it says: true unless given]
const MOVE = [ // follows "It" or "That"
  ['is checkmate', c => mates(c.p, c.m)],
  [`turns your pawn into a (${PIECE})`, (c, x) => B.becomes(c.m) === piece(x)],
  [`takes a (${PIECE}) for nothing`, (c, x) => taking(c.p, c.m) === piece(x) && safe(c.p, c.m)],
  [`takes a (${PIECE})`, (c, x) => taking(c.p, c.m) === piece(x) && net(c.p, c.m) > 0],
  [`wins a (${PIECE}) for a (${PIECE})`, (c, x, y) => taking(c.p, c.m) === piece(x) && Math.abs(c.p.b[B.from(c.m)]) === piece(y) && net(c.p, c.m) > 0],
  ['comes out ahead after the trades', c => net(c.p, c.m) > 0],
  [`trades a (${PIECE}) for a (${PIECE})`, (c, x, y) => Math.abs(c.p.b[B.from(c.m)]) === piece(x) && taking(c.p, c.m) === piece(y) && net(c.p, c.m) === 0],
  [`attacks their (${THINGS}) at the same time`, (c, l) => safe(c.p, c.m) && attacksThese(c.p, c.m, l)],
  [`attacks their (${ON})`, (c, x) => stands(c.p, x, -c.p.turn) && after(c.p, c.m, q => threats(q, B.to(c.m)).some(t => t.s === wide(x.slice(-2))))],
  [`gets your (${ON}) out of danger`, (c, x) => stands(c.p, x, c.p.turn) && B.from(c.m) === wide(x.slice(-2)) && inDanger(c.p, c.p.turn).includes(B.from(c.m)) && safe(c.p, c.m)],
  [`protects your (${ON})`, (c, x) => { const s = wide(x.slice(-2)), side = c.p.turn; return stands(c.p, x, side) && inDanger(c.p, side).includes(s) && after(c.p, c.m, q => q.b[s] * side > 0 && !inDanger(q, side).includes(s)); }],
  ['puts your king behind its pawns and brings a rook out', c => B.kind(c.m) === B.CASTLE && after(c.p, c.m, q => { const z = B.to(c.m), up = 16 * q.turn; return [-1, 0, 1].filter(d => q.b[z + up + d] === -q.turn || q.b[z + 2 * up + d] === -q.turn).length > 1; })],
  ['gives check', c => after(c.p, c.m, q => q.check())],
  [`brings your (knight|bishop) into the game`, (c, x) => Math.abs(c.p.b[B.from(c.m)]) === piece(x) && home(c.p, B.from(c.m))],
  ['takes space in the middle of the board', c => Math.abs(c.p.b[B.from(c.m)]) === PAWN && ['d4', 'e4', 'd5', 'e5'].includes(B.square(B.narrow(B.to(c.m))))],
  ['stops them giving checkmate', c => !c.p.check() && passed(c.p, mateNext) && !after(c.p, c.m, mateNext)],
  ['threatens checkmate', c => threatensMate(c.p, c.m)],
  [`puts their (${ON}) in danger`, (c, x) => stands(c.p, x, -c.p.turn) && newDanger(c.p, c.m).includes(wide(x.slice(-2)))],
  [`stops their (${ON}) attacking two of your pieces at once`, (c, x) => { const s = wide(x.slice(-2)); return stands(c.p, x, -c.p.turn) && passed(c.p, q => forking(q, s)) && !after(c.p, c.m, q => forking(q, s)); }],
  ['moves up a pawn that none of their pawns can stop', c => Math.abs(c.p.b[B.from(c.m)]) === PAWN && unstopped(c.p, B.to(c.m), c.p.turn)],
  [`stands in the way of their (pawn on [a-h][1-8])`, (c, x) => { const s = wide(x.slice(-2)); return stands(c.p, x, -c.p.turn) && B.to(c.m) === s + 16 * c.p.turn && unstopped(c.p, s, -c.p.turn); }],
  ['brings your king toward the middle, where it can help now that few pieces are left', c => Math.abs(c.p.b[B.from(c.m)]) === KING && middle(B.to(c.m)) < middle(B.from(c.m)) && few(c.p)],
  ['gives your rook a column with no pawns in the way', c => Math.abs(c.p.b[B.from(c.m)]) === ROOK && (B.from(c.m) & 7) !== (B.to(c.m) & 7) && pawnless(c.p, B.to(c.m) & 7)],
  [`makes room for your (${ON})`, (c, x) => stands(c.p, x, c.p.turn) && B.from(c.m) !== wide(x.slice(-2)) && wider(c.p, c.m, wide(x.slice(-2))) > 2],
  [`lets it reach ${NUMBER} squares instead of ${NUMBER}`, (c, x, y) => reach(c.p, B.from(c.m)) === +y && after(c.p, c.m, q => reach(q, B.to(c.m))) === +x && +x > +y],
  ['is your only move', c => legal(c.p).length === 1],
  ['gets your king out of check', c => c.p.check(), false],
  ['was the way out of check', c => c.p.check() && legal(c.p).length === 1],
];
const REPLY = c => ({ ...c, p: c.next, m: c.reply });
const SENTENCES = [ // whole sentences
  ['That is checkmate', c => mates(c.p, c.m)],
  ['Their king is attacked and has nowhere to go', c => mates(c.p, c.m)],
  [`It also leads to checkmate in ${NUMBER} moves`, (c, n) => wins(c.score) && soon(c.score) === +n],
  [`Your (${PIECE}) has more to do there`, (c, x) => Math.abs(c.p.b[B.from(c.m)]) === piece(x), false],
  // the first hint
  ['You can win with this move\\. Look for a check that leaves the king nowhere to go', c => legal(c.p).some(m => mates(c.p, m))],
  ['You can force checkmate from here', c => wins(c.score)],
  ['Start by looking at your checks', c => after(c.p, c.best, q => q.check())],
  ['The first move takes something', c => taking(c.p, c.best) > 0],
  ['The first move is a quiet one', c => !after(c.p, c.best, q => q.check()) && !taking(c.p, c.best)],
  ['Your king is in check', c => c.p.check(), false],
  ['You can move it, put something in the way, or take the piece that attacks it', c => c.p.check(), false], // the rule, not the position
  ['One of those wins you something here', c => legal(c.p).some(m => net(c.p, m) > 0)],
  ['Here the king itself should move', c => Math.abs(c.p.b[B.from(c.best)]) === KING],
  ['Here the king can stay where it is', c => Math.abs(c.p.b[B.from(c.best)]) !== KING],
  ['One of their pieces can be taken for less than it is worth\\. Can you find it', c => legal(c.p).some(m => net(c.p, m) > 0)],
  [`One of your pieces can attack two things at once\\. Try your (${PIECE})s?`, (c, x) => legal(c.p).some(m => Math.abs(c.p.b[B.from(m)]) === piece(x) && forks(c.p, m))],
  ['They can win something of yours\\. Which of your pieces is in danger', c => inDanger(c.p, c.p.turn).length > 0],
  ['They can win something of yours\\. Which of your pieces is in danger most', c => inDanger(c.p, c.p.turn).length > 1],
  ['Think about your king\\. Is it safe in the middle of the board', c => legal(c.p).some(m => B.kind(m) === B.CASTLE)],
  ['One of your pawns is close to the far side', c => own(c.p, (x, s) => x === PAWN && (c.p.turn > 0 ? s >> 4 < 3 : s >> 4 > 4))],
  ['Some of your pieces have not moved yet\\. Which one could come out', c => own(c.p, (x, s) => home(c.p, s) && legal(c.p).some(m => B.from(m) === s))],
  ['Who controls the middle of the board\\. One of your pawns could help there', c => legal(c.p).some(m => Math.abs(c.p.b[B.from(m)]) === PAWN && ['d4', 'e4', 'd5', 'e5'].includes(B.square(B.narrow(B.to(m)))))],
  ['There is a fair trade on the board\\. Would it help you', c => legal(c.p).some(m => taking(c.p, m) && net(c.p, m) === 0)],
  [`Can you attack something\\. Look at what your (${PIECE}) could reach`, (c, x) => legal(c.p).some(m => Math.abs(c.p.b[B.from(m)]) === piece(x) && after(c.p, m, q => threats(q, B.to(m)).length > 0))],
  [`Look at your (${PIECE})s?\\. Is there a better square`, (c, x) => own(c.p, y => y === piece(x)), false],
  ['Can one of your pieces attack something of theirs', c => legal(c.p).some(m => after(c.p, m, q => threats(q, B.to(m)).length > 0)), false],
  ['Which of your pieces is doing the least', () => true, false],
  ['They are threatening checkmate\\. How can you stop it', c => !c.p.check() && passed(c.p, mateNext)],
  ['One of your moves threatens checkmate\\. Where is their king short of room', c => legal(c.p).some(m => threatensMate(c.p, m))],
  ['You can put something of theirs in danger\\. What is poorly protected', c => legal(c.p).some(m => newDanger(c.p, m).length)],
  ['What do they want to do next\\. One of their pieces could attack two of yours at once', c => !c.p.check() && passed(c.p, q => forking(q))],
  ['One of your pawns has none of their pawns in its way\\. Can it move up', c => legal(c.p).some(m => Math.abs(c.p.b[B.from(m)]) === PAWN && unstopped(c.p, B.from(m), c.p.turn))],
  ['One of their pawns has a clear run\\. Can something stand in its way', c => legal(c.p).some(m => { const s = B.to(m) - 16 * c.p.turn; return !(s & 0x88) && c.p.b[s] === -c.p.turn && unstopped(c.p, s, -c.p.turn); })],
  ['Few pieces are left, so a king is safer in the open\\. Could yours help', c => few(c.p) && legal(c.p).some(m => Math.abs(c.p.b[B.from(m)]) === KING && middle(B.to(m)) < middle(B.from(m)))],
  ['Is there a column without any pawns\\. A rook would do well there', c => legal(c.p).some(m => Math.abs(c.p.b[B.from(m)]) === ROOK && (B.from(m) & 7) !== (B.to(m) & 7) && pawnless(c.p, B.to(m) & 7))],
  ['One of your pieces is short of room\\. Can you clear the way for it', c => pieces(c.p).some(s => legal(c.p).some(m => B.from(m) !== s && c.p.b[B.to(m)] * c.p.turn <= 0 && wider(c.p, m, s) > 2))],
  ['One of your pieces could reach more squares from somewhere else\\. Which one', c => legal(c.p).some(m => pieces(c.p).includes(B.from(m)) && wider(c.p, m, B.from(m)) > 2)],
  // after a mistake
  ['You had a move that threatened checkmate', c => legal(c.p).some(m => threatensMate(c.p, m))],
  ['Over the next few moves they can win a pawn', c => comesTo(c) === 1],
  [`Over the next few moves they can win about ${NUMBER} points`, (c, n) => comesTo(c) === +n && +n > 1],
  [`Their (${ON}) can go to ([a-h][1-8]) and threaten checkmate`, (c, x, z) => { const m = goes(c, x, z); return Boolean(m) && threatensMate(c.next, m); }],
  [`Their (${ON}) can go to ([a-h][1-8]) and attack your (${ON})`, (c, x, z, y) => { const m = goes(c, x, z); return Boolean(m) && stands(c.next, y, -c.next.turn) && after(c.next, m, q => threats(q, B.to(m)).some(t => t.s === wide(y.slice(-2)))); }],
  [`Their (${ON}) can go to ([a-h][1-8]) and put your (${ON}) in danger`, (c, x, z, y) => { const m = goes(c, x, z); return Boolean(m) && stands(c.next, y, -c.next.turn) && newDanger(c.next, m).includes(wide(y.slice(-2))); }],
  [`Their (pawn on [a-h][1-8]) can move up, and none of your pawns can stop it`, (c, x) => stands(c.next, x, c.next.turn) && legal(c.next).some(m => B.from(m) === wide(x.slice(-2)) && unstopped(c.next, B.to(m), c.next.turn))],
  ['You can take the move back and try another', () => true, false],
  ['They can give checkmate with their next move', c => legal(c.next).some(m => mates(c.next, m))],
  [`They can now force checkmate in ${NUMBER} moves`, (c, n) => wins(c.replyScore) && soon(c.replyScore) === +n],
  ['You had checkmate on the board', c => legal(c.p).some(m => mates(c.p, m))],
  [`You had a way to force checkmate in ${NUMBER} moves`, (c, n) => wins(c.score) && soon(c.score) === +n],
  [`Their (${ON}) can take your (${ON})(, which is worth more than what you take back|, and nothing protects it)?`, (c, x, y, more) => {
    const q = c.next, on = n => B.kind(n) === B.EP ? B.to(n) + 16 * q.turn : B.to(n), m = legal(q).find(n => B.from(n) === wide(x.slice(-2)) && on(n) === wide(y.slice(-2)));
    if (!m || !stands(q, x, q.turn) || !stands(q, y, -q.turn) || net(q, m) <= 0) return false;
    const back = after(q, m, r => legal(r).some(n => B.to(n) === B.to(m)));
    return !more || (/nothing/.test(more) ? !back : back);
  }],
  [`From there it attacks your (${THINGS}) at once`, (c, l) => attacksThese(c.next, c.reply, l)],
  [`Their (${ON}) can go to ([a-h][1-8]) and attack your (${THINGS}) at once`, (c, x, z, l) => {
    const q = c.next, m = legal(q).find(n => B.from(n) === wide(x.slice(-2)) && B.to(n) === wide(z));
    return Boolean(m) && stands(q, x, q.turn) && safe(q, m) && attacksThese(q, m, l);
  }],
  [`Your (${ON}) is in danger`, (c, x) => stands(c.next, x, -c.next.turn) && inDanger(c.next, -c.next.turn).includes(wide(x.slice(-2)))],
  ['You could have won something here', c => legal(c.p).some(m => net(c.p, m) > 0)],
  ['You had a move that attacked two things at once', c => legal(c.p).some(m => forks(c.p, m))],
  [`Your (${ON}) needed help first`, (c, x) => stands(c.p, x, c.p.turn) && inDanger(c.p, c.p.turn).includes(wide(x.slice(-2)))],
  ['It lets them have the easier game', c => c.replyScore > -c.score, false],
  ['They have no move and are not in check, so the game is a draw', c => !legal(c.next).length && !c.next.check()],
  ['When you are far ahead, make sure their king always has a move until you give checkmate', () => true, false],
  ['One move here ends the game in a draw, and nothing else is better\\. Can you find it', c => { const q = c.p; q.make(c.best); const x = q.bare() || (!q.check() && !legal(q).length); q.undo(); return x; }],
  ['Neither side has enough pieces left to give checkmate, so the game is a draw', c => c.next.bare()],
  ['You had the better chances, so it was worth playing on', c => !wins(-c.score), false],
];
const whole = SENTENCES.map(([re, check, says = true]) => [new RegExp(`^${re}$`), check, says]);
const parts = MOVE.map(([re, check, says = true]) => [new RegExp(`^${re}(?= and |$)`), check, says]);

// "It takes a pawn for nothing and gives check" makes two claims
function clause(rest, c) {
  const out = [];
  while (rest) {
    const hit = parts.map(([re, check, says]) => [re.exec(rest), check, says]).find(x => x[0]);
    if (!hit) return [...out, { text: rest, ok: null, says: false }];
    const [m, check, says] = hit;
    out.push({ text: m[0], ok: Boolean(check(c, ...m.slice(1))), says });
    rest = rest.slice(m[0].length).replace(/^ and /, '');
  }
  return out;
}

function read(text, c) {
  const out = [], l = text.split(/(?<=[.?!])\s+/).map(t => t.replace(/[.?!]$/, ''));
  while (l.length) {
    // some claims take two sentences: "Look at your knight. Is there a better square?"
    let found = null;
    for (const n of [2, 1]) {
      if (found || l.length < n) continue;
      const t = l.slice(0, n).join('. ');
      for (const [re, check, says] of whole) { const m = re.exec(t); if (m) { found = [n, { text: t, ok: Boolean(check(c, ...m.slice(1))), says }]; break; } }
    }
    if (found) { l.splice(0, found[0]); out.push(found[1]); continue; }
    const t = l.shift(), it = /^(?:It|That) (.*)$/.exec(t);
    out.push(...(it ? clause(it[1], c) : [{ text: t, ok: null, says: false }]));
  }
  return out;
}

// "Move your knight on b5 to c7" has to be the move it lights up
function title(text, c) {
  const { p, m } = c, a = B.square(B.narrow(B.from(m))), z = B.square(B.narrow(B.to(m))), x = `your ${NAMES[Math.abs(p.b[B.from(m)])]} on ${a}`;
  const want = B.kind(m) === B.CASTLE ? `Castle on the ${z[0] === 'g' ? 'king’s' : 'queen’s'} side`
    : `${taking(p, m) ? `Take on ${z} with ${x}` : `Move ${x} to ${z}`}${B.becomes(m) ? ` and make it a ${NAMES[B.becomes(m)]}` : ''}`;
  return text === want;
}

// The moment a hint is about, or a mistake, from an entry of positions.json
function moment(x) {
  const p = new Position(x.fen), top = (x.look || x.before).best[0], best = p.read(top.m), c = { p, m: x.move ? p.read(x.move) : best, best, score: top.score * p.turn };
  if (x.move) {
    c.next = new Position(x.fen);
    c.next.make(c.m);
    const r = x.after.best[0];
    c.reply = r ? c.next.read(r.m) : 0;
    c.replyScore = x.after.score * c.next.turn;
    c.line = r ? r.line : [];
  }
  return c;
}

module.exports = { read, title, moment, NAMES, exchange, net, inDanger, threats, forks };
