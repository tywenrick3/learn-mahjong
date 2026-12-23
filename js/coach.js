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
  function target({ plan, suit }) {
    if (plan === 'half') return `Your hand leans toward ${SUIT[suit]}. One suit with winds and dragons scores 2 han more.`;
    if (plan === 'full') return `Your hand leans toward ${SUIT[suit]}. A hand all in one suit scores 5 han more.`;
    if (plan === 'triplets') return 'You have several pairs. A hand of all triplets scores 2 han more.';
    if (plan === 'simples') return 'A hand with only 2s to 8s scores 1 han more.';
    return '';
  }
  const fits = (tile, { plan, suit }) => plan === 'half' ? isHonor(tile) || tile[0] === suit : plan === 'full' ? tile[0] === suit : plan === 'simples' ? !isHonor(tile) && !'19'.includes(tile[1]) : true;

  function nudge(choices, hand, { others = [] } = {}) {
    const best = choices[0], { tile, away } = best, build = avoided(choices);
    if (build) { const o = others[build.risk.who]; return `${cap(threat(o))}. Look at what has been thrown already. Which of your tiles would be safe?`; }
    if (away && !fits(tile, best)) return `${target(best)} Which tile does that not need?`;
    if (away === 0) return 'One discard here leaves you one tile from winning. Which tile is your hand not using?';
    if (alone(tile, hand)) return isHonor(tile) ? 'Look at your single winds and dragons. They can’t join a sequence.'
      : '19'.includes(tile[1]) ? 'Look at the ends of your suits. Which 1 or 9 has nothing near it?'
        : 'Look for a number with nothing near it in its suit.';
    if (countTiles(hand)[tile] > 1) return 'Look at your matching tiles. You may have more of them than you need.';
    return 'Nothing stands out as useless. Look for the group with the fewest tiles that could finish it.';
  }

  function reason(choices, hand, left, { others = [] } = {}) {
    const best = choices[0], { tile, away, count } = best, build = avoided(choices);
    if (build) { const o = others[build.risk.who]; return `${cap(tileName(build.tile))} would do more for your hand, but ${threat(o)}. ${cap(safer(tile, o, left))}.`; }
    if (away && !fits(tile, best)) return `${target(best)} This tile is no part of that.`;
    const why = !alone(tile, hand) ? 'The rest of your hand works better without it.'
      : isHonor(tile) ? 'A single wind or dragon can’t join a sequence, and it needs a match before it is any use.'
        : 'Nothing else in your hand is close enough to join it.';
    return away === 0 ? `${why} It leaves you one tile from winning.` : `${why} After it, ${count} tiles you haven’t seen would bring you closer.`;
  }

  // After a discard: { kind: 'costly' | 'good', text, better } or null, which is most of the time
  const CLEAR = 110; // points a round, on average, that make a difference worth mentioning
  function review(choices, tile, hand, left, table = {}) {
    const { others = [] } = table;
    const best = choices[0], mine = choices.find(c => c.tile === tile), next = choices[1];
    if (!mine || !next) return null;
    const lost = best.score - mine.score, name = tileName(best.tile);
    if (lost >= CLEAR) {
      if (['half', 'full', 'triplets'].includes(mine.plan) && mine.aim.away < 3 && lost < best.score * .3) return null; // a bigger hand, and close enough to be a fair choice
      const costly = text => ({ kind: 'costly', better: best.tile, text }), o = others[mine.risk.who];
      if (o && mine.risk.cost - best.risk.cost > lost * .6) return costly(`That was a risk: ${threat(o)}. ${cap(safer(best.tile, o, left))}.`);
      const counts = countTiles(hand), near = friends(tile, hand)[0];
      const broke = read(hand).sets > read(without(hand, tile)).sets ? 'That broke up a finished set.'
        : counts[tile] === 2 ? 'That broke up a pair.'
          : near ? `That tile was working with your ${tileName(near)}.` : 'That tile was more useful than it looked.';
      if (mine.away > best.away) return costly(`${broke} ${best.away === 0 ? `Discarding ${name} would have left you one tile from winning.` : `Discarding ${name} would have kept you a step closer to winning.`}`);
      if (best.away && fits(tile, best) && !fits(best.tile, best)) return costly(`${target(best)} That tile was part of it, and ${name} is not.`);
      if (best.count - mine.count >= 6) return costly(`${mine.away === 0 ? `You are one tile from winning, but only ${many(mine.count, 'tile')} would do it.` : `That leaves ${many(mine.count, 'tile')} that would help you.`} Discarding ${name} would have left ${best.count}.`);
      if (scores(tile, table.wind) && counts[tile] > 1) return costly(`A set of ${tileName(tile)} scores a han, so the pair was worth keeping. Discarding ${name} would have cost you less.`);
      return null; // the difference is too fine to explain
    }
    if (mine !== best || alone(tile, hand) || best.score - next.score < CLEAR) return null;
    const build = avoided(choices);
    if (build) return { kind: 'good', text: `Good choice. ${cap(threat(others[build.risk.who]))}, and that was a safe tile to throw.` };
    return choices.every(c => c === best || c.away > best.away) ? { kind: 'good', text: 'Good find. Nothing else would have brought you as close.' } : next.count <= best.count - 6 ? { kind: 'good', text: `Good find. That keeps ${best.count} tiles that help you, clearly more than the next best discard.` } : null;
  }

  // Someone discarded a tile you could take as a set
  function claimAdvice(hand, tile, left, wind, table = {}) {
    if (countTiles(hand)[tile] > 2) return 'Pass, unless you want the extra tile. Calling pon would only show everyone a set you already have.';
    const open = Math.round((13 - hand.length) / 3) > 0, { call, pass, best } = think.claim(sums(hand, left, wind, table), at[tile]);
    const closer = best.any.away < read(hand).away, own = scores(tile, wind);
    if (call > pass) return closer ? `Take it: it brings you a step closer.${own ? ` A set of ${tileName(tile)} also scores.` : open ? '' : ' That is worth more here than the 1 han for a concealed hand.'}`
      : own ? `Take it. It doesn’t bring you closer to winning, but a set of ${tileName(tile)} scores.` : 'Take it. You are no closer yet, but the hand it leads to is worth more.';
    return !closer ? 'Pass. It doesn’t bring you any closer to winning.' : `Pass. It would bring you a step closer, but ${open ? 'the tiles you would be left with are worth less.' : 'a concealed hand is worth more here, and you may still draw what you need.'}`;
  }

  // ---- how much help you want ----
  // 'guided' shows each move, then backs off as you find them yourself;
  // 'quiet' waits to be asked; 'off' says nothing about your play.
  const store = (() => { try { return localStorage; } catch (err) { return null; } })(); // blocked in some browsers
  const NEEDS = { shown: 4, found: 3 };
  let saved = null;
  try { saved = JSON.parse(store.getItem('ts-mj-coach')); } catch (err) { /* nothing saved, or storage is blocked */ }
  let played = false;
  try { played = Boolean(store.getItem('mj-name')); } catch (err) { /* same */ }
  const prefs = { help: played ? 'quiet' : 'guided', shown: 0, found: 0 };
  if (saved && ['guided', 'quiet', 'off'].includes(saved.help)) Object.assign(prefs, { help: saved.help, shown: +saved.shown || 0, found: +saved.found || 0 });
  const save = () => { try { store.setItem('ts-mj-coach', JSON.stringify(prefs)); } catch (err) { /* it still works until you leave */ } };
  if (!saved) save(); // a first visit stays a first visit, even if you reload before playing
  function setHelp(help) { Object.assign(prefs, { help, shown: 0, found: 0 }); save(); }

  // The hint shown before you ask: 3 is the answer, 2 is three to choose from
  const opening = () => prefs.help !== 'guided' ? 0 : prefs.shown < NEEDS.shown ? 3 : 2;
  // Count a guided discard; true when the coach has just stepped back for good
  function learned(step, good) {
    if (prefs.help !== 'guided') return false;
    if (opening() === 3) prefs.shown++;
    else if (step < 3) prefs.found = good ? prefs.found + 1 : 0;
    if (prefs.found >= NEEDS.found) { setHelp('quiet'); return true; }
    save();
    return false;
  }

  return { read, judge, describe, nudge, reason, review, claimAdvice, prefs, setHelp, opening, learned };
})();
