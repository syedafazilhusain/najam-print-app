import React, { useEffect, useRef, useState } from 'react';
import { zoomOf } from '../lib/look';

const seen = new Set(); // each section comes in once, not every time the person returns to this screen
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* One section of the home screen: its size, and the way it comes in when it is scrolled to.
   still: the picture in the design screen, where it moves only when `play` asks for it. */
export default function Sec({ id, sec, motion, still, play, children }) {
  const box = useRef(null);
  const moves = motion.on && sec.anim !== 'none';
  const [at, setAt] = useState(() => (still || !moves || seen.has(id) || calm() || !window.IntersectionObserver ? '' : 'wait'));
  useEffect(() => {
    if (at !== 'wait') return undefined;
    const io = new IntersectionObserver((l) => { if (l.some((e) => e.isIntersecting)) { seen.add(id); setAt('go'); } }, { rootMargin: '0px 0px -5% 0px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, [at, id]);
  useEffect(() => {
    if (at !== 'go') return undefined;
    const t = setTimeout(() => setAt(''), 2600);
    return () => clearTimeout(t);
  }, [at]);
  const turn = play?.id === id ? play.n : 0;
  useEffect(() => {
    if (!turn) return undefined;
    setAt('');
    const t = setTimeout(() => setAt('go'), 40); // starts again even while it is moving
    return () => clearTimeout(t);
  }, [turn]);
  return (
    <div ref={box} data-sec={id} className={`sec empty:hidden ${moves && at ? `${at} in-${sec.anim}` : ''}`} style={{ zoom: zoomOf(id, sec), '--sp': { slow: 1.7, normal: 1, fast: 0.6 }[motion.speed] }}>{children}</div>
  );
}
