// riichi-claims.js — is what the riichi coach says true? Like claims.js, for the full rules: each
// sentence is checked against the tiles by the code here, which never asks the coach why it chose.
// It leans on two things proved elsewhere: how far a hand is from winning (scoreboard.test.js) and
// how a hand scores (yaku.test.js).
//
// read(text, m) returns one entry for every sentence: { text, ok, says }
//   ok     true, false, or null when nothing here knows how to check the words
//   says   whether it tells you something about this hand
//
// New wording comes back as null until someone adds a line to SENTENCES that checks it.
// Write the check from what the words mean to a player, not from how the coach found them.
const { yaku } = require('./riichi-table.js'), { far, keysOf } = require('../js/think.js'), { IDS, at } = yaku;
const SUITS = ['Characters', 'Dots', 'Bamboo'], HONOURS = ['East Wind', 'South Wind', 'West Wind', 'North Wind', 'Red Dragon', 'Green Dragon', 'White Dragon'], PEOPLE = ['Mei', 'Kenji', 'Hana'];
const ALL = IDS.map((_, t) => t), suited = t => t < 27, honour = t => t > 26, suit = t => Math.floor(t / 9), num = t => t % 9 + 1, end = t => honour(t) || num(t) === 1 || num(t) === 9;
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], amount = w => /^\d+$/.test(w) ? +w : NUMBERS.indexOf(w.toLowerCase());
const N = `(\\d+|${NUMBERS.join('|')})`, WHO = `(${PEOPLE.join('|')})`, ONE = `(?:red )?[1-9] of (?:${SUITS.join('|')})|${HONOURS.join('|')}`, TILE = `(${ONE})`, TILES = `((?:${ONE})(?:(?:, | and )(?:${ONE}))*)`;
const NAME = [...ALL.slice(0, 27).map(t => `${num(t)} of ${SUITS[suit(t)]}`), 'East Wind', 'South Wind', 'West Wind', 'North Wind'], tileOf = name => { const s = name.replace(/^red (?=\d)/i, ''), i = NAME.findIndex(x => x.toLowerCase() === s.toLowerCase()); return i >= 0 ? i : at({ red: 'dR', green: 'dG', white: 'dW' }[s.split(' ')[0].toLowerCase()]); };
const tilesOf = s => s.match(new RegExp(ONE, 'gi')).map(tileOf);

