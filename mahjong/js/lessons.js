// lessons.js — mahjong from zero, a few tiles at a time

const LESSONS = (() => {
  const T = t => t.split(' ');
  const suited = t => 'mps'.includes(t[0]);
  const triplet = p => p.every(t => t === p[0]);
  const run = p => p.every(t => suited(t) && t[0] === p[0][0]) && p.map(t => Number(t[1])).sort().every((n, i, l) => !i || n === l[i - 1] + 1);
  const only = tile => p => p[0] === tile;
  const DONE = [{ label: 'Set', cards: T('m1 m2 m3') }, { label: 'Set', cards: T('p4 p5 p6') }, { label: 'Set', cards: T('s7 s8 s9') }, { label: 'Set', cards: T('dR dR dR') }];
  const WAITING = T('m2 m3 m4 p5 p6 p7 s3 s3 s3 wE wE m6 m7'); // the 5 or the 8 of Characters wins
  const FURITEN = T('m2 m3 m4 s6 s7 s8 dR dR dR wE wE p4 p5'); // waits for the 3 or the 6 of Dots
  const SIMPLE = T('m2 m3 m4 p3 p4 p5 p6 p7 p8 s4 s5 s6 s8 s8');

  return [
    { title: 'Meet the tiles', steps: [
      { title: 'The mahjong you will learn', text: 'Mahjong is played in many ways. This is a simplified form of Japanese riichi mahjong, for your first games. You collect four sets and a pair, like these. The full game has more rules, and the lessons on full riichi cover them when you are ready.',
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
    // full riichi, for when the simple game is familiar. mahjong/test/riichi-lessons.test.js checks each against the rules
    { title: 'Chi, and what calling costs', later: true, steps: [
      { title: 'What full riichi adds', text: 'Full riichi is the game played at Japanese tables. You still collect four sets and a pair, and a turn works the same way. Three things are new: you can take a discard to finish a sequence, a finished hand needs a scoring pattern, and you can bet that you are about to win.',
        rows: [{ label: 'Still four sets and a pair', cards: T('m2 m3 m4 p6 p7 p8 s3 s3 s3 dR dR dR wE wE') }] },
      { title: 'Chi', text: 'When the player on your left discards a tile that finishes a sequence, you may call “chi”. You take it, lay the three face up, then discard. Tap the discard you could call chi on.',
        task: true, pick: 1, rows: [{ label: 'Part of your hand', cards: T('m4 m5 p7 p7 s2 wE') }, { label: 'Discards from the player on your left', cards: T('wE p7 m6 s9'), tap: true }], goal: only('m6'), ok: 'It joins your 4 and 5 of Characters.', no: p => p[0] === 'p7' ? 'You hold two of these, so that would be a pon. Look for three in a row.' : `The ${tileName(p[0])} does not finish a sequence here.` },
      { title: 'Only from your left', text: 'You hold the 4 and 5 of Characters. The player across from you discards the 6. Can you take it?',
        rows: [{ label: 'You hold', cards: T('m4 m5') }, { label: 'The player across from you discards', cards: T('m6') }], options: ['No', 'Yes, with chi', 'Yes, if nobody else wants it'], answer: 0, why: 'Chi only works on the player to your left. Pon, kan and a win can come from anyone, and they go before a chi.' },
      { title: 'What a call costs', text: 'A hand with no calls is “closed”. Some patterns only count in a closed hand, and only a closed hand can declare riichi. You call chi here. What have you given up?',
        rows: [{ label: 'Called', cards: T('s3 s4 s5') }, { label: 'The rest of your hand', cards: T('m2 m3 m7 m8 p4 p5 p9 p9 wN dG') }], options: ['The chance to declare riichi', 'Your next turn', '1,000 points'], answer: 0, why: 'You now need some other pattern to win. A kan made from four tiles you drew yourself keeps the hand closed.' },
    ] },
    { title: 'You need a pattern', later: true, steps: [
      { title: 'Finished, but it can’t win', text: 'A finished hand wins only if it has at least one scoring pattern, called a “yaku”. This hand has four sets and a pair, and one set was called. It has no pattern. The North Wind is not your wind. What happens when someone discards your last tile?',
        rows: [{ label: 'Called', cards: T('m1 m2 m3') }, { label: 'Your hand', cards: T('p4 p5 p6 s7 s8 s9 p9 p9 p9 wN') }, { label: 'Someone discards', cards: T('wN') }], options: ['You can’t win on it', 'You win', 'You win half the points'], answer: 0, why: 'So have a pattern in mind before you call. The table tells you when a finished hand has none.' },
      { title: 'All simples', text: '“All simples” (tanyao) is a hand with no 1s, 9s, winds or dragons. It counts even when you have called. The 1 and the 4 of Dots would both finish this hand. Tap the one that lets you win.',
        task: true, pick: 1, rows: [{ label: 'Called', cards: T('m3 m4 m5') }, { label: 'Your hand', cards: T('m6 m7 m8 s4 s4 s4 s8 s8 p2 p3') }, { label: 'Which one wins?', cards: T('p1 p4'), tap: true }], goal: only('p4'), ok: 'Every tile is then from 2 to 8.', no: 'With a 1 in it, the hand is no longer all simples, and it has no other pattern.' },
      { title: 'Dragons and winds that count', text: 'Three of a dragon are a pattern, called or not. So are three of your own wind, or of the round’s wind. The middle of the table says East 1, so this is an East round. You are sitting South. Tap the tile that would not give you a pattern.',
        task: true, pick: 1, rows: [{ label: 'Three of which one would not count?', cards: T('dG wE wS wW'), tap: true }], goal: only('wW'), ok: 'It is neither your wind nor the round’s. Three of it still make a set.', no: p => ({ dG: 'Any dragon counts, for everybody.', wE: 'East is the round’s wind, so it counts for everybody.', wS: 'South is your own wind.' })[p[0]] },
      { title: 'Draw the last tile yourself', text: 'These are the tiles from the first step, but nothing was called. If you finish a closed hand with a tile you draw, that is a pattern too (menzen tsumo). How can this hand win?',
        rows: [{ label: 'Your hand, all closed', cards: T('m1 m2 m3 p4 p5 p6 s7 s8 s9 p9 p9 p9 wN') }], options: ['By drawing the North Wind', 'On any North Wind', 'It can’t'], answer: 0, why: 'If you declare riichi first, you can also win on a discard. That is the next lesson.' },
      { title: 'Which pattern is left?', text: 'You have called pon on the 8 of Dots. Which pattern can this hand still reach most easily?',
        rows: [{ label: 'Called', cards: T('p8 p8 p8') }, { label: 'Your hand', cards: T('m2 m3 m4 p3 p4 p5 m7 m7 s5 s6') }], options: ['All simples', 'Riichi', 'A set of dragons'], answer: 0, why: 'Everything is from 2 to 8 already. Riichi needs a closed hand, and there is no dragon here. There are more patterns, and the last lesson shows you where to find them.' },
    ] },
    { title: 'Riichi, and the bet', later: true, steps: [
      { title: 'Declare riichi', text: 'When your closed hand is one tile from winning, you may declare riichi. You bet 1,000 points and lay your discard sideways, so everyone knows. Riichi is a pattern, so the hand can now win. Tap the tile to discard, so that one more finishes the hand.',
        task: true, pick: 1, rows: [{ label: 'Your 14 tiles', cards: T('m2 m3 m4 p4 p5 p6 p8 p9 s2 s3 s4 dR dR wN'), tap: true }], goal: only('wN'), ok: 'Three sets and a pair are done. The 7 of Dots finishes the 8 and 9.', no: p => `Without the ${tileName(p[0])} you are further away. Look for the tile that belongs to nothing.` },
      { title: 'Which hand can do it?', text: 'Only one of these hands can declare riichi. Which one?',
        rows: [{ label: 'First', cards: T('m3 m4 m5 p2 p2 s6 s7 s8 p6 p7 s2 s3 s4') }, { label: 'Second, with a call', cards: T('dG dG dG m3 m4 m5 p2 p2 s6 s7 s8 p6 p7') }, { label: 'Third', cards: T('m3 m4 m5 p2 p2 s6 s7 s8 p6 p7 s2 s4 wW') }], options: ['The first', 'The second', 'The third'], answer: 0, why: 'It is closed, and the 5 or the 8 of Dots finishes it. The second has a call, though its Green Dragons are a pattern already. The third is still two tiles away.' },
      { title: 'No more changes', text: 'After riichi your hand is fixed. Every tile you draw is discarded, unless it wins or makes a kan that leaves your sets as they are. You have declared riichi with this hand, and you draw the 5 of Characters. What happens to it?',
        rows: [{ label: 'Your hand, in riichi', cards: T('m2 m3 m4 p4 p5 p6 p8 p9 s2 s3 s4 dR dR') }, { label: 'You draw', cards: T('m5') }], options: ['It is discarded', 'You may swap it for another tile', 'You lose your bet'], answer: 0, why: 'You also can’t avoid a risky discard any more. That is the price of riichi.' },
      { title: 'What the bet brings', text: 'If you win, you get your 1,000 points back, with any other bets on the table. Riichi adds 1 han, and 1 more if you win before your next discard. Another player wins the round. Who gets your 1,000 points?',
        rows: [{ label: 'Your hand, in riichi', cards: T('m2 m3 m4 p4 p5 p6 p8 p9 s2 s3 s4 dR dR') }], options: ['The player who won', 'You get them back', 'Everyone shares them'], answer: 0, why: 'If nobody wins the round, the bet stays on the table for the next winner.' },
    ] },
    { title: 'Dora and red fives', later: true, steps: [
      { title: 'Bonus tiles', text: 'In every round one tile is the “dora”. Each one in a winning hand adds 1 han. The middle of the table shows it, and yours have a gold corner. The dora here is the 3 of Dots. How many han does it add to this hand?',
        rows: [{ label: 'The dora', cards: T('p3') }, { label: 'Your winning hand', cards: T('m2 m3 m4 p3 p4 p5 s6 s7 s8 dG dG dG p3 p3') }], options: ['1', '2', '3'], answer: 2, why: 'One for each 3 of Dots: two in the pair and one in the sequence.' },
      { title: 'Dora is not a pattern', text: 'Dora add han to a hand that can already win. This hand has three dora and one called set. Can it win on the North Wind?',
        rows: [{ label: 'The dora', cards: T('p9') }, { label: 'Called', cards: T('m1 m2 m3') }, { label: 'Your hand', cards: T('p4 p5 p6 s7 s8 s9 p9 p9 p9 wN') }], options: ['No, it has no pattern', 'Yes, with 3 han', 'Yes, with 1 han'], answer: 0, why: 'You need a pattern first. Then the dora make it worth more.' },
      { title: 'Red fives', text: 'One five in each suit is red. It works like any other five, and adds 1 han. You can play without them: that is a choice when you start a new game. Tap the red five.',
        task: true, pick: 1, rows: [{ cards: T('m5 p5 s0 s5'), tap: true }], goal: only('s0'), ok: 'The whole tile is drawn in red, and so is its number.', no: p => `That is an ordinary ${tileName(p[0])}. Look for one drawn all in red.` },
      { title: 'More dora', text: 'Each kan adds one more dora. A player who wins after riichi also gets the hidden dora, which nobody sees until then. You make a kan, and a new dora appears. Who does it help?',
        rows: [{ label: 'Your kan', cards: T('s6 s6 s6 s6') }, { label: 'The dora now', cards: T('p3 wW') }], options: ['Anyone who has it', 'Only you', 'Only players in riichi'], answer: 0, why: 'So a kan can help the others too, and most of all a player who is in riichi.' },
      { title: 'At a table with real tiles', text: 'With real tiles, the dora is found from a tile turned over in the wall: it is the next one up. After 9 comes 1. Winds go East, South, West, North, and dragons go White, Green, Red. The tile turned over is the 4 of Bamboo. Tap the dora.',
        task: true, pick: 1, rows: [{ label: 'Turned over', cards: T('s4') }, { label: 'Which is the dora?', cards: T('s3 s4 s5 m5'), tap: true }], goal: only('s5'), ok: 'Here on the site we show you the dora itself, so you don’t have to work it out.', no: 'Look for the next number up, in the same suit.' },
    ] },
    { title: 'Furiten', later: true, steps: [
      { title: 'Your own discards count against you', text: 'If you have discarded any tile that would finish your hand, you can’t win on a discard. This is called “furiten”. This hand waits for the 3 or the 6 of Dots. Tap the discard that causes the trouble.',
        task: true, pick: 1, rows: [{ label: 'Your hand', cards: FURITEN }, { label: 'Your discards', cards: T('s9 m1 p3 wW'), tap: true }], goal: only('p3'), ok: 'You threw it before you knew you would need it. The table tells you when you are furiten.', no: p => `The ${tileName(p[0])} would not finish your hand.` },
      { title: 'What about the other tile?', text: 'You threw a 3 of Dots, but never a 6. Someone discards the 6 of Dots. Can you win on it?',
        rows: [{ label: 'Your hand', cards: FURITEN }, { label: 'You discarded', cards: T('p3') }, { label: 'Someone discards', cards: T('p6') }], options: ['No', 'Yes', 'Only after riichi'], answer: 0, why: 'One of your winning tiles among your discards blocks all of them. You can still win by drawing a 3 or a 6 yourself.' },
      { title: 'Change what you wait for', text: 'You are still furiten because of that 3. Now you draw the 7 of Dots. Your other sets and your pair are finished. Tap the tile to discard, so that you can win on a discard again.',
        task: true, pick: 1, rows: [{ label: 'You discarded', cards: T('p3') }, { label: 'Your loose tiles', cards: T('p4 p5 p7'), tap: true }], goal: only('p4'), ok: 'The 5 and 7 wait only for the 6, and you never threw one.', no: p => p[0] === 'p7' ? 'Then the 4 and 5 still wait for the 3 you threw.' : 'The 4 and 7 are too far apart to make a set.' },
      { title: 'Letting a win go', text: 'If you pass on a tile that would finish your hand, you can’t win on a discard until you have drawn again. After riichi it lasts for the rest of the round. You are in riichi and let a winning tile go. What can you still do?',
        rows: [{ label: 'Your hand, in riichi', cards: FURITEN }, { label: 'You let this go', cards: T('p6') }], options: ['Win by drawing the tile yourself', 'Win on the next discard', 'Nothing'], answer: 0, why: 'After riichi, take the first win you get.' },
    ] },
    { title: 'Playing safe', later: true, steps: [
      { title: 'A tile they can’t win on', text: 'If you discard the tile someone needs, you pay for the whole hand yourself. Furiten helps you here: nobody can win on a tile they have discarded. Mei has declared riichi. Tap the tile that is safe against them.',
        task: true, pick: 1, rows: [{ label: 'Mei’s discards', cards: T('wN m9 s1 p4 dW') }, { label: 'Part of your hand', cards: T('m5 p4 s6 dG'), tap: true }], goal: only('p4'), ok: 'Mei threw a 4 of Dots, so they can’t win on yours.', no: p => `Mei has not discarded the ${tileName(p[0])}, so they could be waiting for it.` },
      { title: 'After the riichi', text: 'Mei is in riichi. Then Kenji discards the 7 of Bamboo, and Mei doesn’t win on it. Is the 7 of Bamboo safe against Mei now?',
        rows: [{ label: 'Mei’s discards', cards: T('wN m9 s1 p4 dW') }, { label: 'Kenji discards', cards: T('s7') }], options: ['Yes, for the rest of the round', 'Yes, but only for one turn', 'No'], answer: 0, why: 'Mei’s hand can’t change after riichi. Either they don’t need it, or they let it go and are furiten.' },
      { title: 'When nothing is certain', text: 'You have no tile that Mei discarded. Most hands wait with two tiles in a row, such as 2 and 3, which need a 1 or a 4. Mei has discarded the 4 of Dots. Tap the tile that is least risky.',
        task: true, pick: 1, rows: [{ label: 'Mei’s discards', cards: T('wN m9 s1 p4 dW') }, { label: 'Part of your hand', cards: T('m5 p1 p6 s5'), tap: true }], goal: only('p1'), ok: 'If Mei held the 2 and 3, they would be furiten because of the 4. The 1 is still not certain: they could need it for a pair or a triplet.', no: p => `Two tiles in a row could still be waiting for the ${tileName(p[0])}. Look at what the 4 of Dots tells you.` },
      { title: 'Go on, or give up the round?', text: 'Mei declares riichi. You need four more tiles, and your hand is worth little. What is usually best?',
        rows: [{ label: 'Your hand', cards: T('m2 m3 m7 m9 p1 p2 p6 p8 s4 s5 s8 wW wW') }], options: ['Discard safe tiles, and let the round go', 'Go on, and throw what you don’t need', 'Call every tile you can'], answer: 0, why: 'Mei is much closer than you are. When you are one tile away yourself, or your hand is worth a lot, going on can be right. The coach helps with this if you ask.' },
    ] },
    { title: 'What a hand pays', later: true, steps: [
      { title: 'Add up the han', text: 'Add the han of your patterns, then 1 for each dora. You declared riichi and won on a discard with this hand. It is all simples, and the dora is the 6 of Dots. How many han?',
        rows: [{ label: 'The dora', cards: T('p6') }, { label: 'Your winning hand', cards: T('m2 m3 m4 p5 p6 p7 s3 s3 s3 s6 s6 p3 p4 p2') }], options: ['2', '3', '4'], answer: 1, why: 'Riichi, all simples and one dora.' },
      { title: 'From han to points', text: 'When you win on a discard, 1 han pays about 1,000 points, 2 about 2,000, 3 about 4,000 and 4 about 8,000. There it slows down: 5 han is 8,000 too, 6 is 12,000 and 8 is 16,000. The dealer wins half as much again. What does the dealer win with 5 han?',
        rows: [{ label: 'The dealer', cards: T('wE') }], options: ['8,000', '12,000', '16,000'], answer: 1, why: 'That is 8,000 and half of it again. The exact amount below 5 han also depends on “fu”, a finer count that the table does for you.' },
      { title: 'When you draw it yourself', text: 'After a tsumo, the other three share the payment. The dealer pays about half of it, and the other two about a quarter each. You win 8,000 by drawing the last tile, and you are not the dealer. What does the dealer pay?',
        rows: [{ label: 'You draw', cards: T('p6') }], options: ['2,000', '4,000', '8,000'], answer: 1, why: 'The other two pay 2,000 each. So the dealer wins more, but also loses more.' },
      { title: 'The dealer stays', text: 'A dealer who wins deals again. The deal also stays if nobody wins and the dealer is one tile away. So a game of four rounds is often longer. Who deals after the dealer wins?',
        rows: [{ label: 'The dealer', cards: T('wE') }], options: ['The same player', 'The player on their right', 'The player who lost the most'], answer: 0, why: 'Each repeat also adds 300 points to the next win.' },
      { title: 'When the tiles run out', text: 'If nobody wins, the players who are one tile away are paid by those who are not: 3,000 points in all. You are the only one who is one tile away. What do you get?',
        rows: [{ label: 'Your hand', cards: FURITEN }], options: ['1,000 from each of the others', '3,000 from each of the others', 'Nothing'], answer: 0, why: 'So near the end of a round, it can be worth getting one tile away, even with a hand that has no pattern.' },
      { title: 'The scoring list', text: 'You don’t have to learn the other patterns first. The scoring list shows them all with an example, the easiest at the top. You can open it beside the table whenever you play full riichi.', list: true,
        rows: [{ label: 'One of them: seven pairs', cards: T('m2 m2 m9 m9 p5 p5 p6 p6 s1 s1 s8 s8 dG dG') }] },
    ] },
  ];
})();

if (typeof document !== 'undefined') cardStage.start({
  key: 'ts-learn-mahjong', scene: 'harbour', lessons: LESSONS, sounds: ['draw', 'discard'], name: tileName,
  card: (t, { tap, more, off }) => tap ? `<button type="button" class="card ${more}" data-tap aria-label="${tileName(t)}" ${off ? 'disabled' : ''}>${tileSVG(t)}</button>` : `<span class="card ${more}" role="img" aria-label="${tileName(t)}">${tileSVG(t)}</span>`,
  ready: { title: 'You are ready to play', text: 'Play a round against three computer players, with the coach beside you. Go slowly: nothing hurries you when you play alone. When the game feels familiar, come back for the lessons on full riichi.', links: [['Play a round', './']] },
  further: { heading: 'Full riichi, when you have played a few games', count: 'Full riichi, lesson', ready: { title: 'You are ready for full riichi', text: 'Play it against three computer players, with the coach beside you. If you are not sure of a pattern, open the scoring list.', links: [['Play full riichi', './?rules=full']] } },
  above: s => s.list ? '<button type="button" class="lk-btn sl-open">Open the scoring list</button>' : '',
});
