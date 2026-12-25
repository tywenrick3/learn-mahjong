// game.js — the flow of one backgammon game: rolling, moving, undo, passing play
//
// Load after rules.js. There are no timers and no DOM here: the page asks what is
// allowed, calls roll/play/undo/finish, and plays the computer's turns itself.
// Positions use the layout in rules.js, seen by the player on turn.
//
// With the doubling cube, the player on turn may offer to double before rolling.
// `doubles` lists every offer: { at: turns played before it, player, taken }, with
// taken null while the other player decides. Whoever takes has the next say.
//
// A game can be part of a match, played until someone has enough points. `match` is
// { to, score, crawford }: what is needed, what each player had when this game began, and
// whether it is the one game without doubling, played as soon as someone needs one point.

(() => {
  // Everything stays inside this function: classic scripts share one scope, so
  // declaring a name from rules.js at the top level would break the page.
  const inNode = typeof module !== 'undefined';
  const rules = inNode ? require('./rules.js')
    : { START_POSITION, flip, applyStep, nextSteps, winValue };

  const SAVE_VERSION = 1;

  const copy = data => JSON.parse(JSON.stringify(data));
  const isDie = n => Number.isInteger(n) && n >= 1 && n <= 6;
  const isDice = d => Array.isArray(d) && d.length === 2 && isDie(d[0]) && isDie(d[1]);

  const LENGTHS = [3, 5, 7];

  // A match as it can stand before a game, or null
  function matchOf(m) {
    if (!m || !LENGTHS.includes(m.to) || !Array.isArray(m.score) || m.score.length !== 2 || typeof m.crawford !== 'boolean') return null;
    const { to, crawford } = m, score = [...m.score], [low, high] = [Math.min(...score), Math.max(...score)];
    if (!score.every(n => Number.isInteger(n) && n >= 0 && n < to)) return null;
    if (crawford ? high !== to - 1 || low === high : high === to - 1 && !low) return null;
    return { to, score, crawford };
  }

  // Same plain data, with nothing missing and nothing extra.
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(k => same(a[k], b[k]));
  }

  class BackgammonGame {
    constructor({ random = Math.random, onChange = null, cubed = false, match = null } = {}) {
      this.cubed = cubed;
      this.match = matchOf(match);
      this.random = random;
      this.onChange = onChange;
      let opening;
      do opening = this.rollDice(); while (opening[0] === opening[1]);
      this.begin(opening);
    }

    // Set up the board. The higher opening die goes first and plays both dice.
    begin(opening) {
      this.opening = [...opening];
      this.turn = opening[0] > opening[1] ? 0 : 1;
      this.record = [];
      this.doubles = [];
      this.result = null;
      this.waitForRoll(rules.START_POSITION);
      this.startMove(opening);
    }

    waitForRoll(position) {
      this.phase = 'roll';
      this.dice = null;
      this.start = [...position];
      this.position = [...position];
      this.steps = [];
    }

    startMove(dice) {
      this.phase = 'move';
      this.dice = [...dice];
    }

    rollDice() {
      const die = () => 1 + Math.floor(this.random() * 6);
      return [die(), die()];
    }

    changed() {
      if (this.onChange) this.onChange(this);
      return true;
    }

    // --- The doubling cube ---
    get stake() { return 2 ** this.doubles.filter(d => d.taken).length; }

    // Who may double next: 0, 1, or null while the cube is in the middle
    get holder() {
      const taken = this.doubles.filter(d => d.taken);
      return taken.length ? 1 - taken[taken.length - 1].player : null;
    }

    canDouble() { return this.cubed && this.phase === 'roll' && this.holder !== 1 - this.turn && this.canTurn(this.turn) && !this.justDoubled(); }
    // Is there any point in this player doubling from this stake? Not once winning the game wins the match
    canTurn(player, stake = this.stake) { return stake < 64 && !(this.match && (this.match.crawford || stake >= this.away(player))); }
    justDoubled() { const last = this.doubles[this.doubles.length - 1]; return Boolean(last) && last.at === this.record.length; }

    double() {
      if (!this.canDouble()) return false;
      this.phase = 'offer'; // the turn stays with the player who doubled
      this.doubles.push({ at: this.record.length, player: this.turn, taken: null });
      return this.changed();
    }

    // The other player takes the double, or gives up the game at the stake before it
    answer(taken) {
      if (this.phase !== 'offer' || typeof taken !== 'boolean') return false;
      this.doubles[this.doubles.length - 1].taken = taken;
      this.phase = taken ? 'roll' : 'over';
      if (!taken) this.result = { winner: this.turn, value: 1, passed: true };
      return this.changed();
    }

    // The cube as it lay before turn i was rolled: { stake, holder, offer }, where offer is
    // the double made there, if any
    cubeBefore(i) {
      const taken = this.doubles.filter(d => d.taken && d.at < i);
      return { stake: 2 ** taken.length, holder: taken.length ? 1 - taken[taken.length - 1].player : null, offer: this.doubles.find(d => d.at === i) || null };
    }

    // The points a finished game is worth
    points() { return this.result ? this.result.value * this.stake : 0; }

    // --- The match ---
    static newMatch(to) { return matchOf({ to, score: [0, 0], crawford: false }); }
    // What this player still needed when the game began
    away(player) { return this.match.to - this.match.score[player]; }

    // The score with this game counted, if it is over
    tally() {
      const { score, to } = this.match, won = this.result && this.result.winner;
      return score.map((n, i) => (i === won ? Math.min(to, n + this.points()) : n));
    }
    matchWon() { return Boolean(this.match && this.result) && this.tally().includes(this.match.to); }

    // The match as the next game finds it, or null when it is over
    nextMatch() {
      if (!this.match || !this.result || this.matchWon()) return null;
      const { to, score } = this.match, now = this.tally(), close = s => s.includes(to - 1);
      return { to, score: now, crawford: close(now) && !close(score) };
    }

    // What cube.js needs to know about the score, as this player sees it
    matchFor(player, stake = this.stake) {
      return this.match && { away: [this.away(player), this.away(1 - player)], crawford: this.match.crawford, stake };
    }
    // The same for turn i of the record, with any double before its roll
    matchAt(i) { return this.matchFor(this.record[i].player, 2 ** this.doubles.filter(d => d.taken && d.at <= i).length); }

    // --- What the player on turn can do ---
    // dice: only when they were rolled in the other player's browser
    roll(given) {
      if (this.phase !== 'roll') return false;
      const dice = given === undefined ? this.rollDice() : given;
      if (!isDice(dice)) return false;
      this.startMove(dice);
      return this.changed();
    }

    // Legal next steps now: [{ from, to, die }]
    options() {
      if (this.phase !== 'move') return [];
      return rules.nextSteps(this.start, ...this.dice, this.steps);
    }

    // If either die makes this step, the smaller one is used.
    play(from, to) {
      const matches = this.options().filter(s => s.from === from && s.to === to);
      if (!matches.length) return false;
      this.take(matches.reduce((a, b) => (b.die < a.die ? b : a)));
      return this.changed();
    }

    // Play one step known to be legal.
    take(step) {
      this.steps = [...this.steps, step];
      this.position = rules.applyStep(this.position, step);
    }

    undo() {
      if (this.phase !== 'move' || !this.steps.length) return false;
      this.steps = this.steps.slice(0, -1);
      this.position = this.steps.reduce(rules.applyStep, [...this.start]);
      return this.changed();
    }

    // True once no more dice can be used, including when there was no move at all.
    canFinish() { return this.phase === 'move' && !this.options().length; }

    finish() {
      if (!this.canFinish()) return false;
      this.record.push(copy({
        player: this.turn, dice: this.dice, before: this.start, steps: this.steps, after: this.position,
      }));
      const value = rules.winValue(this.position);
      if (value) {
        // the turn stays with the winner; the last roll and steps are in the record
        this.waitForRoll(this.position);
        this.phase = 'over';
        this.result = { winner: this.turn, value };
      } else {
        this.turn = 1 - this.turn;
        this.waitForRoll(rules.flip(this.position));
      }
      return this.changed();
    }

    // --- What to show ---
    diceLeft() {
      if (this.phase !== 'move') return [];
      const [a, b] = this.dice;
      const left = a === b ? [a, a, a, a] : [a, b];
      for (const s of this.steps) left.splice(left.indexOf(s.die), 1);
      return left;
    }

    board(viewer = 0) {
      return viewer === this.turn ? [...this.position] : rules.flip(this.position);
    }

    // --- Saving ---
    toJSON() {
      const { phase, turn, dice, start, position, steps, record, result, opening } = this;
      return copy({
        version: SAVE_VERSION, phase, turn, dice, start, position, steps, record, result, opening,
        ...(this.cubed && { cubed: true, doubles: this.doubles }), // games without the cube are saved as they always were
        ...(this.match && { match: this.match }),
      });
    }

    // Rebuilds the game by playing the saved one again through the rules, then
    // checks that it ends up exactly as saved. Returns null if anything is off.
    static fromJSON(data, { random = Math.random, onChange = null } = {}) {
      if (!data || data.version !== SAVE_VERSION || !Array.isArray(data.record)) return null;
      if (!isDice(data.opening) || data.opening[0] === data.opening[1]) return null;
      const game = new BackgammonGame({ cubed: data.cubed === true, match: data.match });
      const offers = game.cubed ? data.doubles : [];
      if (!Array.isArray(offers)) return null;
      game.begin(data.opening);
      for (const turn of data.record) {
        if (!turn || !game.redouble(offers) || !game.replay(turn.dice, turn.steps) || !game.finish()) return null;
      }
      if (!game.redouble(offers)) return null;
      if (data.phase === 'move' && !game.replay(data.dice, data.steps)) return null;
      if (!same(game.toJSON(), data)) return null;
      game.random = random;
      game.onChange = onChange;
      return game;
    }

    // Repeat the offer made at this point of a saved game, if there was one
    redouble(offers) {
      const d = offers[this.doubles.length];
      if (!d || d.at !== this.record.length) return true;
      return this.double() && (d.taken === null || this.answer(d.taken));
    }

    // The whole game as a short list of rolls and steps, small enough to send
    pack() {
      const line = (dice, steps) => [...dice, ...steps.flatMap(s => [s.from, s.to, s.die])];
      return { opening: [...this.opening], turns: this.record.map(t => line(t.dice, t.steps)), now: this.phase === 'move' ? line(this.dice, this.steps) : null,
        ...(this.cubed && { doubles: this.doubles.map(d => [d.at, d.taken]) }), ...(this.match && { match: copy(this.match) }) };
    }

    // Plays a packed game again through the rules. Returns null if anything is not legal.
    static unpack(data, { random = Math.random } = {}) {
      if (!data || !isDice(data.opening) || data.opening[0] === data.opening[1] || !Array.isArray(data.turns) || data.turns.length > 2000) return null;
      const cubed = data.doubles !== undefined;
      if (cubed && (!Array.isArray(data.doubles) || data.doubles.length > 7 || !data.doubles.every(Array.isArray))) return null;
      if (data.match !== undefined && !matchOf(data.match)) return null;
      const offers = cubed ? data.doubles.map(([at, taken]) => ({ at, taken })) : [];
      const game = new BackgammonGame({ random, cubed, match: data.match });
      game.begin(data.opening);
      const again = line => {
        if (!Array.isArray(line) || line.length % 3 !== 2 || line.length > 14) return false;
        const steps = [];
        for (let i = 2; i < line.length; i += 3) steps.push({ from: line[i], to: line[i + 1], die: line[i + 2] });
        if (game.phase === 'move' && !same(line.slice(0, 2), game.dice)) return false; // the first turn plays the opening dice
        return game.replay(line.slice(0, 2), steps);
      };
      for (const line of data.turns) if (!game.redouble(offers) || !again(line) || !game.finish()) return null;
      if (!game.redouble(offers) || game.doubles.length !== offers.length) return null;
      if (data.now ? !again(data.now) : game.phase === 'move') return null;
      return game;
    }

    // Play a saved roll and its steps. Returns false if they are not legal.
    replay(dice, steps) {
      if (this.phase === 'over' || this.phase === 'offer' || !isDice(dice) || !Array.isArray(steps)) return false;
      if (this.phase === 'roll') this.startMove(dice); // the first turn already has its dice
      for (const saved of steps) {
        const step = this.options().find(s => same(s, saved));
        if (!step) return false;
        this.take(step);
      }
      return true;
    }
  }

  if (inNode) module.exports = { BackgammonGame };
  else globalThis.BackgammonGame = BackgammonGame;
})();
