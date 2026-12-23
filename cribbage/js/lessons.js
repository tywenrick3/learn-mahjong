// lessons.js — cribbage from zero, a few cards at a time

const LESSONS = (() => {
  const node = typeof module !== 'undefined';
  const C = node ? require('./rules.js') : crib;
  const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t.split(' ').map(card);
  const adds = picked => C.sum(picked.map(C.value));
  const kinds = list => C.count(list.slice(1), list[0]);
  const is = (...want) => picked => want.map(card).every(c => picked.includes(c));

  return [
    { title: 'The race', steps: [
      { title: 'First to 121', text: 'Cribbage is a race. You are the dark pegs, your opponent has the light ones, and every point moves you one hole along the pier. You start at the top left, turn at the far end and come back. First to 121 wins.', board: [[26, 18], [21, 16]] },
      { title: 'Two pegs each', text: 'Your front peg shows your score. The back one shows where you were before your last points, so anyone can check them. Here you are on 26 and your back peg is on 21. How many did you just score?',
        board: [[26, 18], [21, 16]], options: ['5', '21', '26'], answer: 0, why: '26 less 21 is 5. When you score again, the back peg jumps ahead of the front one.' },
      { title: 'What a card is worth', text: 'For adding up, an ace is 1, number cards are their number, and jack, queen and king are 10 each. What do these three add up to?',
        rows: [{ cards: cards('AS 6D KC') }], options: ['17', '20', '19'], answer: 0, why: '1 and 6 and 10. The jack here is a boat, the queen the moon and the king the mountain.' },
    ] },
    { title: 'Fifteens', steps: [
      { title: 'Make fifteen', text: 'Any cards that add up to exactly 15 score 2 points. Tap two cards that make 15.',
        task: true, pick: 2, rows: [{ cards: cards('3H 7C 8D QS'), tap: true }], goal: p => adds(p) === 15, ok: '7 and 8 make 15, for 2 points.', no: p => `Those add up to ${adds(p)}.` },
      { title: 'Keep your fives', text: 'So many cards are worth ten that a 5 is the best card to hold. Tap the two cards that make 15 here.',
        task: true, pick: 2, rows: [{ cards: cards('2C 5H 9D KS'), tap: true }], goal: is('5H', 'KS'), ok: 'A 5 goes with every ten, jack, queen and king: sixteen cards out of 52.', no: p => `Those add up to ${adds(p)}.` },
      { title: 'Three cards count too', text: 'A fifteen can use any number of cards. Tap three that make 15.',
        task: true, pick: 3, rows: [{ cards: cards('2S 4D 6C 9H KD'), tap: true }], goal: p => adds(p) === 15, ok: 'Still 2 points, however many cards it takes.', no: p => `Those add up to ${adds(p)}. Try to find two small cards that go with the 9.` },
      { title: 'Use a card again', text: 'Every different way to make 15 counts, and cards can be used again and again. How many fifteens are here?',
        rows: [{ cards: cards('5D TS JC QH') }], options: ['1', '2', '3'], answer: 2, why: 'The 5 goes with the 10, the jack and the queen in turn. Three fifteens, 6 points.' },
    ] },
    { title: 'Pairs and runs', steps: [
      { title: 'Pairs', text: 'Two cards of the same rank score 2. Three of a kind holds three different pairs, so it scores 6, and four of a kind scores 12. What do these score for pairs?',
        rows: [{ cards: cards('8C 8D 8S KH') }], options: ['2', '3', '6'], answer: 2, why: 'Clubs with diamonds, clubs with spades, diamonds with spades.' },
      { title: 'Runs', text: 'Three or more cards in a row score a point for each card. Suits do not matter. Tap a run of three.',
        task: true, pick: 3, rows: [{ cards: cards('2D 6S 9C TH JD'), tap: true }], goal: p => kinds(p).some(i => i.kind === 'run'), ok: '9, 10, jack: 3 points.', no: 'Those are not three in a row.' },
      { title: 'A pair inside a run', text: 'With 7, 8, 8, 9 there are two ways to make the run, one with each 8. What do the runs and the pair score together?',
        rows: [{ cards: cards('7D 8C 8H 9S') }], options: ['5', '8', '6'], answer: 1, why: 'Two runs of 3, and 2 for the pair. The fifteens come on top: this is one of the best hands to be dealt.' },
      { title: 'All one suit', text: 'If all four cards in your hand share a suit you score 4 for a flush, or 5 if the starter matches too. And if you hold the jack of the starter’s suit you score 1 more. How much is the jack worth here?',
        rows: [{ label: 'Your hand', cards: cards('2C 6S 7D JH') }, { label: 'Starter', cards: cards('KH') }], options: ['Nothing', '1 point', '2 points'], answer: 1, why: 'The jack is a heart and so is the starter. It is easy to forget, so look for it last. And if the starter itself is a jack, the dealer scores 2 at once.' },
    ] },
    { title: 'Count a hand', steps: [
      { title: 'Four cards and the starter', text: 'You count your four cards together with one shared card, the starter. Go in order: fifteens first. How many fifteens can you find?',
        rows: [{ label: 'Your hand', cards: cards('4C 5D 6S 6H') }, { label: 'Starter', cards: cards('KD') }], options: ['1', '2', '3'], answer: 2, why: '4, 5 and 6 with one six, the same with the other six, and the 5 with the king. 6 points so far.' },
      { title: 'Then the runs', text: 'Same cards. How much do the runs score?',
        rows: [{ label: 'Your hand', cards: cards('4C 5D 6S 6H') }, { label: 'Starter', cards: cards('KD') }], options: ['3', '6', '4'], answer: 1, why: '4, 5, 6 with each of the sixes: two runs of 3. That brings you to 12.' },
      { title: 'Then the pairs', text: 'Add the pairs. What is the whole hand worth?',
        rows: [{ label: 'Your hand', cards: cards('4C 5D 6S 6H') }, { label: 'Starter', cards: cards('KD') }], options: ['12', '14', '16'], answer: 1, why: '6 for fifteens, 6 for runs, 2 for the pair of sixes. In a game you can count your own hands and the coach checks what you missed.' },
    ] },
    { title: 'Throwing to the crib', steps: [
      { title: 'Six cards, keep four', text: 'You are each dealt six cards and throw two of them away, face down. Those four thrown cards make a fifth hand, called the crib, and the dealer gets to count it. The deal changes hands every time.',
        rows: [{ label: 'You keep four', cards: cards('5C 5H JD QS') }, { label: 'The crib', cards: [null, null, null, null] }] },
      { title: 'Your crib', text: 'You are the dealer, so the crib will be yours. Which two would you throw?',
        task: true, pick: 2, rows: [{ cards: cards('4C 5D 6S 6H 9C KC'), tap: true }], goal: is('9C', 'KC'), ok: 'You keep a run, a pair and fifteens, 12 points before the starter is even turned.', no: 'That breaks up cards that score together. Which two are not part of the 4, 5, 6?' },
      { title: 'Their crib', text: 'Now the crib belongs to your opponent. You keep 7, 8, 8, 9 either way. Is it better or worse for you to be throwing a pair of fives?',
        rows: [{ label: 'You keep', cards: cards('7D 8C 8H 9S') }, { label: 'You throw', cards: cards('5C 5D') }], options: ['Worse: they get to count them', 'Better: they are gone', 'It makes no difference'], answer: 0, why: 'A pair of fives makes a crib of about 9 points on average. In their crib, throw cards far apart, such as a king and a 4.' },
    ] },
    { title: 'Playing to 31', steps: [
      { title: 'One card each', text: 'Before counting, you take turns laying your four cards down, adding up as you go. The same things score: make 15 for 2. They led an 8. Tap the card that scores.',
        task: true, pick: 1, rows: [{ label: 'On the table', cards: cards('8D') }, { label: 'Your hand', cards: cards('2H 7S JC KD'), tap: true }], goal: is('7S'), ok: '8 and 7 make 15, so you score 2 straight away.', no: p => `That makes ${8 + adds(p)}, which is allowed but scores nothing.` },
      { title: 'Pairs, on the table', text: 'Match the card just played and you score 2 for a pair. A run counts too, in any order, as long as nothing comes between. They played a 4, you played a 6, they played a 5. What did they score?',
        rows: [{ label: 'On the table: 15 so far', cards: cards('4H 6S 5D') }], options: ['2, for the fifteen', '3, for the run', '5, for both'], answer: 2, why: '4, 6, 5 is a run, and it also adds up to 15.' },
      { title: 'Thirty-one', text: 'The count may never go past 31, and hitting it exactly scores 2. It is at 24. Tap the card that makes 31.',
        task: true, pick: 1, rows: [{ label: 'On the table: 24', cards: cards('KH 4C TS') }, { label: 'Your hand', cards: cards('3D 7H 9C'), tap: true }], goal: is('7H'), ok: '31 for 2. Then the count starts again from nothing.', no: p => `That would make ${24 + adds(p)}.` },
      { title: 'Go', text: 'If you have no card that fits under 31 you say “go”, and your opponent carries on as long as they can. Whoever plays the last card scores 1. The count is 28 and you hold these. What happens?',
        rows: [{ label: 'Your hand', cards: cards('5S 8H') }], options: ['You say go', 'You play the 5', 'The count starts again now'], answer: 0, why: '28 and 5 is 33, too many. If they cannot play either, they take 1 point and the count starts again.' },
    ] },
    { title: 'Your first game', steps: [
      { title: 'The order of things', text: 'Each deal goes the same way: throw two, turn the starter, play to 31, then count. The player who did not deal counts first, then the dealer, then the crib. Why does the order matter?',
        board: [[113, 107], [116, 110]], options: ['Someone may reach 121 before the other gets to count', 'The first to count scores double', 'It does not'], answer: 0, why: 'The game stops the moment someone gets there. Near the end, counting first is worth a lot.' },
      { title: 'Your coach', text: 'Pick your two cards yourself first. If you are stuck, ask the coach, who gives you something to look for before showing you the answer. Afterwards it tells you how your throw compared. You also count your own hands, and it checks them.',
        rows: [{ label: 'The coach would throw the marked cards', cards: cards('4C 5D 6S 6H 9C KC'), told: cards('9C KC') }] },
    ] },
  ];
})();

if (typeof module !== 'undefined') module.exports = { LESSONS };
if (typeof document !== 'undefined') cardStage.start({
  key: 'ts-learn-cribbage', scene: 'pier', lessons: LESSONS, card: draw.card,
  above: s => s.board ? draw.board(...s.board, ['You', 'they']) : '',
  ready: { title: 'You are ready to play', text: 'Your first game is against the computer, playing relaxed, with the coach beside you. Counting is slow at first and gets quicker after a few deals.', links: [['Play a game', './']] },
});
