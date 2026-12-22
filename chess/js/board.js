// board.js — a chess position: how pieces move, and what that does to the board.
// The rules, the computer player and the drawings all stand on this.
//
// Outside this file a square is 0 to 63, row by row from the top left as White sees
// it (a8 is 0, h1 is 63). A piece is 1 to 6 (pawn, knight, bishop, rook, queen, king),
// and below zero for Black. A move is written as "e2e4", or "e7e8q" for a promotion.
// Inside, the board has 16 columns, so stepping off the edge is easy to see.

const board = (() => {
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6, LETTERS = ' pnbrqk';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const STEP = { 2: [-33, -31, -18, -14, 14, 18, 31, 33], 3: [-17, -15, 15, 17], 4: [-16, -1, 1, 16], 5: [-17, -16, -15, -1, 1, 15, 16, 17], 6: [-17, -16, -15, -1, 1, 15, 16, 17] };
  const EP = 1, CASTLE = 2, DOUBLE = 4;
  const wide = s => (s & 7) | (s >> 3) << 4, narrow = s => (s & 7) | (s >> 4) << 3;
  const square = s => 'abcdefgh'[s & 7] + (8 - (s >> 3));
  const at = text => 'abcdefgh'.indexOf(text[0]) + (8 - Number(text[1])) * 8;
  // A move as a number: from, to, what a pawn becomes, and what is special about it
  const from = m => m & 127, to = m => m >> 7 & 127, becomes = m => m >> 14 & 7, kind = m => m >> 17;
  const pack = (a, b, p = 0, k = 0) => a | b << 7 | p << 14 | k << 17;

  // Random numbers that name a position, the same on every device
  let seed = 20261222;
  const rand = () => { seed = Math.imul(seed ^ seed >>> 15, seed | 1); seed ^= seed + Math.imul(seed ^ seed >>> 7, seed | 61); return (seed ^ seed >>> 14) | 0; };
  const Z = Array.from({ length: 2 }, () => ({ piece: Int32Array.from({ length: 13 * 128 }, rand), castle: Int32Array.from({ length: 16 }, rand), ep: Int32Array.from({ length: 8 }, rand), turn: rand() }));
  const KEEP = new Uint8Array(128).fill(15); // which castling rights survive a move touching a square
  for (const [s, k] of [['e1', 12], ['h1', 14], ['a1', 13], ['e8', 3], ['h8', 11], ['a8', 7]]) KEEP[wide(at(s))] = k;

  class Position {
    constructor(fen = START) {
      const [rows, turn = 'w', castle = '-', ep = '-', half = '0', full = '1'] = fen.split(' ');
      this.b = new Int8Array(128);
      this.kings = [-1, -1]; // White's, Black's
      let s = 0;
      for (const c of rows) {
        if (c === '/') s = (s & 0x70) + 16; // the next row
        else if (c >= '1' && c <= '8') s += Number(c);
        else {
          const p = LETTERS.indexOf(c.toLowerCase());
          this.b[s] = c === c.toLowerCase() ? -p : p;
          if (p === KING) this.kings[this.b[s] > 0 ? 0 : 1] = s;
          s++;
        }
      }
      this.turn = turn === 'w' ? 1 : -1;
      this.castle = [...'KQkq'].reduce((n, c, i) => n | (castle.includes(c) ? 1 << i : 0), 0);
      this.ep = ep === '-' ? -1 : wide(at(ep));
      this.half = Number(half);
      this.full = Number(full);
      this.past = [];
      this.name();
    }
    name() {
      const h = [0, 0];
      Z.forEach((z, i) => {
        for (let s = 0; s < 128; s++) if (!(s & 0x88) && this.b[s]) h[i] ^= z.piece[(this.b[s] + 6) * 128 + s];
        h[i] ^= z.castle[this.castle] ^ (this.ep >= 0 ? z.ep[this.ep & 7] : 0) ^ (this.turn < 0 ? z.turn : 0);
      });
      [this.lo, this.hi] = h;
    }
    fen() {
      let rows = '';
      for (let y = 0; y < 8; y++) {
        let gap = 0;
        for (let x = 0; x < 8; x++) {
          const p = this.b[y * 16 + x];
          if (!p) { gap++; continue; }
          rows += (gap || '') + (p > 0 ? LETTERS[p].toUpperCase() : LETTERS[-p]);
          gap = 0;
        }
        rows += (gap || '') + (y < 7 ? '/' : '');
      }
      return `${rows} ${this.turn > 0 ? 'w' : 'b'} ${[...'KQkq'].filter((c, i) => this.castle >> i & 1).join('') || '-'} ${this.ep < 0 ? '-' : square(narrow(this.ep))} ${this.half} ${this.full}`;
    }
    // The same position for the rule about coming up three times. En passant counts only if it can be done.
    key() {
      const words = this.fen().split(' ');
      if (this.ep >= 0 && !this.legal().some(m => kind(m) === EP)) words[3] = '-';
      return words.slice(0, 4).join(' ');
    }
    squares() { return Array.from({ length: 64 }, (_, s) => this.b[wide(s)]); }

    // Is this (inside) square attacked by the side `by`?
    attacked(s, by) {
      const { b } = this;
      let q = s + 15 * by; // a white pawn attacks upwards, so it stands below
      if (!(q & 0x88) && b[q] === by) return true;
      q = s + 17 * by;
      if (!(q & 0x88) && b[q] === by) return true;
      for (const d of STEP[2]) { q = s + d; if (!(q & 0x88) && b[q] === KNIGHT * by) return true; }
      for (let i = 0; i < 8; i++) {
        const d = STEP[5][i], line = d === 1 || d === -1 || d === 16 || d === -16 ? ROOK : BISHOP;
        q = s + d;
        if (q & 0x88) continue;
        if (b[q] === KING * by) return true;
        while (!(q & 0x88)) {
          const p = b[q];
          if (p) { if (p === line * by || p === QUEEN * by) return true; break; }
          q += d;
        }
      }
      return false;
    }
    check(side = this.turn) { const k = this.kings[side > 0 ? 0 : 1]; return k >= 0 && this.attacked(k, -side); }

    // Every move by the pieces' own steps. Some may leave the king in check.
    moves(takes = false) {
      const { b, turn } = this, l = [];
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = b[s] * turn;
        if (p <= 0) continue;
        if (p === PAWN) {
          const up = -16 * turn, last = turn > 0 ? 0 : 7, home = turn > 0 ? 6 : 1;
          const add = (q, k = 0) => { if (q >> 4 === last) for (const x of [QUEEN, KNIGHT, ROOK, BISHOP]) l.push(pack(s, q, x)); else l.push(pack(s, q, 0, k)); };
          for (const d of [up - 1, up + 1]) { const q = s + d; if (!(q & 0x88)) { if (b[q] * turn < 0) add(q); else if (q === this.ep) l.push(pack(s, q, 0, EP)); } }
          const q = s + up;
          if (!(q & 0x88) && !b[q]) {
            if (!takes || q >> 4 === last) add(q);
            if (!takes && s >> 4 === home && !b[q + up]) l.push(pack(s, q + up, 0, DOUBLE));
          }
          continue;
        }
        const slide = p >= BISHOP && p <= QUEEN;
        for (const d of STEP[p]) for (let q = s + d; !(q & 0x88); q += d) {
          if (b[q] * turn > 0) break;
          if (b[q] || !takes) l.push(pack(s, q));
          if (b[q] || !slide) break;
        }
        if (p === KING && !takes) {
          const short = this.castle & (turn > 0 ? 1 : 4), long = this.castle & (turn > 0 ? 2 : 8);
          if ((short || long) && !this.attacked(s, -turn)) {
            if (short && !b[s + 1] && !b[s + 2] && !this.attacked(s + 1, -turn)) l.push(pack(s, s + 2, 0, CASTLE));
            if (long && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.attacked(s - 1, -turn)) l.push(pack(s, s - 2, 0, CASTLE));
          }
        }
      }
      return l;
    }
    legal() { return this.moves().filter(m => { const ok = this.make(m); this.undo(); return ok; }); }

    // Play a move. False if it leaves the mover's own king in check; undo() either way.
    make(m) {
      const { b, turn } = this, a = from(m), z = to(m), p = b[a], k = kind(m), taken = k === EP ? z + 16 * turn : z;
      this.past.push(m, b[taken], this.castle, this.ep, this.half, this.lo, this.hi);
      let { lo, hi } = this;
      const flip = (piece, s) => { const i = (piece + 6) * 128 + s; lo ^= Z[0].piece[i]; hi ^= Z[1].piece[i]; };
      if (b[taken]) { flip(b[taken], taken); b[taken] = 0; this.half = 0; } else this.half = p === turn ? 0 : this.half + 1;
      flip(p, a);
      b[a] = 0;
      b[z] = becomes(m) ? becomes(m) * turn : p;
      flip(b[z], z);
      if (p === KING * turn) this.kings[turn > 0 ? 0 : 1] = z;
      if (k === CASTLE) {
        const [r, q] = z > a ? [z + 1, z - 1] : [z - 2, z + 1];
        flip(b[r], r); b[q] = b[r]; b[r] = 0; flip(b[q], q);
      }
      const rights = this.castle & KEEP[a] & KEEP[z];
      if (rights !== this.castle) { lo ^= Z[0].castle[this.castle] ^ Z[0].castle[rights]; hi ^= Z[1].castle[this.castle] ^ Z[1].castle[rights]; this.castle = rights; }
      if (this.ep >= 0) { lo ^= Z[0].ep[this.ep & 7]; hi ^= Z[1].ep[this.ep & 7]; }
      this.ep = k === DOUBLE ? a - 16 * turn : -1;
      if (this.ep >= 0) { lo ^= Z[0].ep[this.ep & 7]; hi ^= Z[1].ep[this.ep & 7]; }
      this.lo = lo ^ Z[0].turn;
      this.hi = hi ^ Z[1].turn;
      if (turn < 0) this.full++;
      this.turn = -turn;
      return !this.check(turn);
    }
    undo() {
      const { b, past } = this, turn = -this.turn;
      this.hi = past.pop(); this.lo = past.pop(); this.half = past.pop(); this.ep = past.pop(); this.castle = past.pop();
      const took = past.pop(), m = past.pop(), a = from(m), z = to(m), k = kind(m), p = becomes(m) ? PAWN * turn : b[z];
      b[a] = p;
      b[z] = 0;
      b[k === EP ? z + 16 * turn : z] = took;
      if (p === KING * turn) this.kings[turn > 0 ? 0 : 1] = a;
      if (k === CASTLE) { const [r, q] = z > a ? [z + 1, z - 1] : [z - 2, z + 1]; b[r] = b[q]; b[q] = 0; }
      if (turn < 0) this.full--;
      this.turn = turn;
    }
    // Skip a turn, for the search
    pass() { this.past.push(0, 0, this.castle, this.ep, this.half, this.lo, this.hi); if (this.ep >= 0) { this.lo ^= Z[0].ep[this.ep & 7]; this.hi ^= Z[1].ep[this.ep & 7]; } this.ep = -1; this.lo ^= Z[0].turn; this.hi ^= Z[1].turn; this.half++; this.turn = -this.turn; }
    unpass() { const { past } = this; this.hi = past.pop(); this.lo = past.pop(); this.half = past.pop(); this.ep = past.pop(); this.castle = past.pop(); past.length -= 2; this.turn = -this.turn; }

    // A written move as a number, or 0 if it is not allowed here
    read(text) { return this.legal().find(m => write(m) === text) || 0; }
    // Neither side has enough left to give checkmate
    bare() {
      const left = [];
      for (let s = 0; s < 128; s++) if (!(s & 0x88) && this.b[s] && Math.abs(this.b[s]) !== KING) left.push([Math.abs(this.b[s]), (s >> 4) + s & 1]);
      return !left.length || (left.length === 1 && left[0][0] <= BISHOP && left[0][0] > PAWN) || left.every(([p, c]) => p === BISHOP && c === left[0][1]);
    }
    // The usual short name: Nf3, exd5, O-O, e8=Q+
    san(m) {
      const a = from(m), z = to(m), p = Math.abs(this.b[a]), k = kind(m), took = this.b[z] || k === EP, name = s => square(narrow(s));
      let t;
      if (k === CASTLE) t = z > a ? 'O-O' : 'O-O-O';
      else if (p === PAWN) t = `${took ? `${name(a)[0]}x` : ''}${name(z)}${becomes(m) ? `=${LETTERS[becomes(m)].toUpperCase()}` : ''}`;
      else {
        const same = this.legal().filter(n => to(n) === z && from(n) !== a && this.b[from(n)] === this.b[a]).map(from);
        const own = !same.length ? '' : same.every(s => (s & 7) !== (a & 7)) ? name(a)[0] : same.every(s => s >> 4 !== a >> 4) ? name(a)[1] : name(a);
        t = `${LETTERS[p].toUpperCase()}${own}${took ? 'x' : ''}${name(z)}`;
      }
      this.make(m);
      if (this.check()) t += this.legal().length ? '+' : '#';
      this.undo();
      return t;
    }
  }
  const write = m => square(narrow(from(m))) + square(narrow(to(m))) + (becomes(m) ? LETTERS[becomes(m)] : '');

  return { START, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, STEP, EP, CASTLE, Position, wide, narrow, square, at, from, to, becomes, kind, write };
})();

if (typeof module !== 'undefined') module.exports = board;
