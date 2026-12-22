import React, { useEffect, useState } from 'react';
import { BadgeCheck, ChevronRight, Clock3, Copy, Loader2, QrCode, Wallet } from 'lucide-react';
import { UPI_APPS, canPay, goodUpi, upiLink } from '../lib/upi';
import { claimPayment } from '../lib/supabase';
import { Labelled, Modal } from '../ui';
import { formatINR } from '../utils/pdfUtils';
import UpiQr from './UpiQr';

/* What the customer sees about paying before they collect: a button, or where the payment stands. */
export default function PayUpi({ upi, order, L }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false); // shown at once; the live order confirms it
  useEffect(() => setSent(false), [order.payState]);
  const rs = formatINR(order.totalAmount);
  const strip = 'mt-3 flex items-center gap-3 rounded-[20px] px-4 py-3 text-start text-[15px] font-medium text-letter';
  if (order.payState === 'paid') {
    return order.status === 'cancelled'
      ? <p className={`${strip} bg-c1`}><Wallet size={21} className="shrink-0" />{L(`You paid ₹${rs}. The shop will return it. Call them if it does not come.`, `आपने ₹${rs} दिए थे। दुकान वापस करेगी। न आएँ तो कॉल करें।`, `آپ نے ₹${rs} دیے تھے۔ دکان واپس کرے گی۔ نہ آئیں تو کال کریں۔`)}</p>
      : <p className={`${strip} bg-c5`}><BadgeCheck size={22} className="shrink-0" />{L(`₹${rs} paid by UPI. Nothing more to pay.`, `UPI से ₹${rs} मिल गए। अब कुछ नहीं देना।`, `UPI سے ₹${rs} مل گئے۔ اب کچھ نہیں دینا۔`)}</p>;
  }
  if (order.payState === 'claimed' && order.status === 'cancelled') return <p className={`${strip} bg-c1`}><Wallet size={21} className="shrink-0" />{L('If your payment went through, call the shop to get it back.', 'अगर पैसे कट गए हैं तो वापस लेने के लिए दुकान को कॉल करें।')}</p>;
  if (!canPay(order)) return null;
  if (order.payState === 'claimed' || sent) return <p role="status" className={`${strip} bg-c4`}><Clock3 size={21} className="shrink-0" />{L('Thank you. The shop is checking your payment.', 'धन्यवाद। दुकान आपका पेमेंट देख रही है।')}</p>;
  if (!goodUpi(upi)) return null;
  return (
    <>
      {order.payState === 'missing' && <p className={`${strip} bg-c1`}><Wallet size={21} className="shrink-0" />{L('The shop did not get this payment. Check your UPI app first, then call the shop. Do not pay twice.', 'दुकान को यह पेमेंट नहीं मिला। पहले अपना UPI ऐप देखें, फिर दुकान को कॉल करें। दोबारा पैसे न भेजें।')}</p>}
      <button type="button" onClick={() => setOpen(true)} className="btn mt-3 min-h-[52px] w-full bg-c5 text-letter"><Wallet size={19} />{L(`Pay ₹${rs} now`, `अभी ₹${rs} दें`, `ابھی ₹${rs} دیں`)}</button>
      {open && <PayModal upi={upi} order={order} L={L} onClose={() => setOpen(false)} onSent={() => { setSent(true); setOpen(false); }} />}
    </>
  );
}

function PayModal({ upi, order, L, onClose, onSent }) {
  const [qr, setQr] = useState(false);
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const row = 'flex min-h-[56px] w-full items-center gap-3 px-4 text-start font-semibold';
  const confirm = async () => {
    if (ref && ref.length !== 12) { setError(L('The UPI number has 12 digits.', 'UPI नंबर 12 अंकों का होता है।')); return; }
    setBusy(true); setError('');
    try { await claimPayment(order.id, ref); onSent(); } catch (e) {
      setError(/USED_REF/.test(e.message) ? L('This UPI number was used for another order.', 'यह UPI नंबर दूसरे ऑर्डर में लग चुका है।') : L('Not sent. Check the internet, or show the payment at the counter.', 'नहीं भेजा गया। इंटरनेट देखें, या काउंटर पर पेमेंट दिखाएँ।'));
      setBusy(false);
    }
  };
  return (
    <Modal title={L(`Pay for ${order.code}`, `${order.code} का पेमेंट`, `${order.code} کی پیمنٹ`)} onClose={onClose} footer={
      <button type="button" disabled={busy} onClick={confirm} className="btn-main min-h-[54px] w-full">{busy && <Loader2 size={18} className="animate-spin" />}{L('I have paid', 'मैंने पैसे दे दिए')}</button>}>
      <p className="num text-center text-[44px] font-semibold leading-none"><bdi dir="ltr">₹{formatINR(order.totalAmount)}</bdi></p>
      <p className="mt-2 text-center text-[15px] text-soft">{L('to Najam Cyber Cafe', 'नजम साइबर कैफ़े को')}</p>
      <div className="mt-5 divide-y divide-line overflow-hidden rounded-[22px] border border-line">
        {UPI_APPS.map((a) => <a key={a.id} className={row} href={a.link(upi, order)}><span className="flex-1">{a.name}</span><ChevronRight size={20} className="text-soft rtl:rotate-180" /></a>)}
        <a className={row} href={upiLink(upi, order)}><span className="flex-1">{L('Another UPI app', 'दूसरा UPI ऐप')}</span><ChevronRight size={20} className="text-soft rtl:rotate-180" /></a>
        <button type="button" className={row} aria-expanded={qr} onClick={() => setQr(!qr)}><span className="flex-1">{L('App did not open? Use the QR code', 'ऐप नहीं खुला? QR कोड से दें')}</span><QrCode size={20} className="text-soft" /></button>
      </div>
      {qr && (
        <div className="mt-4 text-center">
          <UpiQr upi={upi} order={order} />
          <p className="mt-2 text-[15px] text-soft">{L('Scan it from another phone, or copy the UPI ID.', 'दूसरे फ़ोन से स्कैन करें, या UPI ID कॉपी करें।')}</p>
          <button type="button" className="btn-line mt-2 max-w-full" onClick={() => navigator.clipboard?.writeText(upi).then(() => setCopied(true)).catch(() => {})}><Copy size={17} className="shrink-0" /><bdi dir="ltr" className="truncate">{copied ? L('Copied', 'कॉपी हो गया') : upi}</bdi></button>
        </div>
      )}
      <div className="mt-5"><Labelled label={L('UPI number of the payment', 'पेमेंट का UPI नंबर')} hint={L('12 digits, optional', '12 अंक, ज़रूरी नहीं')} error={error}>
        <input className="field num" dir="ltr" inputMode="numeric" autoComplete="off" maxLength={12} value={ref} onChange={(e) => { setRef(e.target.value.replace(/\D/g, '')); setError(''); }} />
      </Labelled></div>
      <p className="mt-2 pb-1 text-[14px] text-soft">{L('With this number the shop finds your payment faster. You can also pay cash when you get your print.', 'इस नंबर से दुकान आपका पेमेंट जल्दी ढूँढ लेती है। प्रिंट लेते समय कैश भी दे सकते हैं।')}</p>
    </Modal>
  );
}
