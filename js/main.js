// main.js — app entry, view switching

document.addEventListener('DOMContentLoaded', () => {
  const tutorialView = document.getElementById('tutorial-view');
  const gameView = document.getElementById('game-view');
  const navTutorial = document.getElementById('nav-tutorial');
  const navPlay = document.getElementById('nav-play');

  let tutorial = null;
  lake.picker(document.getElementById('light'));
  document.getElementById('shore').innerHTML = lake.scene('harbour');

  function showView(name) {
    tutorialView.classList.toggle('hidden', name !== 'tutorial');
    gameView.classList.toggle('hidden', name !== 'game');
    navTutorial.classList.toggle('active', name === 'tutorial');
    navPlay.classList.toggle('active', name === 'game');
    navTutorial.setAttribute('aria-pressed', name === 'tutorial');
    navPlay.setAttribute('aria-pressed', name === 'game');
  }

  function openPlay() {
    showView('game');
    mp.open();
  }

  navTutorial.addEventListener('click', () => showView('tutorial'));
  navPlay.addEventListener('click', openPlay);

  tutorial = new Tutorial(document.getElementById('lesson-container'), openPlay);

  // A link to a friend's table, or Play on the front door, goes straight there.
  if (mp.invitedTo() || location.search === '?play') openPlay();
  else showView('tutorial');
});
