import { useEffect, useState } from 'react';
import { applyTheme, getTheme, hasSavedTheme } from '../lib/theme.js';

const Sun = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" /></svg>);
const Moon = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z" /></svg>);

// Sun/moon button. Renders the same neutral button on the server and on first load (the real theme is set
// before paint by /theme-init.js), then shows the matching icon.
export default function ThemeToggle({ label = false }) {
  const [theme, setTheme] = useState(null);

  useEffect(() => {
    setTheme(getTheme());
    const sync = (e) => setTheme(e.detail);
    window.addEventListener('lapzo:theme', sync);
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const follow = (e) => { if (!hasSavedTheme()) applyTheme(e.matches ? 'dark' : 'light', false); }; // follow the system until the visitor chooses
    mq?.addEventListener?.('change', follow);
    return () => { window.removeEventListener('lapzo:theme', sync); mq?.removeEventListener?.('change', follow); };
  }, []);

  const next = theme === 'light' ? 'dark' : 'light';
  return (
    <button type="button" className="theme-btn" onClick={() => theme && applyTheme(next)}
      aria-label={theme ? `Switch to ${next} mode` : 'Switch colour theme'} title={theme ? `Switch to ${next} mode` : 'Switch colour theme'}>
      {theme === 'light' ? <Moon /> : <Sun />}{label && <span>{theme === 'light' ? 'Dark mode' : 'Light mode'}</span>}
    </button>
  );
}
