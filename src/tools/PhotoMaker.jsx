import React, { useContext, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Images, Loader2, RefreshCw } from 'lucide-react';
import { cutFrame, findPerson, fitJpeg, frameFace, frameInk, newCanvas, paintBehind, photoCanvas, touchUp } from '../lib/cutout';
import { clean } from '../lib/scan';
import { Labelled } from '../ui';
import { Chips, Outs, Screen, Shop, fileOf, keep, kept } from './shell';

const BACKS = [['', 'Original', 'असली', 'اصلی'], ['#FFFFFF', 'White', 'सफ़ेद', 'سفید'], ['#CFE6FA', 'Light blue', 'हल्का नीला', 'ہلکا نیلا'], ['#2F6FD6', 'Blue', 'नीला', 'نیلا'], ['#D9DBE0', 'Grey', 'ग्रे', 'گرے'], ['#C62828', 'Red', 'लाल', 'لال']];
const day = () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

/* The photo behind a fixed window: one finger moves it, two make it bigger. */
export function Framer({ L, photo, ratio, at, onChange, guide }) {
  const view = useRef(null); const now = useRef(at); now.current = at;
  const fingers = useRef(new Map());
  const W = 600; const H = Math.round(W / ratio);
  useEffect(() => { const c = view.current; c.width = W; c.height = H; c.getContext('2d').drawImage(cutFrame(photo, at, W, H), 0, 0); }, [photo, at, H]);
  const top = photo.height * 1.6;
  const put = (v) => { const h = Math.min(top, Math.max(photo.height * 0.06, v.h)); const w = h * ratio; onChange({ h, x: Math.min(photo.width + w * 0.3, Math.max(-w * 0.3, v.x)), y: Math.min(photo.height + h * 0.3, Math.max(-h * 0.3, v.y)) }); };
  const down = (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); fingers.current.set(e.pointerId, [e.clientX, e.clientY]); };
  const up = (e) => fingers.current.delete(e.pointerId);
  const move = (e) => {
    const f = fingers.current; const old = f.get(e.pointerId);
    if (!old) return;
    const k = now.current.h / e.currentTarget.getBoundingClientRect().height; const p = [e.clientX, e.clientY];
    const other = [...f.entries()].find(([id]) => id !== e.pointerId)?.[1];
    f.set(e.pointerId, p);
    const v = now.current; const share = other ? 0.5 : 1;
    const z = other ? Math.hypot(old[0] - other[0], old[1] - other[1]) / Math.max(20, Math.hypot(p[0] - other[0], p[1] - other[1])) : 1;
    put({ h: v.h * z, x: v.x - (p[0] - old[0]) * k * share, y: v.y - (p[1] - old[1]) * k * share });
  };
  const size = Math.log(top / at.h) / Math.log(top / (photo.height * 0.06));
  return (
    <div>
      <div className="relative mx-auto overflow-hidden rounded-[14px] shadow-soft ring-1 ring-line" style={{ width: ratio > 1.2 ? '100%' : 'min(74%, 270px)' }}>
        <canvas ref={view} role="img" aria-label={L('Your photo', 'आपकी फ़ोटो', 'آپ کی فوٹو')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className="block w-full touch-none" />
        {guide && <svg aria-hidden="true" viewBox="0 0 70 90" className="pointer-events-none absolute inset-0 h-full w-full"><ellipse cx="35" cy="39.5" rx="22.5" ry="30.5" fill="none" stroke="#5B3DF5" strokeOpacity=".55" strokeWidth=".7" strokeDasharray="2.4 2" /></svg>}
      </div>
      <label className="mt-3 flex items-center gap-3 text-[15px] font-semibold">{L('Size', 'साइज़', 'سائز')}<input type="range" min="0" max="1" step="0.005" value={size} onChange={(e) => put({ ...at, h: top * ((photo.height * 0.06) / top) ** Number(e.target.value) })} className="min-h-[44px] flex-1 accent-[rgb(var(--brand))]" /></label>
    </div>
  );
}

