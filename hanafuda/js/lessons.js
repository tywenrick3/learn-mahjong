// lessons.js — hanafuda from zero, a few cards at a time

const LESSONS = (() => {
  const node = typeof module !== 'undefined';
  const H = node ? require('./rules.js') : hana;
  const months = p => new Set(p.map(H.month)).size;

  return [
    { title: 'Flowers and months', steps: [
      { title: 'Twelve months, four cards each', text: 'Hanafuda means “flower cards”. There are 48 of them, and every month of the year has its own flower on four cards. These are the four for February, the plum.', rows: [{ cards: [4, 5, 6, 7] }] },
      { title: 'All twelve flowers', text: 'Here is the whole year. Tap a flower to see its four cards. You don’t need to learn them all now, because every card has its month in the corner.', rows: [{ label: '<b>Pine, January.</b> Round green tufts of needles. Tap another flower to see its cards.', cards: [0, 1, 2, 3] }],
        year: ['Round green tufts of needles.', 'Red, with round petals.', 'Pink, with longer petals than the plum.', 'Long clusters that hang from above.', 'Violet, on tall straight leaves.', 'The biggest flower, red with a pink middle.', 'Thin stems with tiny red and violet flowers.',
          'Tall grass on a dark hill.', 'Gold, with many thin petals.', 'Red leaves with sharp points.', 'Thin hanging branches, and the lightning card.', 'Violet buds standing above big green leaves.'] },
      { title: 'The number in the corner', text: 'Old decks have no numbers, so people learn the flowers. Here the corner shows the month to help you. Tap the two cards that belong to the same month.',
        task: true, pick: 2, rows: [{ cards: [2, 9, 26, 10, 38], tap: true }], goal: p => months(p) === 1, ok: 'Both are cherry, for March.', no: 'Those are different flowers. Look for two with the same number.' },
      { title: 'Now without counting', text: 'One card from May is on the table. Tap the card that matches its flower.',
        task: true, pick: 1, rows: [{ label: 'On the table', cards: [18] }, { label: 'Your hand', cards: [14, 17, 46, 6], tap: true }], goal: p => H.month(p[0]) === 4, ok: 'Irises, both of them.', no: 'Look for the violet iris with its tall leaves.' },
    ] },
    { title: 'Taking cards', steps: [
      { title: 'Match and take', text: 'You and your opponent each hold eight cards, and eight lie face up between you. On your turn, play a card. If it matches the month of one on the table, you take both. Tap the card that takes the deer.',
        task: true, pick: 1, rows: [{ label: 'On the table', cards: [36, 1, 22] }, { label: 'Your hand', cards: [27, 39, 47], tap: true }], goal: p => H.month(p[0]) === 9, ok: 'A plain maple takes the deer. Both cards go in front of you.', no: 'The deer stands among maple leaves, month 10.' },
      { title: 'Then turn one over', text: 'After playing from your hand you turn over the top card of the deck, and it takes a match in the same way. So every turn gives you two chances. What if a card matches nothing?',
        rows: [{ label: 'On the table', cards: [1, 22, 29] }, { label: 'The deck, and the card you turn over', cards: [null, 45] }], options: ['It stays on the table for anyone to take', 'It goes back in the deck', 'You keep it'], answer: 0, why: 'So take care what you leave there: your opponent is next.' },
      { title: 'Two or three matches', text: 'If two cards on the table match, you choose which one to take. If three match, you take all of them. Your cherry matches two here. Tap the one you would rather have.',
        task: true, pick: 1, rows: [{ label: 'Your card', cards: [11] }, { label: 'On the table', cards: [8, 10], tap: true }], goal: p => p[0] === 8, ok: 'The curtain is one of the five brights, and those are the strongest cards.', no: 'That one is plain. The other shows a curtain, and it is worth far more.' },
    ] },
    { title: 'Four kinds of card', steps: [
      { title: 'The five brights', text: 'These five are the strongest: the crane, the curtain, the moon, the rain man and the phoenix. They belong to months 1, 3, 8, 11 and 12.', rows: [{ cards: H.BRIGHTS }] },
      { title: 'Animals', text: 'Nine cards show an animal or a thing: a warbler, a cuckoo, a bridge, butterflies, a boar, geese, a sake cup, a deer and a swallow. Tap the animal card.',
        task: true, pick: 1, rows: [{ cards: [33, 40, 24, 30], tap: true }], goal: p => H.kind(p[0]) === 'a', ok: 'The boar, from July.', no: p => H.kind(p[0]) === 'b' ? 'The rain man is a bright, not an animal.' : 'Look for a creature.' },
      { title: 'Ribbons', text: 'Ten cards have a ribbon. Three red ones carry a line of poetry, three are blue, and four are plain red. Tap the blue ribbon.',
        task: true, pick: 1, rows: [{ cards: [1, 13, 21, 25], tap: true }], goal: p => H.BLUES.includes(p[0]), ok: 'Blue ribbons come with the peony, the chrysanthemum and the maple.', no: 'That one is red.' },
      { title: 'Plain cards', text: 'Everything else is plain: just the flower. They are worth little alone, but ten of them make a set. One special card counts as plain as well as an animal. Which looks most useful to you?',
        rows: [{ cards: [32, 20, 12] }], options: ['The sake cup', 'The butterflies', 'The cuckoo'], answer: 0, why: 'The sake cup counts as plain too, and it makes a set with the moon and another with the curtain. Many players take it before anything else.' },
    ] },
    { title: 'Making a set', steps: [
      { title: 'Three brights', text: 'You score by collecting sets from the cards you take. Three brights are worth 5, but the rain man does not count toward three. The set is called sankō. Tap three that make it.',
        task: true, pick: 3, rows: [{ cards: [40, 28, 34, 0, 44], tap: true }], goal: p => H.total(H.sets(p)) === 5, ok: 'Crane, moon and phoenix: 5 points.', no: p => p.includes(H.RAIN) ? 'The rain man does not count here. He only counts in a set of four or five brights.' : 'One of those is not a bright.' },
      { title: 'Viewing the moon', text: 'The moon and the sake cup together are worth 5. So are the curtain and the cup. Two cards for 5 points is the quickest good set there is. The first is called tsukimi-zake and the second hanami-zake. Some tables play without them. Tap the moon’s pair.',
        task: true, pick: 2, rows: [{ cards: [30, 28, 24, 32], tap: true }], goal: p => H.total(H.sets(p)) === 5, ok: 'The moon and the cup together are worth 5 points.', no: 'You need the moon and the cup.' },
      { title: 'Boar, deer, butterflies', text: 'These three animals belong together, for 5 points. The set is called inoshikachō. The three poem ribbons (akatan) are also worth 5, and so are the three blue ones (aotan). You already have the boar and the deer. Tap the card that finishes the set.',
        task: true, pick: 1, rows: [{ label: 'You have', cards: [24, 36] }, { label: 'On the table', cards: [29, 20, 41], tap: true }], goal: p => p[0] === 20, ok: 'That is the whole trio.', no: 'An animal, but not from this set. You need the butterflies on the peony.' },
      { title: 'Small sets', text: 'Any five animals, any five ribbons, or any ten plain cards are worth 1 point, and 1 more for each extra card. How much are seven ribbons worth?',
        rows: [{ label: 'Seven ribbons', cards: [1, 5, 13, 17, 21, 25, 33] }], options: ['1', '3', '7'], answer: 1, why: '1 for the first five, and 1 each for the sixth and seventh.' },
    ] },
    { title: 'Koi-koi', steps: [
      { title: 'Stop, or play on?', text: 'When you complete a set you choose. Stop, and you score it and the round ends. Or say “koi-koi”, which means “come on”, and play on for more. If they complete a set first, what happens to yours?',
        rows: [{ label: 'Your set: 5 points', cards: H.TRIO }, { label: 'They have', cards: [28, 8] }], options: ['It scores nothing', 'It still scores', 'You split the points'], answer: 0, why: 'Only the player who stops scores. And because you said koi-koi, their points are doubled.' },
      { title: 'Seven doubles', text: 'A total of 7 or more is doubled when you stop. You have 6 points, and one more plain card would give you 7. What would stopping then be worth?',
        rows: [{ label: 'Boar, deer, butterflies: 5 points', cards: H.TRIO }, { label: 'Ten plain cards: 1 point', cards: [2, 3, 6, 10, 15, 18, 27, 30, 35, 47] }], options: ['7', '14', '12'], answer: 1, why: 'That is why playing on from 5 or 6 can be tempting, and playing on from 7 rarely is.' },
      { title: 'When to stop', text: 'You have 5 points and two cards left in your hand. They have taken the boar and the deer, and nobody has seen the butterflies. What would you do?',
        rows: [{ label: 'They have', cards: [24, 36] }], options: ['Stop and take 5', 'Koi-koi'], answer: 0, why: 'They are one card away, it would count double, and you have only two turns left to improve.' },
    ] },
    { title: 'Your first game', steps: [
      { title: 'Taking from them', text: 'A card can be worth taking just so that they cannot have it. They have the moon. Which card on the table would you most like to keep from them?',
        task: true, pick: 1, rows: [{ label: 'They have', cards: [28] }, { label: 'On the table', cards: [37, 32, 15], tap: true }], goal: p => p[0] === 32, ok: 'With the moon it is 5 points at once. You want it too.', no: 'Which one makes a set with the moon?' },
      { title: 'A hand that wins at once', text: 'Now and then the deal itself decides a round. All four cards of one month, or four pairs, are worth 6 points straight away. Here is a hand you have just been dealt. What does it bring?',
        rows: [{ label: 'Your hand', cards: [2, 3, 13, 15, 26, 27, 37, 39] }], options: ['6 points at once', 'Nothing yet', 'A new deal'], answer: 0, why: 'Two cards each of January, April, July and October: four pairs. It is called kuttsuki, and four of one month is teshi.' },
      { title: 'Your coach', text: 'A game is three, six or twelve rounds, and you choose when you start one. Other tables may play by slightly different rules. The list beside the table shows every set and how far along you are, so there is nothing to memorise. Try a move yourself first. If you are stuck, ask the coach: first a nudge, then the answer.',
        rows: [{ label: 'On the table', cards: [32, 1, 22], told: [32] }, { label: 'Your hand', cards: [35, 47, 6], told: [35] }] },
    ] },
  ];
})();

