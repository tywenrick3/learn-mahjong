// answers.js — is this move what a lesson asked for? Used by the stage and by the test.
const rightMove = (step, text, B = board, C = coach) => {
  const p = new B.Position(step.fen), m = p.read(text), side = p.turn;
  if (step.play === 'any') return true;
  p.make(m);
  if (step.play === 'mate') return p.check() && !p.legal().length;
  if (step.play === 'safe') return !C.loose(p, side).some(x => x.piece === 5) && !p.legal().some(r => { p.make(r); const over = p.check() && !p.legal().length; p.undo(); return over; });
  if (step.play === 'unharmed') return !C.loose(p, side).length;
  return step.play.split(' ').includes(text);
};
if (typeof module !== 'undefined') module.exports = rightMove;
