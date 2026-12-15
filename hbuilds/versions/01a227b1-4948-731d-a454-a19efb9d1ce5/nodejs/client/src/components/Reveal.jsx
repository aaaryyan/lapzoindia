import { useEffect, useRef, useState } from 'react';

// Fades and tilts content into place as it scrolls into view.
// Content is fully visible in the server-rendered HTML; only sections below the fold are hidden after load, then revealed.
export default function Reveal({ as: Tag = 'div', delay = 0, className = '', style, children, ...rest }) {
  const ref = useRef(null);
  const [phase, setPhase] = useState('visible'); // visible -> hidden -> shown

  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return undefined; // already on screen: leave as is
    setPhase('hidden');
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setPhase('shown'); io.disconnect(); } }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const cls = phase === 'visible' ? '' : phase === 'hidden' ? 'reveal' : 'reveal in';
  return <Tag ref={ref} className={`${cls} ${className}`.trim()} style={{ '--d': `${delay}ms`, ...style }} {...rest}>{children}</Tag>;
}
