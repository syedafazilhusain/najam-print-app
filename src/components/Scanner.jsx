import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, Flashlight, FlashlightOff, FolderOpen, ChevronLeft, ChevronRight, Crop, Download, FileText, IdCard, Images, Loader2, Plus, Printer, RotateCw, Share2, Trash2, X } from 'lucide-react';
import { FILTERS, WHOLE, clean, findPaper, flatten, goodShape, makePdf } from '../lib/scan';
import { allScans, dropScan, keepScan, loadDraft, markOpen, saveDraft } from '../lib/scans';
import { appVersion, isApp, saveBlob } from '../lib/native';

const MAX_PAGES = 30;
const CARD = 85.6 / 53.98;
const rest = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 20))); // lets the screen draw first
const canSee = () => Boolean(navigator.mediaDevices?.getUserMedia) && (!isApp() || appVersion() >= 14); // older apps may not use the camera inside
const id = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function pixels(blob, max) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return { canvas: c, data: g.getImageData(0, 0, c.width, c.height) };
  } finally { URL.revokeObjectURL(url); }
}
const jpeg = (canvas, q) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), 'image/jpeg', q));
function toCanvas(img) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  return c;
}
async function draw(page, max) {
  const { data } = await pixels(page.src, Math.min(2800, max * 1.6));
  const flat = flatten(data, page.quad, { max, turn: page.turn, ratio: page.card ? CARD : 0 });
  return toCanvas(clean(flat, page.filter, page.card));
}

