// Colour theme: "dark" (default look) or "light". The choice is remembered in this browser.
const KEY = 'lapzo_theme';

export function getTheme() {
  return typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

export function applyTheme(theme, remember = true) {
  document.documentElement.setAttribute('data-theme', theme);
  if (remember) { try { localStorage.setItem(KEY, theme); } catch { /* storage blocked */ } }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#faf6ef' : '#000000');
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme);
  window.dispatchEvent(new CustomEvent('lapzo:theme', { detail: theme }));
}

export const hasSavedTheme = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
