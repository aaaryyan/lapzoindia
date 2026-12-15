import { useEffect, useRef } from 'react';
import { supportsWebGL } from '../lib/webgl.js';

// Fixed 3D backdrop behind every storefront page. Loaded on demand; silently skipped if WebGL
// is unavailable or the visitor has Data Saver on.
export default function Backdrop3D() {
  const ref = useRef(null);
  useEffect(() => {
    if (navigator.connection?.saveData || !supportsWebGL()) return undefined;
    let api; let cancelled = false;
    import('../three/backdropScene.js').then((m) => {
      if (cancelled || !ref.current) return;
      try { api = m.mountBackdrop(ref.current, { reducedMotion: !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches }); }
      catch (e) { console.warn('3D backdrop disabled:', e.message); }
    }).catch(() => {});
    return () => { cancelled = true; api?.dispose(); };
  }, []);
  return <div className="backdrop-3d" ref={ref} aria-hidden="true" />;
}
