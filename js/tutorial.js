// tutorial.js — guided lessons with tile examples and quizzes

// A quiz option is plain text, a tile id, or an array of tile ids (shown as tiles).
// A question may carry `show` (groups of tiles drawn above it) and `why`
// (a sentence shown after answering).
const WIN_HAND = [
  { label: 'Set', tiles: ['m1', 'm2', 'm3'] },
  { label: 'Set', tiles: ['p4', 'p5', 'p6'] },
  { label: 'Set', tiles: ['s7', 's8', 's9'] },
  { label: 'Set', tiles: ['dR', 'dR', 'dR'] },
  { label: 'Needs a partner', tiles: ['p9'] },
];

const LESSONS = [
  {
    title: 'Meet the tiles',
    body: [
      'A mahjong set has 136 tiles. There are 34 different tiles, and four copies of each.',
      'Three suits are numbered 1 to 9: Characters, Dots and Bamboo. The other tiles are the four Winds and the three Dragons. Every tile here has a small number or letter in its corner to help you read it.',
    ],
    groups: [
      { label: 'Characters: the top symbol is the number', tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'] },
      { label: 'Dots: count the circles', tiles: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'] },
      { label: 'Bamboo: count the sticks', tiles: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] },
      { label: 'Winds: East, South, West, North', tiles: ['wE', 'wS', 'wW', 'wN'] },
      { label: 'Dragons: Red, Green, White', tiles: ['dR', 'dG', 'dW'] },
    ],
    quiz: [
      { q: 'How many copies of each tile are in a set?', options: ['2', '3', '4', '8'], answer: 2 },
      { q: 'Which of these is the East Wind?', options: ['dR', 'wE', 'wN', 'm1'], answer: 1 },
      { q: 'Which tile is the 5 of Dots?', options: ['s5', 'm5', 'p5', 'p4'], answer: 2 },
    ],
  },
  {
    title: 'Build sets',
    body: [
      'You win with four sets and one pair: 14 tiles in all.',
      'A sequence is three tiles in a row from the same suit. A triplet is three identical tiles. A pair is two identical tiles. Winds and dragons have no order, so they can only make triplets and pairs.',
    ],
    groups: [
      { label: 'Sequence', tiles: ['m4', 'm5', 'm6'] },
      { label: 'Triplet', tiles: ['p7', 'p7', 'p7'] },
      { label: 'Sequence', tiles: ['s2', 's3', 's4'] },
      { label: 'Triplet', tiles: ['dR', 'dR', 'dR'] },
      { label: 'Pair', tiles: ['wE', 'wE'] },
    ],
    quiz: [
      { q: 'Which of these is a sequence?', options: [['m3', 'm5', 'm7'], ['p2', 'p3', 'p4'], ['s1', 's1', 's2'], ['m8', 'p9', 's1']], answer: 1,
        why: 'A sequence is three in a row, all from one suit.' },
      { q: 'How many tiles are in a winning hand?', options: ['12', '13', '14', '16'], answer: 2 },
      { q: 'Which of these can never be part of a sequence?', options: ['s9', 'wS', 'p1', 'm5'], answer: 1,
        why: 'Winds and dragons have no order, so they only make triplets and pairs.' },
    ],
  },
  {
    title: 'Take a turn',
    body: [
      'You hold 13 tiles. On your turn you draw one from the wall, then discard one, so you are back to 13. Play then passes to the player on your right.',
      'The dealer is the exception. They start the round with 14 tiles and discard straight away, without drawing. In your first round, that is you.',
      'Keep tiles that are close together and pairs. Let go of tiles that connect to nothing: lone winds and dragons first, then lone 1s and 9s.',
      'Not all neighbours are equal. A 4 and 5 become a sequence with a 3 or a 6, so two different tiles help you. A 1 and 2 need exactly the 3, and a 4 and 6 need exactly the 5.',
    ],
    groups: [
      { label: 'Two ways to finish: a 3 or a 6', tiles: ['m4', 'm5'] },
      { label: 'One way: only the 5', tiles: ['p4', 'p6'] },
      { label: 'One way: only the 3', tiles: ['s1', 's2'] },
      { label: 'Usually discarded first', tiles: ['wN', 'dW', 'm9'] },
    ],
    quiz: [
      { q: 'It is the middle of a round and your turn comes. What do you do first?', options: ['Discard a tile', 'Draw a tile', 'Call pon', 'Declare a win'], answer: 1 },
      { q: 'You are the dealer and the round has just begun. What do you do first?', options: ['Discard a tile', 'Draw a tile', 'Wait for the others', 'Pass'], answer: 0,
        why: 'The dealer starts with 14 tiles, so there is nothing to draw.' },
      { q: 'You hold these four tiles and must drop one. Which goes?', options: ['m4', 'm5', 'p7', 'wN'], answer: 3,
        why: 'The 4 and 5 are neighbours and the lone wind connects to nothing.' },
      { q: 'Which of these has the most ways to become a sequence?', options: [['m1', 'm2'], ['p4', 'p6'], ['s5', 's6'], ['m8', 'm9']], answer: 2,
        why: 'The 5 and 6 are finished by a 4 or a 7. Each of the others needs one exact tile.' },
    ],
  },
  {
    title: 'Call a discard',
    body: [
      'When another player discards a tile you already hold two of, you may call pon. You take the tile, lay the three face up as a finished set, and then discard. Play carries on from you, so anyone sitting between you and the discarder misses that turn.',
      'If you hold three of the discarded tile, you may call kan instead and lay down all four. A kan still counts as one set, so you draw a replacement tile before you discard.',
      'Calling has a price. A hand with no calls is concealed, and a concealed hand scores one extra han when it wins. (Han are scoring units; a later lesson explains them.) Call when the set is worth it: dragons and your own seat wind score by themselves.',
      'You never have to call. Pass, and play moves on. Sequences cannot be claimed from discards in this game; you build those from your own draws.',
      'If two players want the same discard, a win beats a set. At a shared table you have 20 seconds to answer before it counts as a pass.',
    ],
    groups: [
      { label: 'You hold two', tiles: ['dG', 'dG'] },
      { label: 'Someone discards', tiles: ['dG'] },
      { label: 'Pon: a finished set, face up', tiles: ['dG', 'dG', 'dG'] },
      { label: 'Kan: four of a kind', tiles: ['s6', 's6', 's6', 's6'] },
    ],
    quiz: [
      { q: 'When can you call pon?', options: ['Any time', 'Only on your own turn', 'When someone discards a tile you hold two of', 'Only with dragons'], answer: 2 },
      { q: 'You hold these tiles. Which discard could you call pon on?',
        show: [{ label: 'Part of your hand', tiles: ['m2', 'm3', 'm4', 'p7', 'p7', 's5', 's6', 'wE', 'dW'] }],
        options: ['m5', 's7', 'wE', 'p7'], answer: 3,
        why: 'You hold two 7 of Dots. The 5 of Characters and 7 of Bamboo would only make sequences, which cannot be claimed.' },
      { q: 'You call kan. What happens before you discard?', options: ['You draw a replacement tile', 'You skip your discard', 'You show your whole hand', 'Nothing extra'], answer: 0 },
      { q: 'What do you give up by calling pon?', options: ['Your next turn', 'Half your points', 'Nothing', 'The concealed-hand bonus'], answer: 3 },
      { q: 'A player discards the Red Dragon. You could call pon on it, and another player could win with it. Who gets the tile?', options: ['You: a set comes first', 'The player who can win', 'The dealer decides', 'Nobody'], answer: 1 },
    ],
  },
  {
    title: 'Win the round',
    body: [
      'When one more tile would finish your four sets and a pair, you are one tile away. The Coach panel shows which tiles you are waiting on.',
      'If you draw the winning tile yourself, that is tsumo, and all three opponents pay you. If another player discards it and you claim it, that is ron, and the discarder pays.',
      'A hand can wait on more than one tile. The more tiles that finish it, and the more copies of them still unseen, the better your chances.',
      'The hand below has four finished sets and needs its pair.',
    ],
    groups: WIN_HAND,
    quiz: [
      { q: 'Which tile completes this hand?', show: WIN_HAND, options: ['p7', 'p8', 'p9', 'm9'], answer: 2,
        why: 'The four sets are done, so the lone 9 of Dots needs its twin to make the pair.' },
      { q: 'This hand has three sets and a pair. Which tiles finish the last set?',
        show: [
          { label: 'Set', tiles: ['m2', 'm3', 'm4'] },
          { label: 'Set', tiles: ['p5', 'p6', 'p7'] },
          { label: 'Set', tiles: ['s3', 's3', 's3'] },
          { label: 'Pair', tiles: ['wE', 'wE'] },
          { label: 'Two in a row', tiles: ['m6', 'm7'] },
        ],
        options: [['m4', 'm9'], ['m5', 'm8'], ['m6', 'm7'], ['p8', 's4']], answer: 1,
        why: 'A 6 and 7 become a sequence with the 5 below them or the 8 above.' },
      { q: 'Winning on another player\'s discard is called…', options: ['Tsumo', 'Ron', 'Kan', 'Pon'], answer: 1 },
      { q: 'You win by tsumo. Who pays?', options: ['Nobody', 'The player on your left', 'All three opponents', 'The dealer'], answer: 2 },
    ],
  },
  {
    title: 'Seats and the deal',
    body: [
      'Each player has a seat wind. The dealer is East, and the winds run East, South, West, North in the order you play. On the table, the tile beside each name shows that player\'s wind.',
      'East starts every round with 14 tiles and discards first. After the round, the deal passes to the next player, so everyone takes a turn as East.',
      'Your seat wind matters for scoring: a set of your own wind is worth one han. A set of any other wind is still a set, but scores nothing extra.',
      'The number in the middle of the table counts the tiles left to draw. If it reaches zero before anyone wins, the round is a draw and nobody scores.',
      'The tiles around that number are everyone\'s discards. They show what is already gone. When the Coach lists a tile you are waiting on, it also says how many copies you have not seen yet.',
    ],
    groups: [
      { label: 'Seat winds, in playing order', tiles: ['wE', 'wS', 'wW', 'wN'] },
    ],
    quiz: [
      { q: 'Who discards first in a round?', options: ['East, the dealer', 'The player who won last', 'Whoever has the best hand', 'North'], answer: 0 },
      { q: 'You are sitting South. Which set scores an extra han for you?', options: [['wE', 'wE', 'wE'], ['wW', 'wW', 'wW'], ['wS', 'wS', 'wS'], ['wN', 'wN', 'wN']], answer: 2,
        why: 'Only a set of your own seat wind scores.' },
      { q: 'The tiles-left counter reaches zero and nobody has won. What happens?', options: ['The dealer wins', 'The discards are reshuffled', 'The player with the most sets wins', 'The round is a draw'], answer: 3 },
      { q: 'What happens to the deal after a round?', options: ['It stays with the winner', 'It passes to the next player', 'It goes to the loser', 'It is chosen at random'], answer: 1 },
    ],
  },
  {
    title: 'Score the hand',
    body: [
      'A winning hand is scored in han. Every han comes from something specific about the hand, and the result screen lists each one.',
      'You always get one han for completing the hand. Add one if you drew the winning tile yourself (tsumo), and one if the hand is concealed, meaning you never called pon or kan.',
      'Some sets and shapes add more. A set of dragons, or of your seat wind: one han each. All simples, a hand with no 1s, 9s, winds or dragons: one han. All triplets: two han. One suit plus winds and dragons: two han. One suit and nothing else: five. Only winds and dragons: eight.',
      'Han become points. On a ron, the discarder pays you 1,000 points per han. On a tsumo, each of the other three players pays you 400 per han. Everyone starts with 25,000.',
    ],
    groups: [
      { label: 'A dragon set: 1 han', tiles: ['dW', 'dW', 'dW'] },
      { label: 'Simples: nothing but 2 to 8', tiles: ['m2', 'm3', 'm4', 'p6', 'p7', 'p8'] },
      { label: 'Triplets', tiles: ['m3', 'm3', 'm3', 'p9', 'p9', 'p9'] },
      { label: 'One suit', tiles: ['s1', 's2', 's3', 's5', 's5', 's5'] },
    ],
    quiz: [
      { q: 'You win by ron with 3 han. What happens?', options: ['Everyone pays you 1,000', 'The discarder pays you 3,000', 'The discarder pays you 1,200', 'You gain 300'], answer: 1 },
      { q: 'You win by tsumo with 2 han. How much does each of the other players pay?', options: ['400', '800', '1,000', '2,000'], answer: 1,
        why: 'Each pays 400 per han, so 800 each and 2,400 in all.' },
      { q: 'What makes a hand concealed?', options: ['Winning by tsumo', 'Having no dragons', 'Never calling pon or kan', 'Holding only one suit'], answer: 2 },
      { q: 'You drew the last tile of this hand yourself and never called. How many han is it worth?',
        show: [
          { label: 'Set', tiles: ['m2', 'm3', 'm4'] },
          { label: 'Set', tiles: ['p3', 'p4', 'p5'] },
          { label: 'Set', tiles: ['p6', 'p7', 'p8'] },
          { label: 'Set', tiles: ['s4', 's5', 's6'] },
          { label: 'Pair', tiles: ['s8', 's8'] },
        ],
        options: ['2', '3', '4', '5'], answer: 2,
        why: 'One for the complete hand, one for tsumo, one for concealed, and one for all simples.' },
      { q: 'Your hand is all simples so far. Which of these tiles would spoil that?', options: ['m5', 'p2', 's8', 's9'], answer: 3,
        why: 'Simples are 2 to 8. A 9 is not one.' },
    ],
  },
  {
    title: 'Beyond this game',
    body: [
      'This game teaches the core of Japanese riichi mahjong, with some rules left out so you can learn the flow first. Before you sit at a real table, know what is missing.',
      'Chi. You may claim a discard from the player who plays just before you to finish a sequence.',
      'Riichi. When your concealed hand is one tile away, you can bet 1,000 points and declare it. You may no longer change your hand, and winning scores extra.',
      'A reason to win. A real hand needs at least one scoring pattern, called a yaku, such as riichi, all simples or a dragon set. Four sets and a pair alone are not enough. Here, any complete hand wins.',
      'Furiten. If you have discarded a tile that would complete your hand, you cannot win on another player\'s discard. You can still win by drawing the tile yourself.',
      'Dora. Bonus tiles are revealed each round and add han. A few special hands also break the four-sets shape, such as seven pairs.',
      'Real scoring is more detailed than the version here, and a dealer who wins keeps the deal for another round.',
    ],
    groups: [],
    quiz: [
      { q: 'In real riichi mahjong, what does a complete hand also need before it can win?', options: ['A dragon set', 'At least one scoring pattern (yaku)', 'All 14 tiles concealed', 'Nothing more'], answer: 1 },
      { q: 'What does chi let you do?', options: ['Take four of a kind', 'Swap a tile with the wall', 'Claim a discard to finish a sequence', 'Skip your discard'], answer: 2 },
      { q: 'You discarded a 3 of Dots earlier, and now you are waiting on the 3 or 6 of Dots. Under furiten, what can you not do?', options: ['Win on another player\'s discard', 'Draw from the wall', 'Win on your own draw', 'Discard again'], answer: 0 },
    ],
  },
];

class Tutorial {
  constructor(container, onFinish) {
    this.container = container;
    this.onFinish = onFinish;
    this.lessonIdx = 0;
    this.phase = 'read';   // read | quiz | done
    this.quizIdx = 0;
    this.answered = null;  // index chosen for the current question
    this.results = LESSONS.map(l => l.quiz.map(() => null)); // true/false per question
    this.container.addEventListener('click', e => this.onClick(e));
    this.render();
  }

  score() { return this.results.flat().filter(r => r === true).length; }
  total() { return this.results.flat().length; }
  lessonDone(i) { return this.results[i].every(r => r !== null); }

  renderOption(opt) {
    if (Array.isArray(opt)) return `<span class="opt-tiles">${opt.map(t => tileHTML(t)).join('')}</span>`;
    if (isTileId(opt)) return `<span class="opt-tiles">${tileHTML(opt)}</span>`;
    return `<span>${opt}</span>`;
  }

  renderGroups(lesson) {
    if (!lesson.groups.length) return '';
    return `<div class="examples">` + lesson.groups.map(g =>
      `<figure class="group"><div class="group-tiles">${g.tiles.map(t => tileHTML(t, { tag: 'button', attrs: 'data-act="inspect"' })).join('')}</div>
        <figcaption>${g.label}</figcaption></figure>`).join('') + `</div>
      <p class="tile-detail" id="tile-detail">Click any tile to see its name.</p>`;
  }

  render() {
    const steps = LESSONS.map((l, i) =>
      `<li><button class="step ${i === this.lessonIdx && this.phase !== 'done' ? 'current' : ''} ${this.lessonDone(i) ? 'done' : ''}" data-act="goto" data-i="${i}">
        <span class="step-n">${this.lessonDone(i) ? '✓' : i + 1}</span><span class="step-t">${l.title}</span></button></li>`).join('');

    let main;
    if (this.phase === 'done') {
      main = `<h1>You are ready to play</h1>
        <p class="lead">You answered ${this.score()} of ${this.total()} questions correctly. In your first round the coach shows you good moves, then steps back as you find them yourself.</p>
        <div class="lesson-actions"><button class="lk-btn primary" data-act="finish">Start a game</button>
        <button class="lk-btn" data-act="goto" data-i="0">Review the lessons</button></div>`;
    } else {
      const lesson = LESSONS[this.lessonIdx];
      main = `<h1>${lesson.title}</h1>`;
      if (this.phase === 'read') {
        main += lesson.body.map(p => `<p>${p}</p>`).join('') + this.renderGroups(lesson) +
          `<div class="lesson-actions"><button class="lk-btn primary" data-act="quiz">Check what you learned</button></div>`;
      } else {
        const q = lesson.quiz[this.quizIdx];
        const done = this.answered !== null;
        if (q.show) main += this.renderGroups({ groups: q.show });
        main += `<p class="quiz-count">Question ${this.quizIdx + 1} of ${lesson.quiz.length}</p>
          <p class="quiz-q">${q.q}</p>
          <div class="options">` + q.options.map((opt, i) => {
            const state = !done ? '' : i === q.answer ? 'right' : i === this.answered ? 'wrong' : '';
            const mark = !state ? '' : `<span class="mark" role="img" aria-label="${state === 'right' ? 'Right answer' : 'Your answer'}">${state === 'right' ? '✓' : '✕'}</span>`;
            return `<button class="option ${state}" data-act="answer" data-i="${i}" ${done ? 'disabled' : ''}>${this.renderOption(opt)}${mark}</button>`;
          }).join('') + `</div>`;
        if (done) {
          const ok = this.answered === q.answer;
          const last = this.quizIdx === lesson.quiz.length - 1;
          const nextLabel = !last ? 'Next question' : this.lessonIdx < LESSONS.length - 1 ? 'Next lesson' : 'Finish';
          main += `<p class="feedback ${ok ? 'ok' : 'no'}" role="status"><strong>${ok ? 'Correct.' : 'Not quite. The right answer is highlighted.'}</strong>${q.why ? ' ' + q.why : ''}</p>
            <div class="lesson-actions"><button class="lk-btn primary" data-act="next">${nextLabel}</button></div>`;
        }
      }
    }
    this.container.innerHTML = `<nav class="steps" aria-label="Lessons"><ol>${steps}</ol></nav><article class="lesson"><div class="shore">${lake.scene('harbour')}</div>${main}</article>`;
    if (this.answered !== null) this.container.querySelector('[data-act="next"]')?.focus();
  }

  onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const lesson = LESSONS[this.lessonIdx];
    switch (el.dataset.act) {
      case 'inspect': {
        const detail = this.container.querySelector('#tile-detail');
        if (detail) detail.textContent = tileName(el.dataset.tile);
        this.container.querySelectorAll('.tile.picked').forEach(t => t.classList.remove('picked'));
        el.classList.add('picked');
        return;
      }
      case 'goto':
        this.lessonIdx = parseInt(el.dataset.i); this.phase = 'read'; this.quizIdx = 0; this.answered = null; break;
      case 'quiz':
        this.phase = 'quiz'; this.quizIdx = 0; this.answered = null; break;
      case 'answer':
        if (this.answered !== null) return;
        this.answered = parseInt(el.dataset.i);
        this.results[this.lessonIdx][this.quizIdx] = this.answered === lesson.quiz[this.quizIdx].answer;
        break;
      case 'next':
        this.answered = null;
        if (this.quizIdx < lesson.quiz.length - 1) this.quizIdx++;
        else if (this.lessonIdx < LESSONS.length - 1) { this.lessonIdx++; this.phase = 'read'; this.quizIdx = 0; }
        else this.phase = 'done';
        break;
      case 'finish':
        this.onFinish(); return;
    }
    this.render();
    window.scrollTo({ top: 0 });
  }
}
