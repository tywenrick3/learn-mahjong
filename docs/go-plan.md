# Go

The next game. 9x9 first; the code should take any board size so 13x13 and 19x19 can follow.

## The coach
- KataGo, in the browser, in a worker, as wildbg is for backgammon. It gives good moves, the expected score, and who owns each point.
- Web KaTrain (MIT) already runs KataGo's C++ as WebAssembly: 1.7 MB engine, 3.8 MB small network (g170-b6c96, CC0). A 5.6 MB network (g170e-b10c128) is the next step up.
- KataGo's own 9x9 network is far stronger and under a permissive licence, but its architecture (b18c384nbt) is about 49 MB in the general version. Too big to send to phones by default.

## What the trial found (22 December 2026)
Web KaTrain's build (commit 333e0dd) with its small network, in the desktop app's browser on a 10-core Mac.

- Speed on 9x9: ready in about 0.2 s, then 457 positions a second on one thread, 892 on two, 1,629 on four.
- Quick answers against 1,200-visit searches by the same network, 44 positions: 0.63 points lost on average at 20 visits, 0.39 at 100, 0.14 at 400. This measures haste, not the network's own blind spots.
- Life and death: right in 5 of 6 textbook positions, at 50 visits as at 1,000. It missed how to live with a bulky five, a mistake of 13 points or more, though it saw the problem one move later. So lessons need answers we know, and the coach should look again after a move before calling it good or bad.
- An easy opponent: picking among KataGo's own moves is far too strong. Swapping some of its moves for a simple beginner's (take stones, save stones, play nearby) works as a dial. Against that same beginner, half swapped wins by about 65 points, three quarters by about 60, nine tenths by about 13.
- It needs threads, so shared memory, so two headers on Go's pages: `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. Google's fonts still load with them.
- In that browser a worker could not load another worker over the network. Passing `katago.mjs` as a blob (`mainScriptUrlOrBlob`) fixes it.

The user ran the speed test on a phone on 21 December 2026: every answer, up to 400 visits, came in under a second.

Not known yet: other phones, Firefox; how the 5.6 MB network does on the position the small one missed; how the easy levels feel to a real beginner.

## Built so far
- `go/js/rules.js`: the rules, for any board size, with tests. White gets 6.5 points.
- `go/js/kata.js` and `kata-worker.js`: KataGo, 200 visits a question, answers remembered.
- `go/js/coach.js`: nudge, answer, comments after a move, and the levels. "First games" is the simple beginner; Easy and Steady swap 70% and 35% of KataGo's moves for the beginner's.
- The board, counting, taking moves back, "Show who holds what", and a friend's table through the shared shell.
- Learn: 16 lessons, 62 steps (`go/js/lessons.js`, played by `stage.js`), eight of them for after the first games. `go/test/lessons.test.js` proves the answers with the rules; `go/test/lesson-choices.test.mjs` asks KataGo about the ones that are a matter of judgement.
- Without shared memory the game still works against the beginner, without a coach.
- KataGo slows to a crawl in a background tab, because browsers hold those back. Test it in front.
- History (`go/history.html`): 10 short pieces, with the sources listed at the foot. The board drawing makes its pictures.
- Go's panel on the home page. Five panels across on a wide screen, three above two on a tablet, one column on a phone.
- Review (`go/review.html`): the last 20 finished games are kept in the browser. The ridge is how many points you were ahead, `go/js/analysis.js` prices every move, and you can try your worst moves again. 89 moves took about 10 seconds to read. The ridge is shared with backgammon (`js/ridge.js`, `css/review.css`).
- A loss of 3 points is a mistake and 12 is costly. If KataGo wanted the same move and only saw the trouble afterwards, the review says the coach missed it.

## Next
1. 13x13 and 19x19. The rules and drawing take any size; the engine is started for one size.

## Passing (22 December 2026)
A board can look settled only because KataGo expects one more move. So before passing, `kata.read` also asks how things stand after a pass, and a pass that loses a point or more is not played or advised. Over nine games against the beginner, the old rule would have given away 1,372 points in 207 passes; the moves played instead gave away 162.
