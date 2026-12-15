import { useEffect, useRef, useState } from 'react';
import { supportsWebGL } from '../lib/webgl.js';

// Static artwork shown when WebGL is unavailable (old devices, blocked GPU, 3D disabled)
const Fallback = () => (
  <div className="hero-fallback">
    <svg viewBox="0 0 400 300" fill="none" stroke="#f28c1b" strokeWidth="2" strokeLinejoin="round">
      <circle cx="200" cy="150" r="130" opacity=".35" />
      <circle cx="200" cy="150" r="100" opacity=".2" />
      <rect x="110" y="80" width="180" height="115" rx="6" />
      <path d="M85 215h230l-16 16H101z" />
      <text x="200" y="146" textAnchor="middle" fill="#fdf3e6" stroke="none" fontFamily="Georgia, serif" fontSize="22" letterSpacing="5">LAPZO</text>
    </svg>
  </div>
);

// Interactive 3D laptop. three.js is loaded on demand so the rest of the site stays light.
export default function Hero3D() {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let api; let cancelled = false;
    if (!supportsWebGL()) { setFailed(true); return undefined; }
    import('../three/laptopScene.js')
      .then((m) => {
        if (cancelled || !ref.current) return;
        try {
          api = m.mountLaptop(ref.current, {
            reducedMotion: !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
            onFail: () => setFailed(true),
          });
        } catch (e) { console.warn('3D view disabled:', e.message); setFailed(true); }
      })
      .catch((e) => { console.warn('3D view could not load:', e.message); setFailed(true); });
    return () => { cancelled = true; api?.dispose(); };
  }, []);

  return <div className="hero-3d" ref={ref} aria-hidden="true">{failed && <Fallback />}</div>;
}
