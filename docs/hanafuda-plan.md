# Hanafuda: truer and deeper

A plan from 2026-12-24. Step 1 went live on 2026-12-24, step 2 on 2026-12-25.

## Where it stands

Koi-Koi for two, six rounds, with a coach, six lessons and a history page. The set values already match [Nintendo's rules][n]. Three things are missing: the hands that win when they are dealt, a full-length game, and a way to look back at a finished game.

## The rules, settled

Koi-Koi varies from table to table. We follow Nintendo's printed rules unless there is a reason not to.

| Question | Elsewhere | Us now | Plan |
|---|---|---|---|
| Four cards of one month in a hand | [Nintendo][n], [Fuda Wiki][f]: 6 points, the round ends | Dealt again | **6 points** |
| Four pairs in a hand | The same: 6 points | Nothing happens | **6 points** |
| Both players have such a hand | Fuda Wiki: nobody scores, same dealer | Not handled | **The same** |
| Four of a month on the table | Dealt again | Dealt again | Keep |
| Length | 12 rounds is standard; 6 and 3 are common | 6 | **Choose 3, 6 or 12** |
| Moon viewing and cherry viewing | Some tables leave them out | Always on | **A setting, on at first** |
| Nobody scores | Nintendo: the other player goes first. Fuda Wiki and [Etohana][e]: the same player does | The same player | Keep |
| Saying koi-koi more than once | Nintendo: once a round. Fuda Wiki: many tables allow more | As often as you like | Keep |
| Five brights, three brights | Nintendo: 10 and 5. Fuda Wiki: 15 and 6 are more common | 10 and 5 | Keep |

How often these matter, from 2,860 games the computer played against itself (17,160 rounds, quicker thinking than on the site):

- One of the two dealt hands turns up about once in 84 deals. That is about 1 game in 14 at six rounds, and 1 in 7 at twelve.
- Nobody scored in 4% of rounds.
- Somebody said koi-koi twice in 11% of rounds, so a limit of one would change play often. It isn't worth a setting yet.
- A six-round game is about 38 turns each, so twelve rounds is about 75.

## Step 1: rules, length and names

**Dealt hands.** The round ends as soon as the cards are down. Both hands are shown, with the four cards or the four pairs marked, the name of the hand and the 6 points. The 6 points are not doubled. The winner goes first next.

**New game card.** Two new choices, as Durak has: Rounds (3, 6, 12) and Moon and cherry viewing (on or off). With a friend, the host's choice counts.

**Six rounds stays the first choice.** Twelve is the traditional game, but twice as long for somebody trying it once.

**The month of the round.** Tradition gives each round a month, so the table says "Round 3 of 12, March". The cards stay the same.

**Names.** The Japanese name goes in small letters beside the English one, in the list of sets, at the end of a round and in the lessons:

| English | Japanese |
|---|---|
| Five brights | Gokō |
| Four brights | Shikō |
| Four with the rain man | Ameshikō |
| Three brights | Sankō |
| Moon viewing | Tsukimi-zake |
| Cherry viewing | Hanami-zake |
| Boar, deer, butterflies | Inoshikachō |
| Poem ribbons | Akatan |
| Blue ribbons | Aotan |
| Animals | Tane |
| Ribbons | Tanzaku |
| Plain cards | Kasu |
| Four of a month, dealt | Teshi |
| Four pairs, dealt | Kuttsuki |

**Lessons.** The last lesson mentions the dealt hands, the three lengths and that other tables play differently. No new lesson.

**What has to change in the code**

- `rules.js`: `start` takes `{ rounds, viewing }`. `deal` can end the round at once, even the last one or the very first. `sets` and `check` need the options. Games saved before this carry on as six rounds with both viewing sets.
- `think.js` and `coach.js`: both list the viewing sets themselves, so both must leave them out when they are off. The chance of winning already works for any number of rounds.
- `brain.js`: remembered answers must include the length and the setting, or a six-round answer could be given in a twelve-round game.
- `play.js`: "after six rounds" is written into the result. The dealing animation only runs when play follows, so a dealt hand needs its own path: cards down first, then the result.

**Done when**

- Tests cover each dealt hand, both at once, in the first and last rounds, and a friend's table.
- A saved six-round game from today's site carries on.
- With viewing off, no hint, score or list mentions either set.
- Checked at phone, tablet and desktop widths. The longer names must not widen the list on a phone.

## Step 2: looking back at a game

**Done.** Built 2026-12-25. As planned, with a list of every time you had a set and stopped or played on. The coach's grades were checked against 12 times the thinking: none of the choices it called best was a mistake, in 474 choices.

The same page as cribbage has: the ridge, every turn, the costly choices and another try at them.

- **Keeping games.** Each deal and every choice goes into a log, as in cribbage, and the last 20 games are kept on the device. Games finished before this ships can't be opened.
- **Hidden cards.** The log holds both hands, so a player's view must leave it out until the game is over. A test checks this for friends' games.
- **Fair judging.** Each choice is judged on what that player could see, using the same thinking as the coach. Koi-koi or stop gets its own mark, since it is the most interesting choice in the game.
- **Speed.** Reading one six-round game (51 choices) took 1.2 seconds on this Mac. A phone will be slower and twelve rounds is double, so the page fills in as it reads.
- **Files.** New `review.html`, `analysis.js` and `review.js`. The drawing and the coach's words move out of `play.js` into a shared `talk.js`, as in cribbage.

**Done when** a saved game replays to the same score, no choice is judged on cards the player couldn't see, and the page matches the other four reviews.

## Step 3: a level in the middle

Relaxed picks its best card about half the time and a lesser one otherwise. Always taking the best one gives a ready-made middle level, called Steady as in Go.

| Games played | Result |
|---|---|
| Steady against Relaxed (6,427) | Steady won 67% |
| Steady against Strong (249) | Steady won 39%, give or take 6 |
| Relaxed against Strong (241) | Relaxed won 25%, give or take 6 |

Strong was playing with about a quarter of its usual thinking here, so the real one may be a little further ahead. Measure again at full strength before shipping.

## Left out for now

- **Cards of the month** (4 points for all four cards of the round's month). A nice extra for twelve rounds, but Nintendo's rules don't have it.
- **Other multipliers**, and paying points from one player to the other.
- **Other games with the same cards**: Hana-awase, Hachi-hachi, Go-Stop. Each is a new game with its own coach.
- **A scoreboard for the coach's words**, as cribbage and Go have. Worth doing after the review.

## Order

Each step can go live by itself. Step 1 comes first, because games kept for step 2 should record the rounds and settings from the start.

[n]: https://www.nintendo.com/jp/others/hanafuda_kabufuda/howtoplay/koikoi/index.html
[f]: https://fudawiki.org/en/hanafuda/games/koi-koi
[e]: https://etohana-koikoi.com/rule/
