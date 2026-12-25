// lessons.js — backgammon from zero: the words, and the positions to try them on.
// Positions are written { point: count }, yours positive, theirs negative.
//   tap:  points that are right to tap       move: { goal(after, before), ok, no }

const LESSONS = (() => {
  const node = typeof module !== 'undefined';
  const R = node ? require('./rules.js') : { START_POSITION, checkersOff, pipCount };
  const C = node ? require('./coach.js').coach : coach;
  const P = o => { const p = Array(26).fill(0); for (const k in o) p[k] = o[k]; return p; };
  const HOME = { 24: -5, 23: -5, 22: -5 }; // their checkers, all home and out of the way

  return [
    { title: 'The board', steps: [
      { title: 'Two sides, one path', text: 'You have the 15 dark checkers and your opponent has the 15 light ones. The 24 triangles are called points, and this is how every game begins.' },
      { title: 'Which way you go', text: 'Your checkers travel from the 24-point down to the 1-point, along the top and back along the bottom. Theirs travel the same path the other way, so the two sides have to get past each other.',
        position: P({ 24: 1, 1: -1 }), arrows: [{ from: 24, to: 18 }, { from: 18, to: 13 }, { from: 13, to: 7 }, { from: 7, to: 2 }] },
      { title: 'Your home', text: 'The last six points on your path, 6 down to 1, are your home board. Tap any point in your home board.',
        task: true, tap: [1, 2, 3, 4, 5, 6], ok: 'That is home, bottom right. Every checker you own is trying to get there.', no: 'That one is on the way. Home is the last stretch, bottom right.' },
      { title: 'How you win', text: 'Bring all 15 checkers home, then take them off the board. What decides the game?',
        options: ['Taking all your checkers off first', 'Getting all your checkers home first', 'Capturing their checkers'], answer: 0,
        why: 'Getting home comes first, but the game goes on until one side has taken all 15 off. A checker that is hit always comes back.' },
    ] },
    { title: 'Moving', steps: [
      { title: 'Two dice, two moves', text: 'Each die moves one checker that many points. You rolled 3 and 1, so move one checker 3 and another 1. Drag a checker, or tap it and then tap where it goes. Any move will do.',
        task: true, dice: [3, 1], move: { goal: () => true, ok: 'That was a full turn. You play every die you can, in either order.' } },
      { title: 'One checker, both dice', text: 'The same checker can use both dice, one after the other. You rolled 6 and 5. Take one of the back checkers on your 24-point all the way to the 13-point.',
        task: true, dice: [6, 5], move: { goal: a => a[24] === 1 && a[13] === 6, ok: 'It went 11 points, stopping once on the way, and it is safe there with five of your other checkers.', no: 'That is a legal turn, but try it with one checker: 24 to 18, then 18 to 13.' } },
      { title: 'Doubles', text: 'When both dice match, you play the number four times. You rolled 2 and 2, so you have four moves of 2. Spend them however you like.',
        task: true, dice: [2, 2], move: { goal: () => true, ok: 'Four moves in one turn. Doubles are often the best rolls in the game.' } },
      { title: 'Blocked points', text: 'You cannot land on a point where two or more of their checkers stand. Your checker is on the 13-point and you rolled 5 and 3, so it could go to the 8-point or the 10-point. Tap the one that is open.',
        task: true, position: P({ 13: 1, 8: -2, 6: 2 }), dice: [5, 3], tap: [10], ok: 'The 10-point is empty. Two light checkers hold the 8-point, so it is closed to you.', no: 'Look for the one of those two without light checkers on it.' },
      { title: 'When nothing fits', text: 'Sometimes a die has no legal move. What happens then?',
        options: ['You lose that part of your turn', 'You roll again', 'You may move backwards'], answer: 0, why: 'Checkers never move backwards. If only one of the two dice can be played, you play that one. If either could be played but not both, it has to be the higher one.' },
    ] },
    { title: 'Hitting and safety', steps: [
      { title: 'A checker on its own', text: 'A lone checker can be hit. Their light checker on your 9-point has no partner, and you rolled 4 and 2. Land on it.',
        task: true, position: P({ 24: 2, 13: 5, 8: 3, 6: 5, 9: -1, 1: -1, 12: -5, 17: -3, 19: -5 }), dice: [4, 2],
        move: { goal: a => a[0] === -1, ok: 'You hit it. It waits on the bar, in the middle, and has to start again from the beginning.', no: 'The light checker is still there. It is 4 points from your 13-point.' } },
      { title: 'Coming back in', text: 'Now you have been hit. A checker on the bar must come in before anything else moves, and it enters on their side: a 3 brings it in on the 22-point, a 5 on the 20-point. You rolled 5 and 3.',
        task: true, position: P({ 25: 1, 24: 1, 13: 5, 8: 3, 6: 5, 20: -2, 1: -2, 12: -4, 17: -2, 19: -5 }), dice: [5, 3],
        move: { goal: a => a[25] === 0, ok: 'The 5 was blocked, so the 3 brought you in. If both had been blocked, you would have lost the turn.' } },
      { title: 'Safe in pairs', text: 'Two checkers together cannot be hit, and your opponent cannot land there. That is called making a point. You rolled 3 and 1: finish with two checkers on your 5-point.',
        task: true, dice: [3, 1], move: { goal: a => a[5] === 2, ok: 'One from the 8-point and one from the 6-point. This is one of the best openings there is.', no: 'Bring one checker 3 points and another 1 point, so that they meet on the 5-point.' } },
      { title: 'Get to safety', text: 'Your checker on the 13-point is alone, with light checkers right behind it. You rolled 5 and 1. Leave nothing they can hit.',
        task: true, position: P({ 13: 1, 8: 3, 6: 5, 5: 3, 4: 3, 12: -4, 1: -2, 17: -4, 19: -5 }), dice: [5, 1],
        move: { goal: a => C.shots(a) === 0, ok: 'Nothing is left alone, so no roll can hurt you.', no: 'Something is still alone where they can reach it. Look for a 5 that takes your lone checker to another of yours, then a 1 that leaves nothing alone.' } },
    ] },
    { title: 'Taking them off', steps: [
      { title: 'Everyone home first', text: 'Once all your checkers are in your home board, you can take them off. A 6 takes one off the 6-point, a 3 takes one off the 3-point. You rolled 6 and 3. Take two off by moving them to the tray on the right.',
        task: true, tray: true, position: P({ 6: 3, 5: 3, 4: 3, 3: 2, 2: 2, 1: 2, ...HOME }), dice: [6, 3],
        move: { goal: (a, b) => R.checkersOff(a) - R.checkersOff(b) === 2, ok: 'Two off, thirteen to go.', no: 'You moved within your home board, which is allowed, but both of these can come off.' } },
      { title: 'You do not need an exact roll', text: 'If a die is bigger than your farthest checker needs, it takes that checker off anyway. Your farthest is on the 4-point, and you rolled 6 and 5.',
        task: true, tray: true, position: P({ 4: 1, 3: 2, 2: 2, 1: 1, ...HOME }), dice: [6, 5],
        move: { goal: (a, b) => R.checkersOff(a) - R.checkersOff(b) === 2, ok: 'The first die took off the one on the 4-point, and the other took the next one back.' } },
      { title: 'But the back ones come first', text: 'You have checkers on the 6-point and the 3-point, none on the 4-point, and one of your dice is a 4. What can that 4 do?',
        tray: true, position: P({ 6: 2, 3: 3, ...HOME }), dice: [4, 1],
        options: ['Move a checker from the 6-point to the 2-point', 'Take one off the 3-point', 'Nothing at all'], answer: 0, why: 'A big die only takes off the farthest checker. While someone is on the 6-point, the 4 has to be played as a normal move.' },
      { title: 'Winning double', text: 'If you finish before your opponent has taken a single checker off, the win counts double. That is called a gammon. Why would a player who is far behind care?',
        tray: true, position: P({ 8: 1, 6: 5, 5: 4, 4: 3, 3: 2, 24: -2, 23: -1 }), options: ['One checker off saves them from losing double', 'It gives them an extra turn', 'It ends the game early'], answer: 0, why: 'When a game is lost, racing home to take just one off is worth it.' },
    ] },
    { title: 'Playing well', steps: [
      { title: 'It is a race', text: 'Add up every step your checkers still have to travel and you know who is ahead. In a game, the two markers under the board show it. Here you have 80 steps left and your opponent has 110. Who is winning the race?',
        position: P({ 8: 2, 7: 1, 6: 4, 5: 4, 4: 2, 3: 1, 2: 1, 12: -1, 15: -2, 17: -4, 18: -2, 19: -4, 20: -1, 23: -1 }), options: ['You are, by 30', 'They are, by 30', 'It is level'], answer: 0, why: 'Fewer steps left is better. When you are ahead, get past them and run. When you are behind, stay in their way and hope to hit.' },
      { title: 'Distance is danger', text: 'A light checker waits on the 1-point. You have one lone checker 6 points in front of it and another 12 in front. Which is more likely to be hit?',
        position: P({ 1: -1, 7: 1, 13: 1 }), options: ['The one 6 away', 'The one 12 away', 'Both the same'], answer: 0,
        why: 'About half of all rolls hit from 6 away, 17 of 36. Only 3 of 36 hit from 12 away. If you must leave one alone, leave it far away or behind them.' },
      { title: 'Build a wall', text: 'Points in a row make a wall that is hard to pass. You hold the 4, 5, 6 and 8, and two light checkers are stuck behind. You rolled 6 and 1. Fill the gap on the 7-point.',
        task: true, position: P({ 24: 2, 13: 2, 8: 3, 6: 4, 5: 2, 4: 2, 1: -2, 12: -5, 17: -3, 19: -5 }), dice: [6, 1],
        move: { goal: a => a[7] === 2 && a[8] === 2, ok: 'Five in a row. The only way out from the 1-point is to reach the edge and then roll a 6.', no: 'Bring one checker 6 points and another 1 point, so that they meet on the 7-point and the 8-point stays held.' } },
      { title: 'The perfect wall', text: 'What if you hold six points in a row?',
        position: P({ 8: 2, 7: 2, 6: 2, 5: 2, 4: 2, 3: 2, 13: 3, 1: -2 }), options: ['Nothing can get past until you break it', 'They need a double to pass', 'It is no different from five'], answer: 0, why: 'The highest number on a die is 6, so nothing can step over six closed points.' },
    ] },
    { title: 'Your first game', steps: [
      { title: 'Throwing the dice', text: 'On your turn, pick up the dice and throw them across the board, or press the button. How you throw changes how they roll, never what they show.', dice: [6, 4] },
      { title: 'Your coach', text: 'Try to find a move yourself first. If you are stuck, ask the coach to show you a good one and say why. After each turn it tells you how your move compared.' },
      { title: 'Looking back', text: 'When a game ends you can review it. You will see how your chances rose and fell, how much was luck, and you get another try at the moves that cost you most. What helps you improve fastest?',
        options: ['Finding the better move yourself', 'Winning more often', 'Memorising every opening'], answer: 0, why: 'Luck decides many single games, but over time better moves win more of them.' },
    ] },
    { title: 'Doubling', steps: [
      { title: 'What the game is worth', text: 'You can also play for points. The cube on the right, called the doubling cube, shows what the game is worth, 1 point to begin with. You can leave this out until you know the game well.',
        cube: { stake: 1, side: 0 } },
      { title: 'Offering to double', text: 'Before you roll, you can offer to double. Your opponent either plays on for 2 points, or gives up and loses 1 point now. Suppose they take it. Who can offer the next double?',
        position: P({ 6: 5, 5: 4, 4: 4, 7: 2, 19: -4, 20: -4, 21: -3, 17: -2, 16: -2 }), cube: { stake: 1, side: -1, offered: true },
        options: ['Only they can', 'Only you can', 'Either of you'], answer: 0, why: 'Whoever takes a double keeps the cube on their side. They can offer the next one, from 2 points to 4, and you cannot.' },
      { title: 'When to take it', text: 'Now your opponent doubles. Nobody can be hit any more, and you are 6 steps behind. From here you would win about 3 games in 10. What do you do?',
        position: P({ 6: 4, 5: 4, 4: 3, 8: 2, 9: 2, 19: -5, 20: -4, 21: -3, 18: -2, 17: -1 }), cube: { stake: 1, side: 1, offered: true },
        options: ['Take it', 'Give up'], answer: 0, why: 'Think of ten games like this. Give them all up and you lose 10 points. Take them, and you win 2 points three times and lose 2 points seven times, so you lose only 8. As a guide, take it if you would win at least one game in four.' },
      { title: 'When to give up', text: 'This time you are 29 steps behind, and still nobody can be hit. Your opponent doubles. What do you do?',
        position: P({ 13: 1, 9: 2, 8: 3, 6: 5, 5: 4, 19: -5, 20: -4, 21: -4, 22: -1, 18: -1 }), cube: { stake: 1, side: 1, offered: true },
        options: ['Take it', 'Give up'], answer: 1, why: 'You would win fewer than one game in ten from here. Losing 1 point now is better than losing 2 points nearly every time.' },
      { title: 'When to double', text: 'It is your turn, before you roll. You have 80 steps left and they have 90, and nobody can be hit. You would win about three games in four. Should you double?',
        position: P({ 6: 5, 5: 4, 4: 4, 7: 2, 19: -4, 20: -4, 21: -3, 17: -2, 16: -2 }), cube: { stake: 1, side: 0 },
        options: ['Yes, now', 'No, wait until you are sure to win'], answer: 0, why: 'You are well ahead, so play for more. If you wait until you are sure, they will give up when you double, and you win only 1 point.' },
      { title: 'Playing a match', text: 'Players often play a match: game after game until someone has 3, 5 or 7 points. The cube is multiplied by the kind of win, so a gammon with the cube on 2 is worth 4. You are playing to 5 and have 2 points. The cube is on 2. What do you need from this game to win the match?',
        cube: { stake: 2, side: 0 },
        options: ['A gammon', 'Any win', 'It cannot be won in this game'], answer: 0, why: 'A plain win gives you 2 points, which makes 4. A gammon gives you 4, which is more than enough. The score changes what is worth risking, for you and for them.' },
      { title: 'One game without doubling', text: 'When someone needs just one more point, the next game is played without the cube. This is called the Crawford rule. After that game, doubling is allowed again. You are behind, they need one point, and the cube is back. When do you double?',
        cube: { stake: 1, side: 0 },
        options: ['At the first chance', 'Only when I am well ahead', 'Not at all'], answer: 0, why: 'If you lose this game you lose the match, whatever the cube says. So doubling risks nothing, and you win twice as much if the game turns your way.' },
      { title: 'Trying it', text: 'To play with doubling, choose New game and tick “Doubling cube”. For a match, choose how many points to play to under “Length”. You can do the same when you play a friend. Against the computer, the coach can tell you when to double and when to take, and the review looks back at what you chose.',
        cube: { stake: 1, side: 0 } },
    ] },
  ];
})();

if (typeof module !== 'undefined') module.exports = { LESSONS };
