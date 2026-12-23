// quick.js — a simple player that needs no download. It moves for the computer until
// the engine has arrived. It looks one turn ahead and knows four things: bring your
// checkers home, hit, hold points, and do not leave a checker alone where it is easily hit.

const quick = (() => {
  const R = typeof module !== 'undefined' ? require('./rules.js') : { BAR, legalTurns };
  // chance in 36 of being hit from so many steps away
  const HIT = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3];
  // what holding a point is worth, in steps: your home and the points next to it most
  const HOLD = i => (i <= 3 ? 3 : i <= 6 ? 7 : i <= 8 ? 5 : i >= 18 && i <= 22 ? 5 : 1.5);

  // How good a position is for whoever has just moved, in steps
  function worth(pos) {
    let score = 0;
    for (let i = 1; i <= R.BAR; i++) {
      const n = pos[i];
      if (n < 0) score -= n * (25 - i); // how far they still have to go
      if (n <= 0) continue;
      score -= n * i;
      let safe = 1, met = false;
      for (let j = 0; j < i; j++) if (pos[j] < 0) { met = true; safe *= 1 - (HIT[i - j] || 0) / 36; }
      if (!met) continue; // they have all gone by
      if (n >= 2) score += HOLD(i);
      if (n === 1) score -= (1 - safe) * (25 - i + 6);
      if (n > 3) score -= (n - 3) * 1.5;
    }
    return score - pos[0] * 25; // theirs on the bar have the whole way to go
  }
  // The steps of the best turn it can see
  function turn(pos, [a, b]) {
    let best = null;
    for (const t of R.legalTurns(pos, a, b)) {
      const w = worth(t.position);
      if (!best || w > best.w) best = { w, steps: t.steps };
    }
    return best.steps;
  }
  return { turn, worth };
})();

if (typeof module !== 'undefined') module.exports = { quick };
