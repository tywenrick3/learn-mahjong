// main.js — sets the mahjong table

document.addEventListener('DOMContentLoaded', () => {
  lake.picker(document.getElementById('light'));
  document.getElementById('shore').innerHTML = lake.scene('harbour');
  mp.open();
});
