// main.js — app entry, view switching

document.addEventListener('DOMContentLoaded', () => {
  const tutorialView = document.getElementById('tutorial-view');
  const gameView = document.getElementById('game-view');
  const navTutorial = document.getElementById('nav-tutorial');
  const navPlay = document.getElementById('nav-play');

  let tutorial = null;
  let gameStarted = false;
  document.getElementById('brand-tile').innerHTML = tileHTML('dR');

  function showView(name) {
    tutorialView.classList.toggle('hidden', name !== 'tutorial');
    gameView.classList.toggle('hidden', name !== 'game');
    navTutorial.classList.toggle('active', name === 'tutorial');
    navPlay.classList.toggle('active', name === 'game');
  }

  navTutorial.addEventListener('click', () => showView('tutorial'));
  navPlay.addEventListener('click', () => {
    if (!gameStarted) {
      ui.init(document.getElementById('log'));
      ui.startGame();
      gameStarted = true;
    }
    showView('game');
  });

  // Start tutorial
  tutorial = new Tutorial(document.getElementById('lesson-container'), () => {
    showView('game');
    if (!gameStarted) {
      ui.init(document.getElementById('log'));
      ui.startGame();
      gameStarted = true;
    }
  });

  showView('tutorial');
});