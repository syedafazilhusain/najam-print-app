import React, { useEffect, useState } from 'react';
import { Loader2, Megaphone, Trash2 } from 'lucide-react';
import { fetchOffers, removeOffer, sendOffer } from '../lib/supabase';
import { Labelled, Segmented } from '../ui';
import { formatDateTime } from '../utils/pdfUtils';

/* One message to every customer: a notification, and a card on top of their app until it ends. */
export default function Offers() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [days, setDays] = useState(3);
  const [step, setStep] = useState('write'); // write | sure | sending
  const [msg, setMsg] = useState('');
  const [list, setList] = useState([]);
  const load = () => fetchOffers('owner', true).then(setList).catch(() => {});
  useEffect(() => { load(); }, []);
  const send = async () => {
    setStep('sending');
    try {
      await sendOffer({ title: title.trim(), body: body.trim(), days });
      setTitle(''); setBody(''); setMsg('Sent to all customers.');
      load();
    } catch (e) { setMsg(`Not sent: ${e.message}`); }
    setStep('write');
  };
  return (
    <section className="panel space-y-4 p-4">
      <div><h2 className="text-xl">Send an offer</h2><p className="mt-1 text-[15px] text-soft">Every customer gets a notification and sees it on top of their app.</p></div>
      <Labelled label="Title"><input className="field font-semibold" maxLength={60} value={title} onChange={(e) => { setTitle(e.target.value); setStep('write'); setMsg(''); }} placeholder="Example: Colour print ₹4 this week" /></Labelled>
      <Labelled label="Details" hint="optional"><textarea className="field" rows={2} maxLength={200} value={body} onChange={(e) => { setBody(e.target.value); setStep('write'); }} placeholder="Example: On 10 pages or more, till Sunday" /></Labelled>
      <Labelled group label="Show it for"><Segmented label="Show it for" value={days} onChange={setDays} options={[{ id: 1, label: '1 day' }, { id: 3, label: '3 days' }, { id: 7, label: '7 days' }, { id: 30, label: '30 days' }]} /></Labelled>
      {step === 'write'
        ? <button type="button" className="btn-main w-full" disabled={!title.trim()} onClick={() => setStep('sure')}><Megaphone size={18} />Send to all customers</button>
        : <div><p className="mb-2 font-semibold">Send this to every customer now? A sent notification cannot be taken back.</p>
          <div className="flex gap-2"><button type="button" className="btn-main flex-1" disabled={step === 'sending'} onClick={send}>{step === 'sending' && <Loader2 size={18} className="animate-spin" />}Yes, send</button><button type="button" className="btn-line flex-1" disabled={step === 'sending'} onClick={() => setStep('write')}>Not yet</button></div></div>}
      {msg && <p role="status" className="text-[15px] font-semibold">{msg}</p>}
      {list.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {list.slice(0, 8).map((o) => (
            <li key={o.id} className="flex items-center gap-2 py-2.5"><div className="min-w-0 flex-1"><p className="break-words font-semibold" dir="auto">{o.title}</p><p className="text-[14px] text-soft">{new Date(o.endsAt) > new Date() ? `Showing till ${formatDateTime(o.endsAt)}` : 'Ended'}</p></div>
              <button type="button" aria-label={`Remove offer ${o.title}`} className="flex h-11 w-11 items-center justify-center text-soft" onClick={() => removeOffer(o.id).then(load).catch((e) => setMsg(`Not removed: ${e.message}`))}><Trash2 size={18} /></button></li>
          ))}
        </ul>
      )}
    </section>
  );
}