/* The person's own face in every look, to choose by eye. */
function Looks({ src, at, ratio, looks, value, onChange }) {
  const box = useRef({});
  const small = useMemo(() => { const h = 170; const w = h * Math.min(1, ratio); return cutFrame(src, { ...at, h: ratio > 1 ? at.h * ratio : at.h }, Math.round(w), h); }, [src, ratio]);
  useEffect(() => { looks.forEach(([id]) => { const c = box.current[id]; if (!c) return; const t = touchUp(small, null, id, 0.7); c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); }); }, [small]);
  return (
    <div role="radiogroup" className="noscroll -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
      {looks.map(([id, name]) => <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)} className="w-[76px] shrink-0 text-center"><canvas ref={(c) => { box.current[id] = c; }} className={`mx-auto h-[92px] w-[72px] rounded-[14px] bg-tint object-cover ${value === id ? 'ring-[3px] ring-violet' : 'ring-1 ring-line'}`} /><span className={`mt-1.5 block text-[13px] leading-tight ${value === id ? 'font-semibold text-violet' : ''}`}>{name}</span></button>)}
    </div>
  );
}

const SIZES = { photo: [413, 531, 20, 50], sign: [350, 150, 10, 20] };

/* kind: passport (print, 35 x 45 mm) or form (a photo or signature in the size an online form asks for). */
export default function PhotoMaker({ L, kind, onClose, onPrint }) {
  const form = kind === 'form'; const shop = useContext(Shop); const [many, setMany] = useState('8');
  const [what, setWhat] = useState('photo'); // photo | sign | own
  const [own, setOwn] = useState(() => kept('najam_form_size', { w: '300', h: '400', min: '20', max: '100' }));
  const sign = form && what === 'sign';
  const [paper, setPaper] = useState('35x45');
  const [src, setSrc] = useState(null);
  const [person, setPerson] = useState(null); // null: not looked for yet, false: nobody found
  const [back, setBack] = useState(form ? '' : '#FFFFFF');
  const [light, setLight] = useState(0);
  const [look, setLook] = useState('none');
  const [force, setForce] = useState(60);
  const [at, setAt] = useState(null);
  const [work, setWork] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [made, setMade] = useState(null);
  const cam = useRef(null); const album = useRef(null); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const num = (v, a, b, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
  const [w, h, min, max] = !form ? (paper === '35x45' ? [826, 1062, 0, 0] : [1200, 1200, 0, 0]) : what === 'own' ? [num(own.w, 40, 3000, 300), num(own.h, 40, 3000, 400), num(own.min, 0, 5000, 0), num(own.max, 5, 5000, 100)] : SIZES[what];
  const ratio = w / h;
  const middle = (c, r) => ({ x: c.width / 2, y: c.height / 2, h: Math.min(c.height, c.width / r) });

  const take = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setNote(''); setMade(null); setLook('none'); setLight(0); setWork('read');
    try {
      let c = await photoCanvas(f, 1500);
      if (sign) {
        const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height); const o = clean(d, 'clean');
        const white = newCanvas(c.width, c.height); white.getContext('2d').putImageData(new ImageData(o.data, o.width, o.height), 0, 0); c = white;
        setPerson(false); setSrc(c); setAt(frameInk(c, ratio) || middle(c, ratio)); setWork(''); return;
      }
      setSrc(c); setAt(middle(c, ratio)); setPerson(null); setWork('face');
      const p = await findPerson(c).catch(() => undefined);
      if (!alive.current) return;
      if (p) { setPerson(p); setAt(frameFace(c, p, ratio) || middle(c, ratio)); } else {
        setPerson(false); setBack('');
        setNote(p === undefined ? L('The background tool could not start. Check your internet the first time. You can still use the photo as it is.', 'बैकग्राउंड बदलने वाला टूल शुरू नहीं हुआ। पहली बार इंटरनेट चाहिए। फ़ोटो ऐसे ही इस्तेमाल कर सकते हैं।', 'بیک گراؤنڈ بدلنے والا ٹول شروع نہیں ہوا۔ پہلی بار انٹرنیٹ چاہیے۔ فوٹو ایسے ہی استعمال کر سکتے ہیں۔') : L('No face was found in this photo. Take one from the front, in good light.', 'इस फ़ोटो में चेहरा नहीं मिला। सामने से, अच्छी रोशनी में लें।', 'اس فوٹو میں چہرہ نہیں ملا۔ سامنے سے، اچھی روشنی میں لیں۔'));
      }
    } catch { setNote(L('This photo could not be opened. Try another one.', 'यह फ़ोटो नहीं खुली। दूसरी चुनें।', 'یہ فوٹو نہیں کھلی۔ دوسری چنیں۔')); }
    if (alive.current) setWork('');
  };
  // Another size keeps the face where it is.
  useEffect(() => { if (src) setAt((person && frameFace(src, person, ratio)) || (sign && frameInk(src, ratio)) || middle(src, ratio)); }, [ratio]);
  const soft = useDeferredValue(force); const lit = useDeferredValue(light);
  const touched = useMemo(() => (src && !sign ? touchUp(src, person || null, look, soft / 100, lit) : src), [src, person, look, soft, lit]);
  const shown = useMemo(() => (src ? paintBehind(src, person || null, back, touched) : null), [src, person, back, touched]);
  const looks = [['none', L('Natural', 'असली', 'اصلی')], ['enhance', L('Enhance', 'एन्हांस', 'اینہانس')], ['smooth', L('Smooth', 'साफ़ चेहरा', 'صاف چہرہ')], ['bright', L('Bright face', 'गोरा चेहरा', 'گورا چہرہ')], ['glow', L('Glow', 'ग्लो', 'گلو')], ['studio', L('Studio', 'स्टूडियो', 'اسٹوڈیو')], ['bw', L('Black & white', 'ब्लैक एंड व्हाइट', 'بلیک اینڈ وائٹ')]];

  const cut = () => cutFrame(shown, at, w, h, back || '#FFFFFF');
  const sheet = () => { // 8 photos on a 4 x 6 inch paper, 300 dots an inch
    const c = newCanvas(1800, 1200); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1800, 1200);
    const one = cutFrame(shown, at, 413, 531, back || '#FFFFFF');
    for (let i = 0; i < 8; i += 1) { const x = 56 + (i % 4) * 425; const y = 60 + Math.floor(i / 4) * 549; g.drawImage(one, x, y); g.strokeStyle = '#C9C9C9'; g.lineWidth = 1; g.strokeRect(x - 0.5, y - 0.5, 414, 532); }
    return c;
  };
  const page = () => { // rows of five on A4, 300 dots an inch
    const c = newCanvas(2480, 3508); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 2480, 3508); const one = cutFrame(shown, at, 413, 531, back || '#FFFFFF');
    for (let i = 0; i < Number(many); i += 1) { const x = 150 + (i % 5) * 441; const y = 120 + Math.floor(i / 5) * 556; g.drawImage(one, x, y); g.strokeStyle = '#C9C9C9'; g.strokeRect(x - 0.5, y - 0.5, 414, 532); }
    return c;
  };
  const jpg = (c) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), 'image/jpeg', 0.95));
  const make = async (what_) => {
    if (shop && !form && what_ === 'print') return many === '8' ? saveSheet() : fileOf(await jpg(page()), `Passport photos A4 ${day()}`, 'jpg');
    if (!form) return fileOf(await jpg(cut()), `Passport photo ${day()}`, 'jpg');
    const b = await fitJpeg(cut(), Math.min(min, max), max);
    if (!b) { setNote(L('It does not fit in so few KB. Allow more KB, or make the size smaller.', 'इतने कम KB में नहीं आएगी। KB बढ़ाएँ या साइज़ छोटा करें।', 'اتنے کم KB میں نہیں آئے گی۔ KB بڑھائیں یا سائز چھوٹا کریں۔')); return null; }
    setMade(b.size);
    return fileOf(b, sign ? 'Signature' : 'Photo', 'jpg');
  };
  const saveSheet = async () => fileOf(await jpg(sheet()), `Passport photos 4x6 ${day()}`, 'jpg');

  const title = form ? L('Photo and sign for forms', 'फ़ॉर्म के लिए फ़ोटो और साइन', 'فارم کے لیے فوٹو اور سائن') : L('Passport photo', 'पासपोर्ट फ़ोटो', 'پاسپورٹ فوٹو');
  const pickers = (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" className="btn min-h-[58px] bg-sun px-3 text-letter" disabled={Boolean(work)} onClick={() => cam.current.click()}><Camera size={21} />{sign ? L('Photo of your sign', 'साइन की फ़ोटो', 'سائن کی فوٹو') : L('Take a photo', 'फ़ोटो लें', 'فوٹو لیں')}</button>
      <button type="button" className="btn-line min-h-[58px] px-3" disabled={Boolean(work)} onClick={() => album.current.click()}><Images size={21} />{L('From photos', 'फ़ोटो से', 'فوٹو سے')}</button>
    </div>
  );
  const box = (k, name, unit) => <Labelled label={name}><div className="relative"><input className="field num pe-12" inputMode="numeric" value={own[k]} onChange={(e) => { const o = { ...own, [k]: e.target.value.replace(/\D/g, '').slice(0, 4) }; setOwn(o); keep('najam_form_size', o); setMade(null); }} /><span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-[14px] text-soft">{unit}</span></div></Labelled>;

  return (
    <Screen L={L} title={title} onClose={onClose} foot={src && !work && (form
      ? <Outs L={L} make={make} busy={busy} setBusy={setBusy} say={setNote} />
      : <Outs L={L} make={make} busy={busy} setBusy={setBusy} say={setNote} onPrint={paper === '35x45' ? (f) => onPrint(f, many === '8' ? { width: '152.4mm' } : { exact: true }) : null} printName={L('Print 8 photos at the shop', 'दुकान से 8 फ़ोटो प्रिंट करवाएँ', 'دکان سے 8 فوٹو پرنٹ کروائیں')} />)}>
      <input ref={cam} type="file" accept="image/*" capture={sign ? 'environment' : 'user'} hidden onChange={take} />
      <input ref={album} type="file" accept="image/*" hidden onChange={take} />
      <div className="space-y-5">
        {form && (
          <div className="space-y-3">
            <Chips label={L('What do you need?', 'क्या चाहिए?', 'کیا چاہیے؟')} value={what} disabled={Boolean(work)} onChange={(v) => { if ((v === 'sign') !== sign) { setSrc(null); setPerson(null); } setWhat(v); setMade(null); setNote(''); }} options={[['photo', L('Photo, 20 to 50 KB', 'फ़ोटो, 20 से 50 KB', 'فوٹو، 20 سے 50 KB')], ['sign', L('Sign, 10 to 20 KB', 'साइन, 10 से 20 KB', 'سائن، 10 سے 20 KB')], ['own', L('My own size', 'अपना साइज़', 'اپنا سائز')]]} />
            {what === 'own' ? <div className="grid grid-cols-2 gap-3">{box('w', L('Width', 'चौड़ाई', 'چوڑائی'), 'px')}{box('h', L('Height', 'ऊँचाई', 'اونچائی'), 'px')}{box('min', L('At least', 'कम से कम', 'کم سے کم'), 'KB')}{box('max', L('At most', 'ज़्यादा से ज़्यादा', 'زیادہ سے زیادہ'), 'KB')}</div>
              : <p className="text-[15px] text-soft">{L('Forms differ. If yours names another size, choose "My own size".', 'हर फ़ॉर्म अलग होता है। आपके फ़ॉर्म में दूसरा साइज़ लिखा हो तो "अपना साइज़" चुनें।', 'ہر فارم الگ ہوتا ہے۔ آپ کے فارم میں دوسرا سائز لکھا ہو تو "اپنا سائز" چنیں۔')}</p>}
          </div>
        )}
        {!form && src && <Chips label={L('Size', 'साइज़', 'سائز')} value={paper} onChange={setPaper} options={[['35x45', '35 x 45 mm'], ['2x2', L('2 x 2 inch (US visa)', '2 x 2 इंच (US वीज़ा)', '2 x 2 انچ (US ویزا)')]]} />}
        {note && <p role="status" className="rounded-[20px] bg-c4 px-4 py-3 font-medium text-letter">{note}</p>}
        {!src && !work && (
          <>
            <div className="flex items-center gap-4 rounded-[var(--r)] bg-c5 p-5 text-letter"><img src="./art/passport.webp" alt="" className="w-[92px] shrink-0" />
              <p className="text-[16px] font-medium leading-snug">{sign ? L('Sign on white paper with a dark pen. The paper is made clean and white by itself.', 'सफ़ेद काग़ज़ पर गहरे पेन से साइन करें। काग़ज़ अपने आप साफ़ सफ़ेद हो जाएगा।', 'سفید کاغذ پر گہرے پین سے سائن کریں۔ کاغذ اپنے آپ صاف سفید ہو جائے گا۔')
                : L('Look straight, stand in good light, keep your shoulders in the photo. The background changes by itself.', 'सीधे देखें, अच्छी रोशनी में खड़े हों, कंधे भी फ़ोटो में रखें। बैकग्राउंड अपने आप बदल जाएगा।', 'سیدھے دیکھیں، اچھی روشنی میں کھڑے ہوں، کندھے بھی فوٹو میں رکھیں۔ بیک گراؤنڈ اپنے آپ بدل جائے گا۔')}</p></div>
            {pickers}
          </>
        )}
        {work && <div role="status" className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-center font-semibold"><Loader2 size={30} className="animate-spin text-violet" />{work === 'face' ? L('Cutting out the background', 'बैकग्राउंड हटा रहे हैं', 'بیک گراؤنڈ ہٹا رہے ہیں') : L('Opening your photo', 'फ़ोटो खुल रही है', 'فوٹو کھل رہی ہے')}</div>}
        {src && !work && at && (
          <>
            <Framer L={L} photo={shown} ratio={ratio} at={at} onChange={(v) => { setAt(v); setMade(null); }} guide={!sign && ratio < 1.05} />
            {!sign && person && <div><p className="mb-2 text-[15px] font-semibold">{L('Background', 'बैकग्राउंड', 'بیک گراؤنڈ')}</p>
              <div role="radiogroup" className="flex flex-wrap gap-2.5">{BACKS.map(([c, ...n]) => <button key={c || 'own'} type="button" role="radio" aria-checked={back === c} aria-label={L(...n)} onClick={() => { setBack(c); setMade(null); }} style={c ? { background: c } : undefined} className={`h-12 rounded-full ${c ? 'w-12' : 'bg-tint px-4 text-[15px] font-semibold'} ring-offset-2 ring-offset-page ${back === c ? 'ring-[3px] ring-violet' : 'ring-1 ring-line'}`}>{!c && L(...n)}</button>)}</div></div>}
            {!sign && <div>
              <p className="mb-2 text-[15px] font-semibold">{L('Filters', 'फ़िल्टर', 'فلٹر')}</p>
              <Looks src={src} at={at} ratio={ratio} looks={looks} value={look} onChange={(v) => { setLook(v); setMade(null); }} />
              {look !== 'none' && <label className="mt-2 flex items-center gap-3 text-[15px] font-semibold">{L('How much', 'कितना', 'کتنا')}<input type="range" min="10" max="100" value={force} onChange={(e) => { setForce(Number(e.target.value)); setMade(null); }} className="min-h-[44px] flex-1 accent-[rgb(var(--brand))]" /></label>}
              {look !== 'none' && look !== 'enhance' && <p className="mt-1 text-[14px] text-soft">{L('For a real passport, visa or exam form keep Natural or Enhance. Strongly changed faces can be refused.', 'असली पासपोर्ट, वीज़ा या परीक्षा फ़ॉर्म के लिए "असली" या "एन्हांस" ही रखें। ज़्यादा बदला हुआ चेहरा रिजेक्ट हो सकता है।', 'اصلی پاسپورٹ، ویزا یا امتحان فارم کے لیے "اصلی" یا "اینہانس" ہی رکھیں۔ زیادہ بدلا ہوا چہرہ ریجیکٹ ہو سکتا ہے۔')}</p>}
            </div>}
            {!sign && <label className="flex items-center gap-3 text-[15px] font-semibold">{L('Light', 'रोशनी', 'روشنی')}<input type="range" min="-30" max="40" value={light} onChange={(e) => { setLight(Number(e.target.value)); setMade(null); }} className="min-h-[44px] flex-1 accent-[rgb(var(--brand))]" /></label>}
            {form && <p className="num text-center text-[15px] text-soft" dir="ltr">{w} x {h} px{made ? `, ${(made / 1024).toFixed(1)} KB` : ''}</p>}
            {shop && !form && paper === '35x45' && <Labelled group label={L('How many to print', 'कितनी प्रिंट करनी हैं', 'کتنی پرنٹ کرنی ہیں', 'किती प्रिंट करायचे')}><Chips label={L('How many to print', 'कितनी प्रिंट करनी हैं', 'کتنی پرنٹ کرنی ہیں', 'किती प्रिंट करायचे')} value={many} onChange={setMany} options={[['8', '8 (4 x 6)'], ['10', '10 (A4)'], ['20', '20 (A4)'], ['30', '30 (A4)']]} /></Labelled>}
            {!form && paper === '35x45' && <button type="button" className="btn w-full" disabled={Boolean(busy)} onClick={async () => { const f = await saveSheet(); const { saveBlob } = await import('../lib/native'); await saveBlob(f, f.name); setNote(L('Saved on your phone.', 'फ़ोन में सेव हो गया।', 'فون میں محفوظ ہو گیا۔')); }}>{L('Save a 4 x 6 sheet with 8 photos', '8 फ़ोटो वाली 4 x 6 शीट सेव करें', '8 فوٹو والی 4 x 6 شیٹ محفوظ کریں')}</button>}
            <button type="button" className="btn w-full text-soft" onClick={() => { setSrc(null); setNote(''); setMade(null); }}><RefreshCw size={18} />{L('Another photo', 'दूसरी फ़ोटो', 'دوسری فوٹو')}</button>
          </>
        )}
      </div>
    </Screen>
  );
}
