import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSite } from '../lib/site.jsx';
import { getConsent, initAnalytics, pageView, setConsent } from '../lib/analytics.js';

// Shown only when Google Analytics is configured (the site's other cookies are strictly necessary).
export default function CookieConsent() {
  const site = useSite();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!site.gaId) return undefined;
    initAnalytics(site.gaId);
    if (getConsent() === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener('lapzo:open-consent', reopen);
    return () => window.removeEventListener('lapzo:open-consent', reopen);
  }, [site.gaId]);

  if (!site.gaId || !open) return null;
  const choose = (yes) => {
    setConsent(yes); setOpen(false);
    if (yes) pageView(window.location.pathname, document.title);
  };
  return (
    <div className="consent" role="dialog" aria-live="polite" aria-label="Cookie preferences">
      <p>
        We use essential cookies to keep you signed in and your cart working. With your permission we also use Google Analytics to
        understand how the site is used. It never receives your name, contact details or payment information.{' '}
        <Link to="/privacy-policy#cookies" className="link">Learn more</Link>
      </p>
      <div className="consent-actions">
        <button className="btn btn-ghost btn-sm" onClick={() => choose(false)}>Essential only</button>
        <button className="btn btn-sm" onClick={() => choose(true)}>Accept analytics</button>
      </div>
    </div>
  );
}