// ---- one moment ----
// x: a row of riichi-hands.json. t: the tile the words are about, best: the one the coach would throw
const words = s => s ? s.split(' ') : [];
const meldOf = s => { const [type, taken, ...tiles] = s.split(' '); return { type: type.replace('!', ''), closed: type.endsWith('!'), taken: +taken, tiles }; };
const kind = m => { const t = Math.min(...m.tiles.map(at)); return { t, run: m.type === 'chi', open: !m.closed }; };
const countsOf = ids => { const c = new Array(34).fill(0); ids.forEach(t => c[at(t)]++); return c; };
function moment(x, best) {
  const ids = words(x.hand), melds = x.melds.map(meldOf), others = x.others.map(o => ({ ...o, thrown: words(o.thrown).map(at), passed: words(o.passed).map(at), melds: o.melds.map(meldOf) }));
  const every = [...melds, ...others.flatMap(o => o.melds)], shown = countsOf([...ids, ...words(x.signs), ...words(x.thrown), ...every.flatMap(m => m.tiles)]);
  others.forEach(o => o.thrown.forEach(t => shown[t]++));
  every.filter(m => !m.closed).forEach(m => shown[at(m.tiles[m.taken])]--); // a tile that was taken is counted with its set
  const drop = x.offer || !x.tile ? best : x.tile;
  return { x, ids, c: countsOf(ids), melds, sets: melds.map(kind), closed: melds.every(m => m.closed), need: 4 - melds.length, others, left: shown.map(n => Math.max(0, 4 - n)), dora: words(x.signs).map(yaku.doraOf).map(at), signs: words(x.signs), thrown: words(x.thrown).map(at),
    scoring: [31, 32, 33, at(`w${x.wind}`), at(`w${x.round}`)], tile: drop, t: drop && at(drop), best: best && at(best), bestId: best, offer: x.offer && at(x.tile) };
}
const change = (c, t, n) => { const d = [...c]; d[t] += n; return d; };
const away = (c, m) => Math.min(far(keysOf(c), m.need), m.melds.length ? 9 : 6 - c.filter(n => n > 1).length + Math.max(0, 7 - c.filter(n => n).length));
const helps = (c, m, from = away(c, m)) => ALL.filter(t => m.left[t] && c[t] < 4 && away(change(c, t, 1), m) < from);
const count = (m, l) => l.reduce((a, t) => a + m.left[t], 0), kinds = m => ALL.filter(t => m.c[t]), thrownFrom = (m, t) => change(m.c, t, -1);
const barred = m => words(m.x.barred).map(at), may = m => kinds(m).filter(t => !barred(m).includes(t));
const step = (m, t) => away(thrownFrom(m, t), m), after = (m, t) => count(m, helps(thrownFrom(m, t), m)), nearest = m => Math.min(...may(m).map(t => step(m, t)));
const gone = (m, t) => { const l = helps(thrownFrom(m, t), m); return helps(m.c, m, step(m, t)).filter(x => !l.includes(x)); };
const near = (c, t) => suited(t) ? [-2, -1, 1, 2].map(d => t + d).filter(x => x >= 0 && x < 27 && suit(x) === suit(t) && c[x]) : [];
const lone = (c, t) => c[t] === 1 && !near(c, t).length, runs = t => suited(t) ? Math.min(3, num(t), 10 - num(t)) : 0;
const thin = (m, t) => { const c = thrownFrom(m, t); return count(m, helps(c, m).filter(x => lone(c, x))); };
const pairs = c => ALL.filter(t => c[t] > 1).length, pairSet = (m, t) => m.c[t] > 2 || m.sets.some(s => s.t === t && !s.run), isDora = (m, t) => m.dora.includes(t) || (suited(t) && num(t) === 5 && m.ids.includes(`${'mps'[suit(t)]}0`));
function setsIn(c, t = 0) { // the most finished sets
  while (t < 34 && !c[t]) t++;
  if (t > 33) return 0;
  let most = setsIn(change(c, t, -1), t);
  if (c[t] > 2) most = Math.max(most, 1 + setsIn(change(c, t, -3), t));
  if (suited(t) && num(t) < 8 && c[t + 1] && c[t + 2]) most = Math.max(most, 1 + setsIn(change(change(change(c, t, -1), t + 1, -1), t + 2, -1), t));
  return most;
}
const minus = (ids, t) => { const l = [...ids], i = l.indexOf(t); l.splice(i < 0 ? l.findIndex(x => at(x) === at(t)) : i, 1); return l; };
// The hand once the tile is thrown, one tile from winning: what finishes it, and what each would score
const waits = m => yaku.waits(minus(m.ids, m.tile), m.melds);
const scored = (m, t, hand = minus(m.ids, m.tile), melds = m.melds) => yaku.score({ hand: [...hand, IDS[t]], melds, tile: IDS[t], seat: m.x.wind, round: m.x.round, dora: m.signs });
const live = m => waits(m).filter(t => m.left[t]);
const usual = (m, t) => { const n = { ...m, tile: m.ids.find(x => at(x) === t) }, own = waits(n).some(x => m.thrown.includes(x)), l = live(n); return l.reduce((a, x) => { const h = { hand: [...minus(m.ids, n.tile), IDS[x]], melds: m.melds, tile: IDS[x], seat: m.x.wind, round: m.x.round, dora: m.signs, riichi: m.closed ? 1 : 0 }, r = own ? null : yaku.score(h), d = yaku.score({ ...h, tsumo: true }); return a + m.left[x] * ((r ? r.base * 1.9 : 0) + (d ? d.base : 0)) / (1.9 * !!r + !!d || 1); }, 0) / Math.max(1, count(m, l)); };