if (typeof module !== 'undefined') module.exports = { LESSONS };
if (typeof document !== 'undefined') cardStage.start({
  key: 'ts-learn-hanafuda', scene: 'hill', lessons: LESSONS, card: draw.card,
  above: s => s.year ? draw.year(draw.month(s.rows[0].cards[0])) : '',
  ready: { title: 'You are ready to play', text: 'Your first game is against the computer, playing relaxed, with the coach beside you. The sake cup is a good card to look for first.', links: [['Play a game', './']] },
});
// The picture of the year: tap a flower and its four cards lie below
if (typeof document !== 'undefined') $('table').addEventListener('click', e => {
  const b = e.target.closest('[data-month]');
  if (!b) return;
  const m = Number(b.dataset.month), flower = draw.FLOWERS[m];
  sfx.play('card');
  cardStage.step = { ...cardStage.step, rows: [{ label: `<b>${flower[0].toUpperCase() + flower.slice(1)}, ${draw.MONTHS[m]}.</b> ${cardStage.step.year[m]}`, cards: [0, 1, 2, 3].map(i => m * 4 + i) }] };
  cardStage.render();
  $('table').querySelector(`[data-month="${m}"]`).focus({ preventScroll: true });
  $('table').querySelector('.lc-rows').scrollIntoView({ block: 'nearest', behavior: lake.calm.matches ? 'auto' : 'smooth' }); // a short screen may not reach the cards
});
