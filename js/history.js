// history.js — puts the scenery and the game's own pieces into a history page.
// <div class="row" data-show="a b c"> is filled with piece('a'), piece('b')…
// A / among them starts a new line. <div class="hs-pic" data-scene="wheat"> gets a drawn scene (scenes.js).

const story = (place, piece) => {
  lake.picker(document.getElementById('light'));
  document.getElementById('scene').innerHTML = lake.scene(place);
  document.querySelectorAll('[data-show]').forEach(row => { row.innerHTML = row.dataset.show.split(' ').map(t => t === '/' ? '<i class="hs-break"></i>' : piece(t)).join(''); });
  document.querySelectorAll('[data-scene]').forEach(el => { el.innerHTML = scenes.draw(el.dataset.scene); });
};
