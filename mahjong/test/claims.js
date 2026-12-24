// claims.js — is what the mahjong coach says true? Each sentence is checked against the tiles
// by the code here. It counts for itself how far a hand is from winning (scoreboard.test.js
// proves that count from the rules) and never asks the coach why it chose a tile.
//
// read(text, c) returns one entry for every sentence: { text, ok, says }
//   ok     true, false, or null when nothing here knows how to check the words
//   says   whether it tells you something about this hand. "The rest of your hand works better
//          without it" could follow any discard, so it says nothing
//
// New wording comes back as null until someone adds a line to SENTENCES that checks it.
// Write the check from what the words mean to a player, not from how the coach found them.
const { far, keysOf } = require('../js/think.js');
const SUITS = ['Characters', 'Dots', 'Bamboo'], HONOURS = ['East Wind', 'South Wind', 'West Wind', 'North Wind', 'Red Dragon', 'Green Dragon', 'White Dragon'];
const IDS = [...['m', 'p', 's'].flatMap(s => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => s + n)), 'wE', 'wS', 'wW', 'wN', 'dR', 'dG', 'dW'], PEOPLE = ['Mei', 'Kenji', 'Hana'];
const ALL = IDS.map((_, t) => t), at = id => IDS.indexOf(id), suited = t => t < 27, honour = t => t > 26, suit = t => Math.floor(t / 9), num = t => t % 9 + 1;
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], amount = w => /^\d+$/.test(w) ? +w : NUMBERS.indexOf(w.toLowerCase());
const N = `(\\d+|${NUMBERS.join('|')})`, WHO = `(${PEOPLE.join('|')})`, ONE = `[1-9] of (?:${SUITS.join('|')})|${HONOURS.join('|')}`, TILE = `(${ONE})`;
const tileOf = name => HONOURS.includes(name) ? 27 + HONOURS.indexOf(name) : SUITS.indexOf(name.slice(5)) * 9 + +name[0] - 1;

// ---- one moment ----
// x: a row of hands.json. c: your tiles by kind, melds, need (sets still to make), left (copies nobody
// has shown), t: the tile the words are about, best: the one the coach would throw
const list = s => s ? s.split(' ').map(at) : [];
function moment(x, best) {
  const c = new Array(34).fill(0), melds = list(x.melds), others = x.others.map((o, i) => ({ name: PEOPLE[i], melds: list(o.melds), discards: list(o.discards), wind: at(`w${o.wind}`) }));
  list(x.hand).forEach(t => c[t]++);
  const shown = [...others.flatMap(o => o.discards), ...[melds, ...others.map(o => o.melds)].flat().flatMap(t => [t, t, t])];
  return { c, melds, others, turns: x.turns, need: 4 - melds.length, left: ALL.map(t => Math.max(0, 4 - c[t] - shown.filter(s => s === t).length)), wind: at(`w${x.wind}`), best, t: x.tile && best !== undefined ? at(x.tile) : best, offer: x.tile && best === undefined ? at(x.tile) : undefined };
}
const change = (c, t, n) => { const d = [...c]; d[t] += n; return d; };
const away = (c, need) => far(keysOf(c), need);
// Tiles that would bring this hand closer: 13 tiles, or 14 with one still to throw
const helps = (c, need, left, from = away(c, need)) => ALL.filter(t => left[t] && away(change(c, t, 1), need) < from);
const count = (m, l) => l.reduce((a, t) => a + m.left[t], 0);
const thrown = (m, t) => change(m.c, t, -1), kinds = m => ALL.filter(t => m.c[t]);
const step = (m, t) => away(thrown(m, t), m.need), after = (m, t) => count(m, helps(thrown(m, t), m.need, m.left));
const nearest = m => Math.min(...kinds(m).map(t => step(m, t)));
// What helped before the tile went and doesn't now
const gone = (m, t) => { const l = helps(thrown(m, t), m.need, m.left); return helps(m.c, m.need, m.left, step(m, t)).filter(x => !l.includes(x)); };
const near = (c, t) => suited(t) ? [-2, -1, 1, 2].map(d => t + d).filter(x => x >= 0 && x < 27 && suit(x) === suit(t) && c[x]) : [];
const lone = (c, t) => c[t] === 1 && !near(c, t).length, runs = t => suited(t) ? Math.min(3, num(t), 10 - num(t)) : 0;
const scoring = (m, t) => t > 30 || t === m.wind;
// The most finished sets these tiles hold at once
function sets(c, t = 0) {
  while (t < 34 && !c[t]) t++;
  if (t > 33) return 0;
  let most = 0;
  if (c[t] > 2) most = 1 + sets(change(c, t, -3), t);
  if (suited(t) && num(t) < 8 && c[t + 1] && c[t + 2]) most = Math.max(most, 1 + sets(change(change(change(c, t, -1), t + 1, -1), t + 2, -1), t));
  return Math.max(most, sets(change(c, t, -c[t]), t + 1));
}
// The most groups they fall into: sets, pairs, and two tiles that one more would make a sequence
function groups(c, t = 0) {
  while (t < 34 && !c[t]) t++;
  if (t > 33) return 0;
  const take = l => l.every(x => suit(x) === suit(t) && c[x]) ? 1 + groups(l.reduce((d, x) => change(d, x, -1), change(c, t, -1)), t) : 0;
  return Math.max(c[t] > 1 ? 1 + groups(change(c, t, -2), t) : 0, suited(t) ? Math.max(num(t) < 9 ? take([t + 1]) : 0, num(t) < 8 ? take([t + 2]) : 0) : 0, groups(change(c, t, -1), t));
}
const pairs = c => ALL.filter(t => c[t] === 2).length;
const inSuit = (m, s, honours) => ALL.reduce((n, t) => n + (suited(t) ? suit(t) === s : honours) * (m.c[t] + 3 * m.melds.filter(x => x === t).length), 0);
const leans = (m, name) => { const s = SUITS.indexOf(name), all = inSuit(m, s, true); return m.melds.every(t => honour(t) || suit(t) === s) && all >= 9 && [0, 1, 2].every(o => inSuit(m, o, false) <= inSuit(m, s, false)); };
const simple = t => suited(t) && num(t) > 1 && num(t) < 9, mostly = m => m.melds.every(simple) && ALL.reduce((n, t) => n + (simple(t) ? 0 : m.c[t]), 0) <= 5;
const threes = m => pairs(m.c) + ALL.filter(t => m.c[t] > 2).length + m.melds.length > 3;
// What the sentence before said the hand is for: does the tile fit it?
const fits = (m, t) => m.aim === undefined ? null : m.aim === 'simple' ? simple(t) : m.aim === 'threes' ? m.c[t] > 1 : suit(t) === m.aim || (!!m.honours && honour(t));

