// coach.js — turns the numbers from think.js into words, and picks the computer's
// cards. It is handed a view, so it knows only what that player may know.

const coach = (() => {
  const node = typeof module !== 'undefined';
  const D = node ? require('./rules.js') : durak, T = node ? require('./think.js') : think, F = node ? require('../../js/cards.js') : faces;
  const { rank, suit } = D;

  const name = c => `the ${F.NAMES[rank(c)].toLowerCase()} of ${F.SUIT_NAMES[suit(c)]}`;
  const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
  const names = cards => list(cards.map(name));
  const count = (n, one, many = `${one}s`) => `${['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] || n} ${n === 1 ? one : many}`;
  const trump = v => c => suit(c) === suit(v.trump);
  // Trumps that are neither yours, on the table nor gone
  const trumpsOut = v => [...T.hidden(v), ...v.known[1 - v.me], ...(v.left ? [v.trump] : [])].filter(trump(v)).length;
  const same = (a, b) => a.type === b.type && a.card === b.card && a.on === b.on && String([...(a.cards || [])].sort()) === String([...(b.cards || [])].sort());

  // The computer's move. Relaxed takes the obvious card, and now and then another one
  function choose(v, strong, random = Math.random) {
    if (strong) return T.rate(v)[0].a;
    if (random() < .2) {
      const all = D.moves({ ...v, deck: [] }).filter(a => a.type !== 'take' && a.type !== 'done');
      if (all.length) return all[Math.floor(random() * all.length)];
    }
    return T.quick(v);
  }

  const cardsOf = a => a.cards || (a.card === undefined ? [] : [a.card]);
  function label(v, a) {
    if (a.type === 'take') return 'Take the cards';
    if (a.type === 'done') return 'Stop there';
    if (a.type === 'transfer') return `Pass it back with ${name(a.card)}`;
    if (a.type === 'beat') return `Beat ${v.table.length > 1 && v.table.filter(p => p.by === null).length > 1 ? name(a.on) : 'it'} with ${name(a.card)}`;
    return `${v.table.length ? 'Add' : 'Attack with'} ${names(a.cards)}`;
  }
  function why(v, m) {
    const { a, score, sure } = m, isTrump = trump(v), hand = v.hands[v.me];
    if (sure && score === 1) return 'The deck is gone, so their cards can be worked out. From here you can get out first whatever they do.';
    if (sure && score === 0) return 'The deck is gone, and with these cards they can always get out first if they play well.';
    if (a.type === 'take') {
      const all = v.table.flatMap(p => p.by === null ? [p.card] : [p.card, p.by]), dear = all.filter(isTrump).length;
      return dear ? `You pick up ${count(dear, 'trump')}, which will be useful later.` : 'Beating it would cost you a card you will need more later on. The cards you pick up can be played again.';
    }
    if (a.type === 'done') return v.phase === 'taking' ? 'What you could add is worth more in your own hand than in theirs.' : 'The cards you could add are worth keeping.';
    if (a.type === 'transfer') return 'You get rid of a card, and they have to answer the attack instead of you.';
    if (a.type === 'beat') {
      const cheaper = m.over && ` ${name(m.over.a.card)[0].toUpperCase()}${name(m.over.a.card).slice(1)} would also do it, but this wins about ${Math.max(1, Math.round((score - m.over.score) * 100))} more games out of 100.`;
      if (isTrump(a.on)) return `Only a higher trump beats a trump.${cheaper || ''}`;
      if (cheaper) return cheaper.trim();
      if (!isTrump(a.card)) return 'It is the right suit, so it costs you no trump.';
      return hand.some(c => D.beats(c, a.on, suit(v.trump)) && !isTrump(c)) ? 'It keeps the higher card of the suit for later.' : `You have nothing higher in that suit, so it takes a trump. ${count(trumpsOut(v), 'other trump')[0].toUpperCase()}${count(trumpsOut(v), 'other trump').slice(1)} ${trumpsOut(v) === 1 ? 'is' : 'are'} still out.`;
    }
    if (v.phase === 'taking') return 'They are taking the cards anyway, so this gets rid of one you do not need.';
    if (v.table.length) return 'It matches a rank on the table, so now they must beat it too.';
    if (a.cards.length > 1) return 'They have to answer all of them, and it is harder to pass the attack back.';
    if (isTrump(a.cards[0])) return 'It is a trump, so only a higher trump can beat it.';
    return hand.some(c => c !== a.cards[0] && rank(c) === rank(a.cards[0])) ? `${low(a.cards[0]) ? 'It is low, and you' : 'You'} hold another of the same rank to add if they beat it.` : 'It is a card you can spare, and it may draw out a better one.';
  }

  const low = c => rank(c) >= 5 && rank(c) <= 8; // six to nine; the ace is 0 and high
  // The best move, or a cheaper card of the same suit that does as well. If a dearer one is really better, it says over which.
  function advise(v, rated) {
    const best = rated[0], high = c => (rank(c) + 12) % 13;
    if (best.a.type !== 'beat') return best;
    const less = rated.filter(m => m.a.type === 'beat' && m.a.on === best.a.on && suit(m.a.card) === suit(best.a.card) && high(m.a.card) < high(best.a.card)).sort((x, y) => high(x.a.card) - high(y.a.card));
    return less.find(m => best.score - m.score < .03) || (less.length ? { ...best, over: less[0] } : best);
  }

  // First something to look for, then the move
  function hint(v, rated, level) {
    const best = advise(v, rated);
    if (rated.length < 2) return { title: 'Only one choice', text: `${label(v, best.a)}. There is nothing else you can do here.`, cards: cardsOf(best.a) };
    if (level > 1) return { title: label(v, best.a), text: why(v, best), cards: cardsOf(best.a) };
    const text = v.phase === 'defend' ? (best.a.type === 'take' ? 'What would it cost you to beat this? Compare that card with the ones you would pick up.'
      : rated.some(m => m.a.type === 'transfer') ? 'You can beat it, or pass it back with a card of the same rank. Which leaves you with the better hand?' : best.over ? 'More than one card of the same suit beats this. The cheapest is not the best answer this time.' : 'Which is the cheapest card that beats it? Look in the same suit before you spend a trump.')
      : v.phase === 'taking' ? 'They are picking these up. Is there a matching card you would like to be rid of?'
        : v.table.length ? 'Look for a card that matches a rank on the table. Would you miss it if you added it?'
          : !v.left ? `The deck is gone, so every card you have not seen is in their hand. They hold ${count(v.hands[1 - v.me].length, 'card')}. Which of yours can they not beat?`
            : 'Start with a card you can spare. Do you hold two of any low rank, so that you could add the second?';
    return { title: 'What to look for', text };
  }

  function judge(v, a, rated) {
    const best = rated[0], mine = rated.find(m => same(m.a, a));
    if (!mine || rated.length < 2 || (best.sure && best.score === 0)) return null; // nothing to choose between
    const lost = best.score - mine.score, better = label(v, best.a), instead = `${better[0].toLowerCase()}${better.slice(1)}`;
    if (lost < .05) return { symbol: '✓', title: 'Well played', text: why(v, mine) };
    if (lost < .1) return null;
    const cost = mine.sure ? (best.score === 1 ? 'That would have got you out first whatever they did.' : 'That would have held them to a draw.') : `It wins about ${Math.round(lost * 100)} more games out of 100.`;
    return { symbol: lost < .22 ? '?' : '??', title: lost < .22 ? 'There was a better choice' : 'That was costly', text: [`You could ${instead}. ${cost}`, why(v, best)] };
  }

  return { choose, hint, judge, why, label, name, names, count, trumpsOut };
})();

if (typeof module !== 'undefined') module.exports = coach;
