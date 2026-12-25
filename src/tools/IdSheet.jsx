import React, { useEffect, useRef, useState } from 'react';
import { Camera, Images, Minus, Plus, Trash2 } from 'lucide-react';
import { cutFrame, photoCanvas } from '../lib/cutout';
import { paperPdf } from '../lib/paper';
import { CARD, idSheet } from '../lib/shopPapers';
import { Framer } from './PhotoMaker';
import { Outs, Screen, fileOf } from './shell';

/* Aadhaar, PAN, voter card: front and back in the real card size on A4, as many as needed. */
export default function IdSheet({ L, title, onClose, onPrint }) {
  const [sides, setSides] = useState([null, null]); // { photo, at }
  const [copies, setCopies] = useState(1);
  const [busy, setBusy] = useState(''); const [note, setNote] = useState('');
  const cam = useRef([]); const album = useRef([]); const view = useRef(null);
  const put = (i, x) => setSides((l) => l.map((s, n) => (n === i ? x : s)));
  const take = (i) => async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; setNote('');
    try { const photo = await photoCanvas(f, 1800); put(i, { photo, at: { x: photo.width / 2, y: photo.height / 2, h: Math.min(photo.height, photo.width / CARD) } }); } catch { setNote(L('This photo could not be opened. Try another one.', 'यह फ़ोटो नहीं खुली। दूसरी चुनें।', 'یہ فوٹو نہیں کھلی۔ دوسری چنیں۔')); }
  };
  const have = sides.filter(Boolean); const most = have.length > 1 ? 4 : 8;
  const n = Math.min(copies, most);
  const sheet = (k) => idSheet(have.map((s) => cutFrame(s.photo, s.at, 1011, 638)), n, k);
  useEffect(() => { if (!have.length) return; const t = setTimeout(() => { const s = sheet(1.1).pages[0].canvas; const c = view.current; if (c) { c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); } }, 150); return () => clearTimeout(t); }, [sides, n]);
  const make = async () => fileOf(await paperPdf(sheet(3.125), title), title, 'pdf');
  const names = [L('Front', 'आगे', 'سامنے', 'पुढची बाजू'), L('Back side', 'पीछे की तरफ़', 'پیچھے کی طرف')];
  return (
    <Screen L={L} title={title} onClose={onClose} foot={have.length > 0 && <Outs L={L} make={make} onPrint={(f) => onPrint(f, { exact: true })} busy={busy} setBusy={setBusy} say={setNote} />}>
      <div className="space-y-5">
        <p className="text-[15px] text-soft">{L('Take or choose the front and the back. They come out in the real card size.', 'आगे और पीछे की फ़ोटो लें या चुनें। असली कार्ड के साइज़ में छपेगा।', 'سامنے اور پیچھے کی فوٹو لیں یا چنیں۔ اصلی کارڈ کے سائز میں چھپے گا۔', 'पुढचा आणि मागचा फोटो काढा किंवा निवडा. खऱ्या कार्डच्या साइझमध्ये छापले जाईल.')}</p>
        {note && <p role="alert" className="rounded-[20px] bg-c4 px-4 py-3 font-medium text-letter">{note}</p>}
        {sides.map((s, i) => (
          <section key={i} className="panel space-y-3 p-4">
            <div className="flex items-center"><h3 className="flex-1 text-[18px]">{names[i]}</h3>{s && <button type="button" onClick={() => put(i, null)} aria-label={L('Remove photo', 'फ़ोटो हटाएँ', 'فوٹو ہٹائیں')} className="flex h-11 w-11 items-center justify-center text-bad"><Trash2 size={20} /></button>}</div>
            <input ref={(e) => { cam.current[i] = e; }} type="file" accept="image/*" capture="environment" hidden onChange={take(i)} /><input ref={(e) => { album.current[i] = e; }} type="file" accept="image/*" hidden onChange={take(i)} />
            {s ? <Framer L={L} photo={s.photo} ratio={CARD} at={s.at} onChange={(at) => put(i, { ...s, at })} />
              : <div className="grid grid-cols-2 gap-2"><button type="button" className="btn-line px-3" onClick={() => cam.current[i].click()}><Camera size={20} />{L('Take a photo', 'फ़ोटो लें', 'فوٹو لیں')}</button><button type="button" className="btn-line px-3" onClick={() => album.current[i].click()}><Images size={20} />{L('From photos', 'फ़ोटो से', 'فوٹو سے')}</button></div>}
          </section>
        ))}
        {have.length > 0 && <>
          <div className="flex items-center gap-3"><span className="flex-1 font-semibold">{L('Copies', 'कॉपी')}</span><button type="button" disabled={n <= 1} onClick={() => setCopies(n - 1)} aria-label="-" className="flex h-12 w-12 items-center justify-center rounded-full bg-tint disabled:opacity-30"><Minus size={21} /></button><b className="num w-8 text-center text-[20px]">{n}</b><button type="button" disabled={n >= most} onClick={() => setCopies(n + 1)} aria-label="+" className="flex h-12 w-12 items-center justify-center rounded-full bg-tint disabled:opacity-30"><Plus size={21} /></button></div>
          <canvas ref={view} role="img" aria-label={title} className="block w-full rounded-[10px] shadow-soft" />
        </>}
      </div>
    </Screen>
  );
}