// ---- the other players ----
const who = (m, name) => m.others.find(o => o.name === name);
// Ways a tile could finish somebody's sequence, from tiles nobody has shown. Middle tiles have more
const ways = (m, t) => { const l = d => suited(t) && num(t) + d > 0 && num(t) + d < 10 ? m.left[t + d] : 0; return l(-2) * l(-1) + l(-1) * l(1) + l(1) * l(2); };
const risky = (m, o, t) => o.discards.includes(t) ? 0 : honour(t) ? m.left[t] < 2 ? .1 : m.left[t] : 1 + ways(m, t) / 6 + m.left[t] - 1.2 * o.discards.filter(x => suited(x) && suited(t) && suit(x) === suit(t) && Math.abs(x - t) < 3).length;
// Late on, is this one of the less risky half of your tiles? Whoever has called more is closer to winning
const safest = m => { const all = t => m.others.reduce((n, o) => n + risky(m, o, t) * (1 + o.melds.length), 0), l = kinds(m).map(all).sort((a, b) => a - b); return all(m.best) <= l[Math.floor((l.length - 1) / 2)]; };
const worst = (m, o) => kinds(m).some(t => risky(m, o, t) > risky(m, o, m.best));

// ---- calling a set ----
// The hand after taking the tile, thrown from as well as it can be: { away, count }
function called(m) {
  const n = { ...m, c: change(m.c, m.offer, -2), need: m.need - 1 }, l = kinds(n).map(t => ({ away: step(n, t), count: after(n, t) }));
  return l.reduce((a, b) => b.away < a.away || (b.away === a.away && b.count > a.count) ? b : a);
}
const before = m => ({ away: away(m.c, m.need), count: count(m, helps(m.c, m.need, m.left)) });
const closer = m => called(m).away < before(m).away;

