import { useEffect, useRef } from 'react';

// Things that use a sideways finger themselves: rows of cards, sliders, writing boxes, anything open on top.
const busy = (el, end, layer) => {
  if (el.closest?.('input, textarea, select, audio') || (!layer && el.closest?.('video, canvas')) || (el.closest?.('[role="dialog"]') || null) !== (layer ? end : null)) return true;
  for (let n = el; n && n !== end; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
  return false;
};

/* Swipe sideways to the next or the previous screen. area: where the finger may be; page: what moves with it.
   layer: the area is itself a screen on top (the scanner). */
export function useSwipe(area, page, go, on, layer) {
  const run = useRef(go);
  run.current = go;
  useEffect(() => {
    const box = area.current;
    if (!on || !box) return undefined;
    let from = null; // { x, y, t, on }
    const put = (x, back) => {
      const p = page.current;
      if (!p) return;
      p.style.transition = back ? 'transform .2s ease-out, opacity .2s' : 'none';
      p.style.transform = x ? `translateX(${x}px)` : '';
      p.style.opacity = x ? String(1 - Math.min(0.5, Math.abs(x) / 500)) : '';
    };
    const drop = () => { if (from?.on) put(0, true); from = null; };
    const down = (e) => {
      drop();
      if (e.touches.length !== 1 || busy(e.target, box, layer) || (!layer && document.querySelector('[role="dialog"][aria-modal="true"]'))) return;
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), on: false };
    };
    const move = (e) => {
      if (!from) return;
      if (e.touches.length !== 1) { drop(); return; }
      const x = e.touches[0].clientX - from.x;
      const y = e.touches[0].clientY - from.y;
      if (!from.on) {
        if (Math.abs(y) > 12 && Math.abs(y) > Math.abs(x) * 0.7) { from = null; return; } // scrolling the page
        if (Math.abs(x) < 14 || Math.abs(x) < Math.abs(y) * 1.6) return;
        from.on = true;
      }
      put(run.current(Math.sign(x), true) ? x : x * 0.18); // at the last screen it only gives a little
    };
    const up = (e) => {
      if (!from?.on) { from = null; return; }
      const x = e.changedTouches[0].clientX - from.x;
      const far = Math.abs(x) > 90 || (Math.abs(x) > 40 && Math.abs(x) / (Date.now() - from.t) > 0.45);
      const ok = far && run.current(Math.sign(x), true);
      put(0, !ok);
      from = null;
      if (ok) run.current(Math.sign(x));
    };
    const o = { passive: true };
    box.addEventListener('touchstart', down, o);
    box.addEventListener('touchmove', move, o);
    box.addEventListener('touchend', up, o);
    box.addEventListener('touchcancel', drop, o);
    return () => { box.removeEventListener('touchstart', down); box.removeEventListener('touchmove', move); box.removeEventListener('touchend', up); box.removeEventListener('touchcancel', drop); };
  }, [on]);
}
