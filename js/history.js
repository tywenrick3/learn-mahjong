// history.js — puts the scenery and the game's own pieces into a history page.
// <div class="row" data-show="a b c"> is filled with piece('a'), piece('b')…

const story = (place, piece) => {
  lake.picker(document.getElementById('light'));
  document.getElementById('scene').innerHTML = lake.scene(place);
  document.querySelectorAll('[data-show]').forEach(row => { row.innerHTML = row.dataset.show.split(' ').map(piece).join(''); });
};
