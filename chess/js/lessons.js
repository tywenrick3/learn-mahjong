// lessons.js — chess from zero. You always have the white pieces.
//
// fen     the position (kings are left out where they would be in the way)
// mark    squares the coach points at
// A task is one of:
//   play    the right moves, or 'any', 'mate' (any checkmate), 'safe' (no checkmate can follow)
//           or 'unharmed' (nothing of yours can be won). reply says what Black answers to a wrong one,
//           no what is wrong with it, and nos what is wrong with one in particular
//   all     tap every one of these squares
//   tap     tap this square
// ok and no are what is said after.

const LESSONS = [
  { title: 'The board', steps: [
    { title: 'Two sides', text: 'You have the white pieces and your opponent has the black ones. You take turns moving one piece, and White goes first. A piece that lands on an enemy piece takes it off the board. You win by trapping the enemy king.',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR' },
    { title: 'Every square has a name', text: 'The letter is the column, along the bottom. The number is the row, up the side. Tap e4.',
      fen: '8/8/8/8/8/8/8/8', task: true, tap: 'e4', ok: 'Column e, row 4. The coach uses these names.', no: 'Find the letter e along the bottom, then go up to row 4.' },
    { title: 'Pawns go forward', text: 'A pawn moves one square straight ahead. On its first move it may go two. Move the pawn in front of your king, on e2. Tap it and then a dot, or drag it.',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', task: true, play: 'e2e4 e2e3', ok: 'That also opens a way out for the bishop and the queen behind it.', no: 'That works too, but try the pawn on e2, in front of the king.' },
  ] },
  { title: 'Rook, bishop and queen', steps: [
    { title: 'The rook goes straight', text: 'A rook moves as far as it likes along a row or a column. One of these pawns is within its reach. Take it.',
      fen: '8/3p4/6p1/8/3R4/8/8/8', task: true, play: 'd4d7', ok: 'It went straight up the column.', no: 'Look along the rook’s own row and column.' },
    { title: 'The bishop goes diagonally', text: 'A bishop moves as far as it likes on a diagonal, so it stays on one colour for the whole game. Take the pawn it can reach.',
      fen: '8/6p1/3p4/8/3B4/8/8/8', task: true, play: 'd4g7', ok: 'It followed the diagonal to g7.', no: 'Follow the diagonals out from the bishop.' },
    { title: 'The queen does both', text: 'The queen moves like a rook or a bishop, so she is the strongest piece. Which pawn can she take?',
      fen: '8/1p3p2/8/4p3/2Q5/8/8/8', task: true, play: 'c4f7', ok: 'This time she moved like a bishop.', no: 'Check her row, her column and both diagonals.' },
    { title: 'Nothing jumps over', text: 'These three pieces cannot pass through others. Can this rook move up the board?',
      fen: '8/8/8/8/8/8/P7/R7', options: ['Yes, over the pawn', 'No, its own pawn is in the way'], answer: 1, why: 'It can only move along the bottom row until the pawn is gone.' },
  ] },
  { title: 'Knight, king and pawn', steps: [
    { title: 'The knight jumps', text: 'A knight goes two squares in a line and then one to the side, and it may jump over anything. Take a black pawn with it.',
      fen: '8/8/3ppp2/2P1P3/2PNP3/8/8/8', task: true, play: 'd4e6', ok: 'Two up and one across. The pawns around it did not matter.', no: 'Use the knight. Count two squares up, then one to the side.' },
    { title: 'A knight in the corner', text: 'Tap every square this knight can move to.',
      fen: '8/8/8/8/8/8/8/N7', task: true, all: 'b3 c2', ok: 'It has only two here. In the middle of the board it can have eight.', no: 'A knight goes two squares one way and one square the other.' },
    { title: 'The king takes one step', text: 'A king moves one square in any direction, but never to a square where it could be taken. The black rook watches the d column. Tap every square your king may go to.',
      fen: '3r4/8/8/8/8/8/8/4K3', task: true, all: 'e2 f1 f2', ok: 'Those three are out of the rook’s reach.', no: 'A king moves only one square, in any direction.', nos: { d1: 'The rook could take the king there.', d2: 'The rook could take the king there.' } },
    { title: 'Pawns take sideways', text: 'A pawn moves straight ahead but takes diagonally, one square. This pawn is blocked. What can it take?',
      fen: '8/8/8/3pp3/3P4/8/8/8', task: true, play: 'd4e5', ok: 'The pawn on d5 was directly in front, so it could not be taken.', no: 'Look one square ahead and to the side.' },
  ] },
  { title: 'What pieces are worth', steps: [
    { title: 'Points', text: 'Players count a pawn as 1, a knight or a bishop as 3, a rook as 5 and the queen as 9. The points do not decide the game, but they help you judge whether a swap is good.',
      fen: '8/8/8/8/8/1PNBRQ2/8/8' },
    { title: 'Take the better one', text: 'Your knight can take the pawn or the rook. Choose.',
      fen: '8/8/3p1r2/8/4N3/8/8/8', task: true, play: 'e4f6', ok: 'The rook is worth 5 and the pawn 1.', no: 'You can take something worth more.' },
    { title: 'Look for guards', text: 'If another enemy piece can take back, the one you want is protected. One of these black pieces is protected and the other is not. Take the free one.',
      fen: '8/8/2p5/3p4/8/8/8/3R3n', task: true, play: 'd1h1', reply: { d1d5: 'c6d5' }, ok: 'Nothing could take back, so the knight was free.', no: 'Take one of the black pieces. Which one does nothing protect?', nos: { d1d5: 'The pawn takes your rook. You gave 5 points for 1.' } },
    { title: 'A good swap?', text: 'Your knight can take the rook on f6. Then the pawn on e7 takes your knight. Would you do it?',
      fen: '8/4p3/5r2/8/4N3/8/8/8', mark: 'e4 f6', options: ['Yes', 'No'], answer: 0, why: 'You give 3 points and get 5.' },
  ] },
  { title: 'Keeping pieces safe', steps: [
    { title: 'Who is in danger?', text: 'Look at what every enemy piece can reach, all the way across the board. One of your pieces can be taken next move. Tap it.',
      fen: '8/6b1/8/8/8/5N2/7P/R7', task: true, tap: 'a1', ok: 'The bishop on g7 looks down the whole diagonal. Long diagonals are easy to miss.', no: 'Nothing can take that one. Follow the bishop’s diagonals.' },
    { title: 'Move away', text: 'A pawn attacks your knight. Move the knight to a square where nothing can take it.',
      fen: '8/1p6/8/4p3/3N4/8/8/8', task: true, play: 'unharmed', reply: { d4c6: 'b7c6' }, ok: 'Nothing can take it there.', no: 'The other pawn takes it there.' },
    { title: 'Or protect it', text: 'The rook attacks your knight. Leave the knight where it is, and protect it with a pawn.',
      fen: '2r5/8/8/8/2N5/8/1P1P4/8', task: true, play: 'b2b3 d2d3', ok: 'If the rook takes the knight now, your pawn takes the rook.', no: 'Pawns protect the squares diagonally in front of them. Move one so that it watches c4.' },
  ] },
  { title: 'Check and checkmate', steps: [
    { title: 'Check', text: 'When a king could be taken next move, it is in check and must be made safe at once. Your king is in check from the rook. Step out of the way.',
      fen: '4r2k/8/8/8/8/8/8/4K3', task: true, play: 'any', ok: 'The king is off the rook’s column.', no: '' },
    { title: 'Put something in the way', text: 'This king has nowhere to step. Block the check, on a square where your piece is protected.',
      fen: '4r2k/8/8/8/8/3B4/3P1P2/3RKR2', task: true, play: 'd3e2', reply: { d3e4: 'e8e4' }, ok: 'The king protects the bishop on e2.', no: 'The rook takes the bishop, and the king is in check again.' },
    { title: 'Or take the attacker', text: 'The best answer to a check is often to take the piece that gives it. Can you?',
      fen: '4r2k/8/8/1B6/8/8/3P1P2/3RKR2', task: true, play: 'b5e8', ok: 'The check is over, and you have won a rook.', no: 'That stops the check, but you can win the rook.' },
    { title: 'Checkmate', text: 'If a king is in check and none of those three things can be done, it is checkmate and the game is over. Black’s own pawns shut the king in. Finish the game.',
      fen: '6k1/5ppp/8/8/8/8/8/R5K1', task: true, play: 'mate', ok: 'The rook covers the whole back row, and the pawns block the way out.', no: 'The king still has time. Give check along the back row.' },
    { title: 'Is this checkmate?', text: 'The white rook gives check. It is Black’s turn.',
      fen: '4R1k1/5p1p/8/8/8/8/8/6K1 b', options: ['Yes', 'No'], answer: 1, why: 'The king can step up to g7.' },
    { title: 'Stalemate', text: 'It is Black’s turn. The king is not in check, but it has no square to go to and there is nothing else to move. What happens?',
      fen: '7k/5Q2/6K1/8/8/8/8/8 b', options: ['White wins', 'It is a draw', 'Black passes'], answer: 1, why: 'This is stalemate, and it is a draw. Watch for it when you are far ahead: leave the king a move unless you are giving check.' },
  ] },
  { title: 'Special moves', steps: [
    { title: 'Castling', text: 'Once a game, the king may move two squares toward a rook, and the rook hops over to its other side. Neither may have moved before, and the squares between must be empty. Move your king two squares.',
      fen: 'r3k3/pppp1ppp/8/8/8/8/PPPP1PPP/4K2R w K', task: true, play: 'e1g1', ok: 'The king is behind its pawns and the rook is in the game.', no: 'Take the king two squares to the right, to g1.' },
    { title: 'When you may not', text: 'You cannot castle out of check, or if the king would cross or land on an attacked square. Here the black rook looks down the f column. May White castle?',
      fen: '4kr2/ppppp1pp/8/8/8/8/PPPPP1PP/4K2R w K', options: ['Yes', 'No'], answer: 1, why: 'The king would cross f1, which the rook attacks.' },
    { title: 'A pawn reaches the far side', text: 'A pawn that gets all the way across becomes another piece, nearly always a queen. Do it.',
      fen: '8/P6k/8/8/8/8/8/K7', task: true, play: 'a7a8q', ok: 'One pawn became a queen. That is why pawns matter late in the game.', no: 'Push the pawn.' },
    { title: 'En passant', text: 'Black’s pawn has just gone two squares and landed beside yours. You may take it as if it had gone only one, but only on the very next move. Take it.',
      fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6', task: true, play: 'e5d6', ok: 'It is an odd rule, and most games never need it.', no: 'Move your pawn diagonally to d6, behind the black pawn.' },
  ] },
  { title: 'Two things at once', steps: [
    { title: 'The fork', text: 'One piece can attack two others at the same time, and only one of them can get away. Find the knight move that attacks the king and the rook.',
      fen: 'r3k3/8/8/1N6/8/8/8/4K3', task: true, play: 'b5c7', ok: 'The king has to move, and then you take the rook.', no: 'Look for a square from which the knight reaches both e8 and a8.' },
    { title: 'Pawns can do it too', text: 'Attack the rook and the knight with one move.',
      fen: '4k3/8/2r1n3/8/3P4/8/8/4K3', task: true, play: 'd4d5', ok: 'Both are worth more than your pawn.', no: 'A pawn attacks both squares diagonally in front of it.' },
    { title: 'The pin', text: 'The black knight stands in front of its king. If you attack it along that line, it may not move, because the king would be in check. Pin it with your rook.',
      fen: '4k3/8/8/4n3/8/8/8/R5K1', task: true, play: 'a1e1', ok: 'The knight is stuck, and you can take it next.', no: 'Put the rook on the same column as the knight and the king.' },
  ] },
  { title: 'Starting a game', steps: [
    { title: 'The middle', text: 'Pieces reach the most squares from the middle, so good openings take space there. Move a pawn two squares to do that.',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq', task: true, play: 'e2e4 d2d4', ok: 'It claims the middle and opens a line for a bishop.', no: 'That is a move from the side. Try the pawn in front of the king or the queen.' },
    { title: 'Bring out your pieces', text: 'Get your knights and bishops off the back row before you attack. Bring out a knight toward the middle.',
      fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq', task: true, play: 'g1f3 b1c3', ok: 'From there it reaches the middle.', no: 'Move a knight up toward the middle, to c3 or f3.' },
    { title: 'Look after your king', text: 'Your knight and bishop are out, so the way is clear. Make your king safe.',
      fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq', task: true, play: 'e1g1', ok: 'Try to castle in the first ten moves or so.', no: 'There is time for that later. Castle first.' },
    { title: 'A trap to know', text: 'The black queen and bishop both aim at f2, beside your king. If you ignore it, the queen takes there and it is checkmate. Stop it.',
      fen: 'rnb1k1nr/pppp1ppp/8/2b1p3/4P2q/P1N5/1PPP1PPP/R1BQKBNR w KQkq', mark: 'f2', task: true, play: 'safe', reply: { d1g4: 'h4g4', '*': 'h4f2' }, nos: { d1g4: 'That stops the checkmate, but their queen simply takes yours.' }, ok: 'There is no checkmate now, and the early queen can be chased.', no: 'The queen takes on f2, and it is checkmate.' },
  ] },
  { title: 'Finishing', steps: [
    { title: 'Two rooks', text: 'One rook holds the king on the last row. The other gives check there. Finish it.',
      fen: '7k/R7/8/8/8/8/8/1R4K1', task: true, play: 'mate', ok: 'Two rooks can walk a king to the edge like this, one row at a time.', no: 'Keep the rook on a7 where it is, and use the other one.' },
    { title: 'Queen and king', text: 'A queen needs help from her king. Give checkmate, but be careful not to leave the king without a move and without check.',
      fen: '7k/8/5K2/8/8/8/6Q1/8', task: true, play: 'mate', ok: 'The king protects her there, so she cannot be taken.', no: 'Put the queen right beside the black king, on a square your king protects.' },
    { title: 'Your first game', text: 'Start with the computer on “First games”. It misses things, as people do in their first games. Before each move, look at what their last move attacks. If you lose something, take the move back and try again. If you are stuck, the coach gives you a nudge first, then the move.',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR' },
  ] },
];

if (typeof module !== 'undefined') module.exports = { LESSONS };
