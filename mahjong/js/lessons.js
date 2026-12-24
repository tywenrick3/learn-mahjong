// lessons.js — mahjong from zero, a few tiles at a time

const LESSONS = (() => {
  const T = t => t.split(' ');
  const suited = t => 'mps'.includes(t[0]);
  const triplet = p => p.every(t => t === p[0]);
  const run = p => p.every(t => suited(t) && t[0] === p[0][0]) && p.map(t => Number(t[1])).sort().every((n, i, l) => !i || n === l[i - 1] + 1);
  const only = tile => p => p[0] === tile;
  const DONE = [{ label: 'Set', cards: T('m1 m2 m3') }, { label: 'Set', cards: T('p4 p5 p6') }, { label: 'Set', cards: T('s7 s8 s9') }, { label: 'Set', cards: T('dR dR dR') }];
  const WAITING = T('m2 m3 m4 p5 p6 p7 s3 s3 s3 wE wE m6 m7'); // the 5 or the 8 of Characters wins
  const SIMPLE = T('m2 m3 m4 p3 p4 p5 p6 p7 p8 s4 s5 s6 s8 s8');

  return [
    { title: 'Meet the tiles', steps: [
      { title: 'The mahjong you will learn', text: 'Mahjong is played in many ways. This is a simplified form of Japanese riichi mahjong, for your first games. You collect four sets and a pair, like these. A real riichi table has more rules. The last lesson, “At a real table”, covers the main ones.',
        rows: [{ label: 'Four sets and a pair', cards: T('m2 m3 m4 p6 p7 p8 s3 s3 s3 dR dR dR wE wE') }] },
      { title: 'Three suits', text: 'There are 136 tiles: 34 different ones, and four copies of each. Most belong to three suits numbered 1 to 9. The small number in the corner helps you read them. Tap any tile to see its name.', look: true,
        rows: [{ label: 'Characters: the top symbol is the number', cards: T('m1 m2 m3 m4 m5 m6 m7 m8 m9'), tap: true }, { label: 'Dots: count the circles', cards: T('p1 p2 p3 p4 p5 p6 p7 p8 p9'), tap: true }, { label: 'Bamboo: count the sticks', cards: T('s1 s2 s3 s4 s5 s6 s7 s8 s9'), tap: true }] },
      { title: 'Winds and dragons', text: 'The other tiles have no number. There are four winds and three dragons. Tap one to see its name.', look: true,
        rows: [{ label: 'Winds: East, South, West, North', cards: T('wE wS wW wN'), tap: true }, { label: 'Dragons: Red, Green, White', cards: T('dR dG dW'), tap: true }] },
      { title: 'Find the 5 of Dots', text: 'Tap the 5 of Dots.', task: true, pick: 1, rows: [{ cards: T('s5 m5 p5 p4'), tap: true }], goal: only('p5'), ok: 'Five circles. You can always count them.', no: p => `That is the ${tileName(p[0])}. ${p[0] === 'p4' ? 'Count the circles: you want five.' : 'Dots are the round ones.'}` },
      { title: 'Find the East Wind', text: 'Tap the East Wind.', task: true, pick: 1, rows: [{ cards: T('dR wN m1 wE'), tap: true }], goal: only('wE'), ok: 'The winds have a letter in the corner: E, S, W or N.', no: p => `That is the ${tileName(p[0])}. Look for the E in the corner.` },
    ] },
    { title: 'Build sets', steps: [
      { title: 'Three in a row', text: 'You win by building sets of three. A sequence is three tiles in a row from the same suit. Tap a sequence.',
        task: true, pick: 3, rows: [{ cards: T('m4 p5 m6 s9 m5 p7'), tap: true }], goal: run, ok: '4, 5, 6 of Characters. The order you hold them in does not matter.', no: 'They need to be next to each other in number, and all from one suit.' },
      { title: 'Three the same', text: 'A triplet is three identical tiles. Tap a triplet.',
        task: true, pick: 3, rows: [{ cards: T('p7 s7 p7 m7 p7 p8'), tap: true }], goal: triplet, ok: 'Three 7s of Dots. It has to be the same suit as well as the same number.', no: 'All three must be exactly the same tile, suit included.' },
      { title: 'Tiles with no order', text: 'Winds and dragons have no numbers, so they can make triplets and pairs but never a sequence. Tap the tile that can never be part of a sequence.',
        task: true, pick: 1, rows: [{ cards: T('s9 p1 wS m5'), tap: true }], goal: only('wS'), ok: 'The South Wind has nothing next to it.', no: p => `The ${tileName(p[0])} can: it has a neighbour in its suit.` },
      { title: 'A winning hand', text: 'Four sets and one pair win the round. How many tiles is that?',
        rows: [...DONE, { label: 'Pair', cards: T('wE wE') }], options: ['12', '13', '14'], answer: 2, why: 'Four sets of three, and two for the pair.' },
    ] },
    { title: 'Take a turn', steps: [
      { title: 'Draw one, discard one', text: 'You hold 13 tiles. On your turn you draw one and then discard one, so you are back to 13. Play passes to the player on your right. The dealer is the exception: they start with 14. What does the dealer do first?',
        rows: [{ label: 'Your 13 tiles', cards: T('m2 m3 m4 m8 p1 p5 p6 s3 s3 s7 wS wW dR') }, { label: 'The one you draw', cards: T('p7') }], options: ['Discard a tile', 'Draw a tile', 'Wait for the others'], answer: 0, why: 'They already hold 14, so there is nothing to draw. In your first round, the dealer is you.' },
      { title: 'What to let go', text: 'Keep pairs, and tiles that are close together. Let go of tiles that connect to nothing. Tap the tile you would discard.',
        task: true, pick: 1, rows: [{ label: 'Part of your hand', cards: T('m4 m5 p7 p8 s3 s3 wN'), tap: true }], goal: only('wN'), ok: 'A lone wind connects to nothing. Lone winds and dragons usually go first, then lone 1s and 9s.', no: p => `The ${tileName(p[0])} already has a partner here. Look for the one that stands alone.` },
      { title: 'Good neighbours', text: 'A 4 and 5 can become a sequence with a 3 or with a 6. Not every pair of neighbours has two chances. Which of these does?',
        rows: [{ label: 'First', cards: T('m1 m2') }, { label: 'Second', cards: T('p4 p6') }, { label: 'Third', cards: T('s5 s6') }], options: ['The first: 1 and 2', 'The second: 4 and 6', 'The third: 5 and 6'], answer: 2, why: 'A 4 or a 7 finishes it. The 1 and 2 need exactly the 3, and the 4 and 6 need exactly the 5.' },
    ] },
    { title: 'Call a discard', steps: [
      { title: 'Pon', text: 'When someone discards a tile you hold two of, you may call “pon”: take it, lay the three face up as a set, then discard. Tap the discard you could call pon on.',
        task: true, pick: 1, rows: [{ label: 'Part of your hand', cards: T('m2 m3 m4 p7 p7 s5 s6 wE dW') }, { label: 'Discards', cards: T('m5 s7 wE p7'), tap: true }], goal: only('p7'), ok: 'You hold two 7s of Dots, so the third makes a set.', no: p => `You do not hold two of the ${tileName(p[0])}. Sequences cannot be made from discards in this game.` },
      { title: 'Kan', text: 'If you hold three of the tile, you may call “kan” and lay down all four. It still counts as one set, so what do you need before you discard?',
        rows: [{ label: 'Kan: four of a kind', cards: T('s6 s6 s6 s6') }], options: ['A replacement tile', 'Another set', 'Nothing'], answer: 0, why: 'The fourth tile is extra, so you draw one more to keep your hand the right size.' },
      { title: 'The price of calling', text: 'A hand with no calls is concealed, and that earns extra when you win. Calling gives it up. You never have to call. When is it most worth it?',
        rows: [{ label: 'You hold', cards: T('dG dG') }, { label: 'Someone discards', cards: T('dG') }], options: ['For a set that scores by itself, like dragons', 'Whenever you can', 'Only for 1s and 9s'], answer: 0, why: 'A set of dragons, or of your own wind, pays back what the call costs. At a shared table you have 20 seconds to decide.' },
      { title: 'Two people want it', text: 'You could call pon on a discard, and another player could win with it. Who gets the tile?',
        rows: [{ label: 'Someone discards', cards: T('p5') }, { label: 'You hold', cards: T('p5 p5') }, { label: 'The other player needs one more', cards: T('p4 p6') }], options: ['The player who can win', 'You: a set comes first', 'Whoever is quicker'], answer: 0, why: 'A win always beats a set.' },
    ] },
    { title: 'Win the round', steps: [
      { title: 'One tile away', text: 'This hand has four finished sets and one tile left over. Tap the tile that would win.',
        task: true, pick: 1, rows: [...DONE, { label: 'Left over', cards: T('p9') }, { label: 'Which tile wins?', cards: T('p7 p8 p9 m9'), tap: true }], goal: only('p9'), ok: 'The sets are done, so the 9 of Dots only needs its twin for the pair.', no: 'The four sets are finished. What does the one left over need?' },
      { title: 'Waiting on two tiles', text: 'The more tiles that finish your hand, the better. Three sets and the pair are done here. Tap both tiles that would finish the last set.',
        task: true, pick: 2, rows: [{ label: 'Set', cards: T('m2 m3 m4') }, { label: 'Set', cards: T('p5 p6 p7') }, { label: 'Set', cards: T('s3 s3 s3') }, { label: 'Pair', cards: T('wE wE') }, { label: 'Two in a row', cards: T('m6 m7') }, { label: 'Which two win?', cards: T('m4 m5 m8 m9 p8'), tap: true }],
        goal: p => ['m5', 'm8'].every(t => p.includes(t)), ok: 'The 5 goes below them, or the 8 above. In a game, the coach shows you what you are waiting on.', no: 'Look at the 6 and 7 of Characters. What comes just before, and just after?' },
      { title: 'Tsumo and ron', text: 'If you draw the winning tile yourself, that is “tsumo”. If someone discards it and you claim it, that is “ron”. Who pays you after a ron?',
        rows: [{ label: 'Your hand, one tile away', cards: WAITING }, { label: 'The winning tile', cards: T('m8') }], options: ['Only the player who discarded it', 'All three opponents', 'The dealer'], answer: 0, why: 'So take care what you discard late in a round. After a tsumo, all three pay.' },
    ] },
    { title: 'Seats and the deal', steps: [
      { title: 'Your wind', text: 'Each player has a wind, in playing order: East, South, West, North. The dealer is East. A set of your own wind scores extra, and the other winds do not. You are sitting South. Tap the wind you want three of.',
        task: true, pick: 1, rows: [{ cards: T('wE wS wW wN'), tap: true }], goal: only('wS'), ok: 'On the table, the tile beside each name shows that player’s wind.', no: p => `A set of the ${tileName(p[0])} still counts as a set, but only your own wind scores extra.` },
      { title: 'The deal moves on', text: 'After every round the deal passes to the next player, so everyone gets a turn as East. A game here is four rounds. What does East get?',
        rows: [{ label: 'East', cards: T('wE') }], options: ['14 tiles and the first discard', 'Double points', 'First choice of tiles'], answer: 0, why: 'East starts one tile ahead of everyone else.' },
      { title: 'Running out', text: 'The number in the middle of the table counts the tiles left to draw, and the tiles around it are everyone’s discards. If it reaches zero and nobody has won, what happens?',
        rows: [{ label: 'Your discards', cards: T('wW dR m9 p1 s9 wS m1 s7 p2') }, { label: 'Another player’s discards', cards: T('wN s1 dG m9 wW p8 m4 s2 dR') }], options: ['The round is a draw', 'The dealer wins', 'The discards are shuffled'], answer: 0, why: 'Nobody scores, and the next round begins. Discards are worth watching: they show which tiles are already gone.' },
    ] },
    { title: 'Score the hand', steps: [
      { title: 'Counting han', text: 'A winning hand is scored in “han”. You always get 1 for finishing. Add 1 if you drew the last tile yourself, and 1 if you never called. A hand with no 1s, 9s, winds or dragons is “all simples”, for 1 more. You drew the last tile here and never called. How many han?',
        rows: [{ cards: SIMPLE }], options: ['2', '3', '4'], answer: 2, why: 'One each for finishing, for drawing it yourself, for never calling and for all simples.' },
      { title: 'Keep it simple', text: 'Your hand is all simples so far. Tap the tile that would spoil it.',
        task: true, pick: 1, rows: [{ cards: T('m5 p2 s9 s8'), tap: true }], goal: only('s9'), ok: 'Simples are 2 to 8.', no: p => `The ${tileName(p[0])} is fine: simples are 2 to 8.` },
      { title: 'Sets and shapes that pay', text: 'A set of dragons or of your own wind is 1 han. All triplets are 2. One suit with winds and dragons is 2, and one suit alone is 5. Only winds and dragons is 8. The result screen lists what you earned. Which of these would add the most?',
        rows: [{ label: 'A set of dragons', cards: T('dW dW dW') }, { label: 'All triplets', cards: T('m3 m3 m3 p9 p9 p9') }, { label: 'One suit only', cards: T('s1 s2 s3 s5 s5 s5') }], options: ['A set of dragons', 'All triplets', 'One suit only'], answer: 2, why: 'It scores 5 han, but you have to discard every tile from the other two suits.' },
      { title: 'Han into points', text: 'After a ron, the discarder pays 1,000 points for each han. After a tsumo, each of the other three pays 400 for each han. You win by ron with 3 han. What happens?',
        rows: [{ label: 'Your hand: never called, all simples', cards: SIMPLE.slice(0, 13) }, { label: 'Someone discards', cards: SIMPLE.slice(13) }], options: ['The discarder pays you 3,000', 'Everyone pays you 1,000', 'The discarder pays you 1,200'], answer: 0, why: 'After a ron only the discarder pays: 1,000 for each of your 3 han. Everyone starts with 25,000 points.' },
    ] },
    { title: 'Your first game', steps: [
      { title: 'Your coach', text: 'When you are stuck, ask the coach for a hint. It says what to look for first, and marks the tile if you keep asking. It also tells you when a discard cost you. You can turn it down or off beside the table.',
        rows: [{ label: 'The coach would discard the marked tile', cards: T('m4 m5 p7 p8 s3 s3 wN'), told: ['wN'] }] },
    ] },
    { title: 'At a real table', later: true, steps: [
      { title: 'What we leave out', text: 'This game is the core of Japanese riichi mahjong, with some rules left out. A real table also has “chi”, taking a discard to finish a sequence, and “riichi”, a bet that you are one tile from winning. A complete hand there also needs a scoring pattern, called a yaku. Which of these would do?',
        rows: [{ label: 'Chi: you hold the 4 and 5, and take a 6', cards: T('s4 s5 s6') }, { label: 'Riichi: one tile from winning', cards: WAITING }], options: ['A set of dragons', 'Any four sets and a pair', 'Two pairs'], answer: 0, why: 'Dragons, all simples and riichi itself are the ones beginners use most. Here, any complete hand wins.' },
      { title: 'Two more surprises', text: 'Real tables also have “furiten”: if you have discarded a tile that would finish your hand, you cannot win on someone else’s discard. And “dora” are bonus tiles that add han. You threw away a 3 of Dots, and now wait on the 3 or 6. What can you still do?',
        rows: [{ label: 'You discarded', cards: T('p3') }, { label: 'You are holding', cards: T('p4 p5') }], options: ['Win by drawing the tile yourself', 'Win on any discard', 'Nothing'], answer: 0, why: 'Drawing it yourself always counts. None of this applies in the games here.' },
    ] },
  ];
})();

if (typeof document !== 'undefined') cardStage.start({
  key: 'ts-learn-mahjong', scene: 'harbour', lessons: LESSONS, sounds: ['draw', 'discard'], name: tileName,
  card: (t, { tap, more, off }) => tap ? `<button type="button" class="card ${more}" data-tap aria-label="${tileName(t)}" ${off ? 'disabled' : ''}>${tileSVG(t)}</button>` : `<span class="card ${more}" role="img" aria-label="${tileName(t)}">${tileSVG(t)}</span>`,
  ready: { title: 'You are ready to play', text: 'Play a round against three computer players, with the coach beside you. Go slowly: nothing hurries you when you play alone. Before you join a real riichi table, do the last lesson, about the rules we leave out.', links: [['Play a round', './']] },
});
