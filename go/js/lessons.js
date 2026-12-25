// lessons.js — Go from zero, on small boards. You always have black.
//
// board   rows from the top: X black, O white, . empty
// mark    points the coach points at; land: true shows who holds each point
// A task is one of:
//   play    the right points for a stone; reply says where white answers a wrong one ('*' for any)
//   all     tap every one of these points
//   stone   tap any stone of this group
// ok and no are what is said after; no may depend on the point.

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
];

if (typeof module !== 'undefined') module.exports = { LESSONS };