/* Paper in, clean PDF out. Everything happens on the phone. onPrint gets the PDF as a file. */
export default function Scanner({ L, onPrint, onClose }) {
  const [pages, setPages] = useState([]);
  const [at, setAt] = useState(0);
  const [card, setCard] = useState(false);
  const [step, setStep] = useState(canSee() ? 'camera' : 'start'); // camera | start | pages | crop | done
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [done, setDone] = useState([]);
  const [draft, setDraft] = useState(null);
  const camera = useRef(null);
  const album = useRef(null);
  const again = useRef(null); // the page whose photo is taken once more
  const box = useRef(null);
  const page = pages[at];

  // The phone's back button closes the scanner, not the app.
  const shut = useRef(onClose);
  shut.current = onClose;
  useEffect(() => {
    const over = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus();
    window.history.pushState({ scan: 1 }, '');
    const back = () => shut.current();
    window.addEventListener('popstate', back);
    const seen = () => document.visibilityState === 'visible' && markOpen(false); // back from the camera, still alive
    document.addEventListener('visibilitychange', seen);
    allScans().then(setDone);
    loadDraft().then(setDraft);
    return () => { window.removeEventListener('popstate', back); document.removeEventListener('visibilitychange', seen); document.body.style.overflow = over; markOpen(false); if (window.history.state?.scan) window.history.back(); };
  }, []);

  useEffect(() => {
    if (!pages.length) return;
    saveDraft({ at: Date.now(), card, pages: pages.map(({ view, ...p }) => p) });
  }, [pages, card]);
  useEffect(() => () => pages.forEach((p) => p.view && URL.revokeObjectURL(p.view)), []); // eslint-disable-line

  const show = useCallback(async (p) => {
    const view = URL.createObjectURL(await jpeg(await draw(p, 1100), 0.85));
    if (p.view) URL.revokeObjectURL(p.view);
    return { ...p, view };
  }, []);
  const change = async (what) => {
    setBusy('page');
    await rest();
    try { const p = await show({ ...page, ...what }); setPages((l) => l.map((x) => (x.id === p.id ? p : x))); } catch { setNote(L('This did not work. Try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔')); }
    setBusy('');
  };

  const eye = useRef(canSee()); // false once the camera has said no
  // the front of a card is followed by its back
  const after = (l, isCard, redo) => (isCard && l.length === 1 && !redo && eye.current ? 'camera' : 'pages');
  const take = async (files, isCard = card) => {
    const list = Array.from(files || []).filter((f) => f.type.startsWith('image/') || !f.type);
    if (!list.length) return;
    setNote(''); setBusy('find'); setStep('pages');
    const old = again.current;
    again.current = null;
    const room = old ? 1 : (isCard ? 2 : MAX_PAGES) - pages.length;
    const fresh = []; let bad = 0;
    await rest();
    for (const f of list.slice(0, room)) {
      try {
        const { canvas, data } = await pixels(f, 2800);
        const quad = findPaper(data, isCard);
        const p = { id: old || id(), src: await jpeg(canvas, 0.92), w: canvas.width, h: canvas.height, quad: quad || WHOLE, found: Boolean(quad), turn: 0, filter: pages[pages.length - 1]?.filter || 'clean', card: isCard };
        fresh.push(await show(p));
      } catch { bad += 1; }
      await rest();
    }
    if (bad) setNote(L('A photo could not be opened. Take it again.', 'एक फ़ोटो नहीं खुली। दोबारा लें।', 'ایک فوٹو نہیں کھلی۔ دوبارہ لیں۔'));
    if (fresh.length) {
      const next = old ? pages.map((p) => (p.id === old ? fresh[0] : p)) : [...pages, ...fresh];
      const to = next.indexOf(fresh[0]);
      setPages(next); setAt(to);
      const lost = fresh.length === 1 && !fresh[0].found;
      setStep(lost ? 'crop' : after(next, isCard, old));
    } else if (!pages.length) setStep(eye.current ? 'camera' : 'start');
    setBusy('');
  };
  const snap = (isCard = card, redo = null) => {
    again.current = redo; setCard(isCard); setNote('');
    if (eye.current) { setStep('camera'); return; }
    markOpen(true); camera.current.dataset.card = isCard ? '1' : ''; camera.current.click();
  };
  const fromAlbum = (isCard = card, redo = null) => { again.current = redo; setCard(isCard); album.current.dataset.card = isCard ? '1' : ''; album.current.multiple = !redo; album.current.click(); };

  const resume = async () => {
    setBusy('find'); setCard(draft.card);
    const l = [];
    for (const p of draft.pages) { try { l.push(await show(p)); } catch { /* a page the phone could not keep */ } }
    setPages(l); setAt(0); setDraft(null); setStep(l.length ? 'pages' : 'start'); setBusy('');
  };
  const drop = () => {
    const l = pages.filter((p) => p.id !== page.id);
    if (page.view) URL.revokeObjectURL(page.view);
    setPages(l); setAt(Math.max(0, Math.min(at, l.length - 1)));
    if (!l.length) { saveDraft(null); setStep(eye.current ? 'camera' : 'start'); }
  };
  const swap = (by) => { const l = [...pages]; [l[at], l[at + by]] = [l[at + by], l[at]]; setPages(l); setAt(at + by); };

  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  const usual = card ? `ID card ${today}` : `Scan ${today}`;
  const [made, setMade] = useState(null);
  const finish = async () => {
    setBusy('pdf'); setNote('');
    await rest();
    try {
      const pics = [];
      for (const p of pages) {
        const c = await draw(p, p.card ? 1400 : 2200);
        const b = await jpeg(c, p.filter === 'photo' ? 0.86 : 0.8);
        pics.push({ jpeg: new Uint8Array(await b.arrayBuffer()), width: c.width, height: c.height, card: p.card });
        await rest();
      }
      const pdf = makePdf(card ? [pics] : pics.map((p) => [p]));
      const t = await jpeg(await draw(pages[0], 240), 0.8);
      const s = { id: id(), at: Date.now(), name: usual, pages: card ? 1 : pages.length, pdf, thumb: t };
      setMade(s); setName(usual); setStep('done');
      await keepScan(s);
      setDone(await allScans());
    } catch { setNote(L('The PDF could not be made. Try with fewer pages.', 'PDF नहीं बन पाई। कम पेज के साथ कोशिश करें।', 'PDF نہیں بن سکی۔ کم صفحوں کے ساتھ کوشش کریں۔')); }
    setBusy('');
  };
  const fileOf = (s, n = s.name) => new File([s.pdf], `${(n.trim() || s.name).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 60)}.pdf`, { type: 'application/pdf' });
  const named = () => { const n = name.trim() || made.name; if (n !== made.name) { const s = { ...made, name: n }; keepScan(s).then(allScans).then(setDone); setMade(s); return s; } return made; };
  const over = () => { saveDraft(null); pages.forEach((p) => p.view && URL.revokeObjectURL(p.view)); setPages([]); setMade(null); setNote(''); setAt(0); setStep(eye.current ? 'camera' : 'start'); };
  const print = (s) => { saveDraft(null); onPrint([fileOf(s)]); };
  const keep = async (s) => { await saveBlob(s.pdf, fileOf(s).name); setNote(L('Saved on your phone.', 'फ़ोन में सेव हो गया।', 'فون میں محفوظ ہو گیا۔')); };
  const canSend = (s) => { try { return !isApp() && navigator.canShare?.({ files: [fileOf(s)] }); } catch { return false; } };
  const send = (s) => navigator.share({ files: [fileOf(s)], title: s.name }).catch(() => {});

  const names = { clean: L('Clean', 'साफ़', 'صاف'), grey: L('Grey', 'ग्रे', 'گرے'), bw: L('Black & white', 'ब्लैक एंड व्हाइट', 'بلیک اینڈ وائٹ'), photo: L('Original', 'असली', 'اصلی') };
  const second = card && pages.length === 1;
  const big = 'flex w-full items-center gap-4 rounded-[var(--r)] p-5 text-start transition active:scale-[.98] disabled:opacity-50';
  const tool = 'flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[13px] font-medium disabled:opacity-30';
  const title = step === 'crop' ? L('Set the corners', 'कोने सेट करें', 'کونے سیٹ کریں') : step === 'done' ? L('Your PDF is ready', 'PDF तैयार है', 'PDF تیار ہے') : step === 'pages' && pages.length ? (card ? L('ID card', 'आईडी कार्ड', 'آئی ڈی کارڈ') : L(`Page ${at + 1} of ${pages.length}`, `पेज ${at + 1} / ${pages.length}`, `صفحہ ${at + 1} / ${pages.length}`)) : L('Scanner', 'स्कैनर', 'اسکینر');

  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={L('Scanner', 'स्कैनर', 'اسکینر')} className="fixed inset-0 z-[46] flex flex-col bg-page text-ink outline-none">
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { markOpen(false); const c = e.target.dataset.card === '1'; take(e.target.files, c).finally(() => { e.target.value = ''; }); }} />
      <input ref={album} type="file" accept="image/*" multiple hidden onChange={(e) => { const c = e.target.dataset.card === '1'; take(e.target.files, c).finally(() => { e.target.value = ''; }); }} />
      {step === 'camera' && (
        <Eye L={L} card={card} setCard={(c) => { if (c !== card) { setPages([]); saveDraft(null); setAt(0); } setCard(c); }} count={pages.length} locked={pages.length > 0} note={note} busy={Boolean(busy)} drafts={draft && !pages.length ? draft.pages.length : 0} onDraft={resume}
          onShot={(b) => take([b])} onAlbum={() => fromAlbum(card, again.current)} onBack={() => (pages.length ? (again.current = null, setStep('pages')) : setStep('start'))} saved={done.length} onClose={onClose}
          onBad={() => { eye.current = false; setNote(L('The camera is not allowed for this app. Allow it in your phone’s settings, or use the buttons here.', 'इस ऐप को कैमरे की इजाज़त नहीं है। फ़ोन की सेटिंग में दें, या यहाँ के बटन दबाएँ।', 'اس ایپ کو کیمرے کی اجازت نہیں ہے۔ فون کی سیٹنگ میں دیں، یا یہاں کے بٹن دبائیں۔')); setStep(pages.length ? 'pages' : 'start'); }} />
      )}
      <header className="safe-t bg-brand text-white">
        <div className="mx-auto flex min-h-[60px] max-w-lg items-center gap-1 ps-4 pe-1.5">
          <h2 className="num min-w-0 flex-1 truncate text-[20px]">{title}</h2>
          <button type="button" onClick={onClose} aria-label={L('Close', 'बंद करें', 'بند کریں')} className="flex h-12 w-12 items-center justify-center"><X size={24} /></button>
        </div>
      </header>
      {note && step !== 'camera' && <p role="status" className="mx-auto w-full max-w-lg px-4 pt-3 font-semibold">{note}</p>}

      {step === 'start' && (
        <div className="min-h-0 flex-1 overflow-y-auto"><div className="safe-b mx-auto max-w-lg space-y-3 p-4">
          {draft && (
            <div className="panel p-4"><p className="font-semibold">{L('You have a scan that is not finished.', 'एक स्कैन अधूरा है।', 'ایک اسکین ادھورا ہے۔')}</p>
              <div className="mt-3 flex gap-2"><button type="button" className="btn-main flex-1" disabled={Boolean(busy)} onClick={resume}>{L('Continue', 'आगे बढ़ें')}</button><button type="button" className="btn-line flex-1" onClick={() => { saveDraft(null); setDraft(null); }}>{L('Delete', 'हटाएँ', 'ہٹائیں')}</button></div></div>
          )}
          <button type="button" className={`${big} bg-sun text-letter`} onClick={() => snap(false)}><Camera size={34} className="shrink-0" /><span><b className="block text-[19px] font-semibold leading-tight">{L('Scan a paper', 'काग़ज़ स्कैन करें', 'کاغذ اسکین کریں')}</b><span className="mt-1 block text-[15px] leading-snug">{L('Notes, forms, certificates. As many pages as you like in one PDF.', 'नोट्स, फ़ॉर्म, सर्टिफ़िकेट। कई पेज, एक PDF।', 'نوٹس، فارم، سرٹیفکیٹ۔ کئی صفحے، ایک PDF۔')}</span></span></button>
          <button type="button" className={`${big} bg-c2 text-letter`} onClick={() => snap(true)}><IdCard size={34} className="shrink-0" /><span><b className="block text-[19px] font-semibold leading-tight">{L('Scan an ID card', 'आईडी कार्ड स्कैन करें', 'آئی ڈی کارڈ اسکین کریں')}</b><span className="mt-1 block text-[15px] leading-snug">{L('Front and back come on one page, in card size.', 'आगे और पीछे, दोनों एक ही पेज पर, कार्ड के साइज़ में।', 'آگے اور پیچھے، دونوں ایک ہی صفحے پر، کارڈ کے سائز میں۔')}</span></span></button>
          <button type="button" className="btn-line w-full" onClick={() => fromAlbum(false)}><Images size={20} />{L('Use photos from your phone', 'फ़ोन की फ़ोटो चुनें', 'فون کی فوٹو چنیں')}</button>
          <p className="px-1 text-[15px] text-soft">{L('Best on a dark table, in good light, with all 4 corners in the photo. Your photos stay on this phone until you order a print.', 'गहरे रंग की मेज़ पर, अच्छी रोशनी में, चारों कोने फ़ोटो में रखें। प्रिंट ऑर्डर करने तक फ़ोटो इसी फ़ोन में रहती हैं।', 'گہرے رنگ کی میز پر، اچھی روشنی میں، چاروں کونے فوٹو میں رکھیں۔ پرنٹ آرڈر کرنے تک فوٹو اسی فون میں رہتی ہیں۔')}</p>
          {done.length > 0 && <section className="pt-3"><h3 className="mb-2 text-[19px]">{L('Your scans', 'आपके स्कैन', 'آپ کے اسکین')}</h3>
            <ul className="panel divide-y divide-line">{done.map((s) => <Saved key={s.id} L={L} s={s} onPrint={() => print(s)} onSave={() => keep(s)} onShare={canSend(s) ? () => send(s) : null} onDrop={() => dropScan(s.id).then(allScans).then(setDone)} />)}</ul></section>}
        </div></div>
      )}

      {step === 'pages' && (
        <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col">
          <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
            {page && <img src={page.view} alt={L(`Page ${at + 1}`, `पेज ${at + 1}`, `صفحہ ${at + 1}`)} className="max-h-full max-w-full rounded-lg shadow-soft ring-1 ring-line" />}
            {busy && <p role="status" className="absolute rounded-2xl bg-letter px-5 py-3.5 font-semibold text-white"><Loader2 size={20} className="me-2 inline animate-spin" />{busy === 'pdf' ? L('Making the PDF', 'PDF बन रही है', 'PDF بن رہی ہے') : busy === 'find' ? L('Finding the paper', 'काग़ज़ ढूँढ रहे हैं', 'کاغذ ڈھونڈ رہے ہیں') : L('One moment', 'एक पल', 'ایک لمحہ')}</p>}
          </div>
          {page && <>
            <div className="noscroll flex gap-2 overflow-x-auto px-4 pb-2" role="radiogroup" aria-label={L('Look', 'रंग', 'رنگ')}>
              {FILTERS.map((f) => <button key={f} type="button" role="radio" aria-checked={page.filter === f} disabled={Boolean(busy)} onClick={() => page.filter !== f && change({ filter: f })} className={`min-h-[44px] flex-auto whitespace-nowrap rounded-full px-3 text-[14px] font-semibold ${page.filter === f ? 'bg-act text-onact' : 'bg-tint'}`}>{names[f]}</button>)}
            </div>
            <div className="flex gap-1 px-3">
              <button type="button" className={tool} disabled={Boolean(busy)} onClick={() => setStep('crop')}><Crop size={22} />{L('Corners', 'कोने', 'کونے')}</button>
              <button type="button" className={tool} disabled={Boolean(busy)} onClick={() => change({ turn: (page.turn + 1) % 4 })}><RotateCw size={22} />{L('Turn', 'घुमाएँ', 'گھمائیں')}</button>
              <button type="button" className={tool} disabled={Boolean(busy)} onClick={() => snap(card, page.id)}><Camera size={22} />{L('Retake', 'दोबारा लें', 'دوبارہ لیں')}</button>
              <button type="button" className={`${tool} text-bad`} disabled={Boolean(busy)} onClick={drop}><Trash2 size={22} />{L('Delete', 'हटाएँ', 'ہٹائیں')}</button>
            </div>
            {pages.length > 1 && (
              <div className="flex items-center gap-1 px-2 pt-1">
                <button type="button" className="flex h-11 w-9 items-center justify-center disabled:opacity-25" disabled={at === 0 || Boolean(busy)} aria-label={L('Move this page earlier', 'पेज आगे लाएँ', 'صفحہ پہلے لائیں')} onClick={() => swap(-1)}><ChevronLeft size={22} className="rtl:rotate-180" /></button>
                <div className="noscroll flex min-w-0 flex-1 gap-2 overflow-x-auto py-1.5">{pages.map((p, i) => <button key={p.id} type="button" onClick={() => setAt(i)} aria-label={L(`Page ${i + 1}`, `पेज ${i + 1}`, `صفحہ ${i + 1}`)} aria-current={i === at} className={`relative h-[62px] w-[46px] shrink-0 overflow-hidden rounded-lg bg-white ${i === at ? 'ring-[3px] ring-violet' : 'ring-1 ring-line'}`}><img src={p.view} alt="" className="h-full w-full object-cover object-top" /><span className="num absolute bottom-0 end-0 rounded-tl-md bg-letter px-1.5 text-[12px] font-semibold text-white">{i + 1}</span></button>)}</div>
                <button type="button" className="flex h-11 w-9 items-center justify-center disabled:opacity-25" disabled={at === pages.length - 1 || Boolean(busy)} aria-label={L('Move this page later', 'पेज पीछे ले जाएँ', 'صفحہ بعد میں لے جائیں')} onClick={() => swap(1)}><ChevronRight size={22} className="rtl:rotate-180" /></button>
              </div>
            )}
          </>}
          <div className="safe-b px-4 pt-3">
            {second && <p className="mb-2 text-center font-semibold">{L('Now turn the card and scan the back.', 'अब कार्ड पलटें और पीछे का हिस्सा स्कैन करें।', 'اب کارڈ پلٹیں اور پچھلا حصہ اسکین کریں۔')}</p>}
            <div className="flex gap-2">
              {(second || (!card && pages.length < MAX_PAGES)) && <button type="button" className={second ? 'btn flex-1 bg-sun text-letter' : 'btn-line flex-1'} disabled={Boolean(busy)} onClick={() => snap()}>{second ? <Camera size={20} /> : <Plus size={20} />}{second ? L('Back side', 'पीछे का हिस्सा', 'پچھلا حصہ') : L('Add a page', 'पेज जोड़ें', 'صفحہ جوڑیں')}</button>}
              <button type="button" className={second ? 'btn-line flex-1' : 'btn flex-1 bg-sun text-letter'} disabled={Boolean(busy) || !pages.length} onClick={finish}><Check size={20} />{second ? L('Only the front', 'सिर्फ़ आगे का', 'صرف اگلا') : L('Make PDF', 'PDF बनाएँ', 'PDF بنائیں')}</button>
            </div>
          </div>
        </div>
      )}

      {step === 'crop' && page && <Corners key={page.id} L={L} page={page} lost={!page.found} onDone={(quad) => { const fresh = !page.found; setStep(fresh ? after(pages, card) : 'pages'); change({ quad, found: true }); }} />}

      {step === 'done' && made && (
        <div className="min-h-0 flex-1 overflow-y-auto"><div className="safe-b mx-auto max-w-lg space-y-4 p-4">
          <div className="panel flex items-center gap-4 p-4"><Thumb blob={made.thumb} className="h-[104px] w-[76px]" /><div className="min-w-0 flex-1"><label className="block text-[15px] font-semibold">{L('Name', 'नाम', 'نام')}<input className="field mt-1.5 font-semibold" dir="auto" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <p className="num mt-1.5 text-[14px] text-soft">{size(L, made)}</p></div></div>
          <button type="button" className="btn min-h-[60px] w-full bg-sun text-[18px] text-letter" onClick={() => print(named())}><Printer size={22} />{L('Print this at the shop', 'दुकान से प्रिंट करवाएँ', 'دکان سے پرنٹ کروائیں')}</button>
          <button type="button" className="btn-line w-full" onClick={() => keep(named())}><Download size={20} />{L('Save on my phone', 'फ़ोन में सेव करें', 'فون میں محفوظ کریں')}</button>
          {canSend(made) && <button type="button" className="btn-line w-full" onClick={() => send(named())}><Share2 size={20} />{L('Share', 'शेयर करें', 'شیئر کریں')}</button>}
          <button type="button" className="btn w-full" onClick={() => { named(); over(); }}>{L('New scan', 'नया स्कैन', 'نیا اسکین')}</button>
        </div></div>
      )}
      {step === 'start' && busy && <p role="status" className="fixed inset-x-0 bottom-24 mx-auto w-fit rounded-2xl bg-letter px-5 py-3.5 font-semibold text-white"><Loader2 size={20} className="me-2 inline animate-spin" />{L('One moment', 'एक पल', 'ایک لمحہ')}</p>}
    </div>, document.body);
}

