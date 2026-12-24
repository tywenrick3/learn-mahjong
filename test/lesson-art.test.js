// The small pictures in the lesson lists: one for each lesson, whole, in colours that both the pale and the done version have
const fs = require('fs'), art = require('../js/lesson-art.js');
let failures = 0;
const assert = (ok, what) => { if (ok) console.log('ok  ', what); else { failures++; console.log('FAIL', what); } };
global.draw = new Function(`${fs.readFileSync('chess/js/draw.js', 'utf8')}; return draw;`)(); // the chess pictures use the pieces of its board
const css = fs.readFileSync('css/learn.css', 'utf8');
for (const game of ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak']) {
  const n = art.count(game), page = fs.readFileSync(`${game}/learn.html`, 'utf8');
  assert(/js\/lesson-art\.js"><\/script>\s*<script src="\.\.\/js\/learn\.js"/.test(page) === n > 0, `${game}: the page loads the pictures only if it has some`);
  if (!n) { assert(art.draw(game, 0) === '', `${game}: no pictures yet`); continue; }
  const lessons = (fs.readFileSync(`${game}/js/lessons.js`, 'utf8').match(/^\s*\{ (?:later: true, )?title: '[^']+',(?: later: true,)? steps: \[/gm) || []).length;
  assert(lessons === n, `${game}: ${n} pictures for ${lessons} lessons`);
  const all = Array.from({ length: n }, (_, i) => art.draw(game, i));
  assert(all.every(x => x && !/NaN|undefined|null|\[object/.test(x)) && new Set(all).size === n, `${game}: whole and all different`);
  assert([...all.join('').matchAll(/var\((--l-\w+)\)/g)].every(m => css.split(`${m[1]}:`).length === 3), `${game}: every colour has a pale one`);
  assert(art.draw(game, n) === '', `${game}: nothing beyond the last lesson`);
}
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
