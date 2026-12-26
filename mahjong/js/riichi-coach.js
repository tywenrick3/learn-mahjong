// riichi-coach.js — what the coach says in full riichi. It weighs a move as the computer players do
// (players.js, with no leaning), and only from what you can see. It waits to be asked, hints
// before it answers, and after a move speaks up only when the difference was clear.
// Each sentence is checked by mahjong/test/riichi-claims.js: new wording needs a check there.

const guide = (() => {
  const { at, IDS, counts, end } = yaku, { far, keysOf, suitOf } = think, lean = players.LEANS.even;
  const CLEAR = 320; // points a round, on average, that make a difference worth mentioning
  const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], word = n => WORDS[n] || n;
  const many = (n, one, more = `${one}s`) => `${word(n)} ${n === 1 ? one : more}`, cap = s => s[0].toUpperCase() + s.slice(1);
  const and = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
  const called = t => tileName(IDS[t]), SUIT = ['Characters', 'Dots', 'Bamboo'], ALL = IDS.map((_, t) => t);
  const without = (hand, ...tiles) => { const h = [...hand]; for (const t of tiles) h.splice(h.indexOf(t), 1); return h; };
  const shut = melds => melds.every(m => m.closed), honour = t => t > 26;

  // ---- how far a hand is from winning ----
  // Seven pairs counts too, while nothing has been called. 0 is one tile from winning
  function dist(c, melds) {
    const usual = far(keysOf(c), 4 - melds.length);
    return melds.length ? usual : Math.min(usual, 6 - c.reduce((n, x) => n + (x > 1), 0) + Math.max(0, 7 - c.reduce((n, x) => n + (x > 0), 0)));
  }
  // { away, helps: [tiles that bring it closer], count: how many of them nobody has shown }
  function near(v, hand, melds) {
    const c = counts(hand), away = dist(c, melds), helps = away ? ALL.filter(t => { if (v.left[t] < 1 || c[t] > 3) return false; c[t]++; const d = dist(c, melds); c[t]--; return d < away; }) : yaku.waits(hand, melds).filter(t => v.left[t] > 0);
    return { away, helps, count: helps.reduce((n, t) => n + v.left[t], 0) };
  }
  const setOf = m => { const t = Math.min(...m.tiles.map(at)); return { t, run: m.type === 'chi' }; };
  const scoring = v => [...new Set([31, 32, 33, at(`w${v.wind}`), at(`w${v.roundWind}`)])];
  // What a finished hand would score if this tile were discarded, without riichi: null for no pattern
  const scored = (v, hand, melds, t, more = {}) => yaku.score({ hand: [...hand, IDS[t]], melds, tile: IDS[t], seat: v.wind, round: v.roundWind, dora: v.signs, ...more });

  // Every tile you could throw, best first
  function judge(v, barred = []) {
    return players.rate(v, v.hand, v.melds, barred, lean).map(m => { const n = near(v, without(v.hand, m.tile), v.melds); return { ...m, t: at(m.tile), plan: m.plan, steps: m.away, ...n }; });
  }

  // ---- what the hand is heading for ----
  // { text, fits(t) }, or null when there is nothing worth saying
  function aim(v, m, hand = v.hand, melds = v.melds) {
    const closed = shut(melds), c = counts(hand), sets = melds.map(setOf), all = hand.map(at), strays = f => all.filter(t => !f(t)).length;
    const one = (f, text) => strays(f) > 5 ? null : { text, fits: f };
    if (m.plan === 'half') return one(t => suitOf(t) === m.suit || honour(t), `Your hand leans toward ${SUIT[m.suit]}. One suit with winds and dragons is a pattern worth ${closed ? 3 : 2} han.`);
    if (m.plan === 'full') return one(t => suitOf(t) === m.suit, `Your hand leans toward ${SUIT[m.suit]}. A hand all in one suit is a pattern worth ${closed ? 6 : 5} han.`);
    if (m.plan === 'triplets' && all.length && new Set(all.filter(t => c[t] > 1)).size + sets.length > 3) return { text: 'You have several pairs or triplets. A hand of all triplets is a pattern worth 2 han.', fits: t => c[t] > 1 };
    if (m.plan === 'pairs') return { text: `You have ${many(c.filter(n => n > 1).length, 'pair')}. Seven different pairs is a hand of its own, worth 2 han.`, fits: t => c[t] === 2 };
    if (m.plan === 'orphans') return { text: `You have ${word(ALL.filter(t => end(t) && c[t]).length)} different 1s, 9s, winds and dragons. One of each and a pair of any is the biggest kind of hand.`, fits: t => end(t) };
    if (m.plan === 'simples') return one(t => !end(t), closed ? 'A hand with only 2s to 8s is a pattern worth 1 han.' : 'You have called, so you need a pattern. A hand with only 2s to 8s is one.');
    return null;
  }

  // ---- danger ----
  const SETS = ['no sets', 'one set', 'two sets', 'three sets', 'four sets'], open = o => o.melds.filter(m => !m.closed).length;
  const threat = o => o.riichi ? `${o.name} has declared riichi` : open(o) ? `${o.name} has called ${SETS[open(o)]} and may be one tile from winning` : `it is late in the round, and ${o.name} may be one tile from winning`;
  const sureOf = (o, t) => o.thrown.includes(t) || (o.riichi && o.passed.includes(t));
  // The tiles a two-sided wait for this one would also win on
  const twins = t => honour(t) ? [] : [t - 3, t + 3].filter(x => x >= 0 && x < 27 && suitOf(x) === suitOf(t));
  function safer(v, o, t) {
    const name = called(t);
    if (o.thrown.includes(t)) return `${o.name} has already thrown ${name}, so they can’t win on yours`;
    if (o.riichi && o.passed.includes(t)) return `${o.name} let ${name} go by after declaring riichi, so they can’t win on yours`;
    if (honour(t) && v.left[t] < 1) return `every other ${name} is already showing, so it is very unlikely to be the tile they need`;
    if (honour(t) && v.left[t] < 2) return `nearly every ${name} is already showing, so it is unlikely to be the tile they need`;
    const w = twins(t);
    if (w.length && w.every(x => sureOf(o, x))) return `${name} is less likely to be the tile they need, because most waits for it would also win on ${and(w.map(called))}`;
    return `${name} is less likely to be the tile they need`;
  }
  // The tile that builds best, if the coach would sooner be safe than throw it
  function avoided(list) {
    const best = list[0], build = list.reduce((a, c) => c.value > a.value ? c : a);
    return build !== best && build.danger.who >= 0 && build.danger.cost - best.danger.cost > 150 ? build : null;
  }

  // ---- why this tile and not another ----
  const beside = (t, c) => honour(t) ? [] : [-1, 1, -2, 2].map(d => t + d).filter(x => x >= 0 && x < 27 && suitOf(x) === suitOf(t) && c[x]);
  const alone = (t, c) => c[t] === 1 && !beside(t, c).length, runs = t => honour(t) ? 0 : Math.min(3, t % 9 + 1, 9 - t % 9);
  // Tiles that would have helped with this one in the hand, and don't without it
  function gone(v, m) {
    const c = counts(v.hand);
    return ALL.filter(t => { if (v.left[t] < 1 || c[t] > 3 || m.helps.includes(t)) return false; c[t]++; const d = dist(c, v.melds); c[t]--; return d < m.away; });
  }
  const copies = (v, tiles) => tiles.reduce((n, t) => n + v.left[t], 0), dora = (v, m) => v.dora.includes(m.t) || yaku.isRed(m.tile);
  // Weighed against the discard that would keep most tiles useful: { why, other }
  function cause(v, list) {
    const best = list[0], c = counts(v.hand), rivals = list.filter(m => m.t !== best.t && m.away <= best.away);
    const other = rivals.filter(m => m.away < best.away || m.count > best.count).sort((a, b) => a.away - b.away || b.count - a.count)[0];
    if (!other) return { why: gone(v, best).length ? 'cheapest' : 'free' };
    const is = why => ({ why, other }), goal = aim(v, best);
    if (dora(v, other) && !dora(v, best)) return is('dora');
    if (scoring(v).includes(other.t) && c[other.t] > 1) return is('set');
    if (goal && goal.fits(other.t) && !goal.fits(best.t)) return is('aim');
    if (other.danger.cost > best.danger.cost + 60) return is('risk');
    if (!best.away && !other.away) return is(best.points > other.points * 1.1 ? 'pays' : '');
    if (other.away < best.away) return is(other.count < best.count ? 'narrow' : '');
    if (!gone(v, best).length) return is('free');
    return is(c[other.t] === 2 && c[best.t] === 1 ? 'pair' : thin(v, other) > thin(v, best) ? 'thin' : 'close');
  }
  // How many of the tiles that would help after this discard only match a tile standing alone
  function thin(v, m) { const c = counts(without(v.hand, m.tile)); return copies(v, m.helps.filter(t => alone(t, c))); }
  function single(v, m) {
    const c = counts(v.hand), { t } = m, name = called(t), others = ALL.filter(x => x !== t && c[x] && alone(x, c));
    if (honour(t)) {
      if (!v.left[t]) return `Every other ${name} is already showing, so yours can never become a pair.`;
      const better = !scoring(v).includes(t) && others.find(x => scoring(v).includes(x)), rarer = others.find(x => honour(x) && v.left[x] > v.left[t]);
      return `You have only one ${name}, and winds and dragons can’t join a sequence.${better !== false && better !== undefined ? ` A set of ${called(better)} would be a pattern, and a set of this would not.` : rarer !== undefined ? ` Fewer are left to match it than for your ${called(rarer)}.` : ''}`;
    }
    const freer = others.filter(x => runs(x) > runs(t)).sort((a, b) => runs(b) - runs(a))[0];
    return `You hold nothing within two numbers of it, so it needs two more tiles to make any set.${freer !== undefined ? ` ${t % 9 === 7 ? 'An' : 'A'} ${t % 9 + 1} fits ${many(runs(t), 'sequence')}, and your ${called(freer)} fits ${word(runs(freer))}.` : ''}`;
  }
  function joined(v, list) {
    const best = list[0], { why, other } = cause(v, list), name = other && cap(called(other.t)), more = `${name} would leave ${other && other.away < best.away ? 'you a step closer' : 'more tiles that help you'}, but`;
    if (why === 'free') return 'Every tile that would help your hand still helps without it.';
    if (why === 'cheapest') {
      const lost = gone(v, best), n = copies(v, lost);
      return `${lost.length < 4 ? `All you give up is the ${and(lost.map(called))}, and ${word(n)} ${n === 1 ? 'is' : 'are'} left. ` : ''}${list.every(m => m.t === best.t || m.away > best.away || m.count < best.count) ? 'Any other discard would give up more.' : 'No other discard would give up less.'}`;
    }
    return why === 'dora' ? `${more} it is a dora, worth 1 han.`
      : why === 'set' ? `${more} a set of it would be a pattern.`
        : why === 'aim' ? `${aim(v, best).text} ${more} it is part of that.`
          : why === 'risk' ? `${more} it is riskier to throw.`
            : why === 'pays' ? `${name} would also leave you one tile from winning, with more tiles to win on, but the hand would usually pay less.`
              : why === 'narrow' ? `${more} then only ${many(other.count, 'tile')} would help you.`
                : why === 'thin' ? `${more} more of them would only match a tile standing alone.`
                : why === 'close' ? `It is close: ${called(other.t)} would leave ${many(other.count, 'tile')} that help you, and this leaves ${word(best.count)}.`
                : why === 'pair' ? `${more} it would break up a pair, and a pair needs only one tile to become a set.` : '';
  }

  // ---- being one tile away ----
  const own = (v, hand, melds, extra) => yaku.waits(hand, melds).find(t => v.thrown.includes(t) || t === extra);
  // Can it win on a discard without riichi? 'all', 'some' or 'none' of the tiles that finish it have a pattern
  function patterns(v, hand, melds, helps) { const n = helps.filter(t => scored(v, hand, melds, t)).length; return !n ? 'none' : n < helps.length ? 'some' : 'all'; }
  const named = (v, hand, melds, t) => { const s = scored(v, hand, melds, t); return s && s.yaku[0].name; };
  function ready(v, m, may) {
    const rest = without(v.hand, m.tile), mine = own(v, rest, v.melds, m.t), left = `It leaves you one tile from winning, and ${many(m.count, 'tile')} you haven’t seen would finish the hand.`;
    const stuck = mine === undefined ? '' : ` You have thrown ${called(mine)}, so you can only win by drawing.`;
    if (!m.count) return 'It leaves you one tile from winning, but every tile that would do it is already showing.';
    const can = patterns(v, rest, v.melds, m.helps);
    if (may.riichi.includes(m.tile)) return `${left}${stuck} ${can === 'none' ? 'The hand has no other pattern yet, and riichi gives it one.' : 'Riichi adds 1 han, for a bet of 1,000 points.'}`;
    if (stuck || !m.helps.length) return left + stuck;
    const bad = m.helps.filter(t => !scored(v, rest, v.melds, t));
    return `${left} ${can === 'none' ? 'There is no pattern in it yet, so it can’t win on a discard.' : can === 'some' ? `With ${and(bad.map(called))} there would be no pattern.` : `The pattern: ${named(v, rest, v.melds, m.helps[0]).toLowerCase()}.`}`;
  }

  // ---- the hints, in steps ----
  // What the hand looks like, without saying what to do about it
  function describe(v, may) {
    const n = near(v, v.hand, v.melds), closed = shut(v.melds), o = v.others.find(x => x.riichi), have = held(v), done = setsIn(counts(v.hand)) + v.melds.length;
    const far = Math.max(0, Math.min(...[...new Set(v.hand)].map(t => dist(counts(without(v.hand, t)), v.melds))));
    const how = far ? `You have ${many(done, 'finished set')}${done ? '' : ' yet'}, and you are ${many(far + 1, 'tile')} from winning.` : may.riichi.length ? 'You can declare riichi. It is a pattern by itself, but after it you can’t change your hand.' : 'You can be one tile from winning.';
    return `${how}${closed ? '' : have ? ` ${have}` : ' You have called, so riichi is out and you need another pattern.'}${o ? ` ${o.name} has declared riichi, so look at what is safe against them.` : ''}`;
  }
  // The pattern you already hold, if a set makes one by itself
  function held(v) {
    const c = counts(v.hand), t = scoring(v).find(x => c[x] > 2 || v.melds.some(m => { const s = setOf(m); return s.t === x && !s.run; }));
    return t === undefined ? '' : `Your set of ${called(t)} is a pattern, so any finished hand can win.`;
  }

  function nudge(v, list, may) {
    const best = list[0], c = counts(v.hand), build = avoided(list), goal = aim(v, best), { t } = best;
    if (build) { const o = v.others[build.danger.who]; return `${cap(threat(o))}. ${v.hand.some(x => sureOf(o, at(x))) ? 'You have a tile they can’t win on. Which is it?' : 'Look at what has been thrown already. Which of your tiles is least likely to be the one they need?'}`; }
    if (best.away && goal && !goal.fits(t)) return `${goal.text} Which tile does that not need?`;
    if (!best.away) {
      const n = new Set(list.filter(m => !m.away).map(m => m.t)).size;
      return n < 2 ? 'Only one discard leaves you one tile from winning. Which tile is your hand not using?' : `${cap(word(n))} different discards leave you one tile from winning. Compare what each would wait for, and what the hand would pay.`;
    }
    if (alone(t, c)) {
      if (honour(t) && ALL.filter(x => honour(x) && c[x] === 1).length > 1) return 'Look at your single winds and dragons. They can’t join a sequence.';
      return ALL.filter(x => c[x] && alone(x, c)).length > 1 ? 'Two or more of your tiles have nothing near them. Which is the hardest to build on?' : 'Look for a tile with no match and nothing near it.';
    }
    const { why, other } = cause(v, list), pairs = c.filter(n => n === 2).length;
    if (why === 'free') return 'You could throw one of your tiles and lose nothing: every tile that helps you now would still help. Which one is doing no work?';
    if (why === 'dora') return `${cap(called(other.t))} is a dora, worth 1 han in a finished hand. Look for something else to give up.`;
    if (why === 'set') return `A set of ${called(other.t)} would be a pattern. Look for something else to give up.`;
    if (why === 'risk') return 'The discard that keeps the most tiles useful is not the safest here. Look at what the others have thrown.';
    if (c[t] === 2 && pairs > 2) return `You have ${WORDS[pairs]} pairs. Which of them is least likely to become a set?`;
    if (why === 'cheapest') return `You can throw something and give up only ${many(copies(v, gone(v, best)), 'tile')} that would help you. Look for the group with the fewest tiles that could finish it.`;
    if (why === 'narrow') return `The discard that brings you closest leaves only ${many(other.count, 'tile')} that would help you. Look for one that keeps more choice.`;
    if (why === 'pair') return 'A pair needs only one tile to become a set. Look at the tiles that are not in a pair.';
    if (why === 'thin') return 'Some of the tiles that would help you only match a tile standing alone, which is a slow way to build. Look for a discard that keeps your sequences growing.';
    if (why === 'close') return `It is close here. The discard that keeps the most leaves ${many(other.count, 'tile')} that would help you. Look for the group with the fewest tiles that could finish it.`;
    if (goal) return `${goal.text} Look for the group that adds least to that.`;
    return 'Nothing stands out as useless. Look for the group with the fewest tiles that could finish it.';
  }

  function reason(v, list, may) {
    const best = list[0], build = avoided(list), goal = aim(v, best), c = counts(v.hand);
    if (build) { const o = v.others[build.danger.who]; return `${cap(called(build.t))} would do more for your hand, but ${threat(o)}. ${cap(safer(v, o, best.t))}.`; }
    if (best.away && goal && !goal.fits(best.t)) return `${goal.text} This tile is no part of that.`;
    const why = alone(best.t, c) ? single(v, best) : joined(v, list);
    if (!best.away) return `${why && why.length < 170 ? `${why} ` : ''}${ready(v, best, may)}`;
    const o = v.others.find(x => x.riichi && sureOf(x, best.t)); // the best reason there is, when somebody is waiting
    if (o) return `${cap(threat(o))}. ${cap(safer(v, o, best.t))}. ${why}`.trim();
    return `${why || 'The rest of your hand works better without it.'} After it, ${many(best.count, 'tile')} you haven’t seen would bring you closer.`;
  }

  // ---- after your move ----
  const costly = text => ({ kind: 'costly', text });
  // m: { tile, riichi }. Returns { kind: 'costly' | 'good', text } or null, which is most of the time
  function review(v, list, tile, riichi, may) {
    const best = list[0], mine = list.find(m => m.tile === tile), c = counts(v.hand);
    if (!mine || list.length < 2) return null;
    const rest = without(v.hand, tile);
    if (!riichi && may.riichi.includes(tile) && mine.count > 0 && v.points >= 1000 && v.turns > 1 && patterns(v, rest, v.melds, mine.helps) === 'none')
      return costly('You are one tile from winning, but the hand has no pattern, so it can’t win on a discard. Declaring riichi would have given it one.');
    const lost = best.score - mine.score;
    if (lost >= CLEAR) {
      const o = v.others[mine.danger.who], risk = mine.danger.cost - best.danger.cost;
      if (o && risk > 60 && risk * .66 > lost * .5) return costly(`That was a risk: ${threat(o)}. ${sureOf(o, best.t) ? 'You had a tile they can’t win on.' : 'You had a tile that is less likely to be the one they need.'}`);
      const wait = mine.away ? undefined : yaku.waits(rest, v.melds).find(t => t === mine.t);
      if (wait !== undefined) return costly(`You are one tile from winning, but ${called(wait)} is one of the tiles you need. After throwing it you can only win by drawing.`);
      if (!mine.away && !mine.count) return costly('You are one tile from winning, but every tile that would do it is already showing.');
      const near = beside(mine.t, c), kin = near.find(t => t !== best.t);
      const broke = setsIn(c) > setsIn(counts(rest)) ? 'That broke up a finished set.' : c[mine.t] === 2 ? 'That broke up a pair.' : kin !== undefined ? `That tile was working with your ${called(kin)}.` : near.length ? 'That broke up two tiles that were working together.' : '';
      if (mine.away > best.away) return costly(`${broke} ${best.away ? 'Another discard would have kept you a step closer to winning.' : 'Another discard would have left you one tile from winning.'}`.trim());
      if (dora(v, mine) && !dora(v, best)) return costly('That was a dora, worth 1 han in a finished hand.');
      if (scoring(v).includes(mine.t) && c[mine.t] > 1) return costly(`A set of ${called(mine.t)} would be a pattern, so the pair was worth keeping.`);
      const goal = aim(v, best);
      if (goal && goal.fits(mine.t) && !goal.fits(best.t)) return costly(`${goal.text} You threw a tile that was part of it, and kept one that is not.`);
      if (mine.away === best.away && (best.count - mine.count >= 5 || mine.count < best.count * .75)) return costly(`${mine.away ? `That leaves ${many(mine.count, 'tile')} that would help you.` : `You are one tile from winning, but only ${many(mine.count, 'tile')} would do it.`} Another discard would have left ${best.count}.`);
      if (!mine.away && !best.away && best.points > mine.points * 1.2) return costly('You are one tile from winning, but another discard would have left a hand that pays more.');
      return null; // the difference is too fine to explain
    }
    const next = list.find(m => m.t !== best.t);
    if (mine.t !== best.t || alone(best.t, c) || !next || best.score - next.score < CLEAR) return null;
    const build = avoided(list);
    if (build && sureOf(v.others[build.danger.who], best.t)) return { kind: 'good', text: `Good choice. ${cap(threat(v.others[build.danger.who]))}, and they can’t win on that tile.` };
    if (list.every(m => m.t === best.t || m.away > best.away)) return { kind: 'good', text: 'Good find. Nothing else would have brought you as close.' };
    const rival = Math.max(...list.filter(m => m.t !== best.t && m.away <= best.away).map(m => m.count));
    return rival <= best.count - 5 ? { kind: 'good', text: `Good find. That keeps ${best.count} tiles that help you, clearly more than the next best discard.` } : null;
  }
  // The most finished sets these tiles hold at once
  function setsIn(c, t = 0) {
    while (t < 34 && !c[t]) t++;
    if (t > 33) return 0;
    const try1 = (l, n) => { l.forEach(x => { c[x] -= n; }); const r = 1 + setsIn(c, t); l.forEach(x => { c[x] += n; }); return r; };
    let most = 0;
    if (c[t] > 2) most = try1([t], 3);
    if (!honour(t) && t % 9 < 7 && c[t + 1] && c[t + 2]) most = Math.max(most, try1([t, t + 1, t + 2], 1));
    return Math.max(most, setsIn(c, t + 1));
  }

  // ---- a tile you could call ----
  const swaps = (tile, own) => RiichiEngine.prototype.swaps(tile, own);
  const offered = (v, o, tile) => players.weigh(v, o, tile, swaps, lean);
  // The hand after a call, as close to winning as it can be
  function closest(v, call) {
    if (call.type === 'kan') return near(v, call.rest, call.melds);
    return [...new Set(call.rest)].filter(t => !call.barred.includes(plain(t))).map(t => near(v, without(call.rest, t), call.melds)).reduce((a, b) => b.away < a.away || (b.away === a.away && b.count > a.count) ? b : a);
  }
  // The pattern a called hand is heading for
  function pattern(v, call) {
    const rest = call.type === 'kan' ? call.rest : without(call.rest, call.after.tile), c = counts(rest), set = scoring(v).find(x => c[x] > 2 || call.melds.some(m => { const s = setOf(m); return s.t === x && !s.run; })), { suit } = call.after;
    if (set !== undefined) return `A set of ${called(set)} is a pattern, so any finished hand can win.`;
    const strays = f => rest.filter(t => !f(at(t))).length, plan = call.after.plan, fine = f => call.melds.every(m => m.tiles.every(t => f(at(t)))), one = [0, 1, 2].find(s => fine(t => suitOf(t) === s || honour(t)) && strays(t => suitOf(t) === s || honour(t)) < 3);
    if (plan === 'simples' || (plan === 'ready' && fine(t => !end(t)) && !strays(t => !end(t)))) return call.rest.filter(t => end(at(t))).length > 3 ? '' : 'Your pattern would be all simples: only 2s to 8s.';
    if ((plan === 'half' || plan === 'full') && strays(t => suitOf(t) === suit || (plan === 'half' && honour(t))) < 5) return `Your pattern would be one suit, ${SUIT[suit]}${plan === 'half' ? ', with winds and dragons' : ''}.`;
    if (plan === 'triplets') return 'Your pattern would be all triplets.';
    const pair = scoring(v).find(x => c[x] === 2 && v.left[x] > 0);
    if (plan === 'pair' && pair !== undefined) return `A third ${called(pair)} would give you a pattern.`;
    return plan === 'ready' && one !== undefined ? `Your pattern would be one suit, ${SUIT[one]}, with winds and dragons.` : '';
  }
  const how = call => call.type === 'chi' ? `chi, using ${and(call.own.map(tileName))}` : call.type;
  // What calling costs, before you ask
  function price(v) {
    return shut(v.melds) ? 'A call gives you a finished set, but it opens your hand. You can’t declare riichi after that, so you would need another pattern.' : held(v) ? `Your hand is already open. ${held(v)}` : 'Your hand is already open, so another call costs little, but you still need a pattern.';
  }
  function advise(v, o, tile) {
    const { limit, calls } = offered(v, o, tile), top = calls[0], now = near(v, v.hand, v.melds), closed = shut(v.melds), alarm = v.others.find(x => x.riichi);
    if (!top) return 'Pass. Nothing you could discard afterwards is allowed.';
    const after = closest(v, top), closer = after.away < now.away, mine = top.type !== 'chi' && scoring(v).includes(at(tile)), take = top.value > limit && (closer || mine) && hopeful(v, top); // a call that brings you no closer is rarely one to teach
    if (take) {
      const pat = pattern(v, top), step = closer ? after.away ? 'It brings you a step closer.' : `It leaves you one tile from winning, and ${many(after.count, 'tile')} you haven’t seen would finish the hand.` : after.count > now.count && after.away === now.away ? `You are no closer yet, but ${many(after.count, 'tile')} would help you afterwards instead of ${word(now.count)}.` : 'You are no closer yet, but it gives you a finished set.';
      return `Take it with ${how(top)}. ${step}${pat ? ` ${pat}` : ''}`;
    }
    const best = calls.map(c => ({ c, n: closest(v, c) })).sort((a, b) => a.n.away - b.n.away || b.n.count - a.n.count)[0];
    if (best.n.away >= now.away) return `Pass. It doesn’t bring you any closer to winning${closed ? ', and you would give up riichi' : ''}.`;
    if (alarm && top.after.away > 0) return `Pass. ${alarm.name} has declared riichi, and every set you call leaves you fewer tiles to stay safe with.`;
    if (!calls.some(c => hopeful(v, c))) return `Pass. It would bring you a step closer, but the hand would have no pattern${closed ? ' without riichi' : ''}.`;
    if (closed) return `Pass. It would bring you a step closer, but you would give up riichi. ${cap(many(now.count, 'tile'))} you haven’t seen already help you as you are.`;
    return `Pass. It would bring you a step closer, but ${best.n.count < now.count ? `then only ${many(best.n.count, 'tile')} would help you, and ${word(now.count)} help you now.` : 'you would throw away tiles that are worth more.'}`;
  }
  // Is there a pattern this called hand could still reach without giving up more than two tiles?
  function hopeful(v, call) {
    const c = counts(call.rest), all = call.melds.map(setOf), few = f => all.every(s => s.run ? f(s.t) && f(s.t + 1) && f(s.t + 2) : f(s.t)) && call.rest.filter(t => !f(at(t))).length < 4;
    return scoring(v).some(x => c[x] > 1 || all.some(s => s.t === x && !s.run)) || few(t => !end(t)) || [0, 1, 2].some(s => few(t => suitOf(t) === s || honour(t))) || (all.every(s => !s.run) && c.filter(n => n > 1).length + all.length > 3);
  }
  // After you called: only when it clearly cost you
  function reviewCall(v, o, tile, answer) {
    const { limit, calls } = offered(v, o, tile), same = c => JSON.stringify(c.answer) === JSON.stringify(answer), mine = calls.find(same);
    if (!mine || limit - mine.value < CLEAR) return null;
    const now = near(v, v.hand, v.melds), after = closest(v, mine), closed = shut(v.melds);
    if (!hopeful(v, mine)) return costly(closed ? 'That call opened your hand, so you can’t declare riichi, and there is no other pattern close.' : 'That call leaves you with no pattern close.');
    if (after.away >= now.away) return costly(`That call didn’t bring you any closer to winning${closed ? ', and you gave up riichi' : ''}.`);
    return closed ? costly('That call opened your hand, so you can’t declare riichi. The hand was worth more closed.') : null;
  }

  return { judge, describe, nudge, reason, review, price, advise, reviewCall, near, aim, CLEAR };
})();
