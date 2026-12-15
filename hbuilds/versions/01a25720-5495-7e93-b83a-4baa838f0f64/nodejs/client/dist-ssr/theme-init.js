// Applies the saved (or system) colour theme BEFORE the page is painted, so there is no flash.
// To make the site always start in dark mode (ignoring the visitor's system setting) change DEFAULT_THEME to 'dark'.
(function () {
  var DEFAULT_THEME = 'system'; // 'system' | 'dark' | 'light'
  var saved = null;
  try { saved = localStorage.getItem('lapzo_theme'); } catch (e) { /* storage blocked */ }
  var theme = saved === 'light' || saved === 'dark' ? saved
    : DEFAULT_THEME === 'light' || DEFAULT_THEME === 'dark' ? DEFAULT_THEME
    : (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  document.documentElement.setAttribute('data-theme', theme);
  var tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', theme === 'light' ? '#faf6ef' : '#000000');
  var cs = document.querySelector('meta[name="color-scheme"]'); if (cs) cs.setAttribute('content', theme);
})();