const size = (L, s) => { const kb = Math.max(1, Math.round(s.pdf.size / 1024)); const mb = kb > 999 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`; return L(`${s.pages} ${s.pages === 1 ? 'page' : 'pages'}, ${mb}`, `${s.pages} पेज, ${mb}`, `${s.pages} صفحے، \u2066${mb}\u2069`); };

function Thumb({ blob, className }) {
  const [url, setUrl] = useState('');
  useEffect(() => { const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  return url ? <img src={url} alt="" className={`shrink-0 rounded-lg bg-white object-cover object-top ring-1 ring-line ${className}`} /> : <span className={`shrink-0 ${className}`} />;
}

function Saved({ L, s, onPrint, onSave, onShare, onDrop }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); setSure(false); }} className="flex w-full items-center gap-3 p-3 text-start"><Thumb blob={s.thumb} className="h-14 w-[42px]" /><span className="min-w-0 flex-1"><b className="block truncate font-semibold" dir="auto">{s.name}</b><span className="num text-[14px] text-soft">{size(L, s)}</span></span><FileText size={20} className="shrink-0 text-soft" /></button>
      {open && <div className="flex flex-wrap gap-2 px-3 pb-3">
        {sure ? <><span className="flex min-h-[44px] flex-1 items-center font-semibold">{L('Delete this scan?', 'यह स्कैन हटाएँ?', 'یہ اسکین ہٹائیں؟')}</span><button type="button" className="btn min-h-[44px] bg-bad px-4 text-[15px] text-paper" onClick={onDrop}>{L('Delete', 'हटाएँ', 'ہٹائیں')}</button><button type="button" className="btn-line min-h-[44px] px-4 text-[15px]" onClick={() => setSure(false)}>{L('No', 'नहीं', 'نہیں')}</button></> : <>
          <button type="button" className="btn-main min-h-[44px] flex-1 px-3 text-[15px]" onClick={onPrint}><Printer size={18} />{L('Print', 'प्रिंट')}</button>
          <button type="button" className="btn-line min-h-[44px] px-3 text-[15px]" onClick={onSave}><Download size={18} />{L('Save', 'सेव', 'محفوظ')}</button>
          {onShare && <button type="button" className="btn-line min-h-[44px] px-3 text-[15px]" onClick={onShare} aria-label={L('Share', 'शेयर करें', 'شیئر کریں')}><Share2 size={18} /></button>}
          <button type="button" className="btn min-h-[44px] px-3 text-bad" onClick={() => setSure(true)} aria-label={L('Delete', 'हटाएँ', 'ہٹائیں')}><Trash2 size={19} /></button></>}
      </div>}
    </li>
  );
}

/* The live camera, with the paper's edges drawn while it is found. */
function Eye({ L, card, setCard, count, locked, note, busy, drafts, onDraft, onShot, onAlbum, onBack, saved, onClose, onBad }) {
  const video = useRef(null);
  const track = useRef(null);
  const [on, setOn] = useState(false);
  const [quad, setQuad] = useState(null);
  const [lamp, setLamp] = useState(null); // null: this phone has none
  const [white, setWhite] = useState(false); // the blink of the shutter
  const [box, setBox] = useState(null); // how the picture lies in the window
  const bad = useRef(onBad);
  bad.current = onBad;
  const kind = useRef(card);
  kind.current = card;

  useEffect(() => {
    let gone = false; let stream = null;
    const stop = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; };
    const start = async () => {
      if (gone || stream) return;
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3264 }, height: { ideal: 2448 } } });
        if (gone || document.hidden) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        [track.current] = s.getVideoTracks();
        const v = video.current;
        v.srcObject = s;
        await v.play().catch(() => {});
        const can = track.current.getCapabilities?.() || {};
        if (can.focusMode?.includes('continuous')) track.current.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        setLamp(can.torch ? false : null);
        setOn(true);
      } catch { if (!gone) bad.current(); }
    };
    const seen = () => { if (document.hidden) { stop(); setOn(false); } else start(); };
    start();
    document.addEventListener('visibilitychange', seen);
    return () => { gone = true; stop(); document.removeEventListener('visibilitychange', seen); };
  }, []);

  useEffect(() => {
    if (!on || busy) return undefined;
    let t; let gone = false; let miss = 0; let last = null;
    const c = document.createElement('canvas');
    const look = () => {
      const v = video.current;
      if (gone || !v) return;
      const a = performance.now();
      if (v.videoWidth) {
        const k = 300 / Math.max(v.videoWidth, v.videoHeight);
        c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(v, 0, 0, c.width, c.height);
        const q = findPaper(g.getImageData(0, 0, c.width, c.height), kind.current);
        if (q) { // small shakes are smoothed, a jump is followed at once
          const near = last && q.every((p, i) => Math.hypot(p[0] - last[i][0], p[1] - last[i][1]) < 0.06);
          last = near ? q.map((p, i) => [last[i][0] * 0.45 + p[0] * 0.55, last[i][1] * 0.45 + p[1] * 0.55]) : q;
          miss = 0; setQuad(last);
        } else { miss += 1; if (miss > 2) { last = null; setQuad(null); } }
        const r = v.getBoundingClientRect(); const s = Math.max(r.width / v.videoWidth, r.height / v.videoHeight);
        setBox((b) => { const n = { w: v.videoWidth * s, h: v.videoHeight * s, x: (r.width - v.videoWidth * s) / 2, y: (r.height - v.videoHeight * s) / 2 }; return b && Math.abs(b.w - n.w) + Math.abs(b.h - n.h) < 1 ? b : n; });
      }
      t = setTimeout(look, Math.max(110, (performance.now() - a) * 1.6)); // a slow phone gets time to breathe
    };
    look();
    return () => { gone = true; clearTimeout(t); };
  }, [on, busy]);

  const light = () => { const n = !lamp; track.current?.applyConstraints({ advanced: [{ torch: n }] }).then(() => setLamp(n)).catch(() => setLamp(null)); };
  const shoot = async () => {
    const v = video.current;
    if (!v?.videoWidth || busy) return;
    setWhite(true); setTimeout(() => setWhite(false), 130);
    navigator.vibrate?.(25);
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    onShot(await jpeg(c, 0.95));
  };
  const chip = (yes) => `min-h-[44px] rounded-full px-5 text-[15px] font-semibold ${yes ? 'bg-sun text-letter' : 'text-white'}`;
  const side = 'flex w-[84px] flex-col items-center gap-1 text-[13px] font-medium text-white';
  const round = 'flex h-12 w-12 items-center justify-center rounded-full bg-white/15';
  return (
    <div className="fixed inset-0 z-10 flex flex-col bg-black text-white">
      <div className="safe-t z-10 bg-black"><div className="mx-auto flex h-14 max-w-lg items-center gap-1 px-1.5">
        <button type="button" onClick={onClose} aria-label={L('Close', 'बंद करें', 'بند کریں')} className="flex h-12 w-12 items-center justify-center"><X size={25} /></button>
        <p role="status" className="min-w-0 flex-1 text-center text-[16px] font-semibold leading-tight">{note || (card ? (count ? L('Now the back side', 'अब पीछे का हिस्सा', 'اب پچھلا حصہ') : L('Front side of the card', 'कार्ड का आगे का हिस्सा', 'کارڈ کا اگلا حصہ')) : count ? L(`Page ${count + 1}`, `पेज ${count + 1}`, `صفحہ ${count + 1}`) : quad ? L('Paper found', 'काग़ज़ मिल गया', 'کاغذ مل گیا') : L('Point at the paper', 'काग़ज़ सामने रखें', 'کاغذ سامنے رکھیں'))}</p>
        {lamp === null ? <span className="w-12" /> : <button type="button" onClick={light} aria-pressed={lamp} aria-label={L('Light', 'लाइट', 'لائٹ')} className={`flex h-12 w-12 items-center justify-center ${lamp ? 'text-sun' : ''}`}>{lamp ? <Flashlight size={24} /> : <FlashlightOff size={24} />}</button>}
      </div></div>
      <div className="relative min-h-0 flex-1 overflow-hidden" dir="ltr">
        <video ref={video} playsInline muted autoPlay className="h-full w-full object-cover" />
        {on && box && quad && <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="pointer-events-none absolute" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} aria-hidden="true"><path d={`M${quad.map((p) => p.join(' ')).join('L')}Z`} fill="rgb(var(--sun) / .2)" stroke="rgb(var(--sun))" strokeWidth="4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>}
        {on && card && !quad && <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 aspect-[1.586] w-[82%] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border-[3px] border-dashed border-white/80" />}
        {(!on || busy) && <Loader2 size={34} className="absolute left-1/2 top-1/2 -ml-[17px] -mt-[17px] animate-spin" />}
        {white && <span className="absolute inset-0 bg-white" />}
        {drafts > 0 && <button type="button" onClick={onDraft} className="absolute inset-x-4 top-3 mx-auto max-w-sm rounded-2xl bg-letter/85 px-4 py-3 text-[15px] font-semibold" dir="auto">{L('Continue your unfinished scan', 'अधूरा स्कैन पूरा करें', 'ادھورا اسکین پورا کریں')}</button>}
      </div>
      <div className="safe-b bg-black pt-2">
        <div role="radiogroup" aria-label={L('What to scan', 'क्या स्कैन करना है', 'کیا اسکین کرنا ہے')} className={`flex justify-center gap-1 ${locked ? 'invisible' : ''}`}>
          <button type="button" role="radio" aria-checked={!card} onClick={() => setCard(false)} className={chip(!card)}>{L('Paper', 'काग़ज़', 'کاغذ')}</button>
          <button type="button" role="radio" aria-checked={card} onClick={() => setCard(true)} className={chip(card)}>{L('ID card', 'आईडी कार्ड', 'آئی ڈی کارڈ')}</button>
        </div>
        <div className="mx-auto flex max-w-sm items-center justify-between px-3 pb-3 pt-2">
          <button type="button" onClick={onAlbum} disabled={busy} className={side}><span className={round}><Images size={23} /></span>{L('Photos', 'फ़ोटो', 'فوٹو')}</button>
          <button type="button" onClick={shoot} disabled={!on || busy} aria-label={L('Take the photo', 'फ़ोटो लें', 'فوٹو لیں')} className="flex h-[78px] w-[78px] items-center justify-center rounded-full border-[4px] border-white p-1 transition active:scale-95 disabled:opacity-40"><span className="h-full w-full rounded-full bg-white" /></button>
          {count > 0 ? <button type="button" onClick={onBack} disabled={busy} className={side}><span className="num flex h-12 w-12 items-center justify-center rounded-full bg-sun text-[17px] font-semibold text-letter">{count}</span>{L('Pages', 'पेज', 'صفحے')}</button>
            : <button type="button" onClick={onBack} disabled={busy} className={side}><span className={round}><FolderOpen size={23} /></span>{saved ? L('My scans', 'मेरे स्कैन', 'میرے اسکین') : L('Help', 'मदद', 'مدد')}</button>}
        </div>
      </div>
    </div>
  );
}

/* The photo with four corners to drag. A round glass above the finger shows what is under it. */
function Corners({ L, page, lost, onDone }) {
  const [q, setQ] = useState(() => (lost ? [[0.08, 0.08], [0.92, 0.08], [0.92, 0.92], [0.08, 0.92]] : page.quad));
  const [hold, setHold] = useState(-1);
  const [room, setRoom] = useState(null);
  const url = useMemo(() => URL.createObjectURL(page.src), [page.src]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const area = useRef(null);
  useEffect(() => {
    const see = () => { const r = area.current.getBoundingClientRect(); const k = Math.min((r.width - 44) / page.w, (r.height - 44) / page.h); setRoom({ w: page.w * k, h: page.h * k }); };
    see();
    const o = new ResizeObserver(see);
    o.observe(area.current);
    return () => o.disconnect();
  }, [page]);
  const pic = useRef(null);
  const grab = useRef(null);
  const down = (e, i) => { e.currentTarget.setPointerCapture(e.pointerId); const b = pic.current.getBoundingClientRect(); grab.current = [q[i][0] - (e.clientX - b.left) / b.width, q[i][1] - (e.clientY - b.top) / b.height]; setHold(i); };
  const put = (i, x, y) => setQ((l) => { const n = l.map((p, k) => (k === i ? [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))] : p)); return goodShape(n, page.w, page.h) ? n : l; });
  const move = (e, i) => { if (hold !== i) return; const b = pic.current.getBoundingClientRect(); put(i, (e.clientX - b.left) / b.width + grab.current[0], (e.clientY - b.top) / b.height + grab.current[1]); };
  const key = (e, i) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); put(i, q[i][0] + d[0] * 0.005, q[i][1] + d[1] * 0.005); } };
  const names = [L('Top left corner', 'ऊपर बायाँ कोना', 'اوپر بایاں کونا'), L('Top right corner', 'ऊपर दायाँ कोना', 'اوپر دایاں کونا'), L('Bottom right corner', 'नीचे दायाँ कोना', 'نیچے دایاں کونا'), L('Bottom left corner', 'नीचे बायाँ कोना', 'نیچے بایاں کونا')];
  const Z = 2.4; const G = 124;
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col">
      <p className="px-4 pt-3 text-center font-semibold">{lost ? L('Put the 4 dots on the corners of the paper.', 'चारों बिंदु काग़ज़ के कोनों पर रखें।', 'چاروں نقطے کاغذ کے کونوں پر رکھیں۔') : L('Pull a dot to move that corner.', 'कोना बदलने के लिए बिंदु खींचें।', 'کونا بدلنے کے لیے نقطہ کھینچیں۔')}</p>
      <div ref={area} className="relative flex min-h-0 flex-1 items-center justify-center" dir="ltr">
        {room && <div ref={pic} className="relative select-none" style={{ width: room.w, height: room.h }}>
          <img src={url} alt="" draggable={false} className="h-full w-full" />
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
            <path d={`M0 0H1V1H0Z M${q.map((p) => p.join(' ')).join('L')}Z`} fillRule="evenodd" fill="rgb(21 19 43 / .5)" />
            <path d={`M${q.map((p) => p.join(' ')).join('L')}Z`} fill="none" stroke="rgb(var(--sun))" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </svg>
          {q.map((p, i) => (
            <button key={i} type="button" aria-label={names[i]} onKeyDown={(e) => key(e, i)} onPointerDown={(e) => down(e, i)} onPointerMove={(e) => move(e, i)} onPointerUp={() => setHold(-1)} onPointerCancel={() => setHold(-1)}
              className="absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full" style={{ left: `${p[0] * 100}%`, top: `${p[1] * 100}%` }}>
              <span className="h-7 w-7 rounded-full border-[4px] border-sun bg-white/70 shadow-soft" /></button>
          ))}
          {hold >= 0 && (() => {
            const x = q[hold][0] * room.w; const y = q[hold][1] * room.h;
            const left = Math.min(room.w - G + 18, Math.max(-18, x - G / 2)); const above = y - G - 40; const top = above < -20 ? y + 46 : above;
            return <span aria-hidden="true" className="pointer-events-none absolute z-10 overflow-hidden rounded-full border-[3px] border-white bg-letter shadow-soft" style={{ width: G, height: G, left, top }}>
              <img src={url} alt="" className="absolute max-w-none" style={{ width: room.w * Z, height: room.h * Z, left: G / 2 - 3 - x * Z, top: G / 2 - 3 - y * Z }} />
              <span className="absolute left-1/2 top-1/2 h-[2px] w-6 -translate-x-1/2 -translate-y-1/2 bg-sun" /><span className="absolute left-1/2 top-1/2 h-6 w-[2px] -translate-x-1/2 -translate-y-1/2 bg-sun" /></span>;
          })()}
        </div>}
      </div>
      <div className="safe-b flex gap-2 px-4 pt-3"><button type="button" className="btn-line flex-1" onClick={() => onDone(WHOLE)}>{L('Whole photo', 'पूरी फ़ोटो', 'پوری فوٹو')}</button><button type="button" className="btn flex-1 bg-sun text-letter" onClick={() => onDone(q)}><Check size={20} />{L('Done', 'हो गया', 'ہو گیا')}</button></div>
    </div>
  );
}
