// brain-worker.js — looks ahead away from the page, so the board never freezes.
// Send { id, from, moves, options }, receive { id, look } or { id, error }. See search.js.
importScripts(`board.js${self.location.search}`, `search.js${self.location.search}`);
self.onmessage = ({ data }) => {
  try { self.postMessage({ id: data.id, look: search.look(data.from, data.moves, data.options) }); }
  catch (err) { self.postMessage({ id: data.id, error: String(err.message || err) }); }
};
