// coach.js — says in plain words why a move is good
//
// The engine picks the best move; this file finds facts that explain it.
// Every sentence is built from features(), so it can only claim what is on the
// board. Load after rules.js. Positions are seen by the player who moved: `after`
// is not flipped.

const coach = (() => {
  // Classic scripts share one scope, so the rules stay behind this one name.
  const R = typeof module !== 'undefined' ? require('./rules.js')
    : { BAR, flip, checkersOff, opponentOff, pipCount, opponentPipCount, stepsFor, applyStep };

  // ---------- Shots ----------

  // Positions reached by playing `dice` in order, one list per step.
  // Doubles are played from the back forward: any set of equal steps can be put
  // in that order, and trying only one order keeps them fast.
  function reach(pos, dice) {
    let level = [{ pos, last: R.BAR }];
    return dice.map((die, n) => {
      const next = [];
      for (const { pos: p, last } of level) {
        for (const s of R.stepsFor(p, die)) {
          if (die === dice[n - 1] && s.from > last) continue;
          next.push({ pos: R.applyStep(p, s), last: s.from });
        }
      }
      level = next;
      return next.map(x => x.pos);
    });
  }

  // Every position a roll can end in (same dice rules as legalSequences).
  function results(pos, high, low) {
    if (high === low) {
      return reach(pos, [high, high, high, high]).filter(l => l.length).pop() || [];
    }
    const [h1, h2] = reach(pos, [high, low]), [l1, l2] = reach(pos, [low, high]);
    if (h2.length || l2.length) return [...h2, ...l2];
    return h1.length ? h1 : l1;
  }

  // How many of the 36 rolls let the opponent hit a lone checker next turn, on
  // points 1 to `top`. A checker hit further back than FAR has little to lose:
  // it is sent back fewer than 10 steps.
  const FAR = 15;
  function shots(pos, top = 24) {
    const alone = lone(pos).filter(i => i <= top);
    if (!alone.length || !contact(pos)) return 0;
    const them = R.flip(pos);
    // how far each of their checkers is from each lone checker
    const gaps = new Set(alone.flatMap(i => pos.slice(0, i).flatMap((n, j) => n < 0 ? [i - j] : [])));
    let count = 0;
    for (let high = 1; high <= 6; high++) {
      for (let low = 1; low <= high; low++) {
        const reachable = high === low ? [1, 2, 3, 4].map(n => n * high) : [high, low, high + low];
        if (!reachable.some(d => gaps.has(d))) continue; // too far or too near, skip the slow part
        // our lone checker is gone from its point only if it was hit
        if (results(them, high, low).some(p => alone.some(i => p[25 - i] >= 0))) count += high === low ? 1 : 2;
      }
    }
    return count;
  }

  // ---------- Facts ----------

  const POINTS = Array.from({ length: 24 }, (_, i) => i + 1);
  const lone = pos => POINTS.filter(i => pos[i] === 1);
  const held = pos => POINTS.filter(i => pos[i] >= 2);
  const count = (pos, from, to) => pos.slice(from, to + 1).reduce((a, n) => a + Math.max(0, n), 0);
  const theirsBehind = (pos, i) => pos.slice(0, i).some(n => n < 0);

  // Can the two sides still meet? If not, it is a pure race.
  function contact(pos) {
    const rear = pos.findLastIndex(n => n > 0);
    return rear > 0 && theirsBehind(pos, rear);
  }

  // The longest run of points held in a row, as { from, length }.
  function longestRun(pos) {
    let best = { from: 0, length: 0 };
    for (let i = 1; i <= 24; i++) {
      let n = 0;
      while (i + n <= 24 && pos[i + n] >= 2) n++;
      if (n > best.length) best = { from: i, length: n };
    }
    return best;
  }

  function features(before, after) {
    const was = held(before), now = held(after);
    const back = pos => count(pos, 19, R.BAR);
    return {
      moved: before.join() !== after.join(),
      won: R.checkersOff(after) === 15,
      hits: before[0] - after[0],
      hitPoints: POINTS.filter(i => before[i] === -1 && after[i] >= 0),
      pointsMade: now.filter(i => !was.includes(i)),
      pointsBroken: was.filter(i => !now.includes(i)),
      loneBefore: lone(before), loneAfter: lone(after),
      shotsBefore: shots(before), shotsAfter: shots(after), // any hit
      costlyBefore: shots(before, FAR), costlyAfter: shots(after, FAR), // sent back 10 steps or more
      entered: before[R.BAR] - after[R.BAR],
      stillOnBar: after[R.BAR],
      backBefore: back(before), backAfter: back(after),
      backCheckersMoved: Math.max(0, back(before) - back(after)), // out of their home board
      borneOff: R.checkersOff(after) - R.checkersOff(before),
      contactBefore: contact(before), contactAfter: contact(after),
      race: !contact(after),
      runBefore: longestRun(before), runAfter: longestRun(after),
      homePoints: now.filter(i => i <= 6).length,
      outsideBefore: count(before, 7, R.BAR), outsideAfter: count(after, 7, R.BAR),
      nearHomeBefore: count(before, 7, 11), nearHomeAfter: count(after, 7, 11),
      gapsFilled: [1, 2, 3, 4, 5, 6].filter(i => before[i] === 0 && after[i] > 0),
      lead: R.opponentPipCount(after) - R.pipCount(after), // pips ahead, negative if behind
    };
  }

  // ---------- Words ----------

  const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const number = n => WORDS[n] || String(n);
  const checkers = n => n === 1 ? 'a checker' : `${number(n)} checkers`;
  const rolls = n => `${n} of 36 rolls`;
  const list = a => a.join(' and ');
  function pointName(i) {
    return i <= 12 ? `your ${i}-point` : `the ${i}-point`; // the numbers printed on the board
  }

  // Rough worth of holding each point, only to choose what to mention first.
  const WORTH = [0, 25, 40, 60, 80, 82, 75, 75, 50, 50, 48, 45, 35,
    35, 35, 35, 35, 35, 65, 50, 78, 70, 45, 30, 30];
  const byWorth = points => [...points].sort((a, b) => WORTH[b] - WORTH[a]);

  const costly = 'can send a checker back 10 steps or more';
  function riskText(f) {
    if (!f.costlyAfter) return 'Some rolls can hit you, but only near the start of your path, so you would lose little.';
    if (f.costlyAfter < f.shotsAfter) {
      return f.costlyAfter < f.costlyBefore ? `The risk drops from ${f.costlyBefore} to ${rolls(f.costlyAfter)} that ${costly}.` : `The risk: ${rolls(f.costlyAfter)} ${costly}.`;
    }
    if (f.pointsMade.length && !f.hits && f.shotsAfter >= f.shotsBefore) {
      return `The risk: ${rolls(f.shotsAfter)} can hit a lone checker elsewhere.`;
    }
    if (f.shotsAfter < f.shotsBefore) {
      return `The risk drops from ${f.shotsBefore} to ${rolls(f.shotsAfter)} that can hit you.`;
    }
    return `The risk: ${rolls(f.shotsAfter)} can hit you.`;
  }

  // What a newly made point does, in one sentence.
  function pointReason(f, after, i) {
    const { from, length } = f.runAfter;
    const inRun = i >= from && i < from + length;
    if (inRun && length >= 3 && theirsBehind(after, from)) {
      return `${i === 7 ? 'This is the 7-point, just outside your home board, and you' : 'You'} now hold ${number(length)} points in a row, a wall that ${length >= 6 ? 'their checkers behind it cannot pass' : 'is hard for their checkers behind it to pass'}.`;
    }
    if (i >= 19) return 'Two checkers together cannot be hit, and you now have a safe place to enter if another checker is hit.';
    if (theirsBehind(after, i)) {
      if (i === 7) return 'Two checkers on the 7-point are safe there and block their checkers behind it.';
      if (i <= 6) return 'Two checkers together are safe, and they take a landing spot in your home board away from your opponent.';
      return 'Two checkers together are safe, and your opponent cannot land there.';
    }
    return 'Two checkers together cannot be hit, so they are safe there.';
  }

  function hitReason(f) {
    const far = f.hitPoints[f.hitPoints.length - 1]; // the one that loses the most ground
    if (f.hits > 1) return `${f.hits === 2 ? 'Both of their checkers' : `All ${number(f.hits)} checkers`} go to the bar and must enter before your opponent can move anything else.`;
    const on = `Their checker on ${pointName(far)} goes to the bar`;
    if (f.homePoints === 6) return `${on} and cannot enter while you hold all six points in your home board.`;
    if (f.homePoints >= 3) return `${on}, and you hold ${number(f.homePoints)} of the six points where it could enter.`;
    if (far >= 13) return `${on} and has to travel those ${far} steps again.`;
    return `${on} and must enter before they can move anything else.`;
  }

  // Everything worth saying about the move: { score, title, text }, best first.
  function reasons(f, before, after) {
    const out = [];
    const add = (score, title, text, ...nudge) => out.push({ score, title, text, nudge }); // nudge: a title and a question that leave the move for you to find
    const made = byWorth(f.pointsMade), top = made[0];
    const theirLone = before.filter((n, i) => i >= 1 && i <= 24 && n === -1).length;

    if (f.hits) {
      const on = f.hitPoints.filter(i => after[i] >= 2);
      const title = on.length ? `Hit and make ${pointName(byWorth(on)[0])}`
        : f.hits > 1 ? `Hit ${number(f.hits)} lone checkers`
        : theirLone === 1 ? 'Hit the lone checker' : 'Hit a lone checker';
      add(100, title, hitReason(f), theirLone === 1 ? 'One of their checkers is alone' : 'Some of their checkers are alone',
        on.length ? `Can you hit ${theirLone === 1 ? 'it' : 'one'} and land there with two of your own?` : `Can you reach ${theirLone === 1 ? 'it' : 'one'} with this roll?`);
    }
    if (f.borneOff) {
      const left = 15 - R.checkersOff(after);
      add(90, `Take ${checkers(f.borneOff)} off`,
        `That leaves ${left === 1 ? 'one checker' : `${number(left)} checkers`} to take off.`,
        'Time to take checkers off', 'Look at which of your checkers can leave the board with this roll.');
    }
    if (f.contactBefore && f.race) {
      add(f.lead > 0 ? 88 : 42, f.lead > 0 ? 'Turn it into a race' : 'Get past their checkers',
        f.lead > 0
          ? `The two sides have passed each other, so nobody can be hit, and you have ${f.lead} fewer ${f.lead === 1 ? 'step' : 'steps'} left than they do.`
          : 'The two sides have passed each other, so nobody can be hit from here on.',
        'Look at the checkers that still have to get past', 'Could this roll bring all of them past the other side?');
    }
    if (top && !f.race) {
      const useful = made.filter(i => WORTH[i] >= 45);
      const names = (useful.length ? useful : made).slice(0, 2);
      const lost = Math.max(0, ...f.pointsBroken.map(i => WORTH[i]));
      let score = theirsBehind(after, top) ? WORTH[top] : 30;
      if (lost >= WORTH[top]) score = Math.min(score, 34); // no better than what it gave up
      add(score, `Make ${list(names.map(pointName))}`, pointReason(f, after, top),
        'Look for a new point', 'Two of your checkers can end up together on a point you do not hold yet. Which one would help you most?');
    }
    if (f.backCheckersMoved && !f.race) {
      const n = f.backCheckersMoved, who = n === 1 ? 'a back checker' : `${number(n)} back checkers`;
      const it = n === 1 ? 'It is' : 'They are', nudge = ['Look at your back checkers', 'Is this a good moment to bring any of them out of their home board?'];
      if (f.entered) {
        add(64, 'Enter and get moving', `You come in from the bar and have ${n === 1 ? 'one fewer checker' : `${number(n)} fewer checkers`} left to bring out of their home board.`,
          'You have to enter first', 'After that, look at your back checkers. Can any of them get out of their home board?');
      } else if (f.shotsAfter === 0) {
        add(64, `Run ${who} to safety`, `${it} out of their home board, and no roll can hit you next turn.`, ...nudge);
      } else {
        add(56, `Run ${who}`, `${it} out of their home board, where back checkers can get trapped.`, ...nudge);
      }
    }
    const rear = before.findLastIndex(n => n > 0);
    if (!f.race && f.shotsAfter === 0 && rear <= 18 && f.pointsBroken.includes(rear) && after[rear] === 0) {
      add(59, `Clear ${pointName(rear)}`, 'You leave no straggler behind there, and no roll can hit you next turn.',
        'Look at your checkers furthest from home', 'Can they move on together, with none left behind?');
    }
    if (!f.shotsAfter && f.shotsBefore >= 4) {
      add(58, 'Get to safety', `Before this move ${rolls(f.shotsBefore)} could hit you, and now none can.`,
        'Look for safety', `As things stand, ${rolls(f.shotsBefore)} can hit you. Can you bring that down to none?`);
    } else if (f.shotsAfter && f.costlyBefore - f.costlyAfter >= 4) {
      add(46, 'Cut down the risk', 'Fewer rolls can send one of your checkers far back.',
        'Think about the risk', `As things stand, ${rolls(f.costlyBefore)} ${costly}. Can you bring that number down?`);
    }
    if (f.entered) {
      add(44, f.entered === 1 ? 'Enter from the bar' : `Enter ${number(f.entered)} checkers from the bar`, f.stillOnBar
        ? `You still have ${checkers(f.stillOnBar)} on the bar, which must enter before you can move anything else.`
        : 'Nothing else could move until you entered, and now all your checkers are back in play.',
        'You have to enter first', 'Nothing else can move until you do. Where can you come in, and what does each way leave you with?');
    }
    if (!f.contactBefore && !f.borneOff) {
      const home = f.outsideBefore - f.outsideAfter;
      if (home) {
        add(40, `Bring ${checkers(home)} home`, f.outsideAfter
          ? `This is a pure race, and you can start taking checkers off once the last ${f.outsideAfter === 1 ? 'one is' : `${number(f.outsideAfter)} are`} home.`
          : 'All your checkers are home now, so you can start taking them off next turn.',
          'This is a pure race', 'Nobody can be hit any more. Which of your checkers still have to come home?');
      } else if (f.outsideAfter) {
        add(39, 'Head for home', 'This is a pure race, and every checker must reach your home board before you can take any off.',
          'This is a pure race', 'Nobody can be hit any more. Which of your checkers still have to come home?');
      }
    }
    if (f.race && f.gapsFilled.length) {
      add(20, `Fill ${pointName(f.gapsFilled[f.gapsFilled.length - 1])}`, 'Spreading checkers over more points helps you use more rolls when taking them off.',
        'Look at the gaps in your home board', 'Is there an empty point you could fill?');
    }
    if (!f.race) {
      if (f.nearHomeAfter > f.nearHomeBefore && theirsBehind(after, 7)) {
        const n = f.nearHomeAfter - f.nearHomeBefore;
        add(38, `Bring ${checkers(n)} closer to home`, `${n === 1 ? 'It is' : 'They are'} now within reach of your home board, which can help you make a point there later.`,
          'Think a turn ahead', 'Which of your checkers could come closer to home, ready to make a point there later?');
      }
      // only checkers already in their home board, so entering does not count
      const movedUp = !f.entered && f.backBefore === f.backAfter
        && R.pipCount(before.map((n, i) => i >= 19 ? n : 0)) > R.pipCount(after.map((n, i) => i >= 19 ? n : 0));
      if (movedUp) add(36, 'Move up in their home board', 'Your back checkers get a little closer to escaping.',
        'Look at your back checkers', 'They may not get out this turn. Could they get into a better place to leave from?');
      if (f.outsideAfter < f.outsideBefore) {
        const n = f.outsideBefore - f.outsideAfter;
        add(24, `Bring ${checkers(n)} home`, f.outsideAfter
          ? `You now have ${number(f.outsideAfter)} ${f.outsideAfter === 1 ? 'checker' : 'checkers'} left to bring into your home board.`
          : 'All your checkers are in your home board now.',
          'Look outside your home board', 'Which of your checkers could come in with this roll?');
      }
      if (!f.pointsBroken.length && held(before).length) {
        add(10, 'Keep your points', 'You keep every point you already held.',
          'Keep what you have', 'Look for a move that leaves all of your points in place.');
      }
    }
    add(0, 'Make a quiet move', 'No single reason stands out here, but the engine rates this move highest.',
      'Nothing stands out here', 'Compare two or three moves, and ask yourself which one leaves you better placed next turn.');
    return out.sort((a, b) => b.score - a.score);
  }

  // Why the recommended move is good: { title, text }.
  function explain(before, after) {
    const f = features(before, after);
    if (!f.moved) return { title: 'No legal move', text: ['Nothing you have can move with this roll, so your turn passes.', f.shotsAfter && riskText(f)].filter(Boolean).join(' ') };
    if (f.won) return { title: `Take ${f.borneOff === 1 ? 'your last checker' : `your last ${number(f.borneOff)} checkers`} off`, text: 'That takes everything off the board and wins the game.' };
    const [first] = reasons(f, before, after);
    return { title: first.title, text: [first.text, followUp(f, first)].filter(Boolean).join(' ') };
  }

  // The same reason as a question, for someone who wants to find the move themselves
  function hint(before, after) {
    const f = features(before, after);
    if (!f.moved) return explain(before, after);
    if (f.won) return { title: 'You can finish the game', text: 'Everything you have left can come off with this roll.' };
    const [title, text] = reasons(f, before, after)[0].nudge;
    return { title, text };
  }

  // The second sentence: the risk if there is one, else the next useful fact.
  function followUp(f, first) {
    if (f.shotsAfter) return riskText(f);
    const saysSafe = /can hit you|none can|nobody can be hit/.test(first.text);
    const lost = byWorth(f.pointsBroken).filter(i => !first.title.includes(pointName(i)));
    const made = byWorth(f.pointsMade).filter(i => !first.title.includes(pointName(i)));
    if (f.race) return '';
    if ((f.hits || f.borneOff) && made.length && WORTH[made[0]] >= 45) return `It also makes ${pointName(made[0])}.`;
    if (!saysSafe && (f.shotsBefore || f.loneAfter.length)) return 'No roll can hit you next turn.';
    if (lost.length && WORTH[lost[0]] >= 45) return `This does give up ${pointName(lost[0])}.`;
    return saysSafe ? '' : 'None of your checkers is left alone.';
  }

  // ---------- Review ----------

  const LABELS = { best: 'Best move', fine: 'Slip', mistake: 'Mistake', blunder: 'Blunder' };

  const gradeOf = loss => (loss < 0.02 ? 'best' : loss < 0.05 ? 'fine' : loss < 0.10 ? 'mistake' : 'blunder');

  // Grade a played move against the engine's best. `loss` is equity lost.
  // odds: the engine's chances after each of the two, if there are any
  function compare(before, best, played, loss, odds) {
    const same = best.join() === played.join();
    const grade = same ? 'best' : gradeOf(loss);
    if (same) return { grade, label: LABELS.best, text: 'No other move was better.' };
    if (grade === 'best') return { grade, label: 'Good move', text: 'The engine rates this about the same as its own first choice.' };
    const b = features(before, best), p = features(before, played), found = differences(b, p, best, played);
    return { grade, label: LABELS[grade], text: found.length ? found.slice(0, 2).join(' ') : otherwise(b, p, before, best, played, odds, loss) };
  }

  // No plain difference stands out: say what the better move was for, and what it was worth
  function otherwise(b, p, before, best, played, odds, loss) {
    const [idea] = reasons(b, before, best), [mine] = reasons(p, before, played), out = [];
    if (idea.score && idea.title !== mine.title) out.push(`The better idea was to ${idea.title[0].toLowerCase()}${idea.title.slice(1)}. ${idea.text}`);
    if (odds && odds[0] && odds[1]) { // what makes the most difference to the points: a win counts twice, being one loss less
      const pc = x => Math.round((x || 0) * 100), gap = k => pc(odds[0][k]) - pc(odds[1][k]);
      const both = (k, does, then = '') => `The better move ${does} about ${pc(odds[0][k])} times in 100, and this one about ${pc(odds[1][k])}.${then}`;
      const [most] = [
        [2 * gap('win'), () => `The better move wins about ${pc(odds[0].win)} games in 100, and this one about ${pc(odds[1].win)}.`],
        [-gap('lose_gammon'), () => both('lose_gammon', 'loses a gammon')],
        [-gap('lose_backgammon'), () => both('lose_backgammon', 'loses a backgammon', ' That is a loss that counts three times.')],
        [gap('win_gammon'), () => both('win_gammon', 'wins a gammon')],
        [gap('win_backgammon'), () => both('win_backgammon', 'wins a backgammon', ' That is a win that counts three times.')],
      ].sort((x, y) => y[0] - x[0]);
      if (most[0] > 0) out.push(most[1]());
    }
    return out.join(' ') || (loss < .05 ? 'The two moves are nearly equal. The better one leaves your checkers slightly better placed for the next roll.' : 'The better move comes out ahead once wins, gammons and losses are all counted.');
  }

  // What was wrong with a move, without giving the better one away
  function trouble(before, best, played, odds) {
    const b = features(before, best), p = features(before, played), out = [];
    if (p.costlyAfter - b.costlyAfter >= 3) out.push(`This leaves ${rolls(p.costlyAfter)} that ${p.costlyAfter === p.shotsAfter ? 'can hit you' : costly}.`);
    const lost = byWorth(p.pointsBroken.filter(i => best[i] >= 2));
    if (lost.length && p.contactAfter) out.push(`This gives up ${pointName(lost[0])}.`);
    if (out.length) return out.join(' ');
    const [from, to] = odds.map(o => Math.round(o.win * 100));
    if (from > to) return `This loses about ${number(from - to)} more ${from - to === 1 ? 'game' : 'games'} in 100 than the better move.`;
    // from analysis.js, or as the engine gave them
    const more = (a, b) => (odds[1][a] ?? odds[1][b] ?? 0) - (odds[0][a] ?? odds[0][b] ?? 0);
    const [[, why]] = [[more('risk', 'lose_gammon'), 'You lose more gammons, and those count double.'], [more('disaster', 'lose_backgammon'), 'You lose more backgammons, and those count three times.'],
      [-more('gammon', 'win_gammon'), 'You win fewer gammons, and those count double.'], [-more('triple', 'win_backgammon'), 'You win fewer backgammons, and those count three times.']].sort((x, y) => y[0] - x[0]);
    return `The chance of winning hardly changes. ${why}`;
  }

  // What the better move had over the played one, most important first.
  function differences(b, p, best, played) {
    const out = [];
    const add = (score, text) => out.push({ score, text });
    if (b.won && !p.won) return ['The better move won the game on the spot.'];
    if (b.hits > p.hits) {
      add(100, p.hits ? `The better move hit ${number(b.hits)} lone checkers, and this one hit ${number(p.hits)}.`
        : b.hits === 1 ? `The better move hit their lone checker on ${pointName(b.hitPoints[0])}, and this one did not.`
        : `The better move hit ${number(b.hits)} lone checkers, and this one hit none.`);
    }
    if (b.borneOff > p.borneOff) {
      add(90, `The better move took ${checkers(b.borneOff)} off, and this one took off ${p.borneOff ? number(p.borneOff) : 'none'}.`);
    }
    const extra = p.costlyAfter - b.costlyAfter, plain = p.costlyAfter === p.shotsAfter && b.costlyAfter === b.shotsAfter;
    if (extra >= 3) {
      add(extra >= 10 ? 95 : 55, `This move left ${rolls(p.costlyAfter)} that ${plain ? 'can hit you' : costly}, and the better move left ${b.costlyAfter || 'none'}.`);
    }
    const missed = byWorth(b.pointsMade.filter(i => played[i] < 2 && !b.hitPoints.includes(i)));
    if (missed.length && b.contactAfter) add(WORTH[missed[0]], `The better move made ${pointName(missed[0])}, ${theirsBehind(best, missed[0]) ? 'where your opponent could not land' : 'where two checkers together would be safe'}.`);
    const dropped = byWorth(p.pointsBroken.filter(i => best[i] >= 2));
    if (dropped.length && p.contactAfter) add(WORTH[dropped[0]] - 5, `This move gave up ${pointName(dropped[0])}, and the better move kept it.`);
    if (b.race && !p.race && b.lead > 0) add(70, 'The better move got past their checkers, so nobody could be hit, and you were ahead in the race.');
    if (b.backAfter < p.backAfter && !b.race) add(52, 'The better move got more of your back checkers out of their home board.');
    if (b.entered > p.entered) add(60, 'The better move brought more checkers in from the bar.');
    if (b.race && p.race && b.outsideAfter < p.outsideAfter) add(50, 'The better move brought more checkers home, which you need before taking any off.');
    if (b.race && p.race && b.gapsFilled.length > p.gapsFilled.length) add(30, 'The better move filled more empty points in your home board, which helps you use more rolls later.');
    if (b.nearHomeAfter > p.nearHomeAfter && b.contactAfter) add(20, 'The better move brought more checkers within reach of your home board.');
    const texts = out.sort((x, y) => y.score - x.score).map(r => r.text);
    // a second sentence about the better move reads as an addition
    return texts.map((t, i) => i && texts[0].startsWith('The better move') ? t.replace(/^The better move/, 'The better move also') : t);
  }

  // ---------- Doubling ----------

  const points = n => `${n} point${n === 1 ? '' : 's'}`;
  const games = p => { const n = Math.round(p * 100); return n > 98 ? 'almost every game' : n < 2 ? 'hardly any games' : `about ${n} games in 100`; };

  // The plainest reason the player whose view this is stands well (or badly); '' if none stands out
  function standing(pos, well) {
    const lead = R.opponentPipCount(pos) - R.pipCount(pos), helps = well ? lead > 0 : lead < 0, by = `${Math.abs(lead)} step${Math.abs(lead) === 1 ? '' : 's'} ${well ? 'ahead' : 'behind'}`;
    if (!contact(pos)) return helps ? `This is a pure race, and you are ${by}.` : 'This is a pure race.';
    // a: the side that is doing well, seen from its own end of the board
    const a = well ? pos : R.flip(pos), out = -a[0], home = held(a).filter(i => i <= 6).length, { from, length } = longestRun(a);
    if (out && home >= 3) return `${well ? 'They have' : 'You have'} ${checkers(out)} on the bar, and ${well ? 'you' : 'they'} hold ${number(home)} of the six points where ${out === 1 ? 'it' : 'they'} could enter.`;
    if (length >= 4 && theirsBehind(a, from)) return `${well ? 'Your' : 'Their'} ${number(length)} points in a row are holding ${well ? 'their' : 'your'} back checkers in.`;
    return helps && Math.abs(lead) >= 8 ? `You are ${by} in the race.` : '';
  }

  // What the choice does to the match, when there is one. Chances of winning it, out of 100
  const inHundred = p => Math.round(p * 100);
  const compared = (what, a, other, b) => inHundred(a) === inHundred(b) ? 'For the match, there is almost nothing between the two choices.' : `${what} gives you about ${inHundred(a)} chances in 100 of winning the match, and ${other} about ${inHundred(b)}.`;
  // Can the player who takes this double ever use the cube? Not once winning the game wins them the match
  const cubeUseful = (match, stake) => !match || stake * 2 < match.away[1];

  // Should the player on turn double? In a match, match is the score as they see it. j: from cube.js. odds: their chances. holder: true if the
  // cube is already theirs. them: what to call the other side. Returns { title, text }.
  function offer({ j, odds, position, stake, holder, them, match }) {
    const win = `You win ${games(odds.win)} from here.`, why = standing(position, odds.win >= .5), join = (...s) => s.filter(Boolean).join(' '), Them = them[0].toUpperCase() + them.slice(1);
    if (match && j.double) {
      const free = match.away[1] <= stake, reply = j.take ? '' : `${Them} would do better to give up.`;
      return { title: 'Yes, double', text: join(win, free ? `${Them} will win the match by winning this game, whatever it is worth, so doubling costs you nothing.` : why, reply, compared('Doubling', Math.min(j.match.taken, j.match.dropped), 'waiting', j.match.hold)) };
    }
    if (match && j.take) {
      return { title: odds.win < .5 ? 'No, not now' : 'No, not yet', text: join(win, why, stake * 2 >= match.away[1] && stake < match.away[1] ? `If you double and lose, ${them} wins the match.` : '', compared('Waiting', j.match.hold, 'doubling', j.match.taken)) };
    }
    if (j.double) {
      return j.take ? { title: 'Yes, double', text: join(win, why, `${Them} should still take it, so expect to play on for ${points(stake * 2)}. ${j.last ? 'Wait, and the game may be over before your next turn.' : 'Wait, and one good roll may put you so far ahead that they would give up instead.'}`) }
        : { title: 'Yes, double', text: join(win, why, `${Them} would do better to give up, and then you win ${points(stake)} at once.`) };
    }
    if (j.tooGood) return { title: 'No, play on', text: join(win, `${games(odds.win_gammon)[0].toUpperCase()}${games(odds.win_gammon).slice(1)} are gammons, which count double. If you double, ${them} should give up, and you lose the chance of those.`) };
    if (!j.take) return { title: 'Either will do', text: join(win, `If you double, ${them} should give up. If you play on, you win just as surely.`) };
    if (odds.win < .5) return { title: 'No, not now', text: join(win, why, 'Doubling is for when you are ahead.') };
    return { title: 'No, not yet', text: join(win, why, holder ? `Only you can double while the cube is yours. That is worth keeping until you are further ahead.`
      : `If you double now, ${them} will gladly take it, and then only they can double.`) };
  }

  // Should the player who was offered a double take it? odds and position as the player who doubled sees them.
  function answer({ j, odds, position, stake, match }) {
    const win = `You still win ${games(1 - odds.win)} from here.`, why = standing(R.flip(position), odds.win < .5), join = (...s) => s.filter(Boolean).join(' ');
    const gammons = odds.win_gammon >= .2 ? `You would also lose a gammon in ${games(odds.win_gammon)}, and those count double.` : '';
    if (match) {
      const on = compared('Playing on', 1 - j.match.taken, 'giving up', 1 - j.match.dropped);
      if (inHundred(j.match.taken) === inHundred(j.match.dropped)) return { title: 'Either will do', text: join(win, why, on) };
      return j.take ? { title: 'Take it', text: join(win, why, on, cubeUseful(match, stake) ? 'The cube also becomes yours.' : '') } : { title: 'Give this one up', text: join(win.replace(' still', ''), why, gammons, on) };
    }
    return j.take ? { title: 'Take it', text: join(win, why, `Giving up loses ${points(stake)} for certain. Playing on for ${points(stake * 2)} loses less than that on average, and the cube becomes yours.`) }
      : { title: 'Give this one up', text: join(win.replace(' still', ''), why, gammons, `Playing on for ${points(stake * 2)} would lose more on average than the ${points(stake)} you give up now.`) };
  }

  // How a choice about doubling compares with the best one. choice: 'double', 'wait', 'take' or 'drop'
  function judged(choice, loss, about) {
    const grade = gradeOf(loss), ok = loss < .05, asked = choice === 'double' || choice === 'wait';
    const { text } = asked ? offer(about) : answer(about);
    const early = !about.j.tooGood;
    const title = { double: ok ? 'A good time to double' : early ? 'Too early to double' : 'Better to play on', wait: ok ? 'Right to wait' : 'You could have doubled', take: ok ? 'Right to take it' : 'Better to give up', drop: ok ? 'Right to give up' : 'You could have taken it' }[choice];
    const close = ok && (asked ? about.j.double !== (choice === 'double') : about.j.take !== (choice === 'take'));
    return { grade, title: close ? 'A close choice' : title, text: close ? 'There is almost nothing between the two choices here.' : text };
  }

  return { points, offer, answer, judged, standing, shots, features, explain, hint, compare, trouble, gradeOf, LABELS };
})();

if (typeof module !== 'undefined') module.exports = { coach };