// ---- what the words claim ----
// [pattern, check(m, ...what the pattern caught), what it says: true unless given]
const threat = [ // follows a tile or "That was a risk"
  [`${WHO} has called (one set|two sets|three sets|four sets) and may be one tile from winning`, (m, n, s) => who(m, n) && who(m, n).melds.length === amount(s.split(' ')[0])],
  [`it is late in the round, and ${WHO} may be one tile from winning`, (m, n) => who(m, n) && who(m, n).discards.length > 8],
  [`${WHO} may be one tile from winning`, (m, n) => !!who(m, n)],
];
const SENTENCES = [
  // danger. The coach remembers who it is talking about
  ...threat.flatMap(([p, f]) => [[p, (m, ...a) => { m.watch = who(m, a[0]); return f(m, ...a); }], [`That was a risk: ${p}`, (m, ...a) => { m.watch = who(m, a[0]); return f(m, ...a) && risky(m, m.watch, m.t) > risky(m, m.watch, m.best); }],
    [`${TILE} would do more for your hand, but ${p}`, (m, x, ...a) => { const t = tileOf(x); m.watch = who(m, a[0]); return f(m, ...a) && m.c[t] && risky(m, m.watch, t) > risky(m, m.watch, m.t) && (step(m, t) < step(m, m.t) || after(m, t) >= after(m, m.t) || (honour(m.t) && scoring(m, m.t)) || m.c[m.t] > 1); }]]),
  [`${WHO} has already thrown ${TILE}, so it is unlikely to be the tile they need`, (m, n, x) => who(m, n).discards.includes(tileOf(x)) && tileOf(x) === m.best],
  [`nearly every ${TILE} is already showing, so it is unlikely to be the tile they need`, (m, x) => honour(tileOf(x)) && m.left[tileOf(x)] < 2 && tileOf(x) === m.best],
  [`${TILE} is less likely to be the tile they need`, (m, x) => tileOf(x) === m.best && !!m.watch && worst(m, m.watch)],
  ['You had a tile they have already thrown, which is much safer', m => !!m.watch && kinds(m).some(t => m.watch.discards.includes(t))],
  ['You had a wind or dragon that is nearly all showing, which is much safer', m => kinds(m).some(t => honour(t) && m.left[t] < 2)],
  ['You had a tile that is less likely to be the one they need', m => !!m.watch && kinds(m).some(t => risky(m, m.watch, t) < risky(m, m.watch, m.t))],
  ['Look at what has been thrown already', () => true, false],
  ['Which of your tiles would be safe', () => true, false],
  // bigger hands
  [`Your hand leans toward (${SUITS.join('|')})`, (m, s) => { m.aim = SUITS.indexOf(s); return leans(m, s); }],
  ['One suit with winds and dragons scores 2 han more', m => { m.honours = true; return true; }, false],
  ['A hand all in one suit scores 5 han more', () => true, false],
  ['A hand with only 2s to 8s scores 1 han more', m => { m.aim = 'simple'; return mostly(m); }],
  [`Only ${N} of your tiles (?:is|are) not a number from 2 to 8, and a hand without (?:it|them) scores 1 han more`, (m, n) => { m.aim = 'simple'; return m.melds.every(simple) && ALL.reduce((a, t) => a + (simple(t) ? 0 : m.c[t]), 0) === amount(n); }],
  ['You have several pairs(?: or triplets)?', m => { m.aim = 'threes'; return threes(m); }],
  ['A hand of all triplets scores 2 han more', () => true, false],
  ['This tile is no part of that', m => fits(m, m.t) === false],
  ['Which tile does that not need', m => kinds(m).some(t => fits(m, t) === false), false],
  ['You threw a tile that was part of it, and kept one that is not', m => fits(m, m.t) === true && kinds(m).some(t => fits(m, t) === false)],
  [`That tile was part of it, and ${TILE} is not`, (m, x) => fits(m, m.t) === true && fits(m, tileOf(x)) === false],
  // a tile on its own
  ['A single wind or dragon can’t join a sequence, and it needs a match before it is any use', m => honour(m.t) && m.c[m.t] === 1],
  ['Nothing else in your hand is close enough to join it', m => lone(m.c, m.t)],
  [`You have only one ${TILE}, and winds and dragons can’t join a sequence`, (m, x) => tileOf(x) === m.t && honour(m.t) && m.c[m.t] === 1],
  [`Every other ${TILE} is already showing, so yours can never become a pair`, (m, x) => tileOf(x) === m.t && honour(m.t) && m.c[m.t] === 1 && !m.left[m.t]],
  [`A set of ${TILE} would score a han for you, and a set of this would not`, (m, x) => scoring(m, tileOf(x)) && m.c[tileOf(x)] > 0 && honour(m.t) && !scoring(m, m.t)],
  [`Fewer are left to match it than for your ${TILE}`, (m, x) => m.c[tileOf(x)] === 1 && m.left[m.t] < m.left[tileOf(x)]],
  ['You hold nothing within two numbers of it, so it needs two more tiles to make any set', m => suited(m.t) && lone(m.c, m.t)],
  [`An? ([1-9]) fits (one|two|three) sequences?, and your ${TILE} fits (two|three)`, (m, n, a, x, b) => num(m.t) === +n && runs(m.t) === amount(a) && lone(m.c, tileOf(x)) && runs(tileOf(x)) === amount(b)],
  // how many tiles help
  [`After it, ${N} tiles? you haven’t seen would bring you closer`, (m, n) => step(m, m.t) > 0 && after(m, m.t) === amount(n), false],
  [`After it, ${N} tiles you haven’t seen would bring you closer, more than after any other discard`, (m, n) => step(m, m.t) > 0 && after(m, m.t) === amount(n) && kinds(m).every(t => t === m.t || step(m, t) > step(m, m.t) || after(m, t) < after(m, m.t))],
  ['It leaves you one tile from winning', m => step(m, m.t) === 0],
  [`It leaves you one tile from winning, and ${N} tiles? you haven’t seen would finish the hand`, (m, n) => step(m, m.t) === 0 && after(m, m.t) === amount(n)],
  ['Every tile that would help your hand still helps without it', m => step(m, m.t) === nearest(m) && !gone(m, m.t).length],
  [`All you give up is the ((?:${ONE})(?:(?:, | and )(?:the )?(?:${ONE}))*), and ${N} (?:is|are) left`, (m, l, n) => { const g = gone(m, m.t); return l.match(new RegExp(ONE, 'g')).map(tileOf).sort().join() === [...g].sort().join() && count(m, g) === amount(n) && step(m, m.t) === nearest(m); }],
  ['Any other discard would give up more', m => kinds(m).every(t => t === m.t || step(m, t) > step(m, m.t) || after(m, t) < after(m, m.t))],
  ['No other discard would give up less', m => kinds(m).every(t => step(m, t) > step(m, m.t) || after(m, t) <= after(m, m.t))],
  [`${TILE} would leave more tiles that help you, but a set of it scores a han`, (m, x) => { const t = tileOf(x); return scoring(m, t) && step(m, t) === step(m, m.t) && after(m, t) > after(m, m.t); }],
  [`${TILE} would leave more tiles that help you, but it is part of that`, (m, x) => { const t = tileOf(x); return fits(m, t) === true && step(m, t) === step(m, m.t) && after(m, t) > after(m, m.t); }],
  [`${TILE} would leave more tiles that help you, but it is riskier to throw`, (m, x) => { const t = tileOf(x); return step(m, t) === step(m, m.t) && after(m, t) > after(m, m.t) && m.others.some(o => risky(m, o, t) > risky(m, o, m.t)); }],
  [`${TILE} would leave more tiles that help you, but it would break up a pair`, (m, x) => { const t = tileOf(x); return m.c[t] === 2 && step(m, t) === step(m, m.t) && after(m, t) > after(m, m.t); }],
  ['A pair is easier to finish, because you can call the third tile', () => true, false],
  [`${TILE} would leave you a step closer, but then only ${N} tiles? would help you`, (m, x, n) => step(m, tileOf(x)) < step(m, m.t) && after(m, tileOf(x)) === amount(n) && amount(n) < after(m, m.t)],
  [`There (?:is|are) about ${N} turns? left in the round, so a safe tile matters more than a useful one`, (m, n) => m.turns === amount(n) && m.turns < 5 && safest(m)],
  [`There (?:is|are) about ${N} turns? left in the round`, (m, n) => m.turns === amount(n) && m.turns < 5 && safest(m)],
  [`The discard that brings you closest leaves only ${N} tiles? that would help you`, (m, n) => { const l = kinds(m).filter(t => step(m, t) === nearest(m)); return step(m, m.best) > nearest(m) && Math.max(...l.map(t => after(m, t))) === amount(n) && amount(n) < after(m, m.best); }],
  ['Look for one that keeps more choice', () => true, false],
  [`A set of ${TILE} would score a han for you`, (m, x) => scoring(m, tileOf(x)) && m.c[tileOf(x)] > 0 && tileOf(x) !== m.best],
  ['Look for something else to give up', () => true, false],
  ['The discard that keeps the most tiles useful is not the safest here', m => kinds(m).some(t => step(m, t) === step(m, m.best) && after(m, t) > after(m, m.best) && m.others.some(o => risky(m, o, t) > risky(m, o, m.best)))],
  ['Look at what the others have thrown', () => true, false],
  ['Look at the tiles that are not in a pair', m => pairs(m.c) > 0 && m.c[m.best] === 1],
  ['You are one tile from winning, but every tile that would do it is already showing', m => step(m, m.t) === 0 && !after(m, m.t)],
  ['Another discard would have left you more to hope for', m => step(m, m.best) > 0 || after(m, m.best) > 0, false],
  ['Look for a safe tile before a useful one', () => true, false],
  ['The rest of your hand works better without it', () => true, false],
  // the first hint
  ['Look at your single winds and dragons', m => kinds(m).filter(t => honour(t) && m.c[t] === 1).includes(m.best)],
  ['They can’t join a sequence', () => true, false],
  ['Two or more of your tiles have nothing near them', m => kinds(m).filter(t => lone(m.c, t)).length > 1 && lone(m.c, m.best)],
  ['Which is the hardest to build on', () => true, false],
  ['Look for a tile with no match and nothing near it', m => lone(m.c, m.best)],
  ['Look at the ends of your suits', () => true, false],
  ['Which 1 or 9 has nothing near it', m => lone(m.c, m.best) && [1, 9].includes(num(m.best)) && suited(m.best)],
  ['Look for a number with nothing near it in its suit', m => suited(m.best) && lone(m.c, m.best)],
  ['One discard here leaves you one tile from winning', m => step(m, m.best) === 0],
  ['Which tile is your hand not using', () => true, false],
  ['You could throw one of your tiles and lose nothing: every tile that helps you now would still help', m => step(m, m.best) === nearest(m) && !gone(m, m.best).length],
  ['Which one is doing no work', () => true, false],
  [`You have ${N} pairs, and a hand needs only one`, (m, n) => pairs(m.c) === amount(n) && m.c[m.best] === 2],
  ['Which of them is least likely to become a set', () => true, false],
  [`You need ${N} more sets? and a pair, and you have ${N} groups that could become one`, (m, n, g) => m.need - sets(m.c) === amount(n) && groups(rest(m)) === amount(g) && amount(g) > amount(n) + 1],
  [`You can throw something and give up only ${N} tiles? that would help you`, (m, n) => count(m, gone(m, m.best)) === amount(n) && kinds(m).every(t => step(m, t) > step(m, m.best) || after(m, t) <= after(m, m.best))],
  ['Look for the group with the fewest tiles that could finish it', () => true, false],
  ['Look at your matching tiles', m => m.c[m.best] > 1],
  ['You may have more of them than you need', () => true, false],
  ['Nothing stands out as useless', () => true, false],
  // after a mistake
  ['That broke up a finished set', m => sets(thrown(m, m.t)) < sets(m.c)],
  ['That broke up a pair', m => m.c[m.t] === 2],
  [`That tile was working with your ${TILE}`, (m, x) => near(m.c, m.t).includes(tileOf(x))],
  ['That broke up two tiles that were working together', m => near(m.c, m.t).length > 0],
  ['That tile was more useful than it looked', () => true, false],
  [`(?:Discarding ${TILE}|Another discard) would have left you one tile from winning`, (m, x) => step(m, x ? tileOf(x) : m.best) === 0 && step(m, m.t) > 0],
  [`(?:Discarding ${TILE}|Another discard) would have kept you a step closer to winning`, (m, x) => step(m, x ? tileOf(x) : m.best) < step(m, m.t)],
  [`That leaves ${N} tiles? that would help you`, (m, n) => after(m, m.t) === amount(n)],
  [`You are one tile from winning, but only ${N} tiles? would do it`, (m, n) => step(m, m.t) === 0 && after(m, m.t) === amount(n)],
  [`(?:Discarding ${TILE}|Another discard) would have left ${N}`, (m, x, n) => { const t = x ? tileOf(x) : m.best; return step(m, t) === step(m, m.t) && after(m, t) === amount(n) && after(m, t) > after(m, m.t); }],
  [`A set of ${TILE} scores a han, so the pair was worth keeping`, (m, x) => tileOf(x) === m.t && scoring(m, m.t) && m.c[m.t] > 1],
  [`Discarding ${TILE} would have cost you less`, (m, x) => tileOf(x) === m.best, false],
  [`A set of ${TILE} would score a han for you, so it was worth keeping longer`, (m, x) => tileOf(x) === m.t && scoring(m, m.t) && m.left[m.t] > 1 && m.c[m.t] === 1],
  // after a good one
  ['Good (?:find|choice)', () => true, false],
  ['Nothing else would have brought you as close', m => kinds(m).every(t => t === m.t || step(m, t) > step(m, m.t))],
  [`That keeps ${N} tiles that help you, clearly more than the next best discard`, (m, n) => after(m, m.t) === amount(n)],
  ...threat.map(([p, f]) => [`${p}, and that was a safe tile to throw`, (m, ...a) => f(m, ...a) && risky(m, who(m, a[0]), m.t) < Math.max(...kinds(m).map(t => risky(m, who(m, a[0]), t)))]),
  // calling a set
  ['Pass, unless you want the extra tile', m => m.c[m.offer] > 2],
  ['Calling pon would only show everyone a set you already have', m => m.c[m.offer] > 2],
  ['Take it: it brings you a step closer', m => closer(m)],
  ['That is worth more here than the 1 han for a concealed hand', m => !m.melds.length, false],
  [`A set of ${TILE} also scores`, (m, x) => tileOf(x) === m.offer && scoring(m, m.offer)],
  [`Take it. It doesn’t bring you closer to winning, but a set of ${TILE} scores`, (m, x) => !closer(m) && tileOf(x) === m.offer && scoring(m, m.offer)],
  ['Take it', () => true, false],
  ['You are no closer yet, but the hand it leads to is worth more', m => !closer(m), false],
  [`You are no closer yet, but ${N} tiles would help you afterwards instead of ${N}`, (m, a, b) => !closer(m) && called(m).count === amount(a) && before(m).count === amount(b) && amount(a) > amount(b)],
  ['You are no closer yet, but it suits a bigger hand', m => { m.melds = [...m.melds, m.offer]; m.c = change(m.c, m.offer, -2); return true; }, false],
  ['Pass', () => true, false],
  ['It doesn’t bring you any closer to winning', m => !closer(m)],
  [`It doesn’t bring you closer to winning, but a set of ${TILE} scores`, (m, x) => !closer(m) && tileOf(x) === m.offer && scoring(m, m.offer)],
  ['It would bring you a step closer, but a concealed hand is worth more here, and you may still draw what you need', m => closer(m) && !m.melds.length, false],
  ['It would bring you a step closer, but you would give up the han for a concealed hand', m => closer(m) && !m.melds.length],
  [`${N} tiles? you haven’t seen already helps? you as you are`, (m, n) => before(m).count === amount(n)],
  ['It would bring you a step closer, but the tiles you would be left with are worth less', m => closer(m), false],
  [`It would bring you a step closer, but then only ${N} tiles? would help you, and ${N} help you now`, (m, a, b) => closer(m) && called(m).count === amount(a) && before(m).count === amount(b) && amount(a) < amount(b)],
].map(([p, f, says = true]) => [new RegExp(`^(?:${p})$`, 'i'), f, says]);
// Your tiles without as many finished sets as can be taken out, leaving the most groups
function rest(m) {
  let best = null;
  (function walk(c, n) {
    if (!n) { if (!best || groups(c) > groups(best)) best = c; return; }
    for (const t of ALL) if (c[t]) {
      if (c[t] > 2) walk(change(c, t, -3), n - 1);
      if (suited(t) && num(t) < 8 && c[t + 1] && c[t + 2]) walk(change(change(change(c, t, -1), t + 1, -1), t + 2, -1), n - 1);
    }
  })(m.c, sets(m.c));
  return best;
}

function read(text, moment) {
  const m = { ...moment };
  return text.trim().split(/(?<=[.?!])\s+/).filter(Boolean).map(s => {
    const bare = s.replace(/[.?!]$/, '');
    for (const [p, f, says] of SENTENCES) { const got = p.exec(bare); if (got) return { text: bare, ok: !!f(m, ...got.slice(1)), says }; }
    return { text: bare, ok: null, says: false };
  });
}
module.exports = { read, moment, tileOf, away, helps, sets, groups, kinds, lone, honour, IDS, ONE };
