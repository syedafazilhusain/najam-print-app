import { useLine } from '../lib/lines';
import React, { useState } from 'react';
import { Loader2, Phone, ReceiptText, Star, Trash2 } from 'lucide-react';
import { SHOP } from '../data/shopData';
import PayUpi from './PayUpi';
import { Modal, Segmented } from '../ui';
import { formatDateTime, formatINR } from '../utils/pdfUtils';
import { cancelMyOrder, getSignedDownloadUrl, hideOrders } from '../lib/supabase';
import { describeItem } from './BillModal';
import { VoicePlayer } from './Voice';

export default function History({ L, uid, upi, waiting, orders, onHidden, onBill, toPrint, Progress, PriceNews, onCancelled }) {
  const line = useLine(L, 'empty');
  const now = orders.filter((o) => ['pending', 'accepted', 'printed', 'out'].includes(o.status));
  const past = orders.filter((o) => o.status === 'delivered' || o.status === 'cancelled');
  const paid = orders.filter((o) => o.status === 'delivered');
  const [view, setView] = useState(now.length || !past.length ? 'now' : 'past');
  const [ask, setAsk] = useState(null); // an order, or 'all'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = (x) => { setError(''); setAsk(x); };
  const hide = async () => {
    const id = ask === 'all' ? null : ask.id;
    setBusy(true);
    try { await hideOrders(id); onHidden(id); setAsk(null); } catch { setError(L('Not removed. Check the internet and try again.', 'नहीं हटा। इंटरनेट देखकर फिर कोशिश करें।')); }
    setBusy(false);
  };
  const [stop, setStop] = useState(null); // an order to take back
  const [late, setLate] = useState(false);
  const cancel = async () => {
    setBusy(true); setError('');
    try { const is = await cancelMyOrder(stop.id); onCancelled({ ...stop, status: is, ...(is === 'cancelled' && { cancelledBy: 'customer' }) }); if (is === 'cancelled') setStop(null); else setLate(true); } catch { setError(L('Not cancelled. Check the internet and try again.', 'रद्द नहीं हुआ। इंटरनेट देखकर फिर कोशिश करें।', 'منسوخ نہیں ہوا۔ انٹرنیٹ دیکھ کر پھر کوشش کریں۔')); }
    setBusy(false);
  };
  const list = view === 'now' ? now : past;
  return (
    <div className="space-y-3 px-4 py-1">
      <h1 className="sr-only">{L('Your orders', 'आपके ऑर्डर')}</h1>
      {waiting && (
        <div className="flex items-center gap-3 rounded-[26px] bg-c4 p-4 text-letter">
          <p className="flex-1 text-[15px] font-medium">{L('Your old orders return once the shop confirms your number.', 'दुकान आपका नंबर पक्का कर ले, फिर पुराने ऑर्डर आ जाएँगे।')}</p>
          <a className="btn min-h-[46px] shrink-0 bg-letter px-4 text-white" href={`tel:${SHOP.phones[0].tel}`}><Phone size={17} />{L('Call shop', 'कॉल करें')}</a>
        </div>
      )}
      <div className="num grid grid-cols-2 gap-3 text-letter">
        <div className="rounded-[26px] bg-c2 p-4"><p className="text-[14px] font-medium">{L('Orders collected', 'ले लिए ऑर्डर')}</p><p className="mt-3 text-[28px] font-semibold leading-none">{paid.length}</p></div>
        <div className="rounded-[26px] bg-c5 p-4"><p className="text-[14px] font-medium">{L('Total paid', 'कुल दिए')}</p><p className="mt-3 text-[28px] font-semibold leading-none">₹{formatINR(paid.reduce((s, o) => s + o.totalAmount, 0))}</p></div>
      </div>
      <Segmented label={L('Which orders', 'कौन से ऑर्डर')} value={view} onChange={setView}
        options={[{ id: 'now', label: `${L('Current', 'अभी के')} (${now.length})` }, { id: 'past', label: `${L('History', 'पुराने')} (${past.length})` }]} />
      {list.length === 0 && (
        <div className="panel p-6 text-center">
          <img src="./art/bw.webp" alt="" className="mx-auto mb-3 h-32" />
          {view === 'now' && <p dir="auto" className="mb-1 text-balance text-[18px] font-semibold text-violet">{line}</p>}
          <p className="mb-4">{view === 'now' ? L('Nothing is being printed right now.', 'अभी कुछ प्रिंट नहीं हो रहा।') : L('Collected orders will show here.', 'लिए हुए ऑर्डर यहाँ दिखेंगे।')}</p>
          <button type="button" className="btn-main" onClick={toPrint}>{L('Send a file', 'फ़ाइल भेजें')}</button>
        </div>
      )}
      {view === 'past' && paid.length > 0 && (
        <a href={SHOP.mapsShareUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3.5 rounded-[26px] bg-c4 p-4 text-letter"><Star size={25} className="shrink-0" />
          <span><span className="block font-semibold">{L('Happy with your print?', 'प्रिंट पसंद आया?')}</span><span className="text-[15px]">{L('Write a Google review for the shop.', 'दुकान के लिए Google पर रिव्यू लिखें।')}</span></span></a>
      )}
      {view === 'past' && past.length > 0 && <div className="flex justify-end"><button type="button" className="flex min-h-[44px] items-center gap-2 px-2 font-semibold underline underline-offset-4" onClick={() => open('all')}><Trash2 size={18} />{L('Clear history', 'हिस्ट्री साफ़ करें')}</button></div>}
      {list.map((o) => (
        <article key={o.id} className="panel p-4">
          <div className="flex items-start justify-between gap-3">
            <div><p className="num text-[21px] font-semibold">{o.code}</p><p className="text-[15px] text-soft"><bdi dir="ltr">{formatDateTime(o.createdAt)}</bdi></p></div>
            <p className="num text-[21px] font-semibold">₹{formatINR(o.totalAmount)}</p>
          </div>
          {o.status === 'delivered'
            ? <p className="mt-2 text-[15px] font-semibold text-ok">{o.delivery ? L('Delivered', 'पहुँच गया') : L('Collected', 'ले लिया')}, <bdi dir="ltr">{formatDateTime(o.deliveredAt)}</bdi></p>
            : <Progress order={o} status={o.status} home={Boolean(o.delivery)} L={L} />}
          <PriceNews order={o} L={L} />
          <PayUpi upi={upi} order={o} L={L} />
          <ul className="mt-3 space-y-1 text-[15px] text-soft">
            {o.items.map((it) => <li key={it.id} dir="ltr" className="text-start"><span className="break-all font-semibold text-ink">{it.fileName}</span><br />{describeItem(it)}</li>)}
            {o.delivery && <li>{L('Home delivery', 'होम डिलीवरी')}{o.delivery.address && <>, <span dir="auto">{o.delivery.address}</span></>}</li>}
          </ul>
          {o.voicePath?.split('/')[1] === uid && <div className="mt-3"><VoicePlayer L={L} path={o.voicePath} label={L('Your voice note', 'आपकी आवाज़')} getUrl={() => getSignedDownloadUrl('customer', o.voicePath)} /></div>}
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn-line flex-1 whitespace-nowrap px-3" onClick={() => onBill(o)}><ReceiptText size={18} />{L('Bill', 'बिल')}</button>
            <a className="btn-line flex-1 whitespace-nowrap px-3" href={`tel:${SHOP.phones[0].tel}`}><Phone size={18} />{L('Call shop', 'कॉल करें')}</a>
 {o.status === 'pending' && <button type="button" className="btn-line whitespace-nowrap px-3.5 text-bad" onClick={() => { setError(''); setLate(false); setStop(o); }}>{L('Cancel', 'रद्द करें', 'منسوخ')}</button>}
            {view === 'past' && <button type="button" className="btn-line px-3.5" onClick={() => open(o)} aria-label={L(`Remove ${o.code}`, `${o.code} हटाएँ`, `${o.code} ہٹائیں`)}><Trash2 size={18} /></button>}
          </div>
        </article>
      ))}
      {stop && (
        <Modal title={L(`Cancel ${stop.code}?`, `${stop.code} रद्द करें?`, `${stop.code} منسوخ کریں؟`)} onClose={() => !busy && setStop(null)} footer={late ? <a className="btn-main w-full" href={`tel:${SHOP.phones[0].tel}`}><Phone size={18} />{L('Call shop', 'कॉल करें')}</a> : (
          <div className="flex gap-3">
            <button type="button" className="btn-line flex-1" disabled={busy} onClick={() => setStop(null)}>{L('Keep it', 'रहने दें')}</button>
            <button type="button" className="btn flex-1 bg-bad text-paper" disabled={busy} onClick={cancel}>{busy && <Loader2 size={18} className="animate-spin" />}{L('Cancel order', 'ऑर्डर रद्द करें', 'آرڈر منسوخ کریں')}</button>
          </div>)}>
          <p>{late ? L('The shop has already approved it, so it cannot be cancelled here. Call the shop.', 'दुकान इसे मंज़ूर कर चुकी है, इसलिए यहाँ से रद्द नहीं होगा। दुकान को कॉल करें।', 'دکان اسے منظور کر چکی ہے، اس لیے یہاں سے منسوخ نہیں ہوگا۔ دکان کو کال کریں۔')
            : L('Nothing has been printed yet. You can send it again any time.', 'अभी कुछ प्रिंट नहीं हुआ है। आप कभी भी दोबारा भेज सकते हैं।', 'ابھی کچھ پرنٹ نہیں ہوا ہے۔ آپ کبھی بھی دوبارہ بھیج سکتے ہیں۔')}</p>
          {error && <p role="alert" className="mt-3 text-bad">{error}</p>}
        </Modal>
      )}
      {ask && (
        <Modal title={ask === 'all' ? L('Clear history', 'हिस्ट्री साफ़ करें') : L(`Remove ${ask.code}`, `${ask.code} हटाएँ`, `${ask.code} ہٹائیں`)} onClose={() => !busy && setAsk(null)} footer={
          <div className="flex gap-3">
            <button type="button" className="btn-line flex-1" disabled={busy} onClick={() => setAsk(null)}>{L('Keep it', 'रहने दें')}</button>
            <button type="button" className="btn flex-1 bg-bad text-paper" disabled={busy} onClick={hide}>{busy && <Loader2 size={18} className="animate-spin" />}{L('Remove', 'हटाएँ')}</button>
          </div>}>
          <p>{ask === 'all' ? L('All collected and cancelled orders will go from your list. Current orders stay.', 'लिए हुए और रद्द ऑर्डर आपकी सूची से हट जाएँगे। अभी के ऑर्डर रहेंगे।') : L('This order and its bill will go from your list.', 'यह ऑर्डर और इसका बिल आपकी सूची से हट जाएगा।')}</p>
          <p className="mt-2 pb-1 text-soft">{L('It cannot be brought back. The shop keeps its own record.', 'यह वापस नहीं आएगा। दुकान के पास अपना रिकॉर्ड रहेगा।')}</p>
          {error && <p role="alert" className="mt-3 text-bad">{error}</p>}
        </Modal>
      )}
    </div>
  );
}
