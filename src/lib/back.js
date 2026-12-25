import { useEffect, useRef } from 'react';

// The phone's back button closes the topmost screen (scanner, PDF, its editor) and not the app.
const open = [];
let skip = 0; // steps back that a closed screen makes itself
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
    window.history.pushState({ layer: open.length }, '');
    return () => {
      if (me.gone) return;
      const i = open.indexOf(me);
      if (i >= 0) open.splice(i, 1);
      skip += 1;
      window.history.back();
    };
  }, []);
}
