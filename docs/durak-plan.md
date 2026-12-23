# Durak

The seventh game: two players, against the computer or a friend.

- **Rules** (`durak/js/rules.js`): 36 cards, throwing in, six attacks at most. Passing an attack back is a setting, off by default. With a friend, the host's choice counts.
- **Coach** (`think.js`, `coach.js`, `brain.js`): while there is a deck it deals out the unseen cards many ways and plays each move to the end. Once the deck is gone it works out the ending exactly, up to a limit. It uses only what its own seat may know.
- **Cards** (`js/cards.js`): shared with cribbage.
- **Scenery**: `birch` in `js/lake.js`. When you are out first, the house lights up and birch leaves drift down.
- **Learn**: nine lessons. `durak/test/lessons.test.js` puts every answer to the rules.
- **History**: every claim has a source at the foot of the page.
- **Left out**: swapping the six of trumps for the turned-up card, partners, more than two players, and a review of finished games.
