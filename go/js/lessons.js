// lessons.js — Go from zero, on small boards. You always have black.
//
// board   rows from the top: X black, O white, . empty
// mark    points the coach points at; land: true shows who holds each point
// A task is one of:
//   play    the right points for a stone; reply says where white answers a wrong one ('*' for any)
//   line    several stones in a row: 'D3>E4 F4|F3' is D3, white's answer at E4, then F4 or F3;
//           on is said in between
//     chased  white's stone that runs away after a wrong move, to where it has most room
//             unless reply knows better
//     among   only the marked points can be chosen
//     then    the moves that follow a right one by themselves, white first, by point
//   all     tap every one of these points
//   stone   tap any stone of this group
// ok and no are what is said after; no may be a list by point. last: white's last stone.
// later: true comes after the first games. The answers there are proved in go/test.

const LESSONS = [
  { title: 'The board and the stones', steps: [
    { title: 'Stones go where lines cross', text: 'You have the black stones and your opponent has the white ones. You take turns placing one stone on a crossing, and black goes first. Stones never move once they are placed. Tap any crossing.',
      board: '....... ....... ....... ....... ....... ....... .......', task: true, play: 'any', ok: 'Crossings on the edge and in the corners count too.' },
    { title: 'What you are trying to do', text: 'You want to hold more of the board than your opponent. You hold the crossings your stones are on, and the empty ones that only your stones surround. The small squares show who holds each crossing here.',
      board: '..XO... ..XO... ..XO... ...XO.. ...XO.. ..XO... ..XO...', land: true },
    { title: 'Who holds more?', text: 'This game is finished. Count the crossings on each side of the border, stones included.',
      board: '...XO.. ...XO.. ...XO.. ...XO.. ...XO.. ...XO.. ...XO..', options: ['Black', 'White', 'They hold the same'], answer: 0, why: 'Black holds four columns of seven, which is 28. White holds three, which is 21.' },
  ] },
  { title: 'Free sides', steps: [
    { title: 'A stone needs room', text: 'The empty crossings directly beside a stone are its free sides. Go players call them liberties. Follow the lines from this stone and tap each of its free sides.',
      board: '....... ....... ....... ...X... ....... ....... .......', task: true, all: 'D5 C4 E4 D3', ok: 'A stone in the open has four.', no: 'That one is not directly beside the stone. Only follow the lines, not the diagonals.' },
    { title: 'In the corner', text: 'Stones near the edge have less room. Tap each free side of this stone.',
      board: '....... ....... ....... ....... ....... ....... X......', task: true, all: 'A2 B1', ok: 'There are only two in the corner, so a stone there is easier to capture.', no: 'That one is not directly beside the stone.' },
    { title: 'Joined stones share', text: 'Two stones of the same colour that touch along a line become one group. They share their free sides, and they live or die together. Tap every free side of this group.',
      board: '....... ....... ....... ..XX... ....... ....... .......', task: true, all: 'C5 D5 B4 E4 C3 D3', ok: 'The group has six, so it is harder to capture than one stone.', no: 'That one does not touch the group along a line.' },
    { title: 'Diagonals do not join', text: 'Are these two black stones one group?',
      board: '....... ....... ....... ...X... ..X.... ....... .......', options: ['Yes', 'No'], answer: 1, why: 'No line runs between them, so for now they are two separate stones.' },
  ] },
  { title: 'Capturing', steps: [
    { title: 'Take a stone', text: 'When a stone has no free side left, it is captured and comes off the board. The white stone has one free side. Take it.',
      board: '....... ....... ...X... ..XOX.. ....... ....... .......', task: true, play: 'D3', ok: 'The stone is off the board, and you keep it beside you.', no: 'White still has a free side. Find the crossing beside the white stone that is still empty.' },
    { title: 'Take a group', text: 'A group is captured all at once, when its last free side is filled. Take these two.',
      board: '....... ....... ...XX.. ..XOOX. ...X... ....... .......', task: true, play: 'E3', ok: 'Both stones come off together.', no: 'The group still has a free side. Look underneath.' },
    { title: 'Get away', text: 'Now your own stone has one free side left. Go players call that atari. Give it more room before White fills the last side.',
      board: '....... ....... ...O... ..OXO.. ....... ....... .......', task: true, play: 'D3', reply: { '*': 'D3' }, ok: 'Your two stones are one group now, with three free sides.', no: 'White fills the last free side and takes your stone.' },
    { title: 'Who is in danger?', text: 'There are two white groups here. You could take one of them with your next stone. Tap that group.',
      board: '.XX.... XOOX... .X..... ....X.. ...XOX. ....O.. .......', task: true, stone: 'B6', ok: 'It has one free side left, at C5.', no: 'That group still has three free sides. Look at the other one.' },
  ], link: ['Try the capture game', './?play=capture'] },
  { title: 'Where you cannot play', steps: [
    { title: 'No room at all', text: 'You may not place a stone where it would have no free side. One crossing on this board is closed to you for that reason. Tap it.',
      board: '....... ....... ....... ....... ....... OO..... .O.....', task: true, stone: 'A1', ok: 'Both of its sides are white, so a black stone there would have no room.', no: 'A stone there would still have a free side. Look for a crossing with white on every side.' },
    { title: 'Unless you capture', text: 'You may play there if your stone captures something, because that makes room. Find the crossing that takes two stones at once.',
      board: '....... ....... ....... ....... X...... OX..... .OX....', task: true, play: 'A1', ok: 'Both white stones had their last free side there.', no: 'That takes nothing. The two white stones share one last free side.' },
    { title: 'Taking back and forth', text: 'You can take the marked white stone by playing at D4. Try it, and look at your new stone afterwards.',
      board: '....... ....... ..XO... .XO.O.. ..XO... ....... .......', mark: 'C4', task: true, play: 'D4', ok: 'Your stone at D4 now has one free side, where the white stone was.', no: 'Play at D4, between the white stones.' },
    { title: 'Ko', text: 'White would like to play at C4 and take your stone straight back. Then you could do the same, and it would never end. So there is a rule against repeating the board, and this situation is called ko. What must White do?',
      board: '....... ....... ..XO... .X.XO.. ..XO... ....... .......', mark: 'C4', options: ['Play somewhere else first', 'Take it back now', 'Pass'], answer: 0, why: 'After one move elsewhere the board is different, and White may take. That gives you a turn to fill C4 and end it.' },
  ] },
  { title: 'Staying alive', steps: [
    { title: 'One hole is not enough', text: 'White’s group is surrounded, but it has an empty crossing inside. Go players call that an eye. Can you still take the group?',
      board: '....... ....... ....... ....... XX..... OOX.... .OX....', task: true, play: 'A1', ok: 'The eye was its last free side, so you could play there and take all three.', no: 'The group still has its eye. Fill the last free side.' },
    { title: 'Two eyes', text: 'This white group has two separate eyes, at A1 and C1. Can Black take it?',
      board: '....... ....... ....... ....... XXXX... OOOOX.. .O.OX..', mark: 'A1 C1', options: ['Yes, by filling one and then the other', 'No, never'], answer: 1, why: 'Black would have to fill both at once. A stone in either eye has no free side, so it is not allowed. A group with two eyes is safe for the rest of the game.' },
    { title: 'Make two eyes', text: 'Your group is surrounded, with three empty crossings in a row inside. One move makes two eyes. Where?',
      board: '....... ....... ....... ....... OOOO... XXXXO.. ...XO..', task: true, play: 'B1', reply: { '*': 'B1' }, ok: 'The middle stone splits the space in two, and your group is safe.', no: 'White takes the middle, and now you cannot make two eyes.' },
    { title: 'Or stop them', text: 'Here it is White’s group with three in a row, and it is your turn. Stop it from making two eyes.',
      board: '....... ....... ....... ....... ...XXXX ..XOOOO ..XO...', task: true, play: 'F1', reply: { '*': 'F1' }, ok: 'The middle is the key for both sides. White cannot make two eyes now.', no: 'White takes the middle, and the group has two eyes.' },
  ] },
  { title: 'Joining and cutting', steps: [
    { title: 'Join up', text: 'Your stones are in two groups. White can separate them for good with one move. Play there first.',
      board: '....... ....... ...O... .OOXX.. .XX.... ....... .......', task: true, play: 'D3', reply: { '*': 'D3' }, ok: 'Now they are one group, and White has only one group to attack.', no: 'White plays between them, and you have two groups to look after.' },
    { title: 'Cut', text: 'This time White’s stones are not joined yet. Keep them apart.',
      board: '....... ....... ...X... .XXOO.. .OO.... ..X.... .......', task: true, play: 'D3', reply: { '*': 'D3' }, ok: 'White has two separate groups now, and each one needs its own eyes.', no: 'White joins them into one group.' },
    { title: 'Toward the edge', text: 'The white stone has two free sides. Fill the right one and it can only run to the edge, where there is no room. Which one?',
      board: '....... ....... ....... ....... ...X... ..XO... .......', task: true, play: 'E2', reply: { D1: 'E2', '*': 'E2' }, ok: 'White can only go down to the edge, and it will be taken there.', no: 'White slips out to the open side and has plenty of room.' },
  ] },
  { title: 'Taking space', steps: [
    { title: 'Corners are easiest', text: 'Each black shape surrounds four empty crossings, shown by the squares. Where did it take the fewest stones?',
      board: '..X...... ..X...... XX...XX.. ....X..X. ....X..X. .....XX.. ...XX.... ..X..X... ..X..X...', square: 'A9 B9 A8 B8 F6 G6 F5 G5 D2 E2 D1 E1', options: ['In the corner', 'On the side', 'In the middle'], answer: 0, why: 'Four stones were enough in the corner, against six on the side and eight in the middle. The edges do part of the work.' },
    { title: 'Your first stone', text: 'This is the 9x9 board you will play on. The first stones claim space that you fill in later, so they go neither right on the edge nor too close to it. Tap a good place to start.',
      board: '......... ......... ......... ......... ......... ......... ......... ......... .........', task: true, play: 'C3 D3 E3 F3 G3 C4 D4 E4 F4 G4 C5 D5 E5 F5 G5 C6 D6 E6 F6 G6 C7 D7 E7 F7 G7', ok: 'From there your stone helps you over a good part of the board. The centre and the four marked crossings are common choices.', no: 'That is close to the edge, so it can only claim a little. Try at least three lines in.' },
    { title: 'Close the border', text: 'The left side is almost yours, but the border has a gap. If White comes through it, you hold less. Close it.',
      board: '...XO.. ...XO.. ...XO.. ....O.. ...XO.. ...XO.. ...XO..', task: true, play: 'D4', reply: { '*': 'D4' }, ok: 'White cannot come in now, and the left side is yours.', no: 'White comes in through the gap, and your side gets smaller.' },
  ] },
  { title: 'The end of the game', steps: [
    { title: 'When to stop', text: 'You may pass instead of playing. When neither player can gain anything more, both pass and the game is over. Is there anything left to gain here?',
      board: '...XO.. ...XO.. ...XO.. ...XO.. ...XO.. ...XO.. ...XO..', options: ['Yes', 'No, both should pass'], answer: 1, why: 'Every crossing belongs to somebody. A stone placed in the other side would only be captured.' },
    { title: 'Stones that cannot be saved', text: 'You do not have to surround a stone that has no way to live. When the game ends it is taken off anyway. Tap the white stone that will be removed.',
      board: '...XO.. ...XO.. .O.XO.. ...XO.. ...XO.. ...XO.. ...XO..', task: true, stone: 'B5', ok: 'It is alone on your side, with no room to make two eyes.', no: 'Those stones are safely joined to White’s side.' },
    { title: 'Counting', text: 'White gets 6.5 extra points for playing second. The half means there is never a tie. Here Black holds five columns of nine, and White holds four. Who wins?',
      board: '....XO... ....XO... ....XO... ....XO... ....XO... ....XO... ....XO... ....XO... ....XO...', options: ['Black, by 9', 'Black, by 2.5', 'White, by 2.5'], answer: 1, why: 'Black has 45. White has 36 and 6.5 more, which is 42.5.' },
    { title: 'Your first game', text: 'Start with the computer on “First games”. Before each move, look for groups with one free side, yours and theirs. If you lose something, take the move back and try again. If you are stuck, the coach gives you a nudge first, then the answer.',
      board: '......... ......... ..X...O.. ......... ....X.... ......... ..O...X.. ......... .........' },
  ] },
  { title: 'Chasing a stone', later: true, steps: [
    { title: 'Leave it one free side', text: 'The white stone has two free sides. Fill one, and it has to run. Keep leaving it only one free side, all the way to the edge. Go players call this a ladder.',
      board: '....... ....... ...XX.. ..XO... ....... ....... .......', task: true, chased: 'D4', reply: { G2: 'D2' }, line: 'D3>E4 F4>E3 E2>F3 G3|F2', then: { G3: 'F2 F1 G2 G1', F2: 'G3 G4 G2 G1' }, on: 'White runs. Leave it one free side again.', ok: 'White runs into the edge, and you take all six stones.', no: 'White has too much room now and gets away. Fill the free side that leaves it only one way to go.' },
    { title: 'A stone in the way', text: 'This is the same chase, but White already has a stone at F2. Does it still work?',
      board: '....... ....... ...XX.. ..XO... ....... .....O. .......', mark: 'F2', options: ['Yes', 'No'], answer: 1, why: 'The running stones reach F2 and have room again, and your own stones are left scattered. Before you start a chase, look along its path for white stones.' },
    { title: 'Choose the direction', text: 'You can start this chase on either side. The white stone at F4 would help on one of them. Which free side do you fill?',
      board: '....... ....... ...XX.. ..XO.O. ..X.... ....... .......', task: true, chased: 'D4', play: 'E4', ok: 'White can only go down, away from its other stone.', no: 'White runs to the stone at F4 and is safe.' },
    { title: 'When it is your stone', text: 'Your stone at E4 has one free side left, at F4. If you run there, White can chase you to the edge. What is best?',
      board: '....... ....... ....OO. ...OX.. ....O.. ....... .......', mark: 'F4', options: ['Run to F4', 'Leave it and play somewhere else'], answer: 1, why: 'Every stone you add would be lost as well. One stone is a small loss, and you get a move somewhere else for it.' },
  ] },
  { title: 'Catching without touching', later: true, steps: [
    { title: 'Block the way out', text: 'White has stones nearby that would help it in a chase. You can shut the stone at D4 in instead, with a move that doesn’t touch it. Go players call this a net. Where?',
      board: '....... ....... ...XXO. ..XO... ..X.... ..O..O. .......', task: true, chased: 'D4', reply: { F3: 'D3' }, play: 'E3', ok: 'The stone still has two free sides, but both lead nowhere.', no: 'White gets out. Look for the point that blocks both ways at once.' },
    { title: 'If White tries', text: 'White has tried to get out at E4. Stop it.',
      board: '....... ....... ...XXO. ..XOO.. ..X.X.. ..O..O. .......', last: 'E4', task: true, chased: 'D4', play: 'F4', then: { F4: 'D3 D2' }, ok: 'There is no way out, and trying only costs White more stones.', no: 'White joins its other stones and is safe. Which way out matters?' },
    { title: 'Two at once', text: 'A net can hold more than one stone. Catch these two, then finish it when White tries to leave.',
      board: '....... ..XX... ...OX.. ...OX.. ....X.. ....... .......', task: true, chased: 'D4', line: 'C3>D3 D2', reply: { B3: 'C3' }, on: 'White tries to get out.', ok: 'All three stones are yours.', no: 'White gets out. Block the way without touching the stones.' },
  ] },
  { title: 'Eyes that are not real', later: true, steps: [
    { title: 'One of them is false', text: 'White has an empty point at A1 and another at C1. One of them is not a real eye, because two of White’s stones are joined to the rest only through it. Tap that point.',
      board: '....... ....... ....... ....... XXX.... OOOXXX. .O.OOX.', task: true, stone: 'C1', ok: 'The stones at D1 and E1 have no other free side.', no: 'Look at the two stones at D1 and E1. Which empty point do they depend on?' },
    { title: 'Take it away', text: 'Now play so that White is left with one eye.',
      board: '....... ....... ....... ....... XXX.... OOOXXX. .O.OOX.', task: true, play: 'C1', then: { C1: 'D1 E1 C1 A1' }, ok: 'You take two stones. Even if White fights back, only A1 is left, and one eye is not enough.', no: 'White can fill C1 now or later. Play there yourself and take the two stones.' },
    { title: 'Stop it from being real', text: 'White has a real eye at A1. Whether C1 is real as well depends on one more point. Take it.',
      board: '....... ....... ....... ....... XXXXXX. OOO.XX. .O.OOX.', task: true, play: 'D2', reply: { '*': 'D2' }, ok: 'The stones at D1 and E1 are cut off from the others now, so C1 is false.', no: 'White plays at D2. Everything is joined, and the group has two real eyes.' },
    { title: 'Make yours real', text: 'This time it is your group. You have an eye at A1. Make sure of the one at C1.',
      board: '....... ....... ....... ....... OOOOO.. XXX.O.. .X.XO..', task: true, play: 'D2', reply: { '*': 'D2' }, ok: 'All your stones are joined around both eyes, so the group is safe.', no: 'White plays at D2, and C1 is no longer a real eye.' },
  ] },
  { title: 'Shapes that live and die', later: true, steps: [
    { title: 'Three in a bend', text: 'Your group has three empty points in the corner. One move makes two eyes. Where?',
      board: '....... ....... ....... OO..... XXO.... .XXO... ..XO...', task: true, play: 'A1', reply: { '*': 'A1' }, ok: 'A2 and B1 are two separate eyes now. With three points, the middle one is always the key.', no: 'White plays in the corner, and you can’t make two eyes.' },
    { title: 'Four in a row', text: 'You have four empty points in a row, and it is White’s turn. Can White stop you from making two eyes?',
      board: '....... ....... ....... ....... OOOOOO. XXXXXXO X....XO', options: ['Yes', 'No'], answer: 1, why: 'There are two middle points, C1 and D1. If White takes one, you take the other. This group is safe without another move.' },
    { title: 'Four in a square', text: 'This group also has four empty points, but in a square. It is your turn. Can you make two eyes?',
      board: '....... ....... ....... .OOOO.. OXXXXO. OX..XO. OX..XO.', options: ['Yes', 'No'], answer: 1, why: 'Wherever you play, White takes the point diagonally across from it. A square of four is one big eye.' },
    { title: 'Four around a middle', text: 'Now it is White’s group, and your turn. One of the four empty points touches the other three. Stop White from making two eyes.',
      board: '....... ....... ....... .XXX... XOOOX.. OO.OOX. O...OX.', task: true, play: 'C1', reply: { '*': 'C1' }, ok: 'White can’t divide what is left into two eyes.', no: 'White plays at C1, and that makes separate eyes.' },
    { title: 'Five in a cross', text: 'Even five points can be too few when one point holds them all together. Take it.',
      board: '....... ..XXX.. .XOOOX. XOO.OOX XO...OX XOO.OOX .XOOOX.', task: true, play: 'D3', reply: { '*': 'D3' }, ok: 'The group can’t live now. When a group has little room, look for the point that touches the most others.', no: 'White takes the middle and has more eyes than it needs.' },
  ] },
  { title: 'Races', later: true, steps: [
    { title: 'Count the free sides', text: 'White’s stones at C1 to C3 and yours at D1 to D3 are both shut in, and neither has an eye. One of them will be taken. Tap each free side of White’s group.',
      board: '....... ....... ....... XXXOOO. X.OX.O. X.OX.O. X.OX.O.', task: true, all: 'B1 B2 B3', ok: 'White has three, and so do you. In a race like this, whoever moves first is ahead.', no: 'That is not a free side of the white group at C1 to C3.' },
    { title: 'Win the race', text: 'It is your turn. Fill White’s free sides before White fills yours.',
      board: '....... ....... ....... XXXOOO. X.OX.O. X.OX.O. X.OX.O.', task: true, line: 'B1|B2|B3>E3 B1|B2|B3>E2 B1|B2|B3', on: 'White fills one of yours. Keep going.', reply: { E3: 'E2', '*': 'E3' }, ok: 'You take all three stones with one free side to spare.', no: 'That costs you a turn, and now White is ahead. Fill the free sides of the white group.' },
    { title: 'Leave the shared one until last', text: 'D1 is a free side of both groups. If you fill it, you lose a free side as well. Win this race.',
      board: '....... ....... ....... XXXOOOO XXOXXXO X.OXX.O X.O.X.O', mark: 'D1', task: true, line: 'B1|B2>F1 B1|B2>F2 D1', on: 'White fills one of yours. Keep going.', reply: { F1: 'F2', '*': 'F1' }, ok: 'You filled the free sides that only White had, and D1 took the group.', no: 'White is ahead now and wins the race. Begin with the free sides that belong only to White.' },
    { title: 'An eye helps', text: 'Your group has an eye at E3, and White’s has none. They share the free sides at D1 and D2. It is White’s turn. Who wins?',
      board: '....... ....... XXXOOOO XXOXXXO XXOX.XO X.O.XXO X.O.XXO', mark: 'D1 D2', options: ['You', 'White'], answer: 0, why: 'White has to fill D1 and D2 before it can play in your eye, and each one takes a free side from White too. White runs out first.' },
    { title: 'When you are behind', text: 'Your group at D1 to D3 has three free sides, and White’s has four. It is your turn. What is best?',
      board: '....... ....... XXXOO.. X.OXOO. X.OX.O. X.OX.O. X.OX.O.', options: ['Fill White’s free sides', 'Play somewhere else'], answer: 1, why: 'You would be one move too late, and every move there would be wasted. Use your turn where it gains something.' },
  ] },
  { title: 'The first ten moves', later: true, steps: [
    { title: 'Go where there is room', text: 'It is early in the game. Three points are marked. Which one gives you the most?',
      board: '......... ......... ......... ..O...... ....X.... ..O...X.. ......... ......... .........', mark: 'D7 B5 H4', among: true, task: true, play: 'D7', ok: 'The top is still open, and D7 also keeps White’s stone at C6 from growing there.', no: { B5: 'B5 is squeezed between two white stones, with little to gain.', H4: 'H4 is close to the edge, beside a stone you already have. It adds very little.' } },
    { title: 'Keep away from strong stones', text: 'White has a solid group on the left. Where would your next stone do the most?',
      board: '......... ......... ......... ..O..X... ...O..X.. ...O..... ..O...X.. ......... .........', mark: 'D7 E5 B4', among: true, task: true, play: 'D7', ok: 'D7 takes the open top and works with your stone at F6.', no: { E5: 'E5 touches White’s strongest stones. They have nothing to fear there, and your stone does.', B4: 'B4 is behind White’s stones, with no friends and little room. It will probably be taken.' } },
    { title: 'Stay connected', text: 'White has just played E7, and could now come between your stones at D6 and F6. What do you do?',
      board: '......... ......... ....O.... ...X.X... ..O...... ...O..... .....X... ......... .........', last: 'E7', mark: 'E6 H5 G2', among: true, task: true, play: 'E6', ok: 'Your three stones are one strong group, and White’s stone at E7 is on its own.', no: 'White plays at E6 and splits your stones. Then you have two weak groups to look after.', reply: { '*': 'E6' } },
    { title: 'When White touches your stone', text: 'White has placed a stone right beside yours, at F5. Where do you play?',
      board: '......... ......... ......... ......X.. ....XO... ..O...... ....O.... ......... .........', last: 'F5', mark: 'F6 B5 H4', among: true, task: true, play: 'F6', ok: 'F6 takes a free side from White’s stone and brings your own two closer together. When stones touch, an answer nearby usually matters most.', no: 'White’s stone at F5 is still strong, and your two stones are apart. Answer there first.' },
  ] },
  { title: 'Which move matters most', later: true, steps: [
    { title: 'Groups in danger first', text: 'Your three stones in the middle have white stones on both sides. Which marked point is most urgent?',
      board: '......... ......... ..X...... ...OXO... ...OXO... ...OX.... ..O...X.. ......... .........', mark: 'E7 G4 D3', among: true, task: true, play: 'E7', reply: { '*': 'E7' }, ok: 'Your stones have a way out at the top, close to your stone at C7.', no: 'White closes the top, and your stones are nearly shut in. Look after a group in danger before you take space.' },
    { title: 'Separate their stones', text: 'White’s stone at C5 is not joined to the others yet. Which marked point is worth the most?',
      board: '......... ......... ..X...... ......X.. ..OXXX... ...OOO... ......O.. ......... .........', mark: 'C4 E7 G5', among: true, task: true, play: 'C4', reply: { '*': 'C4' }, ok: 'The stone at C5 is cut off from its friends. It is weak now, and White has to spend moves on it or lose it.', no: 'White joins up at C4 and has nothing left to worry about.' },
    { title: 'Open space before the edge', text: 'Nobody is in danger here. Compare the three marked points. Which one is biggest?',
      board: '......... ......... ......... ..OOOO... ..XXXX... ..X...O.. ......... ......... .........', mark: 'G5 A6 F4', among: true, task: true, play: 'G5', ok: 'G5 opens the right side for you and leaves the stone at G4 alone. Points at the edge can wait.', no: { A6: 'A6 is at the edge, where there is only a little to gain. Meanwhile White takes the right side.', F4: 'F4 only makes a strong group a little stronger. White takes the right side.' }, reply: { '*': 'G5' } },
    { title: 'You don’t always have to answer', text: 'White has just played D1, at the edge. If you leave it, you lose a few points there. Which marked point is worth the most?',
      board: '......... ......... ......... ...O.X... ...OX.... ...OX.... ...OX.... ...OX.... ...O.....', last: 'D1', mark: 'E7 E1 G2', among: true, task: true, play: 'E7', ok: 'The top is still open and worth far more than the edge. White gains a little at E1, and you gain more.', no: { E1: 'That only saves a few points, and White takes the top. Ask what you lose by not answering.', G2: 'That space is yours already. White takes the top, which is still open.' }, reply: { '*': 'E7' } },
  ] },
  { title: 'Is it really over?', later: true, steps: [
    { title: 'The bigger border first', text: 'Two borders are still open, one at the top and one at the bottom. Which is worth more?',
      board: '...X..... ...XO.... ...XO.... ...XO.... ...XO.... ...XOO... ....XO... ......... .........', mark: 'E9 E2 B5', among: true, task: true, play: 'E2', reply: { '*': 'E2' }, ok: 'Most of the bottom was still open. E9 is worth only a little, so it can wait.', no: 'White plays at E2 and comes into the bottom, where much more is open.' },
    { title: 'Find the weak spot', text: 'In two places your border stones only touch diagonally, so White could come between them. Mend the one that matters most.',
      board: '....XO... ....XO... ....XO... ...XOO... ....XO... ....XO... ....XO... ....XO... ....XO...', mark: 'D7 D5 G5', among: true, task: true, play: 'D7', reply: { '*': 'D7' }, ok: 'Your three stones at the top are joined to the rest. They had very little room of their own.', no: 'White cuts at D7, and your three stones at the top can’t live by themselves.' },
    { title: 'Before you pass', text: 'White has just passed. You could pass too and end the game. Look at the white stone at D6 first. What do you do?',
      board: '....XO... ....XO... .O..XO... ..XOXO... ...XOO... ....XO... ....XO... ....XO... ....XO...', options: ['Pass', 'Play at D7', 'Play at B5'], answer: 1, why: 'D7 takes the stone. If you leave it, White can play D7 and cut off your stones at the top. A pass is safe only when nothing like this is left.' },
    { title: 'Now it is over', text: 'On this board White has passed too. Your border is whole, and there is one white stone on your side, at C5. Do you need to play?',
      board: '....XO... ....XO... ....XO... ....XO... ..O.XO... ..X.XO... ....XO... ....XO... ....XO...', mark: 'C5', options: ['No, pass', 'Yes, take the stone first'], answer: 0, why: 'The stone has no room for two eyes, so it comes off at the end anyway. You hold 45 points against 36 and the extra 6.5, and win by 2.5.' },
  ] },
];

if (typeof module !== 'undefined') module.exports = { LESSONS };
