// The riichi scripts together, for the tests: require('./riichi-table.js')
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', '..'), queue = [];
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const all = new Function('setTimeout', 'localStorage', `${['js/tiles.js', 'js/hand.js', 'js/game.js', 'mahjong/js/think.js', 'mahjong/js/yaku.js', 'mahjong/js/riichi.js', 'mahjong/js/players.js', 'mahjong/js/riichi-coach.js'].map(read).join('\n')};
  return { RiichiEngine, riichiRules, players, guide, yaku, think, tileName, plain };`)(f => { queue.push(f); }, {});
module.exports = { ...all, queue };
