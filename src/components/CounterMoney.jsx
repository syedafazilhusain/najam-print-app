import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { upiLink } from '../lib/upi';
import { Labelled, Modal } from '../ui';
import { formatINR } from '../utils/pdfUtils';

/* The customer scans this at the counter or at their door. */
export function UpiModal({ order, upi, onPaid, onClose }) {
  const [src, setSrc] = useState('');
  useEffect(() => { import('qrcode').then((q) => q.toDataURL(upiLink(upi, order), { width: 640, margin: 2, color: { dark: '#15132B', light: '#FFFFFF' } })).then(setSrc); }, [order.id, order.totalAmount, upi]);
  return (
    <Modal title={`UPI for ${order.code}`} onClose={onClose} footer={
      <button type="button" className="btn-main min-h-[58px] w-full text-[17px]" onClick={onPaid}>Money received</button>}>
      <p className="num text-center text-[40px] font-semibold leading-none">₹{formatINR(order.totalAmount)}</p>
      <div className="mx-auto mt-4 flex h-[270px] w-[270px] items-center justify-center rounded-[24px] border border-line bg-white p-2">{src ? <img src={src} alt={`UPI QR code for ₹${formatINR(order.totalAmount)}`} /> : <Loader2 className="animate-spin text-letter" />}</div>
      <p className="mt-3 text-center text-soft">{upi}</p>
      <p className="mt-1 pb-2 text-center text-[15px]">Look in your own UPI app that the money has come, then press the button.</p>
    </Modal>
  );
}

export function PriceModal({ order, suggested, onSave, onClose }) {
  const [amount, setAmount] = useState(String(suggested ?? order.totalAmount));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    const n = Math.round(Number(amount) * 100) / 100;
    if (!(n > 0 && n < 100000)) { setError('Write the new amount.'); return; }
    setBusy(true);
    try { await onSave(n, note.trim()); } catch (x) { setError(`Not changed: ${x.message}`); setBusy(false); }
  };
  return (
    <Modal title={`Change price of ${order.code}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4 pb-3">
        <p className="num">Now ₹{formatINR(order.totalAmount)}. The customer will see the new price and your reason.</p>
        <Labelled label="New amount" error={error}><span className="relative block"><span className="absolute left-4 top-3 text-[20px] text-soft">₹</span><input className="field num pl-9 text-[22px] font-semibold" type="number" min="1" step="0.5" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setError(''); }} /></span></Labelled>
        <Labelled label="Reason" hint="optional"><input className="field" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Example: The Word file has 12 pages" /></Labelled>
        <button type="submit" disabled={busy} className="btn-main min-h-[54px] w-full">{busy && <Loader2 size={18} className="animate-spin" />}Save new price</button>
      </form>
    </Modal>
  );
}
