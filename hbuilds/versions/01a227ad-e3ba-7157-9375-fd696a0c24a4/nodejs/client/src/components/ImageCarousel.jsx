import { useRef, useState } from 'react';
import { useTilt } from '../lib/useTilt.js';
import ResponsiveImage from './ResponsiveImage.jsx';

const Chevron = ({ dir }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

// Arrow buttons + keyboard + touch swipe
export default function ImageCarousel({ images = [], alt = '' }) {
  const list = images.length ? images : ['/placeholder.svg'];
  const [i, setI] = useState(0);
  const start = useRef(null);
  const tilt = useTilt(3.5);
  const go = (n) => setI((n + list.length) % list.length);

  const onTouchStart = (e) => { start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e) => {
    if (!start.current) return;
    const dx = e.changedTouches[0].clientX - start.current.x;
    const dy = e.changedTouches[0].clientY - start.current.y;
    start.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? i + 1 : i - 1);
  };
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') go(i - 1);
    if (e.key === 'ArrowRight') go(i + 1);
  };

  return (
    <div className="carousel" tabIndex={0} onKeyDown={onKey} aria-roledescription="carousel">
      <div className="carousel-stage" ref={tilt} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="carousel-track" style={{ transform: `translateX(-${i * 100}%)` }}>
          {list.map((src, n) => (
            <ResponsiveImage key={src + n} src={src} alt={`${alt} - image ${n + 1}`} width={1200} height={900} sizes="(max-width: 900px) 100vw, 55vw" eager={n === 0} priority={n === 0} draggable="false" />
          ))}
        </div>
        {list.length > 1 && (
          <>
            <button type="button" className="carousel-btn left" onClick={() => go(i - 1)} aria-label="Previous image"><Chevron dir="left" /></button>
            <button type="button" className="carousel-btn right" onClick={() => go(i + 1)} aria-label="Next image"><Chevron dir="right" /></button>
            <span className="carousel-count">{i + 1} / {list.length}</span>
          </>
        )}
      </div>
      {list.length > 1 && (
        <div className="thumbs">
          {list.map((src, n) => (
            <button type="button" key={src + n} className={n === i ? 'active' : ''} onClick={() => setI(n)} aria-label={`Show image ${n + 1}`}>
              <ResponsiveImage src={src} alt="" width={78} height={60} sizes="80px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
