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
  // The others by name when there are several. The next one round is always the first name
  const PEOPLE = ['Vera', 'Misha', 'Olya'];
  let seated = PEOPLE; // or your friends, when a game with them is looked back at
  const sit = names => { seated = names || PEOPLE; };
  const several = v => v.hands.length > 2, called = (v, seat) => seated[(seat - v.me + v.hands.length) % v.hands.length - 1];
  const upper = t => t[0].toUpperCase() + t.slice(1);
  const trump = v => c => suit(c) === suit(v.trump);
  // Trumps that are neither yours, on the table nor gone
  const trumpsOut = v => [...T.hidden(v), ...v.known.filter((k, i) => i !== v.me).flat(), ...(v.left ? [v.trump] : [])].filter(trump(v)).length;
  const same = (a, b) => a.type === b.type && a.card === b.card && a.on === b.on && String([...(a.cards || [])].sort()) === String([...(b.cards || [])].sort());

  // The computer's move. Relaxed takes the obvious card, and now and then another one
  function choose(v, strong, random = Math.random) {
    const long = v.bouts > 60; // the same cards can go round for ever if nobody tries anything else
    if (strong && !(long && random() < .2)) return T.rate(v)[0].a;
    if (strong || random() < .2) {
      const all = D.moves(v).filter(a => a.type !== 'take' && a.type !== 'done');
      if (all.length) return all[Math.floor(random() * all.length)];
    }
    return T.quick(v);
  }

  const cardsOf = a => a.cards || (a.card === undefined ? [] : [a.card]);
  function label(v, a) {
    if (a.type === 'take') return 'Take the cards';
    if (a.type === 'done') return 'Stop there';
    if (a.type === 'transfer') return `Pass it ${several(v) ? `on to ${called(v, D.after(v, v.me))}` : 'back'} with ${name(a.card)}`;
    if (a.type === 'beat') return `Beat ${v.table.length > 1 && v.table.filter(p => p.by === null).length > 1 ? name(a.on) : 'it'} with ${name(a.card)}`;
    return `${v.table.length ? 'Add' : 'Attack with'} ${names(a.cards)}`;
  }
  // The card of the same suit that could have been used instead of a trump
  const spared = (v, a) => trump(v)(a.card) && !trump(v)(a.on) ? v.hands[v.me].filter(c => !trump(v)(c) && D.beats(c, a.on, suit(v.trump))).sort((x, y) => D.high(x) - D.high(y))[0] : undefined;
  // Could your hand beat every card that is still open, one card each?
  function coverable(v) {
    const open = v.table.filter(p => p.by === null).map(p => p.card);
    const fits = (i, left) => i === open.length || left.some(c => D.beats(c, open[i], suit(v.trump)) && fits(i + 1, left.filter(x => x !== c)));
    return fits(0, v.hands[v.me]);
  }
  function why(v, m) {
    const { a, score, sure } = m, isTrump = trump(v), hand = v.hands[v.me], many = several(v), foe = many && called(v, v.defender), last = many && called(v, v.hands.findIndex((h, i) => i !== v.me && h.length)), next = D.faces(v);
    if (sure && v.teams) return score === 1 ? `The deck is gone and only ${last} is left to play against you, so all the cards can be worked out. From here your team can win whatever ${last} does.` : score ? `The deck is gone and only ${last} is left to play against you. The best you can be sure of is a draw.` : `The deck is gone, and with these cards ${last} can always win by playing well.`;
    if (sure && many) return score ? `The deck is gone and only ${last} is left with you, so all the cards can be worked out. From here you can avoid being the fool whatever ${last} does.` : `The deck is gone, and with these cards ${last} can always leave you as the fool by playing well.`;
    if (sure && score === 1) return 'The deck is gone, so their cards can be worked out. From here you can get out first whatever they do.';
    if (sure && score === 0) return 'The deck is gone, and with these cards they can always get out first if they play well.';
    if (a.type === 'take') {
      const all = v.table.flatMap(p => p.by === null ? [p.card] : [p.card, p.by]), dear = all.filter(isTrump).length;
      if (!coverable(v)) return `You cannot beat ${v.table.filter(p => p.by === null).length > 1 ? 'all of these' : 'this'}. The cards you pick up can be played again.`;
      return dear ? `You pick up ${count(dear, 'trump')}, which will be useful later.` : 'Beating it would cost you a card you will need more later on. The cards you pick up can be played again.';
    }
    if (a.type === 'done') return v.phase === 'taking' ? `What you could add is worth more in your own hand than in ${many ? `${foe}’s` : 'theirs'}.` : 'The cards you could add are worth keeping.';
    if (a.type === 'transfer') return `You get rid of a card, and ${many ? `${called(v, D.after(v, v.me))} has` : 'they have'} to answer the attack instead of you.`;
    if (a.type === 'beat') {
      const cheaper = m.over && ` ${name(m.over.a.card)[0].toUpperCase()}${name(m.over.a.card).slice(1)} would also do it, but this ${many && !v.teams ? 'saves you from being the fool in' : 'wins'} about ${Math.max(1, Math.round((score - m.over.score) * 100))} more games out of 100.`;
      if (isTrump(a.on)) return `Only a higher trump beats a trump.${cheaper || ''}`;
      if (cheaper) return cheaper.trim();
      if (!isTrump(a.card)) return 'It is the right suit, so it costs you no trump.';
      return spared(v, a) !== undefined ? `It uses a trump, but you keep ${name(spared(v, a))}.` : `You have nothing higher in that suit, so it takes a trump. ${count(trumpsOut(v), 'other trump')[0].toUpperCase()}${count(trumpsOut(v), 'other trump').slice(1)} ${trumpsOut(v) === 1 ? 'is' : 'are'} still out.`;
    }
    if (v.phase === 'taking') return `${many ? `${foe} is` : 'They are'} taking the cards anyway, so this gets rid of one you do not need.`;
    if (v.table.length && many && D.together(v, next, v.me)) return `If ${foe} beats everything, ${next === v.me ? 'you are' : `${called(v, next)} is`} the next to be attacked. Another card to beat makes that less likely.`;
    if (v.table.length) return `It matches a rank on the table, so now ${many ? `${foe} must` : 'they must'} beat it too.`;
    if (a.cards.length > 1) return `${many ? `${foe} has` : 'They have'} to beat all of them${v.transfer ? `, and it is harder to pass the attack ${many ? 'on' : 'back'}` : ''}.`;
    if (isTrump(a.cards[0])) return 'It is a trump, so only a higher trump can beat it.';
    const [lead] = a.cards, against = [...T.hidden(v), ...v.known.filter((k, i) => i !== v.me).flat()].some(c => suit(c) === suit(lead) && D.high(c) > D.high(lead));
    if (!against) return `${rank(lead) === 0 ? 'Nothing is higher than an ace' : `Nobody else can hold a higher ${F.SUIT_NAMES[suit(lead)].slice(0, -1)}`}, so only a trump can beat it.`;
    return hand.some(c => c !== a.cards[0] && rank(c) === rank(a.cards[0])) ? `${low(a.cards[0]) ? 'It is low, and you' : 'You'} hold another of the same rank to add if ${many ? `${foe} beats` : 'they beat'} it.` : 'It is a card you can spare, and it may draw out a better one.';
  }

  const low = c => rank(c) >= 5 && rank(c) <= 8; // six to nine; the ace is 0 and high
  // The best move, or a cheaper card of the same suit that does as well. If a dearer one is really better, it says over which.
  function advise(v, rated) {
    const best = rated[0], high = c => (rank(c) + 12) % 13;
    if (best.a.type !== 'beat') return best;
    const less = rated.filter(m => m.a.type === 'beat' && m.a.on === best.a.on && suit(m.a.card) === suit(best.a.card) && high(m.a.card) < high(best.a.card)).sort((x, y) => high(x.a.card) - high(y.a.card));
    return less.find(m => best.score - m.score < .03) || (less.length ? { ...best, over: less[0] } : best);
  }

  // Someone else about to run out
  function near(v) {
    const seat = v.hands.findIndex((h, i) => i !== v.me && i !== v.defender && h.length === 1);
    return seat < 0 ? '' : ` ${called(v, seat)} is down to one card.`;
  }
  // First something to look for, then the move
  function hint(v, rated, level) {
    if (D.canSwap(v, v.me) && level < 2) return { title: 'Before you play', text: 'You hold the six of trumps. Look at the card showing from under the deck. Which of the two would you rather have?' };
    if (D.canSwap(v, v.me)) return { title: 'Swap your six first', text: `You hold ${name(suit(v.trump) * 13 + 5)}, the lowest trump. You may change it for ${name(v.trump)} under the deck, and it does not use up your turn.`, cards: [suit(v.trump) * 13 + 5] };
    const best = advise(v, rated), many = several(v), foe = many && called(v, v.defender);
    if (rated.length < 2) return { title: 'Only one choice', text: `${label(v, best.a)}. There is nothing else you can do here.`, cards: cardsOf(best.a) };
    if (level > 1) return { title: label(v, best.a), text: why(v, best), cards: cardsOf(best.a) };
    const text = v.phase === 'defend' ? (best.a.type === 'take' ? 'What would it cost you to beat this? Compare that card with the ones you would pick up.'
      : rated.some(m => m.a.type === 'transfer') ? many ? `You can beat it, or pass it on to ${called(v, D.after(v, v.me))} with a card of the same rank. Which leaves you with the better hand?` : 'You can beat it, or pass it back with a card of the same rank. Which leaves you with the better hand?' : best.over ? 'More than one card of the same suit beats this. The cheapest is not the best answer this time.' : best.a.type === 'beat' && spared(v, best.a) !== undefined ? `You could beat this without a trump, but that is not the best answer this time. What would you have left afterwards, and what could ${many ? 'the others' : 'they'} add?` : 'Which is the cheapest card that beats it? Look in the same suit before you spend a trump.')
      : v.phase === 'taking' ? many ? `${foe} is picking these up. Is there a matching card you would like to be rid of?` : 'They are picking these up. Is there a matching card you would like to be rid of?'
        : v.table.length && many && v.attacker !== v.me ? `This is ${v.teams ? 'your partner ' : ''}${called(v, v.attacker)}’s attack, and you may add to it. ${D.faces(v) === v.me ? `If ${foe} beats it all, you are attacked next.` : `Would you rather ${foe} had more cards, or keep yours?`}`
        : v.table.length ? 'Look for a card that matches a rank on the table. Would you miss it if you added it?'
          : !v.left && many ? `The deck is gone, so nobody draws any more. ${foe} holds ${count(v.hands[v.defender].length, 'card')}. Which of yours would be hard to beat?${near(v)}`
          : !v.left ? `The deck is gone, so every card you have not seen is in their hand. They hold ${count(v.hands[1 - v.me].length, 'card')}. Which of yours can they not beat?`
            : best.a.cards.length < 2 && T.cost(best.a.cards[0], suit(v.trump)) >= 6 ? `Your lowest card is not the best start this time. Which of the others would be hard for ${many ? foe : 'them'} to beat?` // a queen or higher, or a trump
            : 'Start with a card you can spare. Do you hold two of any low rank, so that you could add the second?';
    return { title: 'What to look for', text };
  }

  function judge(v, a, rated) {
    const best = rated[0], mine = rated.find(m => same(m.a, a));
    if (!mine || rated.length < 2 || (best.sure && best.score === 0)) return null; // nothing to choose between
    // with more players the fool is less often you, so the same mistake costs less
    const many = several(v), lost = best.score - mine.score, part = v.teams ? 1 : 2 / v.hands.length, better = label(v, best.a), instead = `${better[0].toLowerCase()}${better.slice(1)}`;
    if (lost < .05 * part) return { symbol: '✓', title: 'Well played', text: why(v, mine) };
    if (lost < .1 * part) return null;
    const cost = v.teams ? (!mine.sure ? `It wins about ${Math.round(lost * 100)} more games out of 100.` : best.score === 1 ? `That would have won the game for you${v.out.includes((v.me + 2) % 4) ? '' : 'r team'}.` : 'That would have held them to a draw.') : mine.sure && many ? 'That would have kept you from being the fool, whatever the others did.' : many ? `It saves you from being the fool in about ${Math.round(lost * 100)} more games out of 100.` : mine.sure ? (best.score === 1 ? 'That would have got you out first whatever they did.' : 'That would have held them to a draw.') : `It wins about ${Math.round(lost * 100)} more games out of 100.`;
    return { symbol: lost < .22 * part ? '?' : '??', title: lost < .22 * part ? 'There was a better choice' : 'That was costly', text: [`You could ${instead}. ${cost}`, why(v, best)] };
  }

  return { PEOPLE, sit, several, called, upper, choose, advise, same, hint, judge, why, label, name, names, count, trumpsOut };
})();

if (typeof module !== 'undefined') module.exports = coach;
