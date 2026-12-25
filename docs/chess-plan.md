# Chess

The sixth game. chess.com already does strength, ratings and streaks well, so this one is for learning beside a coach: no ratings, streaks or clocks.

## Built (22 December 2026, on `feat/chess`)
- `chess/js/board.js`: positions and moves, checked against the published move counts. `rules.js` is the game for the shared shell: mate, stalemate, third repeat, fifty moves, too few pieces, agreed draws.
- `chess/js/search.js`: our own small engine, in a worker (`brain-worker.js`, `brain.js`). 220,000 positions a question, about 0.3 s on a 10-core Mac. Nothing to download.
- `chess/js/coach.js`: a nudge first, the move only when asked again; comments after a move; seven levels. On 25 December 2026 they were measured in nearly 3,000 games, against each other and against Maia, which learned from people's games. On the Lichess rapid scale: First games about 900, Easy 1050, Steady 1250, Hard 1550, Harder 1850, Expert 2150, and Strongest (`strong`) too good for Maia to place. Expect to be 100 to 150 out, more for the two easiest. Measure again if `search.js` or `LEVELS` changes.
- Grades go by how much a move lowers your chance of winning: 10 points is a mistake, 22 is costly.
- Learn: 16 lessons, 62 steps. The first ten teach the rules; six more come after the first games (25 December 2026), with several-move steps (`line`). `chess/test/lessons.test.js` proves the answers with the rules.
- History: `chess/history.html`, with its sources at the foot.
- Review: the last 20 finished games. A 78-move game took about 10 seconds to read.
- Practice: your costliest moves from reviewed games come back as positions to try. One you solve is not asked again (`ts-chess-solved`). Only reviewed games count.
- Six panels on the home page: six across, then 3x2, 2x3, and one column.

## Not known yet
- How the easy levels feel to a real beginner.
- Real phones and Safari. The engine's speed there has not been measured.
