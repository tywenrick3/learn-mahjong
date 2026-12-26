// claims.js — is what the cribbage coach says true? Each sentence is checked here against the
// cards, with a scorer of its own that shares nothing with rules.js or think.js.
//
// read(text, x) returns one entry for every sentence: { text, ok, says }
//   ok     true, false, or null when nothing here knows how to check the words
//   says   whether it tells you something about these cards. "Which card is hardest for them?"
//          could be asked of any hand, so it says nothing
//
// New wording comes back as null until someone adds a line to SENTENCES that checks it.
// Write the check from what the words mean to a player, not from how the coach found them.
//
// Chances of winning, and points still to come, go by what think.js made of the hand: they
// are saved with it in hands.json.
const NAMES = 'A23456789TJQK', WORD = { ace: 0, two: 1, three: 2, four: 3, five: 4, six: 5, seven: 6, eight: 7, nine: 8, ten: 9, jack: 10, queen: 11, king: 12 };
const rank = c => NAMES.indexOf(c[0]), suit = c => c[1], worth = c => Math.min(10, rank(c) + 1), DECK = [...NAMES].flatMap(n => [...'CDHS'].map(s => n + s));
const cards = t => t ? t.split(' ') : [], add = l => l.reduce((n, c) => n + worth(c), 0);
const groups = (l, k) => k === 0 ? [[]] : l.length < k ? [] : [...groups(l.slice(1), k - 1).map(g => [l[0], ...g]), ...groups(l.slice(1), k)];

// ---- counting four cards and a starter, straight from the rules ----
const consecutive = l => { const r = l.map(rank).sort((a, b) => a - b); return r.every((x, i) => !i || x === r[i - 1] + 1); };
function parts(l) { // what the cards have between them
  const fifteens = [2, 3, 4, 5].flatMap(k => groups(l, k)).filter(g => add(g) === 15), pairs = groups(l, 2).filter(([a, b]) => rank(a) === rank(b));
  const long = [5, 4, 3].find(k => groups(l, k).some(consecutive)), runs = long ? groups(l, long).filter(consecutive) : [];
  return { fifteens, pairs, runs };
}
function count(hand, starter, isCrib) {
  const { fifteens, pairs, runs } = parts([...hand, starter]), flush = hand.every(c => suit(c) === suit(hand[0]));
  return 2 * fifteens.length + 2 * pairs.length + runs.reduce((n, r) => n + r.length, 0) + (flush ? suit(starter) === suit(hand[0]) ? 5 : isCrib ? 0 : 4 : 0) + (hand.includes(`J${suit(starter)}`) ? 1 : 0);
}
// ---- the last card of a pile ----
function scores(pile) {
  const n = add(pile), last = pile.length;
  let got = n === 15 || n === 31 ? 2 : 0, same = 1, run = 0;
  while (same < last && rank(pile[last - 1 - same]) === rank(pile[last - 1])) same++;
  got += [0, 0, 2, 6, 12][same];
  for (let k = 3; k <= last; k++) if (consecutive(pile.slice(-k))) run = k;
  return got + run;
}

