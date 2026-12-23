// brain-worker.js — thinks away from the page, so the table never freezes.
// Send { id, view }, receive { id, rated } or { id, error }. See think.js.
importScripts(...['rules.js', 'crib-table.js', 'win-table.js', 'think.js'].map(f => f + self.location.search));
self.onmessage = ({ data }) => {
  try { self.postMessage({ id: data.id, rated: think.rate(data.view) }); }
  catch (err) { self.postMessage({ id: data.id, error: String(err.message || err) }); }
};
