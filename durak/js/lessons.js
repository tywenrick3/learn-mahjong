// lessons.js — Durak from zero, one attack at a time.
// A step may carry table: { trump, left, pairs, attacker } for the deck and the attack above the hand,
// and seats: [{ name, cards, does }] for the other players when there are several

const LESSONS = (() => {
  const node = typeof module !== 'undefined';
  const D = node ? require('./rules.js') : durak, F = node ? require('../../js/cards.js') : faces;
  const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t ? t.split(' ').map(card) : [];
  const name = c => `the ${F.NAMES[D.rank(c)].toLowerCase()} of ${F.SUIT_NAMES[D.suit(c)]}`;
  const is = (...want) => picked => want.map(card).every(c => picked.includes(c));
  // pairs: '6C 9C, KS' is a six beaten by a nine, and a king nobody has beaten. attacker: 0 is you
  const table = (trump, left, pairs = '', attacker = 1) => ({ trump: card(trump), left, attacker, pairs: pairs ? pairs.split(', ').map(p => { const [a, b] = cards(p); return { card: a, by: b === undefined ? null : b }; }) : [] });
  const hand = (t, more) => ({ label: 'Your hand', cards: cards(t), ...more });
  const pick = (t, n = 1) => ({ task: true, pick: n, rows: [hand(t, { tap: true })] });
  // the others at the table: 'Vera 5 attacks, Misha 6'
  const seats = t => t.split(', ').map(p => { const [name, n, does = ''] = p.split(' '); return { name, cards: Number(n), does: does.replace('+', ', ') }; });
  const beats = (on, trump) => ([c]) => D.beats(c, card(on), D.suit(card(trump)));

  return [
    { title: 'Cards and trumps', steps: [
      { title: 'Get rid of your cards', text: 'Durak is Russian for fool. Everyone tries to run out of cards, and the last one still holding some is the fool. The game has a loser but no winner.', table: table('9H', 24), rows: [hand('6C JC 8D QD 7S KH')] },
      { title: 'Six up to ace', text: 'The twos to fives are left out, which makes 36 cards. Six is the lowest and ace is the highest. The jack is drawn as a boat, the queen as the moon and the king as a mountain. Tap the highest card here.',
        ...pick('TD QS KC 9H'), goal: is('KC'), ok: 'Only an ace is higher than a king.', no: ([c]) => `That is ${name(c)}. From the top it goes ace, king, queen, jack, ten.` },
      { title: 'The trump suit', text: 'You are each dealt six cards. The next card is turned up under the deck, and its suit is trumps for the whole game. Trumps beat every other suit. Tap your trump.',
        table: table('9H', 24), ...pick('KC QD AS 7H'), goal: is('7H'), ok: 'The turned-up card is a heart, so hearts are trumps.', no: 'Look at the card showing from under the deck. Which of yours has the same suit?' },
    ] },
    { title: 'Beating a card', steps: [
      { title: 'Higher in the same suit', text: 'The other player attacks with a card, and you beat it with a higher card of the same suit. Tap the card that beats the eight of spades.',
        table: table('9H', 14, '8S'), ...pick('AC KD 7S JS'), goal: beats('8S', '9H'), ok: 'The jack of spades is higher than the eight.', no: ([c]) => D.suit(c) === 3 ? 'That is the right suit, but it is too low.' : 'That is another suit. However high it is, it cannot beat a spade unless it is a trump.' },
      { title: 'Or any trump', text: 'You have nothing higher than an ace. What else could beat it?',
        table: table('9H', 14, 'AS'), ...pick('TC QD KS 6H'), goal: beats('AS', '9H'), ok: 'The lowest trump beats the highest card of any other suit.', no: 'That cannot beat an ace. Look for a trump.' },
      { title: 'Beating a trump', text: 'Now the attack is a trump. Only a higher trump will do.',
        table: table('6H', 14, '9H'), ...pick('KC AS 7H QH'), goal: beats('9H', '6H'), ok: 'The queen of trumps is higher than the nine.', no: ([c]) => D.suit(c) === 2 ? 'It is a trump, but lower than the nine.' : 'Other suits never beat a trump, not even with an ace.' },
      { title: 'Spend as little as you can', text: 'Three of these cards beat the eight. Tap the one you will miss the least.',
        table: table('9H', 14, '8C'), ...pick('JC AC KD 7H'), goal: is('JC'), ok: 'The ace and the trump are still in your hand for a harder attack.', no: ([c]) => beats('8C', '9H')([c]) ? 'It does beat the eight, but a cheaper card would do the same job.' : 'That does not beat a club.' },
    ] },
    { title: 'Attacking', steps: [
      { title: 'Start low', text: 'It is your attack, and you may play any card. Usually you want to be rid of your weakest one. Tap it.',
        table: table('9H', 14, '', 0), ...pick('6C TD QS KC JH'), goal: is('6C'), ok: 'The six is hardly ever useful for beating anything, so let it go first.', no: 'That card could beat something later. Which one could beat the least?' },
      { title: 'Add a card that matches', text: 'They beat your six with a nine. You may add another card if its rank is already on the table, on either side. Tap one you can add.',
        table: table('9H', 14, '6C 9C', 0), ...pick('9D AD KS JH'), goal: ([c]) => [5, 8].includes(D.rank(c)), ok: 'Their nine lets you play your nine, and now they have to beat that too.', no: 'Only sixes and nines are on the table, so you can only add a six or a nine.' },
      { title: 'Six at most', text: 'They have beaten six cards in a row, and you still hold a queen. There are queens on the table. Can you add it?',
        table: table('8H', 6, '6C 9C, 9D JD, JS QS, QC KC, KD AD, 6D 7D', 0), rows: [hand('QD 8C')], options: ['Yes, queens match', 'No, six is the most'], answer: 1, why: 'An attack is never more than six cards. It is also never more than the other player held when it began, which matters once the deck is gone.' },
      { title: 'When everything is beaten', text: 'You have nothing to add. The cards on the table are out of the game for good. Who attacks next?',
        table: table('9H', 14, '6C 9C', 0), rows: [hand('TD AD KS JH')], options: ['You do', 'They do'], answer: 1, why: 'Whoever beats the whole attack makes the next one.' },
    ] },
    { title: 'Taking the cards', steps: [
      { title: 'When you cannot beat it', text: 'They attack with the king of spades, and hearts are trumps. What can you do with this hand?',
        table: table('9H', 14, 'KS'), rows: [hand('9C 8D JD 7S')], options: ['Take the king', 'Beat it with the jack', 'Pass'], answer: 0, why: 'You have no ace of spades and no trump, so the king goes into your hand. You may also take a card that you could have beaten.' },
      { title: 'They take everything', text: 'You attacked with an eight and they beat it with a ten. You added a ten, and they are taking. They pick up all three cards, and first you may add more that match. Tap a card you can add.',
        table: table('9H', 14, '8D TD, TC', 0), ...pick('8S AD KC JH'), goal: is('8S'), ok: 'It goes into their hand with the rest, and you have one low card fewer.', no: 'Only eights and tens are on the table.' },
      { title: 'Taking costs a turn', text: 'You took the cards. Who attacks next?',
        table: table('9H', 12), rows: [hand('9C 8D JD 7S KS')], options: ['You do', 'They do, again'], answer: 1, why: 'You have more cards and you miss your attack. Sometimes that is still better than losing a high trump.' },
    ] },
    { title: 'Drawing', steps: [
      { title: 'Back up to six', text: 'After each attack, players with fewer than six cards draw until they have six again. You have four. How many do you draw?',
        table: table('9H', 11), rows: [hand('TD AD KS JH')], options: ['One', 'Two', 'Six'], answer: 1, why: 'If you took cards and hold six or more, you draw nothing.' },
      { title: 'The turned-up card goes last', text: 'Whoever attacked draws first. You attacked, and you both have five cards. Two are left: one face down, and the ace of trumps under it. Who gets the ace?',
        table: table('AH', 2, '', 0), rows: [hand('TD AD KS JH 9C')], options: ['You do', 'They do'], answer: 1, why: 'You draw the face-down card and they are left with the ace. Near the end of the deck it is worth counting who will get it.' },
    ] },
    { title: 'The end', steps: [
      { title: 'The deck is gone', text: 'From now on nobody draws, and the first to run out of cards is safe. Their only card is the ten of clubs. Which card should you attack with?',
        table: table('9H', 0, '', 0), them: cards('TC'), ...pick('9C KD'), goal: is('KD'), ok: 'They cannot beat the king, so they take it. Then you attack again with your last card, and you are out.', no: 'Their ten beats that nine, and then they have no cards left.' },
      { title: 'Out together', text: 'You attack with your last card, and they beat it with theirs. Who is the fool?',
        table: table('9H', 0, '7D QD', 0), options: ['You are', 'They are', 'Nobody'], answer: 2, why: 'You ran out in the same attack, so the game is a draw.' },
    ] },
    { title: 'Passing it back', steps: [
      { title: 'Another version', text: 'Many people play that an attack can be passed back. Before you beat anything, add a card of the same rank, and the other player has to deal with both. Tap the card that passes this back.',
        table: table('9S', 14, '7C'), them: cards('6H TD QC KD 8H'), transfer: true, ...pick('7D JC KS AH'), goal: ([c]) => D.rank(c) === 6, ok: 'Now they must beat two sevens, take them, or pass them back to you with a third.', no: 'It has to be the same rank as the card they played.' },
      { title: 'Only at the start', text: 'You have already beaten one seven, and they added another. You hold a seven too. Can you pass it back?',
        table: table('9S', 14, '7C 9C, 7H'), them: cards('6H TD QC KD'), transfer: true, rows: [hand('7D JC KS AH')], options: ['Yes, it is the same rank', 'No, it is too late'], answer: 1, why: 'Once you beat a card you are defending until the attack is over.' },
      { title: 'Two at once', text: 'In this version you may also start an attack with several cards of one rank. Tap two cards you could play together.',
        table: table('9S', 14, '', 0), them: cards('6H TD QC 9D 7H AC'), transfer: true, ...pick('8C 8H JC KD', 2), goal: p => D.rank(p[0]) === D.rank(p[1]), ok: 'They have to answer both eights.', no: 'Those are different ranks.' },
      { title: 'How to switch it on', text: 'Choose New game and tick “Pass an attack on”. It is off to begin with, so you can get used to the plain game first. With three or four players, the attack goes on to the next player instead of back.', table: table('9S', 14, '7C, 7D'), rows: [hand('JC KS AH')] },
    ] },
    { title: 'What to save', steps: [
      { title: 'Is it worth an ace?', text: 'It is early in the game. They attack with the ten of spades, and the only card you have that beats it is the ace of trumps. What is better?',
        table: table('9H', 18, 'TS'), rows: [hand('9C QC AC KD AD AH')], options: ['Beat it with the ace', 'Take the ten'], answer: 1, why: 'Nothing beats the ace of trumps, so it is worth more at the end. One extra card costs you little this early.' },
      { title: 'Count the trumps', text: 'Hearts are trumps, and there are nine of them, six up to ace. The deck is empty, and these are the only trumps you have seen. How many are in their hand?',
        rows: [{ label: 'Trumps that have gone', cards: cards('6H 7H 9H TH KH AH') }, { label: 'Your trumps', cards: cards('JH QH') }], options: ['None', 'One', 'Three'], answer: 1, why: 'Six have gone and you hold two, so one is left, the eight. Both of yours beat it.' },
      { title: 'Remember what they took', text: 'The deck is gone. Earlier they picked up the king of spades, and you have worked out that their other card is the eight of clubs. Which card should you attack with?',
        table: table('9H', 0, '', 0), them: cards('KS 8C'), ...pick('9D QS'), goal: is('9D'), ok: 'They have no diamond and no trump, so they have to take it. Then you play the queen and you are out of cards.', no: 'Their king beats the queen. Then they attack with the eight, which you cannot beat, and they are out.' },
    ] },
    { title: 'Your first game', steps: [
      { title: 'Who attacks first', text: 'In the first game, whoever holds the lowest trump attacks first. Yours is the eight, and theirs is the seven. Who starts?',
        table: table('KH', 24), rows: [hand('6C JC 8D QS 8H JH')], options: ['You do', 'They do'], answer: 1, why: 'After that, the fool deals the next game and the other player attacks first.' },
      { title: 'Your coach', text: 'Choose a card yourself first. If you are stuck, ask the coach. It tells you what to look for, and it only shows you a card if you ask again. After your move it tells you if something else was better.',
        table: table('9H', 14, '8C'), rows: [{ label: 'The coach would play the marked card', cards: cards('JC AC KD QS 7H AH'), told: cards('JC') }] },
    ] },
    { title: 'More than two players', later: true, steps: [
      { title: 'The next player round', text: 'Three or four can play, each for themselves. You always attack the next player round, and the others are shown in that order from the left. It is your attack. Who has to beat your card?',
        seats: seats('Vera 6, Misha 6, Olya 6'), table: table('9H', 12, '', 0), rows: [hand('6C TD QS KC JH AS')], options: ['Vera', 'Misha', 'Olya'], answer: 0, why: 'If Vera beats the attack, Vera attacks Misha next, and so on round the table.' },
      { title: 'Joining in', text: 'Vera attacked Misha with the seven of diamonds, and Misha beat it. Now everyone else may add cards that match, not only Vera. Tap the card you can add.',
        seats: seats('Vera 5 attacks, Misha 5 defends, Olya 6'), table: table('9H', 12, '7D JD', 0), ...pick('JC QS KH 8C'), goal: is('JC'), ok: 'Misha has to beat it, although it is Vera’s attack.', no: 'Only a seven or a jack matches the cards on the table.' },
      { title: 'Taking misses a turn', text: 'Misha could not beat the queen of spades and has taken the cards. Who attacks next?',
        seats: seats('Vera 5 attacks, Misha 5 takes, Olya 6'), table: table('9H', 12, '7D JD, JC QC, QS'), rows: [hand('8C 9D TS AC KH')], options: ['Vera', 'Misha', 'Olya'], answer: 2, why: 'Misha misses a turn, so the attack goes to the player after Misha. Olya attacks you.' },
      { title: 'When it helps to join in', text: 'Misha is attacking Olya. If Olya beats everything, who is attacked next?',
        seats: seats('Vera 6, Misha 5 attacks, Olya 5 defends'), table: table('9H', 12, '8S TS'), rows: [hand('8D TC QC KD AH')], options: ['Vera', 'Misha', 'You'], answer: 2, why: 'Olya would attack the next player round, and that is you. Adding your eight gives Olya one more card to beat, and if Olya takes the cards, you attack next.' },
      { title: 'Players who are out', text: 'The deck is gone and Vera has run out of cards, so Vera cannot be the fool. It is your attack. Who do you attack?',
        seats: seats('Vera 0, Misha 3, Olya 4'), table: table('9H', 0, '', 0), rows: [hand('9C KD')], options: ['Vera', 'Misha', 'Olya'], answer: 1, why: 'Anyone who is out is passed over. The game goes on until only one player holds cards, and that player is the fool.' },
      { title: 'Choosing how many', text: 'Choose New game, then two, three or four players. The computer plays the others. When you can add a card to someone else’s attack, the game waits for you.', seats: seats('Vera 6, Misha 6, Olya 6'), table: table('9H', 12), rows: [hand('6C TD QS KC JH AS')] },
    ] },
    { title: 'The six of trumps', later: true, steps: [
      { title: 'A good swap', text: 'The king of hearts is showing from under the deck, so hearts are trumps. If you were dealt the six of trumps, or drew it, you may swap it for that card. Tap the card you can swap.',
        table: table('KH', 14), ...pick('9C QD AS 6H'), goal: is('6H'), ok: 'The king goes into your hand and the six goes under the deck. It does not use up your turn.', no: 'Only the six of trumps can be swapped, and hearts are trumps.' },
      { title: 'At any time', text: 'You were dealt the six of trumps, and now you are attacked with the nine of trumps. Can you beat it?',
        table: table('QH', 10, '9H'), rows: [hand('8C JD KS 6H')], options: ['Yes, after a swap', 'No, take the nine'], answer: 0, why: 'You may swap even in the middle of an attack. The queen of trumps then beats the nine.' },
      { title: 'Not from an attack', text: 'You took an attack, and the six of trumps was one of the cards you picked up. Can you swap it?',
        table: table('KH', 10), rows: [hand('8C JD KS TC 9S 6H')], options: ['Yes', 'No'], answer: 1, why: 'Only a player who was dealt the six or drew it from the deck may swap it.' },
      { title: 'Before the deck runs out', text: 'The last card has been drawn, and you still have the six of trumps. Can you swap it now?',
        table: table('KH', 0), rows: [hand('8C JD 6H')], options: ['Yes', 'No'], answer: 1, why: 'The turned-up card was the last one to be drawn, so there is nothing left to swap for. It is best to swap as soon as you can.' },
      { title: 'Where to find it', text: 'When you can swap, a button called “Swap your six” appears under your cards. Not everyone plays with this rule. To play without it, choose New game and untick “Swap the six of trumps”.', table: table('KH', 14), rows: [hand('9C QD AS 6H')] },
    ] },
    { title: 'Two against two', later: true, steps: [
      { title: 'Your partner sits opposite', text: 'Four can also play as two teams, with partners opposite each other. Here you and Misha play against Vera and Olya. You are attacking Vera. Who may add cards to your attack?',
        seats: seats('Vera 5 defends, Misha 6 partner, Olya 6'), table: table('9H', 12, '7D JD', 0), rows: [hand('6C TD QS KC AS')], options: ['Only Misha', 'Misha and Olya', 'Nobody'], answer: 0, why: 'Olya is on the same side as Vera. Partners never attack each other.' },
      { title: 'Helping your partner', text: 'Misha attacked Olya with the eight of spades, and Olya beat it. Tap the card you can add.',
        seats: seats('Vera 6, Misha 5 partner+attacks, Olya 5 defends'), table: table('9H', 12, '8S QS'), ...pick('8D TC KD AH'), goal: is('8D'), ok: 'If Olya beats everything, you are attacked next, so one more card to beat helps you as well.', no: 'Only an eight or a queen matches the cards on the table.' },
      { title: 'A defender is alone', text: 'Vera attacks Misha with the ten of spades, and you hold the ace. Can you beat it for Misha?',
        seats: seats('Vera 5 attacks, Misha 6 partner+defends, Olya 6'), table: table('9H', 12, 'TS'), rows: [hand('8D JC KD AS')], options: ['Yes, we are partners', 'No'], answer: 1, why: 'You can only watch while your partner defends. You cannot add to the attack either, because that would hurt your own team.' },
      { title: 'Playing for two', text: 'The deck is gone and Misha has run out of cards. It is Misha’s turn to attack. What happens?',
        seats: seats('Vera 3, Misha 0 partner, Olya 4'), table: table('9H', 0), rows: [hand('8D KD AH')], options: ['You attack instead', 'Olya attacks instead'], answer: 0, why: 'You take your partner’s turns as well as your own, so from now on every second turn is yours.' },
      { title: 'Which team wins', text: 'Misha is out, and now you have played your last card too. Vera and Olya still hold cards. Who has won?',
        seats: seats('Vera 2, Misha 0 partner, Olya 1'), table: table('9H', 0), options: ['You and Misha', 'Nobody yet'], answer: 0, why: 'The game ends as soon as both partners are out of cards. The other team has lost, and one of them deals next.' },
      { title: 'Choosing teams', text: 'Choose New game, then “2 against 2”, and the computer plays your partner and both of the others. Attacks are never passed on in teams, so that choice is switched off.', seats: seats('Vera 6, Misha 6 partner, Olya 6'), table: table('9H', 12), rows: [hand('6C TD QS KC JH AS')] },
    ] },
    // ---- playing better. test/better-lessons.test.js checks the answers: endings exactly, the rest over many deals ----
    { title: 'What to keep', later: true, steps: [
      { title: 'The king or the trump', text: 'They attack with the eight of spades. Two of your cards beat it, the king of spades and the lowest trump. Tap the one to use.',
        table: table('9H', 16, '8S'), ...pick('TC QC 9D JD KS 6H'), goal: is('KS'), ok: 'Even the lowest trump beats every card of the other three suits. The king only beats spades.', no: ([c]) => D.suit(c) === 2 ? 'That works, but the six of trumps could beat an ace later. Use the king.' : 'That does not beat a spade.' },
      { title: 'A card you could add', text: 'You attacked with a king and they beat it with the ace. You hold the king of trumps, so you could add it. Would you?',
        table: table('9H', 12, 'KC AC', 0), rows: [hand('8S QC QD KH')], options: ['Yes, add the king', 'No, stop there'], answer: 1, why: 'Only the ace of trumps beats your king. If they cannot beat it they take it, and then it is in their hand instead of yours.' },
      { title: 'When to stop saving', text: 'Only the turned-up card is left in the deck. They attack with the ten of spades, and the only card you have that beats it is the king of trumps. What is better?',
        table: table('9H', 1, 'TS'), rows: [hand('9C QC TD KH')], options: ['Beat it with the king', 'Take the ten'], answer: 0, why: 'Early in the game you could take it and save the king. Now there is hardly time to get rid of extra cards, and beating it gives you the next attack.' },
    ], begins: { heading: 'Playing better', count: 'Playing better, lesson', ready: { title: 'That is every lesson', text: 'In your next game, try to remember the trumps that have gone and the cards they pick up. That is enough to begin with.', links: [['Play a game', './']] } } },
    { title: 'Taking on purpose', later: true, steps: [
      { title: 'A trump for nothing', text: 'It is early, and they attack with the queen of trumps. You could beat it with the ace of trumps. What is better?',
        table: table('9H', 18, 'QH'), rows: [hand('9C QC KC TD JD AH')], options: ['Beat it with the ace', 'Take the queen'], answer: 1, why: 'If you beat it, both trumps leave the game. If you take it, you have the ace and the queen, for the price of one extra card and a missed attack.' },
      { title: 'What would you pick up?', text: 'It is early, and they attack with the ace of spades. You could beat it with the king of trumps. What is better?',
        table: table('9H', 18, 'AS'), rows: [hand('9C QC KC TD JD KH')], options: ['Beat it with the king', 'Take the ace'], answer: 1, why: 'You keep the king of trumps and gain an ace. When the card is a good one and there are many draws to come, taking it often helps you.' },
      { title: 'What could they add?', text: 'The deck is gone, and you have worked out what they hold. They attack with the jack of spades. What is better?',
        table: table('9H', 0, 'JS'), rows: [{ label: 'They hold', cards: cards('7S KD') }, hand('JC KH')], options: ['Beat it with the king', 'Take the jack'], answer: 1, why: 'If you use the king, they add the king of diamonds and you cannot beat it. If you take the jack, your king is ready for theirs.' },
    ] },
    { title: 'Making them spend trumps', later: true, steps: [
      { title: 'The last of a suit', text: 'You remember that every other club has gone. It is your attack. Tap the card to play.',
        table: table('9H', 6, '', 0), ...pick('8C 7D KD QS JH AH'), goal: is('8C'), ok: 'Nobody has a higher club, so this eight costs them a trump. If they do not want to spend one, they have to take it.', no: ([c]) => is('7D')([c]) ? 'It is lower, but there are many diamonds left that could beat it.' : 'That is a card to keep. Which low card can only be beaten by a trump?' },
      { title: 'A second card to follow', text: 'The deck is gone, and they hold one trump. Tap the card to attack with.',
        table: table('9H', 0, '', 0), rows: [{ label: 'They hold', cards: cards('6S 8H') }, hand('8D KD JH', { tap: true })], task: true, pick: 1, goal: is('KD'), ok: 'Only their trump beats the king, and it is an eight. Then you add your own eight, and they have nothing left to beat it with.', no: ([c]) => is('8D')([c]) ? 'They beat it with their eight, and you have nothing to add. Which card would let you add the eight afterwards?' : 'They take your trump, and now they can use it against you. Which of the others can only be beaten by their trump?' },
      { title: 'Where they are weak', text: 'The deck is gone, and you have worked out what they hold. Tap the card to attack with.',
        table: table('9H', 0, '', 0), rows: [{ label: 'They hold', cards: cards('TS AS TH') }, hand('7C QS JH', { tap: true })], task: true, pick: 1, goal: is('7C'), ok: 'They have no clubs, so even a seven costs them their only trump, or they have to take it.', no: ([c]) => is('QS')([c]) ? 'Their ace beats the queen, and they keep their trump. Which suit do they not have?' : 'They take your trump and keep their own. Which suit do they not have?' },
    ] },
    { title: 'Remembering what has gone', later: true, steps: [
      { title: 'What is worth remembering', text: 'There are 36 cards, and you do not need to follow them all. Start with the high trumps, then the aces, and then any card the other player picks up. Everything else can wait until you find those easy.',
        table: table('9H', 10), rows: [{ label: 'Watch for these first', cards: cards('AH KH QH AC AD AS') }] },
      { title: 'The highest one left', text: 'These cards have gone. Now one of yours can only be beaten by a trump. Tap it.',
        table: table('9H', 8, '', 0), rows: [{ label: 'Gone', cards: cards('KC QD AD AS') }, hand('QC JD KS', { tap: true })], task: true, pick: 1, goal: is('KS'), ok: 'The ace of spades has gone, so the king is now the highest spade.', no: ([c]) => is('QC')([c]) ? 'The king of clubs has gone, but the ace has not.' : 'The ace and queen of diamonds have gone, but the king has not.' },
      { title: 'What did they pick up?', text: 'The deck is gone. They attack with the six of clubs, and you remember that they picked up the jack of diamonds earlier. Tap the card to beat it with.',
        table: table('9H', 0, '6C'), them: cards('7C JD'), ...pick('JC QC'), goal: is('QC'), ok: 'There is no queen for them to add. Next you attack with the jack, and they have nothing to beat it with.', no: 'Then they add the jack of diamonds, which you cannot beat. Use the card they cannot match.' },
    ] },
    { title: 'The last few cards', later: true, steps: [
      { title: 'Playing your last card', text: 'The deck is gone. You attack with your last card, and they beat it, but they still have a card left. Who is the fool?',
        table: table('9H', 0, '9C TC', 0), rows: [{ label: 'They hold', cards: cards('7D') }], options: ['You are', 'They are', 'Nobody'], answer: 1, why: 'You have run out of cards and they have not. It does not matter whether they can beat your last card, only whether they have any left.' },
      { title: 'Think about the order', text: 'The deck is gone, and you have worked out their last two cards. They have no spades and no trumps. Tap the card to attack with first.',
        table: table('9H', 0, '', 0), rows: [{ label: 'They hold', cards: cards('6D AD') }, hand('7D 9S QS', { tap: true })], task: true, pick: 1, goal: is('9S'), ok: 'They take the nine, then the queen, which the nine cannot beat. Then you play the seven and you are out.', no: ([c]) => is('QS')([c]) ? 'They take the queen, and then they can beat your nine with it. Give them the lower spade first.' : 'Their ace beats the seven, and then it is their attack. Start with a suit they do not have.' },
      { title: 'Now use your best card', text: 'The deck is gone, and you have worked out their last two cards. They attack with the king of spades. What is better?',
        table: table('9H', 0, 'KS'), rows: [{ label: 'They hold', cards: cards('8S 8D') }, hand('QD AH')], options: ['Beat it with the ace', 'Take the king'], answer: 0, why: 'They cannot add anything, so the next attack is yours. You play the queen, and you are out. There is nothing left to save the ace for.' },
    ] },
  ];
})();

if (typeof module !== 'undefined') module.exports = { LESSONS };
if (typeof document !== 'undefined') cardStage.start({
  key: 'ts-learn-durak', scene: 'birch', lessons: LESSONS, card: draw.card, name: draw.name,
  above: s => (s.seats ? draw.seats(s.seats) : '') + (s.table ? `<div class="dk-lesson">${draw.deck(s.table.left, s.table.trump)}${s.table.pairs.length ? draw.attack(s.table.pairs) : ''}</div>` : ''),
  ready: { title: 'You are ready to play', text: 'Your first game is against the computer, playing relaxed, with the coach beside you. Do not worry about remembering every card. Start with the high trumps and add more as you get used to it.', links: [['Play a game', './']] },
});
