import React, { useEffect, useState } from 'react';
import { Loader2, Megaphone, Trash2 } from 'lucide-react';
import { endOf, fetchOffers, removeOffer, sendOffer, stopOffer } from '../lib/supabase';
import { Labelled, Segmented } from '../ui';
import { formatDateTime } from '../utils/pdfUtils';

const running = (o) => new Date(o.startsAt) <= new Date() && new Date(o.endsAt) > new Date();

/* One message to every customer: a notification, and a card on top of their app until it ends. */
export default function Offers({ onChange }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [length, setLength] = useState('7d');
  const [stopping, setStopping] = useState(null);
  const [start, setStart] = useState(null); // null: now. Otherwise the value of the date box
  const [rate, setRate] = useState(null); // null: no special rate
  const [step, setStep] = useState('write'); // write | sure | sending
  const [msg, setMsg] = useState('');
  const [list, setList] = useState([]);
  const load = () => fetchOffers('owner', true).then((l) => { setList(l); onChange?.(l); }).catch(() => {});
  useEffect(() => { load(); }, []);
  const from = start ? new Date(start) : null;
  const ready = title.trim() && (start === null || from > new Date()) && (rate === null || Number(rate) > 0);
  const send = async () => {
    setStep('sending');
    try {
      await sendOffer({ title: title.trim(), body: body.trim(), length, start: from, bwRate: rate === null ? null : Number(rate) });
      setMsg(from ? `Saved. It starts by itself on ${formatDateTime(from)}.` : 'Sent to all customers.');
      setTitle(''); setBody(''); setStart(null); setRate(null);
      load();
    } catch (e) { setMsg(`Not sent: ${e.message}`); }
    setStep('write');
  };
  return (
    <section className="panel space-y-4 p-4">
      <div><h2 className="text-xl">Send an offer</h2><p className="mt-1 text-[15px] text-soft">Every customer gets a notification and sees it on top of their app.</p></div>
      <Labelled label="Title"><input className="field font-semibold" maxLength={60} value={title} onChange={(e) => { setTitle(e.target.value); setStep('write'); setMsg(''); }} placeholder="Example: Colour print ₹4 this week" /></Labelled>
      <Labelled label="Details" hint="optional"><textarea className="field" rows={2} maxLength={200} value={body} onChange={(e) => { setBody(e.target.value); setStep('write'); }} placeholder="Example: On 10 pages or more, till Sunday" /></Labelled>
      <Labelled group label="Special rate"><Segmented label="Special rate" value={rate !== null} onChange={(on) => { setRate(on ? '1' : null); setStep('write'); }} options={[{ id: false, label: 'Only a message' }, { id: true, label: 'A4 black & white rate' }]} /></Labelled>
      {rate !== null && <Labelled label="A4 black & white, per page" hint="only while the offer runs"><span className="relative block"><span className="absolute left-3 top-3 text-soft">₹</span><input className="field num pl-7 font-semibold" type="number" min="0.5" step="0.5" inputMode="decimal" value={rate} onChange={(e) => { setRate(e.target.value); setStep('write'); }} /></span></Labelled>}
      <Labelled group label="Start"><Segmented label="Start" value={start !== null} onChange={(on) => { setStart(on ? '' : null); setStep('write'); }} options={[{ id: false, label: 'Now' }, { id: true, label: 'On a date' }]} /></Labelled>
      {start !== null && <Labelled label="Date and time" hint="starts and ends by itself"><input className="field num font-semibold" type="datetime-local" value={start} onChange={(e) => { setStart(e.target.value); setStep('write'); }} /></Labelled>}
      <Labelled group label="Show it for"><Segmented label="Show it for" value={length} onChange={setLength} options={[{ id: '1d', label: '1 day' }, { id: '7d', label: '7 days' }, { id: '1m', label: '1 month' }, { id: '2m', label: '2 months' }]} /></Labelled>
      {step === 'write'
        ? <button type="button" className="btn-main w-full" disabled={!ready} onClick={() => setStep('sure')}><Megaphone size={18} />{start !== null ? 'Set this offer' : 'Send to all customers'}</button>
        : <div><p className="mb-2 font-semibold">{from ? `Every customer gets this on ${formatDateTime(from)}. It ends ${formatDateTime(endOf(from, length, true))}. You can stop it any time.` : 'Send this to every customer now? A sent notification cannot be taken back.'}</p>
          <div className="flex gap-2"><button type="button" className="btn-main flex-1" disabled={step === 'sending'} onClick={send}>{step === 'sending' && <Loader2 size={18} className="animate-spin" />}{from ? 'Yes, set it' : 'Yes, send'}</button><button type="button" className="btn-line flex-1" disabled={step === 'sending'} onClick={() => setStep('write')}>Not yet</button></div></div>}
      {msg && <p role="status" className="text-[15px] font-semibold">{msg}</p>}
      {list.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {list.slice(0, 8).map((o) => (
            <li key={o.id} className="py-2.5"><div className="flex items-center gap-2"><div className="min-w-0 flex-1"><p className="break-words font-semibold" dir="auto">{o.title}</p><p className="text-[14px] text-soft">{o.bwRate != null && `A4 black & white ₹${o.bwRate}. `}{new Date(o.startsAt) > new Date() ? `Starts ${formatDateTime(o.startsAt)}, ends ${formatDateTime(o.endsAt)}` : new Date(o.endsAt) > new Date() ? `Showing till ${formatDateTime(o.endsAt)}` : 'Ended'}</p></div>
              {running(o)
                ? stopping !== o.id && <button type="button" className="btn min-h-[44px] shrink-0 bg-bad px-4 text-paper" onClick={() => setStopping(o.id)}>Stop</button>
                : <button type="button" aria-label={`Remove offer ${o.title}`} className="flex h-11 w-11 shrink-0 items-center justify-center text-soft" onClick={() => removeOffer(o.id).then(load).catch((e) => setMsg(`Not removed: ${e.message}`))}><Trash2 size={18} /></button>}</div>
              {stopping === o.id && <div className="mt-2"><p className="mb-2 text-[15px]">Stop this offer now?{o.bwRate != null && ' New orders go back to your normal rate. Orders already placed keep their price.'}</p>
                <div className="flex gap-2"><button type="button" className="btn flex-1 bg-bad text-paper" onClick={() => stopOffer(o.id).then(() => { setStopping(null); setMsg('Offer stopped.'); return load(); }).catch((e) => setMsg(`Not stopped: ${e.message}`))}>Yes, stop it</button><button type="button" className="btn-line flex-1" onClick={() => setStopping(null)}>Keep it</button></div></div>}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
