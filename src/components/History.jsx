import React, { useState } from 'react';
import { Phone, ReceiptText, Star } from 'lucide-react';
import { SHOP } from '../data/shopData';
import { goodUpi } from '../lib/upi';
import { Segmented } from '../ui';
import { formatDateTime, formatINR } from '../utils/pdfUtils';
import { getSignedDownloadUrl } from '../lib/supabase';
import { describeItem } from './BillModal';
import { VoicePlayer } from './Voice';

export default function History({ L, uid, upi, waiting, orders, onBill, toPrint, Progress, PriceNews, PayUpi }) {
  const now = orders.filter((o) => ['pending', 'accepted', 'printed', 'out'].includes(o.status));
  const past = orders.filter((o) => o.status === 'delivered' || o.status === 'cancelled');
  const paid = orders.filter((o) => o.status === 'delivered');
  const [view, setView] = useState(now.length || !past.length ? 'now' : 'past');
  const list = view === 'now' ? now : past;
  return (
    <div className="space-y-3 px-4 py-1">
      <h1 className="px-1 text-[26px]">{L('Your orders', 'आपके ऑर्डर')}</h1>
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
          <p className="mb-4">{view === 'now' ? L('Nothing is being printed right now.', 'अभी कुछ प्रिंट नहीं हो रहा।') : L('Collected orders will show here.', 'लिए हुए ऑर्डर यहाँ दिखेंगे।')}</p>
          <button type="button" className="btn-main" onClick={toPrint}>{L('Send a file', 'फ़ाइल भेजें')}</button>
        </div>
      )}
      {view === 'past' && paid.length > 0 && (
        <a href={SHOP.mapsShareUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3.5 rounded-[26px] bg-c4 p-4 text-letter"><Star size={25} className="shrink-0" />
          <span><span className="block font-semibold">{L('Happy with your print?', 'प्रिंट पसंद आया?')}</span><span className="text-[15px]">{L('Write a Google review for the shop.', 'दुकान के लिए Google पर रिव्यू लिखें।')}</span></span></a>
      )}
      {list.map((o) => (
        <article key={o.id} className="panel p-4">
          <div className="flex items-start justify-between gap-3">
            <div><p className="num text-[21px] font-semibold">{o.code}</p><p className="text-[15px] text-soft"><bdi dir="ltr">{formatDateTime(o.createdAt)}</bdi></p></div>
            <p className="num text-[21px] font-semibold">₹{formatINR(o.totalAmount)}</p>
          </div>
          {o.status === 'delivered'
            ? <p className="mt-2 text-[15px] font-semibold text-ok">{o.delivery ? L('Delivered', 'पहुँच गया') : L('Collected', 'ले लिया')}, <bdi dir="ltr">{formatDateTime(o.deliveredAt)}</bdi></p>
            : <Progress status={o.status} home={Boolean(o.delivery)} L={L} />}
          <PriceNews order={o} L={L} />
          {goodUpi(upi) && ['accepted', 'printed', 'out'].includes(o.status) && <PayUpi upi={upi} order={o} L={L} />}
          <ul className="mt-3 space-y-1 text-[15px] text-soft">
            {o.items.map((it) => <li key={it.id} dir="ltr" className="text-start"><span className="break-all font-semibold text-ink">{it.fileName}</span><br />{describeItem(it)}</li>)}
            {o.delivery && <li>{L('Home delivery', 'होम डिलीवरी')}{o.delivery.address && <>, <span dir="auto">{o.delivery.address}</span></>}</li>}
          </ul>
          {o.voicePath?.split('/')[1] === uid && <div className="mt-3"><VoicePlayer L={L} path={o.voicePath} label={L('Your voice note', 'आपकी आवाज़')} getUrl={() => getSignedDownloadUrl('customer', o.voicePath)} /></div>}
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn-line flex-1 whitespace-nowrap px-3" onClick={() => onBill(o)}><ReceiptText size={18} />{L('Bill', 'बिल')}</button>
            <a className="btn-line flex-1 whitespace-nowrap px-3" href={`tel:${SHOP.phones[0].tel}`}><Phone size={18} />{L('Call shop', 'कॉल करें')}</a>
          </div>
        </article>
      ))}
    </div>
  );
}