// ---- bigger hands ----
const strays = (m, f) => ALL.reduce((n, t) => n + (f(t) ? 0 : m.c[t]), 0), all = (m, f) => m.sets.every(s => s.run ? f(s.t) && f(s.t + 1) && f(s.t + 2) : f(s.t));
const inSuit = (m, s) => t => suited(t) ? suit(t) === s : true, only = s => t => suited(t) && suit(t) === s, simple = t => !end(t);
const leans = (m, s) => all(m, inSuit(m, s)) && strays(m, inSuit(m, s)) <= 5 && [0, 1, 2].every(o => held(m, s) >= held(m, o));
const held = (m, s) => ALL.reduce((n, t) => n + (only(s)(t) ? m.c[t] : 0), 0) + 3 * m.sets.filter(x => only(s)(x.t)).length;
const fits = (m, t) => m.aim ? m.aim(t) : null, aims = (m, f, ok) => { m.aim = f; return ok; };

// ---- the other players ----
const who = (m, n) => m.others.find(o => o.name === n), open = o => o.melds.filter(x => !x.closed).length;
const safe = (o, t) => o.thrown.includes(t) || (!!o.riichi && o.passed.includes(t)); // they can't win on it: furiten, or let go since riichi
const ways = (m, o, t) => { const l = d => suited(t) && num(t) + d > 0 && num(t) + d < 10 ? m.left[t + d] : 0, two = (a, b, x) => num(t) + x > 0 && num(t) + x < 10 && !safe(o, t + x) ? l(a) * l(b) : 0; return two(-2, -1, -3) + two(1, 2, 3) + .35 * (l(-1) * l(1) + (num(t) === 3 ? l(-1) * l(-2) : 0) + (num(t) === 7 ? l(1) * l(2) : 0)); };
const risky = (m, o, t) => safe(o, t) ? 0 : (honour(t) ? [.1, .5, 2, 3][Math.min(3, m.left[t])] : 1 + ways(m, o, t) / 6 + m.left[t] * .4 - (num(t) === 1 || num(t) === 9 ? .5 : 0)) * (isDora(m, t) ? 1.5 : 1);
const risk = (m, t) => m.others.reduce((n, o) => n + risky(m, o, t) * (o.riichi ? 6 : 1 + open(o)), 0);
const twins = t => suited(t) ? [t - 3, t + 3].filter(x => x >= 0 && x < 27 && suit(x) === suit(t)) : [];

// ---- calling ----
const swaps = (m, own) => { const [a, b] = own.map(num), n = num(m.offer), o = b === a + 1 ? (n < a ? b + 1 : a - 1) : 0; return o > 0 && o < 10 ? [m.offer, m.offer + o - n] : [m.offer]; };
function called(m, type, own) { // the hand after a call, thrown from so that it is as close as it can be
  const n = { ...m, c: own.reduce((c, t) => change(c, t, -1), m.c), need: m.need - 1, melds: [...m.melds, {}] };
  n.sets = [...m.sets, { t: Math.min(m.offer, ...own), run: type === 'chi', open: true }];
  if (type === 'kan') return { type, own, n, away: away(n.c, n), count: count(n, helps(n.c, n)) };
  const no = type === 'chi' ? swaps(m, own) : [m.offer];
  return kinds(n).filter(t => !no.includes(t)).map(t => ({ type, own, n, away: step(n, t), count: after(n, t) })).reduce((a, b) => b.away < a.away || (b.away === a.away && b.count > a.count) ? b : a, { away: 99, count: 0, n, type, own });
}
const calls = m => [...(m.x.offer.pon ? [called(m, 'pon', [m.offer, m.offer])] : []), ...(m.x.offer.kan ? [called(m, 'kan', [m.offer, m.offer, m.offer])] : []), ...m.x.offer.chi.map(l => called(m, 'chi', words(l).map(at)))];
const before = m => ({ away: away(m.c, m), count: count(m, helps(m.c, m)) }), anyCloser = m => calls(m).some(c => c.away < before(m).away);
// A pattern still within reach of an open hand: a scoring set or pair, nearly all simples, one suit, or triplets
const reach = ({ n }) => n.scoring.some(t => n.c[t] > 1 || pairSet(n, t)) || (all(n, simple) && strays(n, simple) < 4) || [0, 1, 2].some(s => all(n, inSuit(n, s)) && strays(n, inSuit(n, s)) < 4) || (n.sets.every(s => !s.run) && pairs(n.c) + n.sets.length > 3);
const make = (m, type, own) => { m.call = calls(m).find(c => c.type === type && (!own || own.join() === c.own.join())); return !!m.call; };

