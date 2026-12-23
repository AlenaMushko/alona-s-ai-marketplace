// Applies the stored theme before first paint (search-cards/AC-24). A same-origin file, so script-src 'self' holds.
// Only `atlas` or `graphite` is ever stored; anything else is ignored. Storage may throw, so every access is guarded.
(function () {
  var theme = null;
  try {
    var v = window.localStorage.getItem('theme');
    if (v === 'atlas' || v === 'graphite') theme = v;
  } catch (e) { /* storage blocked */ }
  if (!theme) theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'graphite' : 'atlas';
  document.documentElement.setAttribute('data-concept', theme);
})();
