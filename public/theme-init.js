// Applies the saved theme before first paint (external file so the CSP can forbid inline scripts).
(function () {
  try {
    var s = JSON.parse(localStorage.getItem('ycp.settings') || '{}');
    var t = s.theme || 'system';
    var dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');
  } catch (e) {}
})();