// ---- what the words claim ----
// [pattern, check(m, ...what the pattern caught), what it says: true unless given]
const threat = [
  [`${WHO} has declared riichi`, (m, n) => !!who(m, n).riichi],
  [`${WHO} has called (one set|two sets|three sets|four sets) and may be one tile from winning`, (m, n, s) => open(who(m, n)) === amount(s.split(' ')[0])],
  [`it is late in the round, and ${WHO} may be one tile from winning`, (m, n) => who(m, n).thrown.length > 8],
];
const watch = (m, n, ok) => { m.watch = who(m, n); return ok; }, tile = (m, x) => tileOf(x) === m.t;
const SENTENCES = [
  // danger
  ...threat.flatMap(([p, f]) => [[p, (m, ...a) => watch(m, a[0], f(m, ...a))],
    [`That was a risk: ${p}`, (m, ...a) => watch(m, a[0], f(m, ...a)) && risky(m, m.watch, m.t) > risky(m, m.watch, m.best)],
    [`${p}, and they can’t win on that tile`, (m, ...a) => watch(m, a[0], f(m, ...a)) && safe(m.watch, m.t)],
    [`${TILE} would do more for your hand, but ${p}`, (m, x, ...a) => watch(m, a[0], f(m, ...a)) && m.c[tileOf(x)] && risky(m, m.watch, tileOf(x)) > risky(m, m.watch, m.t)]]),
  [`${WHO} has declared riichi, so look at what is safe against them`, (m, n) => !!who(m, n).riichi],
  [`${WHO} has already thrown ${TILE}, so they can’t win on yours`, (m, n, x) => tile(m, x) && who(m, n).thrown.includes(m.t)],
  [`${WHO} let ${TILE} go by after declaring riichi, so they can’t win on yours`, (m, n, x) => tile(m, x) && !!who(m, n).riichi && who(m, n).passed.includes(m.t)],
  [`every other ${TILE} is already showing, so it is very unlikely to be the tile they need`, (m, x) => tile(m, x) && honour(m.t) && !m.left[m.t]],
  [`nearly every ${TILE} is already showing, so it is unlikely to be the tile they need`, (m, x) => tile(m, x) && honour(m.t) && m.left[m.t] < 2],
  [`${TILE} is less likely to be the tile they need, because most waits for it would also win on ${TILES}`, (m, x, l) => tile(m, x) && tilesOf(l).join() === twins(m.t).join() && twins(m.t).every(t => safe(m.watch, t))],
  [`${TILE} is less likely to be the tile they need`, (m, x) => tile(m, x) && kinds(m).some(t => risky(m, m.watch, t) > risky(m, m.watch, m.t))],
  ['You have a tile they can’t win on', m => kinds(m).some(t => safe(m.watch, t))],
  ['You had a tile they can’t win on', m => safe(m.watch, m.best) && !safe(m.watch, m.t)],
  ['You had a tile that is less likely to be the one they need', m => may(m).some(t => risky(m, m.watch, t) < risky(m, m.watch, m.t))],
  ['Which is it|Look at what has been thrown already|Which of your tiles is least likely to be the one they need|Look at what the others have thrown|Good choice|Good find', () => true, false],
  // what the hand is for
  [`Your hand leans toward (${SUITS.join('|')})`, (m, s) => { m.suit = SUITS.indexOf(s); return leans(m, m.suit); }],
  [`One suit with winds and dragons is a pattern worth ${N} han`, (m, n) => aims(m, inSuit(m, m.suit), amount(n) === (m.closed ? 3 : 2)), false],
  [`A hand all in one suit is a pattern worth ${N} han`, (m, n) => aims(m, only(m.suit), all(m, only(m.suit)) && amount(n) === (m.closed ? 6 : 5)), false],
  ['A hand with only 2s to 8s is a pattern worth 1 han', m => aims(m, simple, all(m, simple) && strays(m, simple) <= 5)],
  ['A hand with only 2s to 8s is one', m => aims(m, simple, all(m, simple) && strays(m, simple) <= 5)],
  ['You have called, so you need a pattern', m => !m.closed, false],
  ['You have several pairs or triplets', m => m.sets.every(s => !s.run) && pairs(m.c) + m.sets.length > 3],
  ['A hand of all triplets is a pattern worth 2 han', m => aims(m, t => m.c[t] > 1, true), false],
  [`You have ${N} pairs?`, (m, n) => pairs(m.c) === amount(n) || ALL.filter(t => m.c[t] === 2).length === amount(n)],
  ['Seven different pairs is a hand of its own, worth 2 han', m => aims(m, t => m.c[t] === 2, !m.melds.length && pairs(m.c) > 3), false],
  [`You have ${N} different 1s, 9s, winds and dragons`, (m, n) => aims(m, end, kinds(m).filter(end).length === amount(n))],
  ['One of each and a pair of any is the biggest kind of hand', m => !m.melds.length, false],
  ['This tile is no part of that', m => fits(m, m.t) === false],
  ['Which tile does that not need', m => may(m).some(t => fits(m, t) === false), false],
  ['You threw a tile that was part of it, and kept one that is not', m => fits(m, m.t) === true && fits(m, m.best) === false],
  ['Look for the group that adds least to that', () => true, false],
  [`Your set of ${TILE} is a pattern, so any finished hand can win`, (m, x) => m.scoring.includes(tileOf(x)) && pairSet(m, tileOf(x))],
  // how far
  [`You have ${N} finished sets?(?: yet)?, and you are ${N} tiles? from winning`, (m, s, n) => amount(s) === setsIn(m.c) + m.melds.length && amount(n) === nearest(m) + 1],
  [`You are ${N} tiles? from winning`, (m, n) => amount(n) === (m.offer === undefined ? nearest(m) : away(m.c, m)) + 1],
  ['You can be one tile from winning', m => nearest(m) <= 0],
  ['You can declare riichi', m => words(m.x.riichi).length > 0 && words(m.x.riichi).every(t => m.closed && step(m, at(t)) <= 0)],
  ['It is a pattern by itself, but after it you can’t change your hand', () => true, false],
  ['You have called, so riichi is out and you need another pattern', m => !m.closed && !m.scoring.some(t => pairSet(m, t))],
  [`After it, ${N} tiles? you haven’t seen would bring you closer`, (m, n) => after(m, m.t) === amount(n)],
  [`It leaves you one tile from winning, and ${N} tiles? you haven’t seen would finish the hand`, (m, n) => m.call ? m.call.away === 0 && m.call.count === amount(n) : step(m, m.t) === 0 && count(m, waits(m)) === amount(n)],
  ['It leaves you one tile from winning, but every tile that would do it is already showing', m => step(m, m.t) === 0 && !count(m, waits(m))],
  [`You have thrown ${TILE}, so you can only win by drawing`, (m, x) => waits(m).includes(tileOf(x)) && (m.thrown.includes(tileOf(x)) || tile(m, x))],
  ['The hand has no other pattern yet, and riichi gives it one', m => m.closed && live(m).every(t => !scored(m, t))],
  ['Riichi adds 1 han, for a bet of 1,000 points', m => m.closed && live(m).some(t => scored(m, t))],
  ['There is no pattern in it yet, so it can’t win on a discard', m => live(m).every(t => !scored(m, t))],
  [`With ${TILES} there would be no pattern`, (m, l) => tilesOf(l).every(t => live(m).includes(t) && !scored(m, t)) && live(m).filter(t => !scored(m, t)).length === tilesOf(l).length],
  ['The pattern: (.+)', (m, s) => live(m).every(t => scored(m, t)) && live(m).some(t => scored(m, t).yaku.some(y => y.name.toLowerCase() === s))],
  // a tile on its own
  [`You have only one ${TILE}, and winds and dragons can’t join a sequence`, (m, x) => tile(m, x) && honour(m.t) && m.c[m.t] === 1],
  [`Every other ${TILE} is already showing, so yours can never become a pair`, (m, x) => tile(m, x) && honour(m.t) && m.c[m.t] === 1 && !m.left[m.t]],
  [`A set of ${TILE} would be a pattern, and a set of this would not`, (m, x) => m.c[tileOf(x)] && m.scoring.includes(tileOf(x)) && !m.scoring.includes(m.t)],
  [`Fewer are left to match it than for your ${TILE}`, (m, x) => m.c[tileOf(x)] && m.left[m.t] < m.left[tileOf(x)]],
  ['You hold nothing within two numbers of it, so it needs two more tiles to make any set', m => suited(m.t) && lone(m.c, m.t)],
  [`An? ([1-9]) fits ${N} sequences?, and your ${TILE} fits ${N}`, (m, n, a, x, b) => +n === num(m.t) && runs(m.t) === amount(a) && m.c[tileOf(x)] && runs(tileOf(x)) === amount(b) && amount(b) > amount(a)],
  ['Look at your single winds and dragons', m => ALL.filter(t => honour(t) && m.c[t] === 1).length > 0],
  ['They can’t join a sequence', () => true, false],
  ['Two or more of your tiles have nothing near them', m => kinds(m).filter(t => lone(m.c, t)).length > 1],
  ['Which is the hardest to build on', () => true, false],
  ['Look for a tile with no match and nothing near it', m => kinds(m).some(t => lone(m.c, t))],
  // a tile with company
  [`You could throw one of your tiles and lose nothing: every tile that helps you now would still help`, m => may(m).some(t => step(m, t) === nearest(m) && !gone(m, t).length)],
  ['Which one is doing no work', () => true, false],
  ['Every tile that would help your hand still helps without it', m => !gone(m, m.t).length],
  [`All you give up is the ${TILES}, and ${N} (?:is|are) left`, (m, l, n) => tilesOf(l).join() === gone(m, m.t).join() && count(m, gone(m, m.t)) === amount(n)],
  ['Any other discard would give up more', m => may(m).every(t => t === m.t || step(m, t) > step(m, m.t) || after(m, t) < after(m, m.t))],
  ['No other discard would give up less', m => may(m).every(t => t === m.t || step(m, t) > step(m, m.t) || after(m, t) <= after(m, m.t))],
  [`You can throw something and give up only ${N} tiles? that would help you`, (m, n) => may(m).some(t => step(m, t) === nearest(m) && count(m, gone(m, t)) === amount(n))],
  ['Look for the group with the fewest tiles that could finish it|Look for something else to give up|Look for one that keeps more choice|Look at the tiles that are not in a pair', () => true, false],
  ...[['more tiles that help you', (m, t) => step(m, t) === step(m, m.t) && after(m, t) > after(m, m.t)], ['you a step closer', (m, t) => step(m, t) < step(m, m.t)]].flatMap(([p, f]) => [
    ['it is a dora, worth 1 han', (m, t) => isDora(m, t)], ['a set of it would be a pattern', (m, t) => m.scoring.includes(t) && m.c[t] > 1], ['it is part of that', (m, t) => fits(m, t) === true && fits(m, m.t) === false], ['it is riskier to throw', (m, t) => risk(m, t) > risk(m, m.t)],
    ['more of them would only match a tile standing alone', (m, t) => thin(m, t) > thin(m, m.t)],
    ['it would break up a pair, and a pair needs only one tile to become a set', (m, t) => m.c[t] === 2], [`then only ${N} tiles? would help you`, (m, t, n) => after(m, t) === amount(n) && after(m, t) < after(m, m.t)],
  ].map(([q, g]) => [`${TILE} would leave ${p}, but ${q}`, (m, x, ...a) => m.c[tileOf(x)] && f(m, tileOf(x)) && g(m, tileOf(x), ...a)])),
  [`${TILE} would also leave you one tile from winning, with more tiles to win on, but the hand would usually pay less`, (m, x) => m.c[tileOf(x)] && step(m, tileOf(x)) === 0 && step(m, m.t) === 0 && after(m, tileOf(x)) > after(m, m.t) && usual(m, tileOf(x)) < usual(m, m.t)],
  [`It is close: ${TILE} would leave ${N} tiles? that help you, and this leaves ${N}`, (m, x, a, b) => m.c[tileOf(x)] && after(m, tileOf(x)) === amount(a) && after(m, m.t) === amount(b) && amount(b) > amount(a) * .7],
  ['Some of the tiles that would help you only match a tile standing alone, which is a slow way to build', m => kinds(m).some(t => step(m, t) === nearest(m) && thin(m, t) > 0)],
  ['Look for a discard that keeps your sequences growing|It is close here', () => true, false],
  [`The discard that keeps the most leaves ${N} tiles? that would help you`, (m, n) => Math.max(...may(m).filter(t => step(m, t) === nearest(m)).map(t => after(m, t))) === amount(n)],
  [`${TILE} is a dora, worth 1 han in a finished hand`, (m, x) => m.c[tileOf(x)] && isDora(m, tileOf(x))],
  [`A set of ${TILE} would be a pattern`, (m, x) => m.scoring.includes(tileOf(x)) && m.c[tileOf(x)] > 1],
  ['The discard that keeps the most tiles useful is not the safest here', m => { const l = may(m).filter(t => step(m, t) === nearest(m)), top = l.reduce((a, t) => after(m, t) > after(m, a) ? t : a); return may(m).some(t => risk(m, t) < risk(m, top)); }],
  [`You have ${N} pairs`, (m, n) => ALL.filter(t => m.c[t] === 2).length === amount(n)],
  ['Which of them is least likely to become a set', () => true, false],
  [`The discard that brings you closest leaves only ${N} tiles? that would help you`, (m, n) => may(m).some(t => step(m, t) === nearest(m) && after(m, t) === amount(n))],
  ['A pair needs only one tile to become a set', m => kinds(m).some(t => m.c[t] === 2)],
  ['Only one discard leaves you one tile from winning', m => may(m).filter(t => step(m, t) <= 0).length === 1],
  [`${N} different discards leave you one tile from winning`, (m, n) => may(m).filter(t => step(m, t) <= 0).length === amount(n)],
  ['Which tile is your hand not using|Compare what each would wait for, and what the hand would pay', () => true, false],
  // after a mistake
  ['You are one tile from winning, but the hand has no pattern, so it can’t win on a discard', m => step(m, m.t) === 0 && live(m).length > 0 && live(m).every(t => !scored(m, t))],
  ['Declaring riichi would have given it one', m => words(m.x.riichi).includes(m.tile), false],
  [`You are one tile from winning, but ${TILE} is one of the tiles you need`, (m, x) => tile(m, x) && step(m, m.t) === 0 && waits(m).includes(m.t)],
  ['After throwing it you can only win by drawing', () => true, false],
  ['You are one tile from winning, but every tile that would do it is already showing', m => step(m, m.t) === 0 && !live(m).length],
  ['You are one tile from winning, but another discard would have left a hand that pays more', m => step(m, m.t) === 0 && step(m, m.best) === 0 && usual(m, m.best) > usual(m, m.t)],
  ['That broke up a finished set', m => setsIn(m.c) > setsIn(thrownFrom(m, m.t))],
  ['That broke up a pair', m => m.c[m.t] === 2],
  [`That tile was working with your ${TILE}`, (m, x) => m.c[tileOf(x)] && near(m.c, m.t).includes(tileOf(x))],
  ['That broke up two tiles that were working together', m => near(m.c, m.t).length > 0],
  ['Another discard would have kept you a step closer to winning', m => nearest(m) < step(m, m.t)],
  ['Another discard would have left you one tile from winning', m => nearest(m) <= 0 && step(m, m.t) > 0],
  ['That was a dora, worth 1 han in a finished hand', m => isDora(m, m.t)],
  [`A set of ${TILE} would be a pattern, so the pair was worth keeping`, (m, x) => tile(m, x) && m.scoring.includes(m.t) && m.c[m.t] > 1],
  [`That leaves ${N} tiles? that would help you`, (m, n) => after(m, m.t) === amount(n)],
  [`You are one tile from winning, but only ${N} tiles? would do it`, (m, n) => step(m, m.t) === 0 && count(m, waits(m)) === amount(n)],
  [`Another discard would have left ${N}`, (m, n) => after(m, m.best) === amount(n) && amount(n) > after(m, m.t)],
  // praise
  ['Nothing else would have brought you as close', m => may(m).every(t => t === m.t || step(m, t) > step(m, m.t))],
  [`That keeps ${N} tiles that help you, clearly more than the next best discard`, (m, n) => after(m, m.t) === amount(n)],
  // a call
  [`Take it with chi, using ${TILE} and ${TILE}`, (m, a, b) => make(m, 'chi', [tileOf(a), tileOf(b)]), false],
  ['Take it with (pon|kan)', (m, t) => make(m, t), false],
  ['It brings you a step closer', m => m.call.away < before(m).away],
  [`You are no closer yet, but ${N} tiles would help you afterwards instead of ${N}`, (m, a, b) => m.call.away === before(m).away && m.call.count === amount(a) && before(m).count === amount(b) && amount(a) > amount(b)],
  ['You are no closer yet, but it gives you a finished set', m => m.call.away >= before(m).away, false],
  [`A set of ${TILE} is a pattern, so any finished hand can win`, (m, x) => m.call.n.scoring.includes(tileOf(x)) && pairSet(m.call.n, tileOf(x))],
  [`A third ${TILE} would give you a pattern`, (m, x) => m.call.n.scoring.includes(tileOf(x)) && m.call.n.c[tileOf(x)] === 2 && m.left[tileOf(x)] > 0],
  ['Your pattern would be all simples: only 2s to 8s', m => all(m.call.n, simple) && strays(m.call.n, simple) < 4],
  [`Your pattern would be one suit, (${SUITS.join('|')}), with winds and dragons`, (m, s) => leans(m.call.n, SUITS.indexOf(s))],
  [`Your pattern would be one suit, (${SUITS.join('|')})`, (m, s) => all(m.call.n, only(SUITS.indexOf(s))) && strays(m.call.n, only(SUITS.indexOf(s))) <= 6],
  ['Your pattern would be all triplets', m => m.call.n.sets.every(s => !s.run) && pairs(m.call.n.c) + m.call.n.sets.length > 3],
  ['Pass', () => true, false],
  ['It doesn’t bring you any closer to winning(, and you would give up riichi)?', (m, r) => !anyCloser(m) && !!r === m.closed],
  [`${WHO} has declared riichi, and every set you call leaves you fewer tiles to stay safe with`, (m, n) => !!who(m, n).riichi],
  ['It would bring you a step closer, but the hand would have no pattern( without riichi)?', (m, r) => anyCloser(m) && !calls(m).some(reach) && !!r === m.closed],
  ['It would bring you a step closer, but you would give up riichi', m => anyCloser(m) && m.closed],
  [`${N} tiles? you haven’t seen already help you as you are`, (m, n) => before(m).count === amount(n)],
  [`It would bring you a step closer, but then only ${N} tiles? would help you, and ${N} help you now`, (m, a, b) => anyCloser(m) && calls(m).some(c => c.away < before(m).away && c.count === amount(a)) && before(m).count === amount(b) && amount(a) < amount(b)],
  ['It would bring you a step closer, but you would throw away tiles that are worth more', m => anyCloser(m), false],
  ['That call opened your hand, so you can’t declare riichi, and there is no other pattern close', m => m.closed && !reach(m.call)],
  ['That call leaves you with no pattern close', m => !m.closed && !reach(m.call)],
  ['That call didn’t bring you any closer to winning(, and you gave up riichi)?', (m, r) => m.call.away >= before(m).away && !!r === m.closed],
  ['That call opened your hand, so you can’t declare riichi', m => m.closed],
  ['The hand was worth more closed', () => true, false],
].map(([p, f, says = true]) => [new RegExp(`^(?:${p})$`, 'i'), f, says]);

function read(text, moment) {
  const m = { ...moment };
  return text.trim().split(/(?<=[.?!])\s+/).filter(Boolean).map(s => {
    const bare = s.replace(/[.?!]$/, ''); let known = false;
    // the same words can be checked in more than one way, such as pairs: one that holds is enough
    for (const [p, f, says] of SENTENCES) { const got = p.exec(bare); if (got) { known = true; if (f(m, ...got.slice(1))) return { text: bare, ok: true, says }; } }
    return { text: bare, ok: known ? false : null, says: false };
  });
}
module.exports = { read, moment, make, tileOf, away, kinds, honour, step, IDS, ONE };
