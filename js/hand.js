// hand.js — hand analysis: melds, win detection, useful-tile hints

// Count tiles into a { tileId: count } map
function countTiles(hand) {
  const counts = {};
  for (const t of hand) counts[t] = (counts[t] || 0) + 1;
  return counts;
}

// Check whether `tiles` (a set of tiles, no wildcards) forms exactly 4 melds + 1 pair
// melds are: triplet (three identical), sequence (run of 3 consecutive suited tiles)
function isWinningHand(tiles) {
  if (tiles.length % 3 !== 2) return false;
  const counts = countTiles(tiles);
  const ids = Object.keys(counts);

  // Try each candidate pair
  for (const pairId of ids) {
    if (counts[pairId] >= 2) {
      const rest = { ...counts };
      rest[pairId] -= 2;
      if (rest[pairId] === 0) delete rest[pairId];
      if (canFormMelds(rest)) return true;
    }
  }
  return false;
}

// Can `counts` be fully decomposed into melds?
function canFormMelds(counts) {
  const ids = Object.keys(counts).sort();
  if (ids.length === 0) return true;
  const id = ids[0];
  const n = counts[id];

  // Option 1: triplet
  if (n >= 3) {
    const next = { ...counts };
    next[id] -= 3;
    if (next[id] === 0) delete next[id];
    if (canFormMelds(next)) return true;
  }

  // Option 2: sequence (only for suited tiles, n-1, n, n+1)
  if ('mps'.includes(id[0]) && id.length === 2) {
    const num = parseInt(id.slice(1));
    if (num <= 7) {
      const id2 = id[0] + (num + 1);
      const id3 = id[0] + (num + 2);
      if (counts[id2] && counts[id3]) {
        const next = { ...counts };
        next[id] -= 1;
        next[id2] -= 1;
        next[id3] -= 1;
        for (const k of [id, id2, id3]) if (next[k] === 0) delete next[k];
        if (canFormMelds(next)) return true;
      }
    }
  }
  return false;
}

// Which tiles would complete the hand? (for hints / "tenpai" display)
function winningTiles(hand13) {
  const allIds = allTileIds();

  const winners = [];
  for (const t of allIds) {
    if (isWinningHand([...hand13, t])) winners.push(t);
  }
  return winners;
}

// Simple heuristic value for keeping/discarding a tile.
// Higher = more useful to keep. Used by the AI.
function tileUsefulness(tileId, handCounts) {
  let score = 0;
  const n = handCounts[tileId] || 0;

  // Pairs/triplets are valuable
  score += (n - 1) * 8;

  if ('mps'.includes(tileId[0])) {
    const num = parseInt(tileId.slice(1));
    // neighbors for potential sequences
    for (const delta of [-2, -1, 1, 2]) {
      const neighbor = tileId[0] + (num + delta);
      if (parseInt(tileId.slice(1)) + delta >= 1 && parseInt(tileId.slice(1)) + delta <= 9) {
        score += handCounts[neighbor] ? (Math.abs(delta) === 1 ? 4 : 2) : 0;
      }
    }
    // middle tiles are more flexible
    if (num >= 3 && num <= 7) score += 2;
  } else {
    // honors: value only when paired (scored above)
    score -= 2;
  }
  return score;
}

// Best discard for a hand: least useful tile (ties broken toward honors)
function bestDiscard(hand) {
  const counts = countTiles(hand);
  let worst = hand[0];
  let worstScore = Infinity;
  for (const t of hand) {
    const s = tileUsefulness(t, counts);
    if (s < worstScore) {
      worstScore = s;
      worst = t;
    }
  }
  return worst;
}

// Is this hand one tile from winning? Returns the tiles that would complete it.
function waitsFor(hand) {
  return hand.length % 3 === 1 ? winningTiles(hand) : [];
}

// Coaching advice for a hand that must discard (length % 3 === 2).
// Returns { tile, waits, reason }: the suggested discard, the tiles you would then be
// waiting on (empty if not yet one away), and a plain-language reason.
function discardAdvice(hand) {
  let best = null;
  for (const t of new Set(hand)) {
    const rest = [...hand];
    rest.splice(rest.indexOf(t), 1);
    const waits = winningTiles(rest);
    if (waits.length && (!best || waits.length > best.waits.length)) best = { tile: t, waits };
  }
  if (best) {
    return { ...best, reason: 'Discarding it leaves you one tile from winning.' };
  }
  const tile = bestDiscard(hand);
  const counts = countTiles(hand);
  let reason;
  if (isHonor(tile)) {
    reason = 'A single wind or dragon cannot join a sequence, so it only helps if you draw two more.';
  } else {
    const n = parseInt(tile.slice(1));
    const near = [-2, -1, 1, 2].some(d => counts[tile[0] + (n + d)]);
    if (!near && (n === 1 || n === 9)) reason = 'A lone 1 or 9 sits at the end of its suit, so few tiles connect to it.';
    else if (!near) reason = 'Nothing else in your hand is close enough to connect with it.';
    else reason = 'It connects to less of your hand than anything else.';
  }
  return { tile, waits: [], reason };
}
