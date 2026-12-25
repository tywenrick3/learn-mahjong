# Table Sense: backgammon implementation plan

**Goal:** play backgammon against the computer or a friend, then get a review
that shows which moves cost you and why.

## Decisions
- The project is called **Table Sense** (it began as Mahjong Teacher). The
  Raspberry Pi folder and service, and the browser storage keys, keep their old
  names for now: players never see them, and changing them could break deploys
  or forget saved names.
- One project and one site, with a folder per game. Backgammon lives in
  `backgammon/`. Mahjong stays where it is until its files need to move.
- Share only the relay (`server.py`, `js/net.js`) and, later, the lobby. No
  general game framework until there is a third game.
- Plain JavaScript with no build step, like mahjong. The one compiled piece is
  the wildbg engine, checked in as built files and rebuilt with a script.
- The engine judges moves, our code finds the reasons, and templates word them.
  An AI model may later rephrase or answer questions, using only those facts.
- Every roll and move is recorded from the first playable version.

- The look is **Still Lake** (`css/lake.css`, `js/lake.js`): flat colour like a
  landscape print, scenery around the play area, paper and ink pieces, four
  times of day. Coach red is only for what the coach points at. Each new game
  gets its own place. The explorations are in `art-*.html`.

- **Feel.** Dice are thrown by hand (`dice.js`): the game picks the numbers
  first and the throw is turned to land on them, so a flick never changes a
  roll. Checkers can be dragged or tapped. Sounds are chosen in `js/sound.js`. Mahjong's
  shuffle, walls, deal, draws, discards, calls and wins are animated in
  `js/motion.js`, which only watches the table and never changes the game.

## Conventions
A position is 26 numbers, always seen by the player about to move, matching
wildbg: points 1-24 at their index, that player's bar at 25, the opponent's bar
at 0. Positive counts are the mover's checkers, negative the opponent's. The
mover travels from 24 down to 1. After a turn the position is flipped.

## Steps
1. **Done. Engine test.** wildbg runs in a browser, gives sensible answers on known
   positions, and is fast enough to review a whole game.
2. **Done. Rules.** Every legal turn for a roll, bearing off, wins and gammons.
   *Done when* the tests pass and the legal positions match wildbg's on
   thousands of random positions.
3. **Built. Playable board.** Solo game against the computer, with undo before
   confirming, and a saved record of the game.
   *Done when* a full game can be finished on desktop and phone.
4. **Built. Review.** `review.html`: the scenery becomes a graph of your chance
   of winning, dice and moves are weighed apart, and you can try your three
   costliest moves again before being shown the answer. `js/analysis.js` does the
   sums. Luck is the best play of a roll compared with the chances just before it,
   which needs one engine answer per turn; averaging all 21 rolls took over a
   minute and came out within about 0.03 points of it.
   *Still to do:* show friends here.
5. **Friend tables.** Done. `js/table.js` keeps the whole game in both
   browsers, checks every move, and recovers from dropouts; `js/friends.js` is
   the invitation. One browser rolls the dice, which is fine among friends but
   is not cheat-proof. The coach stays out of friend games.
6. **Learn, next after the review.** Backgammon gets Learn and Play side by side,
   like mahjong. Learn starts from zero for someone who has never seen a board,
   with practice on the real board, and leads into a first game. This is the
   heart of the site, not an extra: every game needs it.
   *Done when* a complete beginner can go from the first lesson to finishing a
   game without outside help.
   **Front door, alongside Learn.** The home page is a game selector, not
   mahjong itself: one Still Lake landscape where each game is a place you step
   into (harbour for mahjong, mountain lake for backgammon), with Learn and Play
   on each and room for the games to come.
7. **Done. Doubling cube**, with review of double and take decisions.
   **Built. Matches** to 3, 5 or 7 points, against the computer or a friend, with one
   game without doubling when someone needs a single point. `js/cube.js` turns the
   chances of a game into the chance of winning the match, with the published
   Kazaross-XG2 table, and the coach, the computer and the review all use it for
   doubles and for moves. In a simplified game where only the cube choices differ,
   the side that knew the score won 51.4% of matches to 3, 52.5% to 5 and 53.1% to 7.
8. **Later: playing strangers.** Matchmaking needs the server to roll the dice
   and check every move, so nobody can cheat, plus accounts, ratings and an
   answer to people who quit. The relay is capped at 50 tables (`MAX_ROOMS`).
   Nothing has been load-tested; thousands of players would mean moving the
   relay off the Pi.
9. **Later:** habits across games, AI follow-up questions, and a similar review
   for mahjong.

## Move grades (to tune once there are real games)
Equity lost compared with the best move: under 0.02 best, under 0.05 fine,
under 0.10 mistake, 0.10 or more blunder. Forced moves are not graded.

## Risks
- wildbg is labelled alpha. The rules check in step 2 also tests its move list.
- Its scores and grades are estimates; close calls should be worded that way.

## The front door, cribbage and hanafuda (December 2026)

- `/` is the game selector (`js/home.js`). Mahjong moved to `/mahjong/`; old friend links with `?room=` at `/` are sent on.
- Every game has Learn beside Play. `js/learn.js` runs the steps; backgammon draws them on its board, the card games use `js/learn-cards.js`.
- The two card games share `js/duel.js` (the table: alone, or with a friend) and `js/shell.js` (the screen). A new two-player card game needs `rules.js`, `coach.js`, `draw.js`, `play.js` and `lessons.js`.
- With a friend, the first person's browser runs the card game and sends the other only what they may see. The host's own browser does hold both hands, so a tampered one could look, as in mahjong. Fixing that means the server running the game.
- Cribbage: to 121, a skunk counts as two games in the tally with a friend, no muggins. Throws are valued exactly, with `crib-table.js` made by `test/make-crib-table.js`.
- Hanafuda: Koi-Koi, six rounds, 7 or more doubles, points double if the other player had said koi-koi. No instant wins from the deal; such deals are dealt again only for four of a month.
- Mahjong's lessons now use the same page (`mahjong/learn.html`, `mahjong/js/lessons.js`); the old read-then-quiz lessons are gone.

## Playtest fixes and History (December 2026)

- Mahjong is a game of four rounds. A round alone is kept in `localStorage` (`ts-mahjong-game`), a shared table in the host's tab (`ts-mahjong-table`), so a reload carries on. `MahjongEngine.usable` checks a kept table before it is used.
- `lake.ask` asks before a game under way is thrown away, in all four games.
- Screens: laptops down to 1024x700 and 1280x650, phones from 320 wide upright, and phones held sideways (`max-height: 480px`), where the table is on the left and the coach on the right. The scenery shrinks first, then the cards.
- Every game has a History tab (`history.html`, `css/history.css`, `js/history.js`), plain HTML with its sources at the foot. `data-show` rows are filled with the game's own pieces.
- Stepping away from a friend's table: `net.table(key)` finds the table this tab is at, from the link or from what the tab kept, so Play always goes back to it. A returning guest names the old host when it joins (`&host=`), so an empty table waits for the browser that has the game.
