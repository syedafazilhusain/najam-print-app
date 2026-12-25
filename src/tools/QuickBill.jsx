import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { SHOP } from '../data/shopData';
import { goodUpi } from '../lib/upi';
import { rateRows } from '../lib/shop';
import { formatINR } from '../utils/pdfUtils';
import { Labelled } from '../ui';
import { Previous, Screen, keep, useDraft } from './shell';

/* The bill for someone who stands at the counter: tap what was made, see the total, show the UPI code. */
export default function QuickBill({ L, title, settings, onClose }) {
  const [n, setN] = useState({}); const [other, setOther] = useState([]); const [name, setName] = useState(''); const [cost, setCost] = useState('');
  const [, , prev] = useDraft('najam_quickbill', { n: {}, other: [] }); const [gone, setGone] = useState(false);
  useEffect(() => { if (Object.values(n).some(Boolean) || other.length) keep('najam_quickbill', { n, other }); }, [n, other]);
  const [given, setGiven] = useState(''); const code = useRef(null);
  const rows = useMemo(() => {
    const l = rateRows(settings, L).flatMap((r) => (r.rate2 != null ? [{ ...r, name: `${r.name}, ${r.unit}` }, { ...r, key: `${r.key}2`, name: `${r.name}, ${r.unit2}`, rate: r.rate2 }] : [r]));
    const extra = settings.addOns.filter((a) => a.id !== 'none' && a.active !== false).map((a) => ({ key: `a-${a.id}`, name: a.label, rate: Number(a.price ?? a.rate ?? 0) })).filter((a) => a.rate > 0);
    return [...l, ...extra];
  }, [settings, L]);
  const bw = rows.find((r) => r.key === 'A4-bw'); const pages = n['A4-bw'] || 0; const bulk = bw && pages >= settings.bulkThreshold && settings.bulkRate < bw.rate;
  const rateOf = (r) => (bulk && r.key === 'A4-bw' ? settings.bulkRate : r.rate);
  const total = rows.reduce((s, r) => s + (n[r.key] || 0) * rateOf(r), 0) + other.reduce((s, o) => s + o.cost, 0);
  const put = (k, v) => setN((o) => ({ ...o, [k]: Math.max(0, Math.min(9999, v)) }));
  useEffect(() => {
    if (!goodUpi(settings.upi) || !(total > 0)) return;
    import('qrcode').then((m) => (m.default || m).toCanvas(code.current, `upi://pay?pa=${encodeURIComponent(settings.upi)}&pn=${encodeURIComponent(SHOP.shortName)}&am=${total.toFixed(2)}&cu=INR`, { width: 520, margin: 1, color: { dark: '#15132B', light: '#FFFFFF' } })).catch(() => {});
  }, [total, settings.upi]);
  const back = Number(given) - total; const step = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tint';
  return (
    <Screen L={L} title={title} onClose={onClose} foot={<div className="flex items-center gap-3 pb-1"><span className="flex-1 text-[17px] font-semibold">{L('Total', 'कुल')}</span><b className="num text-[30px] font-bold">₹{formatINR(total)}</b></div>}>
      <div className="space-y-4">
        <Previous L={L} prev={!gone && !total && prev} onClick={() => { setN(prev.n || {}); setOther(prev.other || []); setGone(true); }} />
        <ul className="panel divide-y divide-line">{rows.map((r) => (
          <li key={r.key} className="flex min-h-[64px] items-center gap-2 px-4 py-2">
            <span className="min-w-0 flex-1 leading-tight"><b className="block font-semibold">{r.name}</b><span className="num text-[14px] text-soft">₹{formatINR(rateOf(r))}{bulk && r.key === 'A4-bw' ? `, ${L('Bulk rate applied', 'ज़्यादा पेज का रेट लगा')}` : ''}</span></span>
            {n[r.key] > 0 && <button type="button" className={step} onClick={() => put(r.key, n[r.key] - 1)} aria-label={`${r.name} -`}><Minus size={19} /></button>}
            {n[r.key] > 0 && <input className="field num !min-h-[44px] !w-[66px] !px-1 text-center font-bold" inputMode="numeric" aria-label={r.name} value={n[r.key]} onFocus={(e) => e.target.select()} onChange={(e) => put(r.key, parseInt(e.target.value, 10) || 0)} />}
            <button type="button" className={`${step} !bg-act text-onact`} onClick={() => put(r.key, (n[r.key] || 0) + 1)} aria-label={`${r.name} +`}><Plus size={19} /></button>
          </li>))}
          {other.map((o, i) => <li key={i} className="flex min-h-[60px] items-center gap-2 px-4 py-2"><b className="min-w-0 flex-1 font-semibold" dir="auto">{o.name}</b><span className="num font-semibold">₹{formatINR(o.cost)}</span><button type="button" className="flex h-11 w-11 items-center justify-center text-bad" onClick={() => setOther(other.filter((_, k) => k !== i))} aria-label={L('Remove', 'हटाएँ', 'ہٹائیں')}><Trash2 size={19} /></button></li>)}
        </ul>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!(Number(cost) > 0)) return; setOther([...other, { name: name.trim() || L('Other', 'दूसरा', 'دوسرا'), cost: Number(cost) }]); setName(''); setCost(''); }}>
          <div className="min-w-0 flex-[1.6]"><Labelled label={L('Other work', 'दूसरा काम', 'دوسرا کام', 'इतर काम')}><input className="field" dir="auto" value={name} maxLength={40} placeholder={L('Form filling', 'फ़ॉर्म भरना', 'فارم بھرنا', 'फॉर्म भरणे')} onChange={(e) => setName(e.target.value)} /></Labelled></div>
          <div className="min-w-0 flex-1"><Labelled label="₹"><input className="field num" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, '').slice(0, 7))} /></Labelled></div>
          <button type="submit" aria-label={L('Add', 'जोड़ें')} className="mb-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-act text-onact"><Plus size={21} /></button>
        </form>
        {total > 0 && <section className="panel space-y-3 p-4">
          <Labelled label={L('Cash given', 'ग्राहक ने कितने दिए', 'گاہک نے کتنے دیے', 'ग्राहकाने किती दिले')}><input className="field num text-[19px] font-semibold" inputMode="decimal" value={given} onChange={(e) => setGiven(e.target.value.replace(/[^\d.]/g, '').slice(0, 7))} /></Labelled>
          {given && <p className={`num text-[19px] font-semibold ${back < 0 ? 'text-bad' : 'text-ok'}`}>{back < 0 ? L(`₹${formatINR(-back)} less`, `₹${formatINR(-back)} कम हैं`, `₹${formatINR(-back)} کم ہیں`, `₹${formatINR(-back)} कमी आहेत`) : L(`Give back ₹${formatINR(back)}`, `₹${formatINR(back)} वापस दें`, `₹${formatINR(back)} واپس دیں`, `₹${formatINR(back)} परत द्या`)}</p>}
          {goodUpi(settings.upi) ? <><canvas ref={code} role="img" aria-label="UPI QR" className="mx-auto !h-auto !w-[70%] rounded-[16px]" /><p className="num text-center font-semibold">UPI ₹{formatINR(total)}</p></> : <p className="text-[15px] text-soft">{L('Add the UPI ID in Settings to show a QR code here.', 'यहाँ QR दिखाने के लिए सेटिंग में UPI ID डालें।', 'یہاں QR دکھانے کے لیے سیٹنگ میں UPI ID ڈالیں۔', 'इथे QR दाखवण्यासाठी सेटिंगमध्ये UPI ID टाका.')}</p>}
        </section>}
        <button type="button" className="btn-line w-full" onClick={() => { setN({}); setOther([]); setGiven(''); }}>{L('New bill', 'नया बिल', 'نیا بل', 'नवीन बिल')}</button>
      </div>
    </Screen>
  );
}
