// coach.js — mahjong's coach. It judges a discard by two plain facts: how many
// steps the hand then is from being ready (one tile from winning), and how many
// tiles you have not seen would bring it closer. It stays quiet until asked,
// and speaks up after a discard only when the difference was clear.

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

  // hand: the tiles you must discard from. left(tile): copies you have not seen.
  // Returns every choice, best first: { tile, away, helps: [{tile, left}], count }
  function judge(hand, left, wind) {
    const counts = countTiles(hand);
    return Object.keys(counts).map(tile => {
      const rest = without(hand, tile);
      let { away } = read(rest);
      const helps = allTileIds().filter(t => left(t) > 0 && read([...rest, t]).away < away).map(t => ({ tile: t, left: left(t) }));
      const count = helps.reduce((a, h) => a + h.left, 0);
      if (!away && !count) away = 1; // ready, but every winning tile is gone
      const worth = scores(tile, wind) && counts[tile] === 2 ? count * .6 : count; // a pair that could score is worth keeping
      return { tile, away, helps, count, worth };
    }).sort((a, b) => a.away - b.away || b.worth - a.worth || tileUsefulness(a.tile, counts) - tileUsefulness(b.tile, counts));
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

  function nudge(choices, hand) {
    const { tile, away } = choices[0];
    if (away === 0) return 'One discard here leaves you one tile from winning. Which tile is your hand not using?';
    if (alone(tile, hand)) return isHonor(tile) ? 'Look at your single winds and dragons. They can’t join a sequence.'
      : '19'.includes(tile[1]) ? 'Look at the ends of your suits. Which 1 or 9 has nothing near it?'
        : 'Look for a number with nothing near it in its suit.';
    if (countTiles(hand)[tile] > 1) return 'Look at your matching tiles. You may have more of them than you need.';
    return 'Nothing stands out as useless. Look for the group with the fewest tiles that could finish it.';
  }

  function reason({ tile, away, count }, hand) {
    const why = !alone(tile, hand) ? 'The rest of your hand works better without it.'
      : isHonor(tile) ? 'A single wind or dragon can’t join a sequence, and it needs a match before it is any use.'
        : 'Nothing else in your hand is close enough to join it.';
    return away === 0 ? `${why} It leaves you one tile from winning.` : `${why} After it, ${count} tiles you haven’t seen would bring you closer.`;
  }

  // Is this hand chasing something the judge can't see the value of?
  function aiming(hand, melds, others) {
    const all = hand.concat(melds.flatMap(m => m.tiles.slice(0, 3)));
    const suit = Math.max(...['m', 'p', 's'].map(s => all.filter(t => t[0] === s || isHonor(t)).length));
    const threes = Object.values(countTiles(all)).filter(n => n > 1).length;
    return suit >= all.length - 3 || threes >= 5 || others.some(o => o.melds.length > 2); // one suit, all triplets, or playing safe
  }

  // After a discard: { kind: 'costly' | 'good', text, better } or null, which is most of the time
  function review(choices, tile, hand, { melds = [], others = [] } = {}) {
    const best = choices[0], mine = choices.find(c => c.tile === tile);
    if (!mine) return null;
    if (mine !== best && !aiming(hand, melds, others)) {
      const counts = countTiles(hand), near = friends(tile, hand)[0];
      const broke = read(hand).sets > read(without(hand, tile)).sets ? 'That broke up a finished set.'
        : counts[tile] === 2 ? 'That broke up a pair.'
          : near ? `That tile was working with your ${tileName(near)}.` : 'That tile was more useful than it looked.';
      if (mine.away > best.away) return { kind: 'costly', better: best.tile, text: `${broke} ${best.away === 0 ? `Discarding ${tileName(best.tile)} would have left you one tile from winning.` : `Discarding ${tileName(best.tile)} would have kept you a step closer to winning.`}` };
      if (best.away <= 2 && mine.count <= best.worth * .5 && best.worth - mine.count >= 8) {
        return { kind: 'costly', better: best.tile, text: `${best.away === 0 ? `You are one tile from winning, but only ${many(mine.count, 'tile')} would do it.` : `That leaves ${many(mine.count, 'tile')} that would help you.`} Discarding ${tileName(best.tile)} would have left ${best.count}.` };
      }
    }
    const next = choices[1];
    if (mine === best && next && !alone(tile, hand) && best.away <= 2 && (next.away > best.away || (next.worth <= best.worth * .7 && best.worth - next.worth >= 6))) {
      return { kind: 'good', text: next.away > best.away ? 'Good find. Any other discard would have set you back a step.' : `Good find. That keeps ${best.count} tiles that help you, clearly more than any other discard.` };
    }
    return null;
  }

  // Someone discarded a tile you could take as a set
  function claimAdvice(hand, tile, left, wind, called) {
    if (countTiles(hand)[tile] > 2) return 'Pass, unless you want the extra tile. Calling pon would only show everyone a set you already have.';
    const now = read(hand).away, then = judge(without(hand, tile, tile), left, wind)[0].away;
    if (then < now) return `Taking it brings you a step closer.${scores(tile, wind) ? ` A set of ${tileName(tile)} also scores, so it’s a good one to take.` : called ? '' : ' It costs you the 1 han for a concealed hand.'}`;
    return scores(tile, wind) ? `It doesn’t bring you closer to winning, but a set of ${tileName(tile)} scores, so it can still be worth taking.`
      : 'It doesn’t bring you any closer. Passing keeps your options open.';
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
