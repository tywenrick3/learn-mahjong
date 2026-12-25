// King and pawn against king, worked out completely, so a lesson about it can be proved.
// wins(whiteKing, pawn, blackKing) gives every white move that still wins. White is to move.
const N = 64 ** 3, near = (a, b) => Math.max(Math.abs(a % 8 - b % 8), Math.abs((a >> 3) - (b >> 3))) <= 1; // squares from 0 at a8
const STEPS = Array.from({ length: 64 }, (_, s) => [...Array(64).keys()].filter(t => t !== s && near(s, t)));
const id = (w, p, b) => (w * 64 + p) * 64 + b, takes = (p, s) => (p >> 3) - (s >> 3) === 1 && Math.abs(p % 8 - s % 8) === 1;
const white = new Int8Array(N), black = new Int8Array(N); // 1: white wins with this side to move

function pushes(w, p, b) { // the pawn's moves that win
  const q = p - 8, l = [];
  if (q === w || q === b) return l;
  if (q < 8) return near(b, q) && !near(w, q) ? l : [q]; // a new queen wins unless the king takes her at once
  if (black[id(w, q, b)]) l.push(q);
  if (p >= 48 && q - 8 !== w && q - 8 !== b && black[id(w, q - 8, b)]) l.push(q - 8);
  return l;
}
const walks = (w, p, b) => STEPS[w].filter(t => t !== p && !near(t, b) && black[id(t, p, b)]);
for (let more = true; more;) {
  more = false;
  for (let w = 0; w < 64; w++) for (let p = 8; p < 56; p++) for (let b = 0; b < 64; b++) {
    if (w === p || w === b || p === b || near(w, b)) continue;
    const i = id(w, p, b);
    if (!white[i] && !takes(p, b) && (walks(w, p, b).length || pushes(w, p, b).length)) { white[i] = 1; more = true; }
    if (!black[i]) {
      const to = STEPS[b].filter(t => !near(t, w) && !takes(p, t));
      if (to.length && to.every(t => t !== p && white[id(w, p, t)])) { black[i] = 1; more = true; }
    }
  }
}
const at = t => 'abcdefgh'.indexOf(t[0]) + (8 - t[1]) * 8, name = s => 'abcdefgh'[s % 8] + (8 - (s >> 3));
module.exports = (...l) => { const [w, p, b] = l.map(at); return [...walks(w, p, b).map(t => name(w) + name(t)), ...pushes(w, p, b).map(q => name(p) + name(q))]; };
