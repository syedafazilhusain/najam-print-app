import React, { useEffect, useRef } from 'react';
import { FileUp } from 'lucide-react';
import { opensLine, timeLeft } from '../lib/hours';

const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export function ClosedArt({ kind, className }) {
  const name = `./art/${kind === 'break' ? 'chai' : 'sleep'}`; // the still picture shows until the moving one has loaded
  return <img src={`${name}${still ? '-still' : ''}.webp`} alt="" width="480" height="480" style={{ background: `url(${name}-still.webp) center/contain no-repeat` }} onLoad={(e) => { e.currentTarget.style.background = 'none'; }} className={className} />;
}

export const closedTitle = (L, st) => (st.kind === 'break' ? L('Short break', 'छोटा सा ब्रेक', 'چھوٹا سا بریک') : st.kind === 'holiday' ? L('Shop holiday', 'आज छुट्टी है', 'آج چھٹی ہے') : L('The shop is closed now', 'अभी दुकान बंद है', 'ابھی دکان بند ہے'));

/* Covers the home screen once each time the shop is closed. */
export default function ClosedScreen({ L, st, now, onSend, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    const key = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, []);
  const left = st.opens ? st.opens - now : 0;
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={closedTitle(L, st)} className="fixed inset-0 z-40 mx-auto max-w-lg overflow-y-auto bg-night text-white outline-none">
      <div className="safe-t safe-b flex min-h-[100dvh] flex-col items-center px-5 text-center">
        <div className="flex w-full flex-1 flex-col items-center justify-center py-4">
          <ClosedArt kind={st.kind} className="h-auto w-[min(300px,35dvh)]" />
          <h1 className="mt-4 text-[30px] leading-tight">{closedTitle(L, st)}</h1>
          {st.note && <p dir="auto" className="mt-1.5 text-[17px] text-white/85">{st.note}</p>}
          <p className="num mt-4 rounded-[20px] bg-sun px-5 py-2.5 text-[18px] font-semibold text-letter">{opensLine(L, st, now)}</p>
          {left > 0 && left < 86400000 && <p className="num mt-3 text-[15px] text-white/80">{L(`${timeLeft(L, left)} to go`, `${timeLeft(L, left)} बाकी`, `${timeLeft(L, left)} باقی`)}</p>}
        </div>
        <div className="w-full pb-5">
          <p className="mb-3 text-balance text-[16px] text-white/90">{L('You can order now. It goes to the shop when we open.', 'ऑर्डर अभी कर सकते हैं। दुकान खुलते ही पहुँच जाएगा।', 'آرڈر ابھی کر سکتے ہیں۔ دکان کھلتے ہی پہنچ جائے گا۔')}</p>
          <button type="button" onClick={onSend} className="btn min-h-[60px] w-full bg-sun text-[18px] text-letter"><FileUp size={22} />{L('Send a file now', 'अभी फ़ाइल भेजें', 'ابھی فائل بھیجیں')}</button>
          <button type="button" onClick={onClose} className="btn mt-1 min-h-[52px] w-full text-white/90">{L('See the app', 'ऐप देखें', 'ایپ دیکھیں')}</button>
        </div>
      </div>
    </div>
  );
}
