import { useEffect, useRef } from 'react';

// The phone's back button closes the topmost screen (scanner, PDF, its editor) and not the app.
const open = [];
let skip = 0; // steps back that a closed screen makes itself
let gone = 0; // screens closed in this moment, whose place a new screen may take
let timer = 0;
let listening = false;
let waiting = 0; // a screen that is about to take its place again
// The Android app asks this on every press of the back button: true when the page has closed something itself.
if (typeof window !== 'undefined') window.__najamBack = () => { if (!open.length) return waiting > 0; window.history.back(); return true; };
function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('popstate', () => {
    if (skip) { skip -= 1; return; }
    const top = open.pop();
    if (!top) return;
    top.gone = true;
    top.close.current();
    // It went one step back inside itself, or cannot close now: the next press comes to it again.
    waiting += 1;
    setTimeout(() => { waiting -= 1; if (top.live) { top.gone = false; open.push(top); window.history.pushState({ layer: open.length }, ''); } }, 120);
  });
}
export function useBack(onClose) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    listen();
    const me = { close, live: true };
    open.push(me);
    // One screen in place of another keeps the step it has. Going back and forward in one breath confuses the browser.
    if (gone) gone -= 1; else window.history.pushState({ layer: open.length }, '');
    return () => {
      me.live = false;
      if (me.gone) return;
      const i = open.indexOf(me);
      if (i >= 0) open.splice(i, 1);
      gone += 1;
      clearTimeout(timer);
      timer = setTimeout(() => { if (gone) { skip += 1; window.history.go(-gone); gone = 0; } }, 0);
    };
  }, []);
}

/* Something that is no window of its own (a tab, a page of settings) but should also go back with the phone's button. */
export function Back({ go }) { useBack(go); return null; }
