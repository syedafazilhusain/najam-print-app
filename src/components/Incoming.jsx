import React, { useEffect, useRef, useState } from 'react';
import { useBack } from '../lib/back';
import Reasons from './Reasons';
import { Check, Phone, X } from 'lucide-react';
import { getSignedDownloadUrl } from '../lib/supabase';
import { ringLoud, triggerVibration } from '../utils/notify';
import { formatINR } from '../utils/pdfUtils';
import { describeItem } from './BillModal';
import DeliveryBox from './DeliveryBox';
import { VoicePlayer } from './Voice';

/* Full-screen question for each new order. It rings until someone answers, for up to a minute. */
export default function Incoming({ order: o, count, should, sound, decide, later, pickup, note }) {
  const box = useRef(null);
  const [no, setNo] = useState(false);
  const [why, setWhy] = useState('');
  useEffect(() => { setNo(false); setWhy(''); }, [o.id]);
  useBack(() => (no ? setNo(false) : later()));
  useEffect(() => { box.current?.focus(); }, [o.id]);
  useEffect(() => {
    if (!sound) return undefined;
    let left = 12;
    const ring = () => { if (document.visibilityState === 'visible') { ringLoud(); triggerVibration(); } };
    ring();
    const t = setInterval(() => { left -= 1; if (left <= 0) clearInterval(t); else ring(); }, 5000);
    return () => clearInterval(t);
  }, [o.id, sound]);

  return (
    <div ref={box} tabIndex={-1} role="alertdialog" aria-modal="true" aria-label={`New order ${o.code}`} className="safe-t fixed inset-0 z-[55] overflow-y-auto bg-c1 text-letter outline-none">
      <div className="mx-auto flex min-h-full max-w-lg flex-col p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-[28px]">New order</h1>
          {count > 1 && <span className="num rounded-full bg-white/60 px-3 py-1 text-[15px] font-semibold">{count} waiting</span>}
        </div>
        <img src="./art/printer.webp" alt="" className="pop mx-auto h-[150px]" />
        <div className="mt-2 rounded-[32px] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><p className="break-words text-[21px] font-semibold leading-tight" dir="auto">{o.customerName}</p><p className="num mt-1 text-[15px]">{o.code}</p></div>
            <p className="num shrink-0 text-[34px] font-semibold leading-none">₹{formatINR(o.totalAmount)}</p>
          </div>
          {should != null && <p className="num mt-3 rounded-2xl bg-c1 px-3 py-2 font-semibold">By your rates this should be ₹{formatINR(should)}. You can change the price after you approve.</p>}
          <ul className="mt-4 space-y-2 border-t border-letter/15 pt-3">
            {o.items.map((it) => <li key={it.id}><p className="font-semibold leading-snug">{describeItem(it)}</p><p className="truncate text-[14px] opacity-70">{it.fileName}</p></li>)}
          </ul>
          {pickup && <p className="num mt-3 rounded-2xl bg-c2 px-3 py-2 font-semibold">{o.delivery ? 'Deliver' : 'Coming'} {pickup}</p>}
          {o.delivery && <div className="mt-2"><DeliveryBox d={o.delivery} /></div>}
          {note && <p className="mt-2 break-words rounded-2xl bg-c4 px-3 py-2" dir="auto">{note}</p>}
          {o.voicePath && <div className="mt-2"><VoicePlayer path={o.voicePath} label="Voice note from the customer" getUrl={() => getSignedDownloadUrl('owner', o.voicePath)} /></div>}
          {o.customerPhone && <a href={`tel:${o.customerPhone}`} className="btn num mt-3 w-full border border-letter/20"><Phone size={18} />{o.customerPhone}</a>}
        </div>
        <div className="safe-b sticky bottom-0 mt-auto bg-c1 pt-5">
          {no ? <div className="rounded-[26px] bg-white/45 p-4"><p className="mb-2.5 text-[17px] font-semibold">Why? The customer will read this.</p><Reasons light value={why} onChange={setWhy} />
            <div className="mt-3 grid grid-cols-2 gap-3"><button type="button" className="btn min-h-[58px] bg-white" onClick={() => setNo(false)}>Go back</button><button type="button" className="btn min-h-[58px] bg-[#BE1E34] text-white" onClick={() => decide(o, 'cancelled', why)}>Reject order</button></div></div> : <div className="grid grid-cols-[1fr_1.6fr] gap-3">
            <button type="button" className="btn min-h-[72px] bg-white text-[18px] text-[#BE1E34]" onClick={() => setNo(true)}><X size={24} />Reject</button>
            <button type="button" className="btn min-h-[72px] bg-letter text-[20px] text-white" onClick={() => decide(o, 'accepted')}><Check size={26} />Approve</button>
          </div>}
          <button type="button" className={`btn w-full ${no ? 'hidden' : ''}`} onClick={later}>Decide later</button>
        </div>
      </div>
    </div>
  );
}
