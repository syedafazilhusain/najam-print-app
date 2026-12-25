import { useEffect, useRef } from 'react';

// The phone's back button closes the topmost screen (scanner, PDF, its editor) and not the app.
const open = [];
let skip = 0; // steps back that a closed screen makes itself
let gone = 0; // screens closed in this moment, whose place a new screen may take
let timer = 0;
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('popstate', () => {
    if (skip) { skip -= 1; return; }
    const top = open.pop();
    if (top) { top.gone = true; top.close.current(); }
  });
}
export function useBack(onClose) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    listen();
    const me = { close };
    open.push(me);
    // One screen in place of another keeps the step it has. Going back and forward in one breath confuses the browser.
    if (gone) gone -= 1; else window.history.pushState({ layer: open.length }, '');
    return () => {
      if (me.gone) return;
      const i = open.indexOf(me);
      if (i >= 0) open.splice(i, 1);
      gone += 1;
      clearTimeout(timer);
      timer = setTimeout(() => { if (gone) { skip += 1; window.history.go(-gone); gone = 0; } }, 0);
    };
  }, []);
}
