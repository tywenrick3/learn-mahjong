// teach.js — the lesson that covers a mistake, for the review. It is null unless one lesson clearly fits.

const teach = (() => {
  const node = typeof module !== 'undefined', D = node ? require('./rules.js') : durak, T = node ? require('./think.js') : think;
  // Their numbers in lessons.js. test/teach.test.js checks them
  const LESSONS = { 'Beating a card': 2, 'Attacking': 3, 'Taking the cards': 4, 'Passing it back': 7, 'More than two players': 10, 'The six of trumps': 11, 'What to keep': 13, 'Taking on purpose': 14, 'Making them spend trumps': 15, 'Remembering what has gone': 16, 'The last few cards': 17 };

  // v is what the player saw, best and mine the two choices, and sure is true when the ending can be worked out
  function lesson(v, best, mine, sure) {
    const trumps = D.suit(v.trump), trump = c => D.suit(c) === trumps, cost = c => T.cost(c, trumps);
    if (best.type === 'transfer') return 'Passing it back';
    if (mine.type === 'transfer') return null;
    if (v.phase === 'defend') {
      if (best.type === 'take') return 'Taking on purpose';
      if (mine.type === 'take') return sure ? 'The last few cards' : v.left < 3 ? 'What to keep' : 'Taking the cards';
      if (best.on !== mine.on) return null;
      if (cost(mine.card) < cost(best.card)) return sure ? 'Remembering what has gone' : null;
      return trump(mine.card) && !trump(best.card) ? 'What to keep' : 'Beating a card';
    }
    if (v.table.length) {
      if (best.type === 'done') return cost(mine.cards[0]) >= 6 ? 'What to keep' : null; // a queen or higher, or a trump
      if (mine.type !== 'done') return null;
      return v.phase === 'taking' ? 'Taking the cards' : v.hands.length > 2 ? 'More than two players' : 'Attacking';
    }
    if (best.cards.length > 1 || mine.cards.length > 1) return best.cards.length > 1 ? 'Passing it back' : null;
    const [b] = best.cards, [m] = mine.cards, out = [...T.hidden(v), ...v.known.filter((k, i) => i !== v.me).flat()], top = c => !trump(c) && !out.some(x => D.suit(x) === D.suit(c) && D.high(x) > D.high(c));
    if (trump(m) && !trump(b)) return 'What to keep';
    if (top(b) && !top(m) && D.high(b) < 13) return D.high(b) < 10 ? 'Making them spend trumps' : 'Remembering what has gone'; // up to a ten, or a jack, queen or king
    if (sure) return 'The last few cards';
    return !trump(b) && cost(b) < cost(m) - 1 ? 'Attacking' : null;
  }

  return { LESSONS, lesson };
})();

if (typeof module !== 'undefined') module.exports = teach;
