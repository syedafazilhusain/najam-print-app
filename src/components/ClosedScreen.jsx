import React, { useEffect, useRef } from 'react';
import { useBack } from '../lib/back';
import { FileUp } from 'lucide-react';
import { isNight, opensLine, timeLeft } from '../lib/hours';
import { useLine } from '../lib/lines';

const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export function Moving({ name, className, ...size }) {
  // the still picture shows until the moving one has loaded
  return <img src={`./art/${name}${still ? '-still' : ''}.webp`} alt="" {...size} style={{ background: `url(./art/${name}-still.webp) center/contain no-repeat` }} onLoad={(e) => { e.currentTarget.style.background = 'none'; }} className={className} />;
}
/* Small one on the home screen: asleep at night, with tea by day. */
export const ClosedArt = ({ st, now, className }) => <Moving name={st.kind !== 'break' && isNight(now) ? 'sleep' : 'chai'} width="480" height="480" className={className} />;

export const closedTitle = (L, st) => (st.kind === 'break' ? L('Short break', 'छोटा सा ब्रेक', 'چھوٹا سا بریک') : st.kind === 'holiday' ? L('Shop holiday', 'आज छुट्टी है', 'آج چھٹی ہے') : L('The shop is closed now', 'अभी दुकान बंद है', 'ابھی دکان بند ہے'));

/* The app blurs and Kagzu walks through: yawning and stretching at night, strolling with tea by day. */
export default function ClosedScreen({ L, st, now, canOrder, onSend, onClose }) {
  const ref = useRef(null);
  const night = st.kind !== 'break' && isNight(now);
  // A holiday with a reason gets no joke: the reason may be a sad one.
  const line = useLine(L, st.note ? '' : st.kind === 'break' ? 'break' : st.kind === 'holiday' ? 'holiday' : night ? 'night' : 'day');
  useBack(onClose);
  useEffect(() => {
    ref.current?.focus();
    const key = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, []);
  const left = st.opens ? st.opens - now : 0;
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={closedTitle(L, st)} className="fixed inset-0 z-40 mx-auto max-w-lg overflow-y-auto overflow-x-hidden bg-night/75 text-white outline-none backdrop-blur-[6px]">
      <div className="safe-t safe-b flex min-h-[100dvh] flex-col items-center text-center">
        <div className="flex w-full flex-1 flex-col items-center justify-center py-4">
          {line && <p dir="auto" className="text-balance px-6 text-[27px] font-semibold leading-tight text-sun [[lang=ur]_&]:leading-[1.8]">{line}</p>}
          <Moving name={night ? 'walk-night' : 'walk-day'} width="540" height="504" className="mt-3 h-auto w-[min(100%,42dvh)] [mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)]" />
          <h1 className="mt-3 px-5 text-[21px] leading-tight">{closedTitle(L, st)}</h1>
          {st.note && <p dir="auto" className="mt-1.5 px-5 text-[17px] text-white/90">{st.note}</p>}
          <p className="num mx-5 mt-3 rounded-[20px] bg-white px-5 py-2.5 text-[18px] font-semibold text-letter">{opensLine(L, st, now)}</p>
          {left > 0 && left < 86400000 && <p className="num mt-2.5 text-[15px] text-white/85">{L(`${timeLeft(L, left)} to go`, `${timeLeft(L, left)} बाकी`, `${timeLeft(L, left)} باقی`)}</p>}
        </div>
        <div className="w-full px-5 pb-5">
          <p className="mb-3 text-balance text-[15px] text-white/90">{!canOrder ? L('Orders start when we open. Till then, see the rates.', 'ऑर्डर दुकान खुलने पर शुरू होंगे। तब तक रेट देख लें।', 'آرڈر دکان کھلنے پر شروع ہوں گے۔ تب تک ریٹ دیکھ لیں۔') : L('You can order now. It goes to the shop when we open.', 'ऑर्डर अभी कर सकते हैं। दुकान खुलते ही पहुँच जाएगा।', 'آرڈر ابھی کر سکتے ہیں۔ دکان کھلتے ہی پہنچ جائے گا۔')}</p>
          {canOrder && <button type="button" onClick={onSend} className="btn min-h-[60px] w-full bg-sun text-[18px] text-letter"><FileUp size={22} />{L('Send a file now', 'अभी फ़ाइल भेजें', 'ابھی فائل بھیجیں')}</button>}
          <button type="button" onClick={onClose} className={`btn w-full ${canOrder ? 'mt-1 min-h-[52px] text-white' : 'min-h-[60px] bg-sun text-[18px] text-letter'}`}>{canOrder ? L('See the app', 'ऐप देखें', 'ایپ دیکھیں') : L('See the rates', 'रेट देखें', 'ریٹ دیکھیں')}</button>
        </div>
      </div>
    </div>
  );
}