// ---- one moment ----
// x: a row of hands.json. a: the choice the words are about, best: the best one
function moment(x, a = x.rated[0].a) {
  const hand = cards(x.hand), pile = cards(x.pile).map(c => c.slice(1)), n = add(pile), m = { x, hand, pile, n, a, best: x.rated[0], mine: x.rated.find(r => r.a === a), throwing: x.phase === 'discard' };
  m.need = 121 - x.scores[0]; m.theirs = 121 - x.scores[1]; m.first = x.dealer === 'them';
  if (m.throwing) { m.keep = l => hand.filter(c => !cards(l).includes(c)); return m; }
  const seen = new Set([...hand, ...cards(x.thrown), x.starter, ...pile, ...cards(x.earlier).map(c => c.slice(1))]), unseen = DECK.filter(c => !seen.has(c));
  m.can = hand.filter(c => n + worth(c) <= 31);
  m.now = c => scores([...pile, c]);
  // what they can expect to score with their next card, if they hold any that do
  m.back = c => n + worth(c) >= 31 ? 0 : unseen.filter(d => n + worth(c) + worth(d) <= 31).reduce((t, d) => t + scores([...pile, c, d]), 0) * x.theirs / unseen.length;
  m.replies = c => unseen.filter(d => n + worth(c) + worth(d) <= 31);
  return m;
}
const of = (m, name) => m.can.filter(c => rank(c) === WORD[name]), rate = (m, name) => m.x.rated.find(r => cards(r.a).length === 1 && rank(r.a) === WORD[name]);
const thrown = (m, a, b) => m.x.rated.filter(r => { const l = cards(r.a).map(rank).sort((p, q) => p - q); return l.join() === [WORD[a], WORD[b]].sort((p, q) => p - q).join(); });
const average = (m, l) => { const keep = m.keep(l), rest = DECK.filter(c => !m.hand.includes(c)); return rest.reduce((n, c) => n + count(keep, c), 0) / rest.length; };
const kinds = l => [...NAMES].map((_, r) => l.filter(c => rank(c) === r).length).filter(n => n > 1); // how many of each rank there are more than one of
const has = { 'a flush': l => l.every(c => suit(c) === suit(l[0])), 'a fifteen': l => parts(l).fifteens.length === 1, 'two fifteens': l => parts(l).fifteens.length === 2, 'three fifteens': l => parts(l).fifteens.length === 3, 'four fifteens': l => parts(l).fifteens.length === 4, 'a run': l => parts(l).runs.length > 0, 'a pair': l => kinds(l).join() === '2', 'two pairs': l => kinds(l).join() === '2,2', 'three of a kind': l => kinds(l).join() === '3', 'four of a kind': l => kinds(l).join() === '4' };
const every = (l, words) => words.split(/, | and /).every(w => has[w] && has[w](l));
const used = l => { const p = parts(l); return l.every(c => [...p.fifteens, ...p.pairs, ...p.runs].some(g => g.includes(c))) || has['a flush'](l); };

const R = `(${Object.keys(WORD).join('|')})`, P = `(?:the ${R} and the ${R}|the two ${R}(?:s|es))`, K = '((?:a flush|(?:a|two|three|four|several) fifteens?|a run|a pair|two pairs|(?:three|four) of a kind)(?:(?:, | and )(?:(?:a|two|three|four|several) fifteens?|a run|a pair|two pairs|(?:three|four) of a kind))*)';
const pair = (a, b, c) => c ? [c, c] : [a, b], near = (a, b, by = .051) => Math.abs(a - b) <= by, one = '(?:point|points)', often = '(hardly ever|about \\d+ times? in 100)', per = w => w === 'hardly ever' ? 0 : +/\d+/.exec(w)[0];
const mostPoints = m => m.x.rated.reduce((a, b) => (m.throwing ? b.worth > a.worth : b.net > a.net) ? b : a);

