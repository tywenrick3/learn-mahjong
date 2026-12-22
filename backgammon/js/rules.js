// rules.js — backgammon rules: legal turns, bearing off, results
//
// A position is 26 numbers seen by the player about to move ("the mover"):
//   1..24  points; positive = mover's checkers, negative = opponent's
//   25     mover's bar        0  opponent's bar (zero or negative)
// The mover travels from 24 down to 1 and bears off from 1..6.
// This is the same layout wildbg uses. Call flip() to hand over the turn.

const START_POSITION = [
  0, -2, 0, 0, 0, 0, 5, 0, 3, 0, 0, 0, -5,
  5, 0, 0, 0, -3, 0, -5, 0, 0, 0, 0, 2, 0];
const BAR = 25;
const OFF = 0; // the `to` of a step that bears a checker off

// The same position seen from the other side of the board.
function flip(pos) { return pos.map((_, i) => -pos[25 - i] || 0); }

function onBoard(pos, sign = 1) {
  return pos.reduce((a, n) => a + Math.max(0, n * sign), 0);
}
const checkersOff = pos => 15 - onBoard(pos);
const opponentOff = pos => 15 - onBoard(pos, -1);

// Distance left to travel, for the mover and the opponent.
function pipCount(pos) { return pos.reduce((a, n, i) => a + Math.max(0, n) * i, 0); }
function opponentPipCount(pos) { return pipCount(flip(pos)); }

// Where a checker on `from` lands with this die: a point, OFF, or null if not allowed.
function landing(pos, from, die) {
  if (!(pos[from] > 0)) return null;
  if (from !== BAR && pos[BAR] > 0) return null; // must enter from the bar first
  const to = from - die;
  if (to >= 1) return pos[to] >= -1 ? to : null; // two or more opposing checkers block
  for (let i = 7; i <= BAR; i++) if (pos[i] > 0) return null; // not all home yet
  if (to === 0) return OFF;
  // a larger die may only bear off the rearmost checker
  for (let i = from + 1; i <= 6; i++) if (pos[i] > 0) return null;
  return OFF;
}

// Play one step known to be legal. Returns a new position.
function applyStep(pos, { from, to }) {
  const next = [...pos];
  next[from]--;
  if (to !== OFF) {
    if (next[to] === -1) { next[to] = 0; next[0]--; } // hit
    next[to]++;
  }
  return next;
}

// Every legal single step with one die: [{ from, to, die }]
function stepsFor(pos, die) {
  const out = [];
  for (let from = BAR; from >= 1; from--) {
    const to = landing(pos, from, die);
    if (to !== null) out.push({ from, to, die });
  }
  return out;
}

// Every legal way to play a roll, as { steps, position }, including different
// orders that reach the same position (the board needs them to follow clicks).
// Applies the "use as many dice as you can, else the larger one" rule.
// A roll with no legal move gives one entry with no steps.
function legalSequences(pos, d1, d2) {
  const orders = d1 === d2 ? [[d1, d1, d1, d1]] : [[d1, d2], [d2, d1]];
  let found = [];
  const walk = (p, dice, steps) => {
    const options = dice.length ? stepsFor(p, dice[0]) : [];
    if (!options.length) { found.push({ steps, position: p }); return; }
    for (const s of options) walk(applyStep(p, s), dice.slice(1), [...steps, s]);
  };
  orders.forEach(dice => walk(pos, dice, []));
  const most = Math.max(...found.map(f => f.steps.length));
  // bearing off the last checker wins at once, whatever dice are left
  const won = f => checkersOff(f.position) === 15;
  found = found.filter(f => f.steps.length === most || won(f));
  if (most === 0) return [found[0]];
  if (most === 1 && d1 !== d2) {
    const high = found.filter(f => f.steps[0].die === Math.max(d1, d2) || won(f));
    if (high.length) return high;
  }
  return found;
}

// Legal turns with one entry per resulting position.
function legalTurns(pos, d1, d2) {
  const byPosition = new Map();
  for (const t of legalSequences(pos, d1, d2)) {
    const key = t.position.join();
    if (!byPosition.has(key)) byPosition.set(key, t);
  }
  return [...byPosition.values()];
}

// Which steps may come next, given the steps already played this turn.
function nextSteps(pos, d1, d2, played = []) {
  const same = (a, b) => a.from === b.from && a.to === b.to && a.die === b.die;
  const seen = new Set();
  return legalSequences(pos, d1, d2)
    .filter(t => played.every((s, i) => t.steps[i] && same(s, t.steps[i])))
    .map(t => t.steps[played.length])
    .filter(s => {
      const key = s && `${s.from}/${s.to}/${s.die}`;
      if (!s || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// After the mover's turn: 0 while the game goes on, else 1 for a win,
// 2 for a gammon, 3 for a backgammon.
function winValue(pos) {
  if (checkersOff(pos) < 15) return 0;
  if (opponentOff(pos) > 0) return 1;
  // still on the bar or in the winner's home board
  for (let i = 0; i <= 6; i++) if (pos[i] < 0) return 3;
  return 2;
}

if (typeof module !== 'undefined') {
  module.exports = {
    START_POSITION, BAR, OFF, flip, checkersOff, opponentOff, pipCount, opponentPipCount,
    landing, applyStep, stepsFor, legalSequences, legalTurns, nextSteps, winValue,
  };
}
