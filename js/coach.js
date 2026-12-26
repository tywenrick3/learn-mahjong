// coach.js — mahjong's coach. It weighs how soon a hand could win, what it would
// score, and whether the tile is one somebody may be waiting for (the sums are in
// mahjong/js/think.js). It stays quiet until asked, and speaks up after a discard
// only when the difference was clear.

const coach = (() => {
  // ---- how far a hand is from being ready ----
  const known = new Map();
  // Every way one suit can split into sets, starts (two tiles of a set) and a pair
  function splits(counts, runs) {
    const key = (runs ? 'r' : 'h') + counts.join('');
    if (known.has(key)) return known.get(key);
    const found = new Set(), c = [...counts];
    const take = (tiles, next) => { if (tiles.every(i => c[i] > 0)) { tiles.forEach(i => c[i]--); next(); tiles.forEach(i => c[i]++); } };
    (function walk(i, sets, starts, pair) {
      while (i < c.length && !c[i]) i++;
      if (i === c.length) { found.add(sets * 100 + starts * 10 + pair); return; }
      if (c[i] >= 3) { c[i] -= 3; walk(i, sets + 1, starts, pair); c[i] += 3; }
      if (c[i] >= 2) {
        c[i] -= 2;
        walk(i, sets, starts + 1, pair);
        if (!pair) walk(i, sets, starts, 1);
        c[i] += 2;
      }
      if (runs) {
        take([i, i + 1, i + 2], () => walk(i, sets + 1, starts, pair));
        take([i, i + 1], () => walk(i, sets, starts + 1, pair));
        take([i, i + 2], () => walk(i, sets, starts + 1, pair));
      }
      const n = c[i]; // the rest of these stand alone
      c[i] = 0;
      walk(i + 1, sets, starts, pair);
      c[i] = n;
    })(0, 0, 0, 0);
    const list = [...found].map(v => [Math.floor(v / 100), Math.floor(v / 10) % 10, v % 10]);
    known.set(key, list);
    return list;
  }

  const HONORS = ['wE', 'wS', 'wW', 'wN', 'dW', 'dG', 'dR'];
  // { away, sets }: 0 away is ready to win, -1 is a finished hand
  function read(hand) {
    const c = countTiles(hand), need = Math.floor(hand.length / 3);
    const groups = ['m', 'p', 's'].map(s => splits([1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => c[s + n] || 0), true));
    groups.push(splits(HONORS.map(t => c[t] || 0), false));
    let all = new Map([[0, [0, 0, 0]]]);
    for (const g of groups) {
      const next = new Map();
      for (const [m, d, h] of all.values()) for (const [m2, d2, h2] of g) {
        if (h + h2 > 1) continue;
        const v = [m + m2, Math.min(9, d + d2), h + h2];
        next.set(v[0] * 100 + v[1] * 10 + v[2], v);
      }
      all = next;
    }
    let away = 99, sets = 0;
    for (const [m, d, h] of all.values()) {
      const k = Math.min(m, need);
      away = Math.min(away, 2 * need - 2 * k - Math.min(d, need - k) - h);
      sets = Math.max(sets, k);
    }
    return { away, sets };
  }

  // ---- judging every discard ----
  const without = (hand, ...tiles) => { const h = [...hand]; for (const t of tiles) h.splice(h.indexOf(t), 1); return h; };
  const scores = (t, wind) => t[0] === 'd' || t === `w${wind}`; // a set of these earns a han

  const IDS = allTileIds(), at = Object.fromEntries(IDS.map((t, i) => [t, i]));
  // What the sums need. table: { melds: [tile], turns, others: [{ name, melds: [tile], discards, wind }] }, tiles by id
  function sums(hand, left, wind, { melds = [], turns = 12, others = [] } = {}) {
    const c = new Uint8Array(34), unseen = IDS.map(t => Math.max(0, left(t)));
    hand.forEach(t => { c[at[t]]++; });
    return { c, melds: melds.map(t => at[t]), wind: at[`w${wind}`], left: unseen, unseen: unseen.reduce((a, b) => a + b, 0), turns: Math.max(1, turns), others: others.map(o => ({ ...o, melds: o.melds.map(t => at[t]), discards: o.discards.map(t => at[t]), wind: at[`w${o.wind}`] })) };
  }

  // hand: the tiles you must discard from. left(tile): copies you have not seen.
  // Returns every choice, best first: { tile, away, helps: [{tile, left}], count } for finishing any
  // hand at all, { plan, suit, aim } for the hand it is best for, risk, and score, in points
  function judge(hand, left, wind, table) {
    return think.rate(sums(hand, left, wind, table)).map(m => {
      const helps = m.any.helps.map(i => ({ tile: IDS[i], left: Math.max(0, left(IDS[i])) }));
      return { tile: IDS[m.t], away: m.any.away || (m.any.count ? 0 : 1), helps, count: m.any.count, plan: m.plan, suit: 'mps'[m.suit], aim: { away: m.away, count: m.count }, value: m.value, risk: m.danger, score: m.score };
    });
  }

  // ---- words ----
  const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const many = (n, one, more = `${one}s`) => `${WORDS[n] || n} ${n === 1 ? one : more}`;
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const friends = (tile, hand) => isHonor(tile) ? [] : [-1, 1, -2, 2].map(d => tile[0] + (+tile[1] + d)).filter(t => isTileId(t) && hand.includes(t));
  const alone = (tile, hand) => !friends(tile, hand).length && countTiles(hand)[tile] === 1;

  // The tiles left over once as many finished sets as possible are taken out
  function leftOver(hand, sets) {
    if (!sets) return hand;
    for (const t of new Set(hand)) {
      const run = isHonor(t) ? [] : [t, t[0] + (+t[1] + 1), t[0] + (+t[1] + 2)];
      for (const set of [[t, t, t], run]) {
        if (!set.length || !(set[0] === set[1] ? countTiles(hand)[t] > 2 : set.every(x => hand.includes(x)))) continue;
        const rest = leftOver(without(hand, ...set), sets - 1);
        if (rest) return rest;
      }
    }
    return null;
  }
  // What the hand looks like, without saying what to do about it
  function describe(hand, called) {
    const done = read(hand).sets, sets = done + called, rest = leftOver(hand, done) || hand, lone = rest.filter(t => alone(t, rest)).length;
    const pairs = Object.values(countTiles(rest)).filter(n => n === 2).length;
    const have = [sets && many(sets, 'finished set'), pairs && many(pairs, 'pair')].filter(Boolean).join(' and ');
    return `${have ? `You have ${have}.` : 'No finished sets or pairs yet.'} ${lone ? `${cap(many(lone, 'tile'))} ${lone === 1 ? 'stands' : 'stand'} alone, ${done ? 'outside your sets' : `with nothing near ${lone === 1 ? 'it' : 'them'}`}.` : done ? 'Every other tile has something near it.' : 'Every tile has something near it.'}`;
  }

  // ---- why, beyond the number of tiles ----
  const SUIT = { m: 'Characters', p: 'Dots', s: 'Bamboo' };
  const SETS = ['no sets', 'one set', 'two sets', 'three sets', 'four sets'];
  // The tile that builds best, if the coach would sooner be safe than throw it
  const avoided = choices => {
    const best = choices[0], build = choices.reduce((a, c) => c.value > a.value ? c : a);
    return build !== best && build.value - best.value > 50 && build.risk.cost - best.risk.cost > 50 ? build : null;
  };
  const threat = (o, late = true) => !o ? '' : o.melds.length ? `${o.name} has called ${SETS[o.melds.length]} and may be one tile from winning` : `${late ? 'it is late in the round, and ' : ''}${o.name} may be one tile from winning`;
  function safer(tile, o, left) {
    if (o && o.discards.includes(tile)) return `${o.name} has already thrown ${tileName(tile)}, so it is unlikely to be the tile they need`;
    if (isHonor(tile) && left(tile) < 2) return `nearly every ${tileName(tile)} is already showing, so it is unlikely to be the tile they need`;
    return `${tileName(tile)} is less likely to be the tile they need`;
  }
  // What the hand is aiming at, when that is more than any four sets and a pair
  function target({ plan, suit }, hand, melds = []) {
    const all = [...hand, ...melds.flatMap(t => [t, t, t])], strays = all.filter(t => !fits(t, { plan, suit }, hand)).length;
    if (plan === 'triplets' ? new Set(all.filter(t => countTiles(all)[t] > 1)).size < 4 : strays > 5) return ''; // too far off to talk about
    if (plan === 'half') return `Your hand leans toward ${SUIT[suit]}. One suit with winds and dragons scores 2 han more.`;
    if (plan === 'full') return `Your hand leans toward ${SUIT[suit]}. A hand all in one suit scores 5 han more.`;
    if (plan === 'triplets') return 'You have several pairs or triplets. A hand of all triplets scores 2 han more.';
    if (plan === 'simples') return 'A hand with only 2s to 8s scores 1 han more.';
    return '';
  }
  const fits = (tile, { plan, suit }, hand) => plan === 'triplets' ? countTiles(hand)[tile] > 1 : plan === 'half' ? isHonor(tile) || tile[0] === suit : plan === 'full' ? tile[0] === suit : plan === 'simples' ? !isHonor(tile) && !'19'.includes(tile[1]) : true;

  // ---- what a discard costs ----
  // Tiles that would have helped with this one in the hand, and don't without it
  function gone(choice, hand, left) {
    const k = think.keysOf(sums(hand, left, 'E').c), need = Math.floor(hand.length / 3), group = i => think.suitOf(i);
    return IDS.filter((t, i) => { if (left(t) < 1 || choice.helps.some(h => h.tile === t)) return false; const more = [...k]; more[group(i)] += think.KEY[i]; return think.far(more, need) < choice.away; });
  }
  const copies = (tiles, left) => tiles.reduce((n, t) => n + left(t), 0);
  const and = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
  // The other discards that leave you as close to winning, or closer
  const equals = choices => choices.filter(c => c !== choices[0] && c.away <= choices[0].away);
  const runs = tile => isHonor(tile) ? 0 : Math.min(3, +tile[1], 10 - tile[1]); // sequences a number can be part of

  const ending = turns => `there ${turns === 1 ? 'is' : 'are'} about ${many(Math.max(1, turns), 'turn')} left in the round`;
  function nudge(choices, hand, left, { others = [], wind, melds, turns = 12 } = {}) {
    const best = choices[0], { tile, away } = best, aim = target(best, hand, melds), build = avoided(choices), counts = countTiles(hand);
    if (build) { const o = others[build.risk.who]; return `${cap(threat(o))}. Look at what has been thrown already. Which of your tiles would be safe?`; }
    if (away && aim && !fits(tile, best, hand)) return `${aim} Which tile does that not need?`;
    if (away === 0) return 'One discard here leaves you one tile from winning. Which tile is your hand not using?';
    if (alone(tile, hand)) {
      if (isHonor(tile) && Object.keys(counts).filter(t => isHonor(t) && counts[t] === 1).length > 1) return 'Look at your single winds and dragons. They can’t join a sequence.';
      return Object.keys(counts).filter(t => alone(t, hand)).length > 1 ? 'Two or more of your tiles have nothing near them. Which is the hardest to build on?' : 'Look for a tile with no match and nothing near it.';
    }
    const { why, other } = cause(choices, hand, left, { wind, melds, turns }), pairs = Object.values(counts).filter(n => n === 2).length;
    if (why === 'free') return 'You could throw one of your tiles and lose nothing: every tile that helps you now would still help. Which one is doing no work?';
    if (why === 'late') return `${cap(ending(turns))}. Look for a safe tile before a useful one.`;
    if (counts[tile] === 2 && pairs > 2) return `You have ${WORDS[pairs]} pairs, and a hand needs only one. Which of them is least likely to become a set?`;
    if (why === 'cheapest') return `You can throw something and give up only ${many(copies(gone(best, hand, left), left), 'tile')} that would help you. Look for the group with the fewest tiles that could finish it.`;
    if (why === 'narrow') return `The discard that brings you closest leaves only ${many(other.count, 'tile')} that would help you. Look for one that keeps more choice.`;
    if (why === 'scores') return `A set of ${tileName(other.tile)} would score a han for you. Look for something else to give up.`;
    if (why === 'risk') return 'The discard that keeps the most tiles useful is not the safest here. Look at what the others have thrown.';
    if (why === 'pair') return 'A pair is easier to finish, because you can call the third tile. Look at the tiles that are not in a pair.';
    return 'Nothing stands out as useless. Look for the group with the fewest tiles that could finish it.';
  }

  // Why a tile with nothing near it is the one to go
  function single(tile, hand, left, wind) {
    const name = tileName(tile), others = [...new Set(hand)].filter(t => t !== tile && alone(t, hand));
    if (isHonor(tile)) {
      if (!left(tile)) return `Every other ${name} is already showing, so yours can never become a pair.`;
      const better = !scores(tile, wind) && others.find(t => isHonor(t) && scores(t, wind)), rarer = others.find(t => left(t) > left(tile));
      return `You have only one ${name}, and winds and dragons can’t join a sequence.${better ? ` A set of ${tileName(better)} would score a han for you, and a set of this would not.` : rarer ? ` Fewer are left to match it than for your ${tileName(rarer)}.` : ''}`;
    }
    const freer = others.filter(t => runs(t) > runs(tile)).sort((a, b) => runs(b) - runs(a))[0];
    return `You hold nothing within two numbers of it, so it needs two more tiles to make any set.${freer ? ` ${tile[1] === '8' ? 'An' : 'A'} ${tile[1]} fits ${many(runs(tile), 'sequence')}, and your ${tileName(freer)} fits ${WORDS[runs(freer)]}.` : ''}`;
  }
  // Why a tile with company is still the one to go: { why, other }, where other is the discard it is weighed against
  function cause(choices, hand, left, { wind, melds, turns = 12 }) {
    const best = choices[0], rivals = equals(choices), by = (a, b) => a.away - b.away || b.count - a.count;
    const other = rivals.filter(c => c.away < best.away || c.count > best.count).sort(by)[0];
    if (!other) return { why: gone(best, hand, left).length ? 'cheapest' : 'free' };
    const late = turns < 5 && other.risk.cost > best.risk.cost && choices.filter(c => c.risk.cost < best.risk.cost).length <= choices.length / 4;
    const is = why => ({ why, other });
    if (late) return is('late');
    if (other.away < best.away) return is(other.count < best.count ? 'narrow' : '');
    if (!gone(best, hand, left).length) return is('free');
    if (scores(other.tile, wind)) return is('scores');
    if (target(best, hand, melds) && fits(other.tile, best, hand) && !fits(best.tile, best, hand)) return is('aim');
    if (other.risk.cost > best.risk.cost + 10) return is('risk');
    return is(countTiles(hand)[other.tile] === 2 && countTiles(hand)[best.tile] === 1 ? 'pair' : '');
  }
  function joined(choices, hand, left, table) {
    const best = choices[0], { why, other } = cause(choices, hand, left, table);
    if (why === 'free') return 'Every tile that would help your hand still helps without it.';
    if (why === 'late') return `${cap(ending(table.turns))}, so a safe tile matters more than a useful one.`;
    if (why === 'cheapest') {
      const lost = gone(best, hand, left), n = copies(lost, left), cost = lost.length < 4 ? `All you give up is the ${and(lost.map(tileName))}, and ${WORDS[n] || n} ${n === 1 ? 'is' : 'are'} left. ` : '';
      return `${cost}${equals(choices).every(c => c.count < best.count) ? 'Any other discard would give up more.' : 'No other discard would give up less.'}`;
    }
    if (!why) return '';
    const name = tileName(other.tile), more = `${name} would leave more tiles that help you, but`;
    return why === 'narrow' ? `${name} would leave you a step closer, but then only ${many(other.count, 'tile')} would help you.`
      : why === 'scores' ? `${more} a set of it scores a han.`
        : why === 'aim' ? `${target(best, hand, table.melds)} ${more} it is part of that.`
          : why === 'risk' ? `${more} it is riskier to throw.`
            : `${more} it would break up a pair. A pair is easier to finish, because you can call the third tile.`;
  }

  function reason(choices, hand, left, table = {}) {
    const { others = [], melds } = table;
    const best = choices[0], { tile, away, count } = best, build = avoided(choices);
    if (build) { const o = others[build.risk.who]; return `${cap(tileName(build.tile))} would do more for your hand, but ${threat(o)}. ${cap(safer(tile, o, left))}.`; }
    const end = away === 0 ? `It leaves you one tile from winning, and ${many(count, 'tile')} you haven’t seen would finish the hand.` : `After it, ${many(count, 'tile')} you haven’t seen would bring you closer.`;
    const aim = target(best, hand, melds);
    if (away && aim && !fits(tile, best, hand)) return `${aim} This tile is no part of that.`;
    return `${(alone(tile, hand) ? single(tile, hand, left, table.wind) : joined(choices, hand, left, table)) || 'The rest of your hand works better without it.'} ${end}`;
  }

  // After a discard: { kind: 'costly' | 'good', text } or null, which is most of the time
  const CLEAR = 110; // points a round, on average, that make a difference worth mentioning
  function review(choices, tile, hand, left, table = {}) {
    const { others = [] } = table;
    const best = choices[0], mine = choices.find(c => c.tile === tile), next = choices[1];
    if (!mine || !next) return null;
    const lost = best.score - mine.score;
    if (lost >= CLEAR) {
      if (['half', 'full', 'triplets'].includes(mine.plan) && mine.aim.away < 3 && lost < best.score * .3) return null; // a bigger hand, and close enough to be a fair choice
      // It says what went wrong and never names the better tile: you may want to take it back and look again
      const costly = text => ({ kind: 'costly', text }), o = others[mine.risk.who];
      if (o && mine.risk.cost - best.risk.cost > lost * .6) return costly(`That was a risk: ${threat(o)}. ${o.discards.includes(best.tile) ? 'You had a tile they have already thrown, which is much safer.' : isHonor(best.tile) && left(best.tile) < 2 ? 'You had a wind or dragon that is nearly all showing, which is much safer.' : 'You had a tile that is less likely to be the one they need.'}`);
      // one tile from winning, with none of those tiles left: the coach counts that as a step further away
      if (mine.away && read(without(hand, tile)).away === 0) return costly('You are one tile from winning, but every tile that would do it is already showing. Another discard would have left you more to hope for.');
      const counts = countTiles(hand), near = friends(tile, hand), beside = near.find(t => t !== best.tile);
      const broke = read(hand).sets > read(without(hand, tile)).sets ? 'That broke up a finished set.'
        : counts[tile] === 2 ? 'That broke up a pair.'
          : beside ? `That tile was working with your ${tileName(beside)}.` : near.length ? 'That broke up two tiles that were working together.' : '';
      if (mine.away > best.away) return costly(`${broke} ${best.away === 0 ? 'Another discard would have left you one tile from winning.' : 'Another discard would have kept you a step closer to winning.'}`.trim());
      const aim = target(best, hand, table.melds);
      if (best.away && aim && fits(tile, best, hand) && !fits(best.tile, best, hand)) return costly(`${aim} You threw a tile that was part of it, and kept one that is not.`);
      if (mine.away === best.away && (best.count - mine.count >= 6 || mine.count < best.count * .75)) return costly(`${mine.away === 0 ? `You are one tile from winning, but only ${many(mine.count, 'tile')} would do it.` : `That leaves ${many(mine.count, 'tile')} that would help you.`} Another discard would have left ${best.count}.`);
      if (scores(tile, table.wind) && counts[tile] > 1) return costly(`A set of ${tileName(tile)} scores a han, so the pair was worth keeping.`);
      if (scores(tile, table.wind) && left(tile) > 1) return costly(`A set of ${tileName(tile)} would score a han for you, so it was worth keeping longer.`);
      return null; // the difference is too fine to explain
    }
    if (mine !== best || alone(tile, hand) || best.score - next.score < CLEAR) return null;
    const build = avoided(choices);
    if (build) return { kind: 'good', text: `Good choice. ${cap(threat(others[build.risk.who]))}, and that was a safe tile to throw.` };
    return choices.every(c => c === best || c.away > best.away) ? { kind: 'good', text: 'Good find. Nothing else would have brought you as close.' } : Math.max(...choices.filter(c => c !== best && c.away <= best.away).map(c => c.count)) <= best.count - 6 ? { kind: 'good', text: `Good find. That keeps ${best.count} tiles that help you, clearly more than the next best discard.` } : null;
  }

  // Someone discarded a tile you could take as a set
  function claimAdvice(hand, tile, left, wind, table = {}) {
    if (countTiles(hand)[tile] > 2) return 'Pass, unless you want the extra tile. Calling pon would only show everyone a set you already have.';
    const open = hand.length < 13, { call, pass, best, stay, all } = think.claim(sums(hand, left, wind, table), at[tile]);
    const near = Math.min(...all.map(m => m.any.away)), closer = near < stay.any.away, own = scores(tile, wind);
    const now = stay.any.count, then = Math.max(...all.filter(m => m.any.away === near).map(m => m.any.count)); // tiles that help before and after
    if (call > pass) {
      if (closer) return `Take it: it brings you a step closer.${own ? ` A set of ${tileName(tile)} also scores.` : open ? '' : ' That is worth more here than the 1 han for a concealed hand.'}`;
      if (own) return `Take it. It doesn’t bring you closer to winning, but a set of ${tileName(tile)} scores.`;
      if (near === stay.any.away && then > now) return `Take it. You are no closer yet, but ${many(then, 'tile')} would help you afterwards instead of ${WORDS[now] || now}.`;
      const kept = without(hand, tile, tile), aim = target({ plan: best.plan, suit: 'mps'[best.suit] }, kept, [...table.melds || [], tile]);
      return `Take it. ${aim ? `You are no closer yet, but it suits a bigger hand. ${aim}` : 'You are no closer yet, but the hand it leads to is worth more.'}`;
    }
    if (!closer) return 'Pass. It doesn’t bring you any closer to winning.';
    if (!open) return `Pass. It would bring you a step closer, but you would give up the han for a concealed hand. ${cap(many(now, 'tile'))} you haven’t seen already help you as you are.`;
    return `Pass. It would bring you a step closer, but ${then < now ? `then only ${many(then, 'tile')} would help you, and ${WORDS[now] || now} help you now.` : 'the tiles you would be left with are worth less.'}`;
  }

  // ---- how much it says ----
  // 'comments', 'quiet' or 'off', as in every game (see lake.help). It was kept as help until
  // December 2026, when it always commented unless it was off
  const store = (() => { try { return localStorage; } catch (err) { return null; } })(); // blocked in some browsers
  let saved = null;
  try { saved = JSON.parse(store.getItem('ts-mj-coach')); } catch (err) { /* nothing saved, or storage is blocked */ }
  const prefs = { coach: saved && ['comments', 'quiet', 'off'].includes(saved.coach) ? saved.coach : saved && saved.help === 'off' ? 'off' : 'comments' };
  function setHelp(value) { prefs.coach = value; try { store.setItem('ts-mj-coach', JSON.stringify(prefs)); } catch (err) { /* it still works until you leave */ } }

  return { read, judge, describe, nudge, reason, review, claimAdvice, prefs, setHelp };
})();