const SENTENCES = [
  // where the game stands
  ['You need (\\d+) and they need (\\d+), and (you|they) count first', (m, a, b, who) => +a === m.need && +b === m.theirs && (who === 'you') === m.first],
  ['Which four cards give you the best chance from there', () => true, false],
  // throwing: the first hint
  [`There are four cards here with ${K}`, (m, k) => every(m.keep(m.best.a), k)],
  ['Which two are not part of it', m => used(m.keep(m.best.a)), false],
  [`The best four here have ${K} between them`, (m, k) => every(m.keep(m.best.a), k)],
  ['The other two go to (your own|their) crib', (m, w) => (w === 'their') === m.first],
  ['Which pair (?:might still score there|helps them least)', () => true, false],
  ['Nothing much goes together', m => !Object.values(has).some(f => f(m.keep(m.best.a))) && Math.max(...m.x.rated.map(r => { const p = parts(m.keep(r.a)); return p.fifteens.length + p.pairs.length + p.runs.length; })) < 2],
  ['Keep low cards and cards next to each other, which a good starter could help', () => true, false],
  // throwing: the answer
  [`What you keep has ${K}, and comes to about ([\\d.]+) points once the starter is turned`, (m, k, n) => every(m.keep(m.a), k) && near(+n, average(m, m.a))],
  ['What you keep (?:has room to improve,|scores nothing yet,) (?:and|but) comes to about ([\\d.]+) points once the starter is turned', (m, n) => near(+n, average(m, m.a)) && !Object.values(has).some(f => f(m.keep(m.a)))],
  ['In (your|their) crib those two are worth about ([\\d.]+)', (m, w, n) => (w === 'your') === !m.first && near(+n, m.mine.crib)],
  ['Another throw brings a little more on average, but this one keeps better cards for the playing', m => { const most = mostPoints(m); return most !== m.mine && most.worth > m.mine.worth && most.worth - m.mine.worth < 1.01 && m.mine.score >= most.score && Math.min(m.need, m.theirs) >= 50; }],
  ['Another throw brings more on average, but at this score you win more often with this one', m => { const most = mostPoints(m); return most.worth > m.mine.worth + .05 && m.mine.score > most.score && (most.worth - m.mine.worth > 1 || Math.min(m.need, m.theirs) < 50); }],
  [`(?:Throwing )?${P} brings more points on average, but this gives you the better chance here`, (m, a, b, c) => thrown(m, ...pair(a, b, c)).some(r => r.worth > m.mine.worth && m.mine.score > r.score)],
  [`It wins the game in this deal ${often}, against (\\d+)`, (m, w, n) => near(per(w), m.mine.now * 100, 1) && near(+n, mostPoints(m).now * 100, 1.01)],
  [`They win in this deal ${often}, against (\\d+)`, (m, w, n) => near(per(w), m.mine.lose * 100, 1) && near(+n, mostPoints(m).lose * 100, 1.01)],
  // throwing: after a choice
  [`Throwing ${P} instead is worth about ([\\d.]+) points more`, (m, a, b, c, n) => thrown(m, ...pair(a, b, c)).includes(m.best) && near(+n, m.best.worth - m.did.worth)],
  [`(?:Throwing ${P}|The ${R}) instead would win about (\\d+) more games? out of 100`, (m, a, b, c, d, n) => (d ? rate(m, d) === m.best : thrown(m, ...pair(a, b, c)).includes(m.best)) && near(+n, (m.best.score - m.did.score) * 100, .51)],
  [`The ${R} would win about (\\d+) more games? out of 100`, (m, d, n) => rank(m.best.a) === WORD[d] && near(+n, (m.best.score - m.did.score) * 100, .51)],
  [`Throwing ${P} is a touch better, by ([\\d.]+) on average`, (m, a, b, c, n) => thrown(m, ...pair(a, b, c)).includes(m.best) && near(+n, m.best.worth - m.did.worth)],
  // a card: the first hint
  ['One of your cards scores (?:right )?now', m => m.can.some(c => m.now(c) > 0)],
  ['One of your cards scores now, but look at what they could do next', m => m.can.some(c => m.now(c) > 0) && !m.now(m.best.a)],
  ['Is that what you need most', () => true, false], ['Which card helps most with that', () => true, false],
  ['They have no cards left', m => m.x.theirs === 0],
  ['In what order do yours score the most', () => true, false],
  [`You hold two ${R}(?:s|es)`, (m, a) => m.hand.filter(c => rank(c) === WORD[a]).length > 1],
  ['What could you do if they pair the first', m => m.hand.some(c => m.hand.some(d => d !== c && rank(d) === rank(c)) && m.n + 3 * worth(c) <= 31 && m.x.theirs > 0)],
  ['One of your cards is too small for them to reach 15 with the next one', m => m.can.some(c => m.n + worth(c) < 5)],
  ['Which', () => true, false], ['Which one is it', () => true, false],
  ['One of your cards would leave them at (5|21), where any ten scores', (m, n) => m.can.some(c => m.n + worth(c) === +n && m.replies(c).filter(d => worth(d) === 10).every(d => scores([...m.pile, c, d]) > 1))],
  ['Little is left before 31', m => m.can.some(c => m.n + worth(c) > 21)],
  ['Which of your cards makes it hardest for them to play', () => true, false],
  ['Between 16 and 20, no single card brings them to 15 or 31', () => ![16, 17, 18, 19, 20].some(n => DECK.some(d => [15, 31].includes(n + worth(d)))), false],
  ['Can you get there', m => m.can.some(c => m.n + worth(c) > 15 && m.n + worth(c) < 21)],
  [`The last card was an? ${R}, and one of yours is close to it`, (m, r) => rank(m.pile[m.pile.length - 1]) === WORD[r] && m.can.some(c => [1, 2].includes(Math.abs(rank(c) - WORD[r])))],
  // three in a row have to fit under 31, with a card nobody has seen
  ['Would playing that help them make a run', m => m.can.some(c => m.replies(c).some(d => consecutive([m.pile[m.pile.length - 1], c, d])))],
  ['Lead a five or anything higher, and the right card makes fifteen', m => !m.pile.length && m.can.some(c => worth(c) >= 5)],
  ['Which of yours needs one you have already seen', () => true, false],
  ['The count is (\\d+), and none of your cards scores', (m, n) => +n === m.n && m.can.every(c => !m.now(c))],
  ['What could they play next after each one', () => true, false],
  // a card: the answer
  [`It scores (\\d+) ${one}, and that takes you to 121`, (m, n) => m.now(m.a) === +n && +n >= m.need],
  [`It scores (\\d+) ${one} now`, (m, n) => m.now(m.a) === +n],
  [`It scores (\\d+) ${one} now, though it does give them a chance to answer`, (m, n) => m.now(m.a) === +n && m.back(m.a) > .5],
  [`The ${R} scores more, but gives them more in return`, (m, r) => of(m, r).some(c => m.now(c) > m.now(m.a) && m.back(c) > m.back(m.a))],
  [`The ${R} scores more, but is worth keeping for later`, (m, r) => of(m, r).some(c => m.now(c) > m.now(m.a)) && rate(m, r).net < m.mine.net],
  [`The ${R} would score (\\d+) ${one}, but it gives them more in return`, (m, r, n) => of(m, r).some(c => m.now(c) === +n && m.back(c) > m.back(m.a))],
  [`The ${R} would score (\\d+) ${one}, but it is worth keeping for later`, (m, r, n) => of(m, r).some(c => m.now(c) === +n) && rate(m, r).net < m.mine.net],
  [`The ${R} brings more points on average, but this gives you the better chance here`, (m, r) => rate(m, r).net > m.mine.net && m.mine.score > rate(m, r).score],
  [`The ${R} (?:scores more|would score (\\d+) ${one}), but at this score this one wins more often`, (m, r, n) => of(m, r).some(c => m.now(c) > m.now(m.a) && (!n || m.now(c) === +n)) && m.mine.score > rate(m, r).score],
  [`The ${R} (?:scores more|would score (\\d+) ${one}), but at this score that makes no difference`, (m, r, n) => of(m, r).some(c => m.now(c) > m.now(m.a) && (!n || m.now(c) === +n)) && Math.abs(m.mine.score - rate(m, r).score) < .0015],
  ['At this score it gives you the best chance', m => m.x.rated.every(r => r.score <= m.mine.score)],
  ['It makes (\\d+)', (m, n) => +n === m.n + worth(m.a), false],
  ['They have no cards left, so only the order of your own matters', m => m.x.theirs === 0],
  ['They cannot make fifteen after a card this small', m => !m.pile.length && worth(m.a) < 5],
  ['Little is left before 31, so they may have to say “go”', m => m.replies(m.a).length < 40 && m.x.theirs > 0],
  ['Of the cards you can play, it gives them the fewest points on average', m => m.can.every(c => m.back(m.a) <= m.back(c) + .02)],
  ['It gives them a little more to work with, but comes out ahead over the rest of the cards', m => m.mine === mostPoints(m) && m.can.some(c => m.back(c) < m.back(m.a))],
  ['There is little between your cards here', m => Math.max(...m.x.rated.map(r => r.score)) - Math.min(...m.x.rated.map(r => r.score)) < .02],
  [`If they pair it, you have another ${R} to make three of a kind`, (m, r) => rank(m.a) === WORD[r] && m.hand.filter(c => rank(c) === WORD[r]).length > 1 && m.n + 3 * worth(m.a) <= 31 && m.x.theirs > 0],
  [`If they cannot play, your ${R} makes thirty-one`, (m, r) => m.hand.some(c => c !== m.a && rank(c) === WORD[r] && m.n + worth(m.a) + worth(c) === 31) && m.x.theirs > 0],
].map(([p, f, says = true]) => [new RegExp(`^(?:${p})$`), f, says]);

function read(text, m) {
  return text.trim().split(/(?<=[.?!])\s+/).filter(Boolean).map(s => {
    const bare = s.replace(/[.?!]$/, '');
    for (const [p, f, says] of SENTENCES) { const got = p.exec(bare); if (got) return { text: bare, ok: Boolean(f(m, ...got.slice(1))), says }; }
    return { text: bare, ok: null, says: false };
  });
}
module.exports = { read, moment, count, scores, average, parts, cards, rank, WORD };
