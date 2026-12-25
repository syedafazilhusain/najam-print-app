import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Redo2, BadgeAlert, BadgeCheck, ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Copy, Download, Droplets, Eraser, FileDown, FileOutput, FilePlus2, Grid2x2, Hash, Highlighter, ImagePlus, Images, Loader2, Lock, LockOpen, Moon, Pencil, PenLine, Printer, RotateCw, Search, Share2, Signature, Sun, TextCursorInput, Trash2, Type, Undo2, X } from 'lucide-react';
import { checkSignature, signedAt, withTick } from '../lib/signature';
import * as P from '../lib/pdf';
import { keepScan, getPast, keepPast, trimPast } from '../lib/scans';
import { pictureFrom } from '../lib/media';
import { canSendFile, saveBlob, sendFile } from '../lib/native';
import { useBack } from '../lib/back';
import WordsSheet from './WordsSheet';
import { Modal } from '../ui';

const fresh = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const nameOf = (n) => (n || 'PDF').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 60) || 'PDF';
const mb = (n) => (n > 1023 * 1024 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const iconBtn = 'flex h-12 w-11 shrink-0 items-center justify-center disabled:opacity-30';

/* A PDF, open: read it, write on it, change its pages. file: { id?, name, pdf: Blob }. Nothing leaves the phone. */
export default function PdfStudio({ L, file, onPrint, onSaved, onClose }) {
  const [bytes, setBytes] = useState(null);
  const [doc, setDoc] = useState(null);
  const [name, setName] = useState(nameOf(file.name));
  const [state, setState] = useState('open'); // open | ask | wrong | broken | ready
  const [view, setView] = useState('read'); // read | pages | write
  const [sheet, setSheet] = useState(''); // tools | name | lock | mark | small
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [past, setPast] = useState([]); // earlier versions, for undo
  const [next, setNext] = useState([]); // undone ones, for redo; the nearest first
  const [saved, setSaved] = useState(true);
  const [leave, setLeave] = useState(false);
  const [find, setFind] = useState(null); // { q, hits: [{ page, boxes }], at, busy, none }
  const [night, setNight] = useState(false);
  const [words, setWords] = useState(null);
  const [at, setAt] = useState(1);
  const [sign, setSign] = useState(null); // the digital signature of the file as it came
  const [ticked, setTicked] = useState(null); // { file, pic }: the copy with the right tick
  const box = useRef(null);
  const reader = useRef(null);
  const key = useRef(file.id || fresh());
  const held = useRef(null); // the open pdf.js document

  const out = () => { if (!saved && !leave) setLeave(true); else onClose(); };
  const locked = useRef(false);
  useBack(() => { if (view === 'pages') setView('read'); else if (find) setFind(null); else onClose(); });

  const show = useCallback(async (b, password) => {
    const o = await P.openDoc(b, password);
    const was = held.current;
    held.current = o;
    setDoc(o.doc); setBytes(b); setState('ready');
    if (was) setTimeout(() => was.close(), 500);
    return o.doc;
  }, []);
  useEffect(() => {
    let gone = false;
    box.current?.focus();
    const over = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (file.id) getPast(file.id).then((h) => { if (!gone) { setPast(h.past); setNext(h.next); } });
    file.pdf.arrayBuffer().then((b) => checkSignature(new Uint8Array(b))).then((s) => !gone && setSign(s)).catch(() => !gone && setSign({ state: 'offline', by: '' }));
    file.pdf.arrayBuffer().then((b) => show(new Uint8Array(b))).catch((e) => !gone && (e.message === 'locked' ? file.pdf.arrayBuffer().then((b) => { setBytes(new Uint8Array(b)); setState('ask'); }) : setState('broken')));
    return () => { gone = true; document.body.style.overflow = over; held.current?.close(); };
  }, [file, show]);
  const enter = async (pw) => {
    setBusy('work');
    try { await show(await P.unlock(bytes, pw)); locked.current = true; } catch { setState('wrong'); }
    setBusy('');
  };

  const store = async (b, d, n = name) => {
    const t = await P.photoOf(d, 1, 260, 0.8);
    const s = { id: key.current, at: Date.now(), name: n, pages: d.numPages, pdf: new Blob([b], { type: 'application/pdf' }), thumb: t.blob };
    await keepScan(s); setSaved(true); onSaved?.();
    return s;
  };
  /* Runs one change. The new file replaces the shown one; the old one waits in "undo". */
  const apply = async (work, said) => {
    setBusy('work'); setNote('');
    try {
      const made = await work();
      const b = bytes;
      const d = await show(made);
      const back = trimPast([...past, b]);
      setPast(back); setNext([]); setSaved(false); setFind(null);
      await store(made, d); keepPast(key.current, back, []);
      if (said) setNote(said);
      return true;
    } catch (e) { setNote(e.message === 'none' ? L('A PDF needs at least one page.', 'PDF में कम से कम एक पेज चाहिए।', 'PDF میں کم از کم ایک صفحہ چاہیے۔') : L('This did not work with this file.', 'इस फ़ाइल के साथ यह नहीं हो पाया।', 'اس فائل کے ساتھ یہ نہیں ہو سکا۔')); return false; } finally { setBusy(''); }
  };
  // Undo and redo also work when the file is opened again later: its versions are kept with it.
  const go = async (to, back, ahead, said) => {
    setBusy('work'); setNote(''); setFind(null);
    try { const d = await show(to); setPast(back); setNext(ahead); await store(to, d); keepPast(key.current, back, ahead); setNote(said); } catch { setNote(L('This did not work with this file.', 'इस फ़ाइल के साथ यह नहीं हो पाया।', 'اس فائل کے ساتھ یہ نہیں ہو سکا۔')); }
    setBusy('');
  };
  const undo = () => go(past[past.length - 1], past.slice(0, -1), trimPast([bytes, ...next].reverse()).reverse(), L('Undone', 'वापस किया', 'واپس کیا'));
  const redo = () => go(next[0], trimPast([...past, bytes]), next.slice(1), L('Done again', 'फिर से किया', 'پھر سے کیا'));
  const first = () => go(past[0], trimPast([...past, bytes]), [], L('This is the first version. Undo brings the last one back.', 'यह सबसे पहली वाली है। आख़िरी वाली चाहिए तो "वापस" दबाएँ।', 'یہ سب سے پہلی والی ہے۔ آخری والی چاہیے تو "واپس" دبائیں۔'));

  const asFile = () => new File([bytes], `${nameOf(name)}.pdf`, { type: 'application/pdf' });
  const search = async (q) => {
    const word = q.trim();
    if (word.length < 2) return;
    setFind({ q: word, hits: [], at: 0, busy: true });
    const hits = []; let any = false;
    for (let n = 1; n <= doc.numPages; n += 1) {
      const t = await P.textOf(doc, n).catch(() => null);
      if (t?.text.trim()) any = true;
      if (t) P.placesOf(t, word).forEach((boxes) => hits.push({ page: n, boxes }));
    }
    setFind({ q: word, hits, at: 0, busy: false, none: !any });
    if (hits.length) reader.current?.go(hits[0].page, hits[0].boxes[0]);
  };
  const step = (by) => setFind((f) => { const i = (f.at + by + f.hits.length) % f.hits.length; reader.current?.go(f.hits[i].page, f.hits[i].boxes[0]); return { ...f, at: i }; });
  const getText = async () => {
    setSheet(''); setBusy('work');
    try { const t = await P.textOf(doc, at); setWords(t.text.trim() ? { text: t.text } : { blob: (await P.photoOf(doc, at, 1700, 0.9)).blob }); } catch { setNote(L('This did not work with this file.', 'इस फ़ाइल के साथ यह नहीं हो पाया।', 'اس فائل کے ساتھ یہ نہیں ہو سکا۔')); }
    setBusy('');
  };
  const photos = async () => {
    setSheet(''); setBusy('work');
    try { const most = Math.min(doc.numPages, 30); for (let n = 1; n <= most; n += 1) { const o = await P.photoOf(doc, n, 1700, 0.9); await saveBlob(o.blob, `${nameOf(name)} ${n}.jpg`); await new Promise((ok) => setTimeout(ok, 250)); } setNote(L('The pages are saved as photos.', 'पेज फ़ोटो बनकर सेव हो गए।', 'صفحے فوٹو بن کر محفوظ ہو گئے۔')); } catch { setNote(L('This did not work with this file.', 'इस फ़ाइल के साथ यह नहीं हो पाया।', 'اس فائل کے ساتھ یہ نہیں ہو سکا۔')); }
    setBusy('');
  };
  const small = async (dots, q) => {
    setSheet(''); setBusy('work'); setNote('');
    try {
      const b = await P.squeeze(doc, dots, q);
      if (b.length > bytes.length * 0.93) { setBusy(''); setNote(L('This PDF is already small.', 'यह PDF पहले से छोटी है।', 'یہ PDF پہلے سے چھوٹی ہے۔')); return; }
      const was = bytes.length;
      await apply(async () => b, L(`${mb(was)} is now ${mb(b.length)}`, `${mb(was)} से ${mb(b.length)} हो गई`, `\u2066${mb(was)}\u2069 سے \u2066${mb(b.length)}\u2069 ہو گئی`));
    } catch { setBusy(''); setNote(L('This did not work with this file.', 'इस फ़ाइल के साथ यह नहीं हो पाया।', 'اس فائل کے ساتھ یہ نہیں ہو سکا۔')); }
  };
  const guard = async (pw) => {
    setSheet(''); setBusy('work');
    try {
      const b = await P.lock(bytes, pw);
      const f = new File([b], `${nameOf(name)} (locked).pdf`, { type: 'application/pdf' });
      if (canSendFile()) await sendFile(f); else await saveBlob(f, f.name);
      setNote(L('This copy opens only with your password. The file in the app stays open.', 'यह कॉपी सिर्फ़ पासवर्ड से खुलेगी। ऐप वाली फ़ाइल खुली रहेगी।', 'یہ کاپی صرف پاس ورڈ سے کھلے گی۔ ایپ والی فائل کھلی رہے گی۔'));
    } catch { setNote(L('This did not work with this file.', 'इस फ़ाइल के साथ यह नहीं हो पाया।', 'اس فائل کے ساتھ یہ نہیں ہو سکا۔')); }
    setBusy('');
  };
  const uidai = /UNIQUE IDENTIFICATION AUTHORITY/i.test(`${sign?.by} ${sign?.org}`);
  const tickCopy = async () => {
    setSheet(''); setBusy('work'); setNote('');
    try {
      const b = await withTick(bytes, doc, sign); const o = await P.openDoc(b);
      const spot = await P.photoOf(o.doc, 1, 900, 0.9); const t = await P.photoOf(o.doc, 1, 260, 0.8); const pages = o.doc.numPages; o.close();
      const n = nameOf(L(`${name}, right tick`, `${name}, राइट टिक`, `${name}، رائٹ ٹک`)); const blob = new Blob([b], { type: 'application/pdf' });
      await keepScan({ id: fresh(), at: Date.now(), name: n, pages, pdf: blob, thumb: t.blob }); onSaved?.();
      setTicked({ file: new File([blob], `${n}.pdf`, { type: 'application/pdf' }), pic: URL.createObjectURL(spot.blob) });
    } catch (e) { setNote(e.message === 'no place' ? L('The signature in this file has no place on the page, so there is nothing to tick.', 'इस फ़ाइल में साइन पेज पर दिखता ही नहीं, इसलिए टिक नहीं लग सकता।', 'اس فائل میں سائن صفحے پر دکھتا ہی نہیں، اس لیے ٹک نہیں لگ سکتا۔') : L('This did not work with this file.', 'इस फ़ाइल के साथ यह नहीं हो पाया।', 'اس فائل کے ساتھ یہ نہیں ہو سکا۔')); }
    setBusy('');
  };
  const signWords = sign && {
    valid: [L('Signature valid', 'साइन असली है', 'سائن اصلی ہے'), 'bg-c5'], changed: [L('Changed after signing', 'साइन के बाद फ़ाइल बदली गई है', 'سائن کے بعد فائل بدلی گئی ہے'), 'bg-c1'],
    unknown: [L('Signature not confirmed', 'साइन पक्का नहीं हो पाया', 'سائن پکا نہیں ہو سکا'), 'bg-c4'], offline: [L('Internet is needed once to check the signature', 'साइन जाँचने के लिए एक बार इंटरनेट चाहिए', 'سائن جانچنے کے لیے ایک بار انٹرنیٹ چاہیے'), 'bg-c4'],
  }[sign.state];
  const call = async (n) => { const v = nameOf(n); setName(v); setSheet(''); if (doc) await store(bytes, doc, v); };

  const tool = 'flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[12px] font-medium';
  const row = 'flex min-h-[56px] w-full items-center gap-3.5 border-b border-line text-start font-semibold last:border-0';
  const pick = (f) => { setSheet(''); f(); };
  if (view === 'write' && doc) return <Writer L={L} doc={doc} first={at} onClose={() => setView('read')} onDone={(items) => { setView('read'); if (items.length) apply(() => P.writeOn(bytes, doc, items), L('Saved', 'सेव हो गया')); }} />;
  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-[47] flex flex-col bg-page text-ink outline-none">
      <header className="safe-t bg-brand text-white"><div className="mx-auto flex min-h-[58px] max-w-3xl items-center px-1">
        <button type="button" className={iconBtn} onClick={view === 'pages' ? () => setView('read') : out} aria-label={L('Back', 'वापस', 'واپس')}><ArrowLeft size={24} className="rtl:rotate-180" /></button>
        {find ? <form className="flex min-w-0 flex-1 items-center gap-1" onSubmit={(e) => { e.preventDefault(); search(e.target.q.value); }}>
          <input name="q" autoFocus defaultValue={find.q} enterKeyHint="search" dir="auto" placeholder={L('Find in this PDF', 'इस PDF में खोजें', 'اس PDF میں تلاش کریں')} aria-label={L('Find in this PDF', 'इस PDF में खोजें', 'اس PDF میں تلاش کریں')} className="h-11 min-w-0 flex-1 rounded-2xl border-0 bg-white px-4 text-letter outline-none" />
          {find.busy ? <Loader2 size={20} className="mx-3 animate-spin" /> : find.hits.length > 0 && <><span className="num px-1 text-[14px]">{find.at + 1}/{find.hits.length}</span><button type="button" className={iconBtn} onClick={() => step(-1)} aria-label={L('Previous', 'पिछला', 'پچھلا')}><ChevronUp size={22} /></button><button type="button" className={iconBtn} onClick={() => step(1)} aria-label={L('Next', 'अगला', 'اگلا')}><ChevronDown size={22} /></button></>}
          <button type="button" className={iconBtn} onClick={() => setFind(null)} aria-label={L('Close search', 'खोज बंद करें', 'تلاش بند کریں')}><X size={22} /></button>
        </form> : <>
          <button type="button" onClick={() => state === 'ready' && setSheet('name')} className="min-h-[48px] min-w-0 flex-1 truncate px-1 text-start text-[18px] font-semibold" dir="auto">{name}</button>
          {state === 'ready' && view === 'read' && <>
            <button type="button" className={iconBtn} onClick={() => setNight(!night)} aria-pressed={night} aria-label={L('Night reading', 'रात में पढ़ें', 'رات میں پڑھیں')}>{night ? <Sun size={22} /> : <Moon size={22} />}</button>
            <button type="button" className={iconBtn} onClick={() => setFind({ q: '', hits: [], at: 0 })} aria-label={L('Find', 'खोजें', 'تلاش')}><Search size={22} /></button>
          </>}
        </>}
      </div></header>
      {(note || (find && !find.busy && find.q && !find.hits.length)) && <p role="status" className="flex items-center gap-2 bg-tint px-4 py-2.5 text-[15px] font-semibold"><span className="min-w-0 flex-1">{find?.q && !find.hits.length && !find.busy ? (find.none ? L('This PDF is made of photos. Use “Get text” under Tools.', 'यह PDF फ़ोटो से बनी है। Tools में “टेक्स्ट निकालें” दबाएँ।', 'یہ PDF فوٹو سے بنی ہے۔ ٹولز میں “ٹیکسٹ نکالیں” دبائیں۔') : L('Not found', 'नहीं मिला', 'نہیں ملا')) : note}</span><button type="button" onClick={() => { setNote(''); }} aria-label={L('Close', 'बंद करें', 'بند کریں')} className="flex h-9 w-9 items-center justify-center"><X size={18} /></button></p>}

      {state === 'ready' && past.length + next.length > 0 && (
        <div className="flex items-center gap-1 border-b border-line bg-paper px-2 py-1 text-[15px] font-semibold">
          <button type="button" className="flex min-h-[44px] items-center gap-1.5 px-3 disabled:opacity-30" disabled={Boolean(busy) || !past.length} onClick={undo}><Undo2 size={20} />{L('Undo', 'वापस', 'واپس')}</button>
          <button type="button" className="flex min-h-[44px] items-center gap-1.5 px-3 disabled:opacity-30" disabled={Boolean(busy) || !next.length} onClick={redo}><Redo2 size={20} />{L('Redo', 'फिर से', 'پھر سے')}</button>
          {past.length > 1 && <button type="button" className="ms-auto min-h-[44px] px-3 text-violet disabled:opacity-30" disabled={Boolean(busy)} onClick={first}>{L('First version', 'सबसे पहली वाली', 'سب سے پہلی والی')}</button>}
        </div>
      )}
      {state === 'ready' && view === 'read' && sign && !past.length && (
        <div className={`flex items-center gap-3 px-4 py-2 text-letter ${signWords[1]}`}>{sign.state === 'valid' ? <BadgeCheck size={24} className="shrink-0" /> : <BadgeAlert size={24} className="shrink-0" />}
          <span className="min-w-0 flex-1 leading-tight"><b className="block text-[15px] font-semibold">{signWords[0]}</b>{sign.by && <span className="block truncate text-[13px]" dir="ltr">{sign.by}</span>}</span>
          {sign.state !== 'offline' && <button type="button" onClick={() => setSheet('sign')} className="btn min-h-[44px] shrink-0 bg-letter px-4 text-[15px] text-white">{sign.state === 'valid' ? L('Right tick', 'राइट टिक', 'رائٹ ٹک') : L('Why?', 'क्यों?', 'کیوں؟')}</button>}
        </div>
      )}
      {state === 'open' && <p className="flex flex-1 items-center justify-center gap-2 font-semibold"><Loader2 size={22} className="animate-spin" />{L('Opening', 'खुल रही है', 'کھل رہی ہے')}</p>}
      {state === 'broken' && <p role="alert" className="m-auto max-w-xs p-6 text-center text-[18px] font-semibold">{L('This file is damaged or is not a PDF.', 'यह फ़ाइल ख़राब है या PDF नहीं है।', 'یہ فائل خراب ہے یا PDF نہیں ہے۔')}</p>}
      {(state === 'ask' || state === 'wrong') && (
        <form className="m-auto w-full max-w-sm space-y-3 p-6" onSubmit={(e) => { e.preventDefault(); enter(e.target.pw.value); }}>
          <Lock size={40} className="mx-auto text-violet" /><p className="text-center text-[18px] font-semibold">{L('This PDF has a password.', 'इस PDF पर पासवर्ड है।', 'اس PDF پر پاس ورڈ ہے۔')}</p>
          <input name="pw" type="password" autoComplete="off" autoFocus className="field text-center" aria-label={L('Password', 'पासवर्ड', 'پاس ورڈ')} />
          {uidai && <p className="text-center text-[15px] text-soft">{L('e-Aadhaar password: first 4 letters of the name in capitals, then the birth year. Like AMIT1998.', 'ई-आधार का पासवर्ड: नाम के पहले 4 अक्षर अंग्रेज़ी बड़े अक्षरों में, फिर जन्म का साल। जैसे AMIT1998', 'ای آدھار کا پاس ورڈ: نام کے پہلے 4 حرف انگریزی بڑے حروف میں، پھر پیدائش کا سال۔ جیسے AMIT1998')}</p>}
          {state === 'wrong' && <p role="alert" className="text-center text-bad">{L('That is not the password.', 'यह पासवर्ड सही नहीं है।', 'یہ پاس ورڈ درست نہیں ہے۔')}</p>}
          <button type="submit" className="btn w-full bg-sun text-letter" disabled={Boolean(busy)}>{busy ? <Loader2 size={19} className="animate-spin" /> : <LockOpen size={19} />}{L('Open', 'खोलें', 'کھولیں')}</button>
        </form>
      )}

      {state === 'ready' && doc && view === 'read' && <Reader ref={reader} L={L} doc={doc} night={night} find={find} at={at} onAt={setAt} mark={`${name}-${doc.numPages}`} />}
      {state === 'ready' && doc && view === 'pages' && <Pages L={L} doc={doc} busy={Boolean(busy)} onApply={(order) => apply(() => { if (!order.length) throw new Error('none'); return P.arrange(bytes, order); }, L('Saved', 'सेव हो गया'))} onAdd={async (f, to) => apply(async () => {
        if (/pdf$/i.test(f[0].type) || /\.pdf$/i.test(f[0].name)) return P.joinPdf(bytes, new Uint8Array(await f[0].arrayBuffer()), to);
        const list = [];
        for (const x of f) { const c = await createImageBitmap(x); const k = Math.min(1, 2200 / Math.max(c.width, c.height)); const v = document.createElement('canvas'); v.width = Math.round(c.width * k); v.height = Math.round(c.height * k); const g = v.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, v.width, v.height); g.drawImage(c, 0, 0, v.width, v.height); list.push({ blob: await new Promise((ok) => v.toBlob(ok, 'image/jpeg', 0.86)), width: v.width, height: v.height }); }
        return P.addPhotos(bytes, list, to);
      }, L('Pages added', 'पेज जुड़ गए', 'صفحے جڑ گئے'))}
        onOut={async (l) => { setBusy('work'); try { const b = await P.arrange(bytes, l.map((from) => ({ from, turn: 0 }))); const o = await P.openDoc(b); const t = await P.photoOf(o.doc, 1, 260, 0.8); await keepScan({ id: fresh(), at: Date.now(), name: nameOf(L(`${name}, part`, `${name}, हिस्सा`, `${name}، حصہ`)), pages: o.doc.numPages, pdf: new Blob([b], { type: 'application/pdf' }), thumb: t.blob }); o.close(); onSaved?.(); setNote(L('The new PDF is in My files.', 'नई PDF “मेरी फ़ाइलें” में है।', 'نئی PDF “میری فائلیں” میں ہے۔')); } catch { setNote(L('This did not work with this file.', 'इस फ़ाइल के साथ यह नहीं हो पाया।', 'اس فائل کے ساتھ یہ نہیں ہو سکا۔')); } setBusy(''); }} />}
      {busy && state === 'ready' && <p role="status" className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-2xl bg-letter px-5 py-3.5 font-semibold text-white"><Loader2 size={20} className="me-2 inline animate-spin" />{L('One moment', 'एक पल', 'ایک لمحہ')}</p>}

      {state === 'ready' && view === 'read' && (
        <nav className="safe-b border-t border-line bg-paper"><div className="mx-auto flex max-w-lg px-1">
          <button type="button" className={tool} disabled={Boolean(busy)} onClick={() => setView('write')}><PenLine size={22} />{L('Write, sign', 'लिखें, साइन', 'لکھیں، سائن')}</button>
          <button type="button" className={tool} disabled={Boolean(busy)} onClick={() => setView('pages')}><Grid2x2 size={22} />{L('Pages', 'पेज', 'صفحے')}</button>
          <button type="button" className={tool} disabled={Boolean(busy)} onClick={() => setSheet('tools')}><FileOutput size={22} />{L('Tools', 'टूल्स', 'ٹولز')}</button>
          {canSendFile() ? <button type="button" className={tool} disabled={Boolean(busy)} onClick={() => sendFile(asFile())}><Share2 size={22} />{L('Share', 'शेयर', 'شیئر')}</button> : <button type="button" className={tool} disabled={Boolean(busy)} onClick={() => saveBlob(asFile(), asFile().name)}><Download size={22} />{L('Save', 'सेव', 'محفوظ')}</button>}
          <button type="button" className={`${tool} font-semibold text-violet`} disabled={Boolean(busy)} onClick={() => onPrint([asFile()])}><Printer size={22} />{L('Print', 'प्रिंट')}</button>
        </div></nav>
      )}

      {sheet === 'tools' && (
        <Modal title={L('Tools', 'टूल्स', 'ٹولز')} onClose={() => setSheet('')}>
          <button type="button" className={row} onClick={() => pick(getText)}><TextCursorInput size={22} />{L('Get text from this page', 'इस पेज से टेक्स्ट निकालें', 'اس صفحے سے ٹیکسٹ نکالیں')}</button>
          <button type="button" className={row} onClick={() => setSheet('small')}><FileDown size={22} /><span className="flex-1">{L('Make the file smaller', 'फ़ाइल छोटी करें', 'فائل چھوٹی کریں')}</span><span className="num text-[14px] font-normal text-soft">{mb(bytes.length)}</span></button>
          <button type="button" className={row} onClick={() => setSheet('lock')}><Lock size={22} />{L('Copy with a password', 'पासवर्ड वाली कॉपी', 'پاس ورڈ والی کاپی')}</button>
          <button type="button" className={row} onClick={() => pick(() => apply(() => P.sheets(bytes, 2), L('2 pages on each sheet. Printing costs half.', 'हर शीट पर 2 पेज। प्रिंट आधे दाम में।', 'ہر شیٹ پر 2 صفحے۔ پرنٹ آدھے دام میں۔')))}><Grid2x2 size={22} />{L('2 pages on one sheet', 'एक शीट पर 2 पेज', 'ایک شیٹ پر 2 صفحے')}</button>
          <button type="button" className={row} onClick={() => pick(() => apply(() => P.sheets(bytes, 4), L('4 pages on each sheet', 'हर शीट पर 4 पेज', 'ہر شیٹ پر 4 صفحے')))}><Grid2x2 size={22} />{L('4 pages on one sheet', 'एक शीट पर 4 पेज', 'ایک شیٹ پر 4 صفحے')}</button>
          <button type="button" className={row} onClick={() => pick(() => apply(() => P.numberPages(bytes, doc), L('Page numbers added', 'पेज नंबर लग गए', 'صفحہ نمبر لگ گئے')))}><Hash size={22} />{L('Add page numbers', 'पेज नंबर लगाएँ', 'صفحہ نمبر لگائیں')}</button>
          <button type="button" className={row} onClick={() => setSheet('mark')}><Droplets size={22} />{L('Add a watermark', 'वॉटरमार्क लगाएँ', 'واٹر مارک لگائیں')}</button>
          <button type="button" className={row} onClick={() => pick(photos)}><Images size={22} />{L('Save the pages as photos', 'पेज फ़ोटो बनाकर सेव करें', 'صفحے فوٹو بنا کر محفوظ کریں')}</button>
          <button type="button" className={row} onClick={() => pick(() => saveBlob(asFile(), asFile().name))}><Download size={22} />{L('Save on phone', 'फ़ोन में सेव', 'فون میں محفوظ')}</button>
          <button type="button" className={row} onClick={() => setSheet('name')}><Pencil size={21} />{L('Rename', 'नाम बदलें', 'نام بدلیں')}</button>
        </Modal>
      )}
      {sheet === 'sign' && sign && (
        <Modal title={signWords[0]} onClose={() => setSheet('')}>
          <div className="space-y-3">
            {sign.by && <p><span className="block text-[14px] text-soft">{L('Signed by', 'किसने साइन किया', 'کس نے سائن کیا')}</span><b className="font-semibold" dir="ltr">{sign.by}</b></p>}
            {sign.state === 'unknown' && sign.issuer && <p><span className="block text-[14px] text-soft">{L('Certificate given by', 'सर्टिफ़िकेट किसने दिया', 'سرٹیفکیٹ کس نے دیا')}</span><b className="font-semibold" dir="ltr">{sign.issuer}</b></p>}
            {sign.at && <p><span className="block text-[14px] text-soft">{L('Date', 'तारीख', 'تاریخ')}</span><b className="num font-semibold" dir="ltr">{signedAt(sign.at)}</b></p>}
            {sign.state === 'valid' ? <>
              <p className="text-[15px]">{L('The file is as it was signed, and the certificate leads to the Government of India root. We do not check whether the certificate was cancelled later.', 'फ़ाइल वैसी ही है जैसी साइन हुई थी, और सर्टिफ़िकेट भारत सरकार के रूट तक पहुँचता है। सर्टिफ़िकेट बाद में रद्द हुआ या नहीं, यह नहीं देखा जाता।', 'فائل ویسی ہی ہے جیسی سائن ہوئی تھی، اور سرٹیفکیٹ بھارت سرکار کے روٹ تک پہنچتا ہے۔ سرٹیفکیٹ بعد میں رد ہوا یا نہیں، یہ نہیں دیکھا جاتا۔')}</p>
              <button type="button" className="btn min-h-[58px] w-full bg-sun text-[17px] text-letter" onClick={tickCopy}><BadgeCheck size={22} />{L('Make a print copy with the right tick', 'राइट टिक वाली प्रिंट कॉपी बनाएँ', 'رائٹ ٹک والی پرنٹ کاپی بنائیں')}</button>
              <p className="text-[14px] text-soft">{L('The copy is for printing. To send the file online, send the original, because only that one carries the real signature.', 'यह कॉपी प्रिंट के लिए है। ऑनलाइन भेजना हो तो असली फ़ाइल भेजें, असली साइन उसी में है।', 'یہ کاپی پرنٹ کے لیے ہے۔ آن لائن بھیجنا ہو تو اصلی فائل بھیجیں، اصلی سائن اسی میں ہے۔')}</p>
            </> : sign.state === 'changed' ? <p>{L('Something in this file was changed after it was signed, or it is damaged. It gets no tick. Download it again from the official website.', 'साइन के बाद इस फ़ाइल में कुछ बदला गया है या फ़ाइल ख़राब है। इस पर टिक नहीं लगेगा। सरकारी वेबसाइट से दोबारा डाउनलोड करें।', 'سائن کے بعد اس فائل میں کچھ بدلا گیا ہے یا فائل خراب ہے۔ اس پر ٹک نہیں لگے گا۔ سرکاری ویب سائٹ سے دوبارہ ڈاؤن لوڈ کریں۔')}</p>
              : <p>{L('We could not follow this signature up to the Government of India root, so it gets no tick here. That does not mean it is false. Download the file again from the official website, or check it in Adobe Reader on a computer.', 'यह साइन भारत सरकार के रूट तक नहीं जोड़ पाए, इसलिए यहाँ टिक नहीं लगेगा। इसका मतलब नकली होना नहीं है। सरकारी वेबसाइट से दोबारा डाउनलोड करें, या कंप्यूटर पर Adobe Reader में देखें।', 'یہ سائن بھارت سرکار کے روٹ تک نہیں جوڑ پائے، اس لیے یہاں ٹک نہیں لگے گا۔ اس کا مطلب نقلی ہونا نہیں ہے۔ سرکاری ویب سائٹ سے دوبارہ ڈاؤن لوڈ کریں، یا کمپیوٹر پر Adobe Reader میں دیکھیں۔')}</p>}
          </div>
        </Modal>
      )}
      {ticked && (
        <Modal title={L('Ready, with the right tick', 'राइट टिक के साथ तैयार', 'رائٹ ٹک کے ساتھ تیار')} onClose={() => { URL.revokeObjectURL(ticked.pic); setTicked(null); }}>
          <img src={ticked.pic} alt={L('First page of the copy', 'कॉपी का पहला पेज', 'کاپی کا پہلا صفحہ')} className="mb-3 max-h-[46dvh] w-full rounded-[14px] border border-line object-contain" />
          <button type="button" className="btn min-h-[58px] w-full bg-sun text-[17px] text-letter" onClick={() => onPrint([ticked.file])}><Printer size={22} />{L('Print this at the shop', 'दुकान से प्रिंट करवाएँ', 'دکان سے پرنٹ کروائیں')}</button>
          <div className={`mt-2 grid gap-2 ${canSendFile() ? 'grid-cols-2' : ''}`}>{canSendFile() && <button type="button" className="btn-line px-3" onClick={() => sendFile(ticked.file)}><Share2 size={20} />{L('Share', 'शेयर', 'شیئر')}</button>}<button type="button" className="btn-line px-3" onClick={() => saveBlob(ticked.file, ticked.file.name)}><Download size={20} />{L('Save on phone', 'फ़ोन में सेव', 'فون میں محفوظ')}</button></div>
        </Modal>
      )}
      {sheet === 'name' && <Ask title={L('Name', 'नाम', 'نام')} value={name} go={L('Done', 'हो गया', 'ہو گیا')} onGo={call} onClose={() => setSheet('')} />}
      {sheet === 'mark' && <Ask title={L('Watermark', 'वॉटरमार्क', 'واٹر مارک')} hint={L('These words stand across every page, in light grey.', 'ये शब्द हर पेज पर तिरछे, हल्के रंग में दिखेंगे।', 'یہ الفاظ ہر صفحے پر ترچھے، ہلکے رنگ میں دکھیں گے۔')} go={L('Add', 'लगाएँ', 'لگائیں')} onGo={(t) => pick(() => apply(() => P.watermark(bytes, doc, t), L('Watermark added', 'वॉटरमार्क लग गया', 'واٹر مارک لگ گیا')))} onClose={() => setSheet('')} />}
      {sheet === 'lock' && <Ask secret title={L('Password', 'पासवर्ड', 'پاس ورڈ')} hint={L('Write it down. Without it nobody can open the copy, not even we.', 'इसे लिख लें। इसके बिना कॉपी कोई नहीं खोल सकता, हम भी नहीं।', 'اسے لکھ لیں۔ اس کے بغیر کاپی کوئی نہیں کھول سکتا، ہم بھی نہیں۔')} go={L('Make the locked copy', 'लॉक वाली कॉपी बनाएँ', 'لاک والی کاپی بنائیں')} onGo={guard} onClose={() => setSheet('')} />}
      {sheet === 'small' && (
        <Modal title={L('Make the file smaller', 'फ़ाइल छोटी करें', 'فائل چھوٹی کریں')} onClose={() => setSheet('')}>
          <p className="num mb-3">{L(`Now ${mb(bytes.length)}. Every page becomes a photo, so its text can no longer be searched.`, `अभी ${mb(bytes.length)}। हर पेज फ़ोटो बन जाएगा, फिर उसमें टेक्स्ट नहीं खोज पाएँगे।`, `ابھی \u2066${mb(bytes.length)}\u2069۔ ہر صفحہ فوٹو بن جائے گا، پھر اس میں ٹیکسٹ نہیں کھوج پائیں گے۔`)}</p>
          <button type="button" className="btn-main w-full" onClick={() => small(150, 0.62)}>{L('Smaller, good for printing', 'छोटी, प्रिंट के लिए ठीक', 'چھوٹی، پرنٹ کے لیے ٹھیک')}</button>
          <button type="button" className="btn-line mt-2 w-full" onClick={() => small(96, 0.5)}>{L('Smallest, for forms with a limit', 'सबसे छोटी, लिमिट वाले फ़ॉर्म के लिए', 'سب سے چھوٹی، حد والے فارم کے لیے')}</button>
        </Modal>
      )}
      {leave && <Modal title={L('Leave?', 'बाहर जाएँ?', 'باہر جائیں؟')} onClose={() => setLeave(false)}><button type="button" className="btn-main w-full" onClick={onClose}>{L('Yes', 'हाँ', 'ہاں')}</button></Modal>}
      {words && <WordsSheet L={L} {...words} onClose={() => setWords(null)} />}
    </div>, document.body);
}

function Ask({ title, hint, value = '', go, secret, onGo, onClose }) {
  const [v, setV] = useState(value);
  return (
    <Modal title={title} onClose={onClose}><form onSubmit={(e) => { e.preventDefault(); if (v.trim()) onGo(v.trim()); }}>
      {hint && <p className="mb-3">{hint}</p>}
      <input className="field font-semibold" autoFocus dir="auto" maxLength={60} autoComplete="off" autoCapitalize={secret ? 'none' : undefined} aria-label={title} value={v} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className="btn-main mt-3 w-full" disabled={!v.trim()}>{go}</button></form></Modal>
  );
}

/* ---------- reading ---------- */

const Reader = React.forwardRef(function Reader({ L, doc, night, find, at, onAt, mark }, ref) {
  const box = useRef(null);
  const wrap = useRef(null);
  const [sizes, setSizes] = useState(null); // height by width of every page
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const goal = useRef(null); // where the view should stand after a zoom
  const z = useRef(1);
  z.current = zoom;
  const place = `najam_pdf_${mark}`;
  useEffect(() => {
    let gone = false;
    (async () => {
      const first = await doc.getPage(1); const v = first.getViewport({ scale: 1 }); const r = v.height / v.width;
      if (!gone) setSizes(Array(doc.numPages).fill(r));
      const l = [];
      for (let n = 1; n <= doc.numPages; n += 1) { const p = await doc.getPage(n); const w = p.getViewport({ scale: 1 }); l.push(w.height / w.width); }
      if (!gone && l.some((x) => Math.abs(x - r) > 0.001)) setSizes(l);
    })();
    return () => { gone = true; };
  }, [doc]);
  useEffect(() => { const see = () => setWidth(box.current.clientWidth); see(); const o = new ResizeObserver(see); o.observe(box.current); return () => o.disconnect(); }, []);
  const pageAt = (n) => wrap.current?.querySelector(`[data-page="${n}"]`);
  const go = useCallback((n, spot, smooth = true) => {
    const p = pageAt(n); const b = box.current;
    if (!p || !b) return;
    b.scrollTo({ top: p.offsetTop - 8 + (spot ? Math.max(0, spot.y * p.offsetHeight - b.clientHeight / 3) : 0), left: spot ? Math.max(0, (spot.x + spot.w / 2) * p.offsetWidth - b.clientWidth / 2) : b.scrollLeft, behavior: smooth ? 'smooth' : 'auto' });
  }, []);
  React.useImperativeHandle(ref, () => ({ go }), [go]);
  const began = useRef(false);
  useEffect(() => { if (!sizes || !width || began.current) return; began.current = true; let n = at; try { if (at === 1) n = Math.min(doc.numPages, Number(localStorage.getItem(place)) || 1); } catch { /* private mode */ } if (n > 1) go(n, null, false); }, [sizes, width]); // eslint-disable-line

  const seen = () => {
    const b = box.current; const mid = b.scrollTop + b.clientHeight * 0.4;
    let n = 1;
    for (const p of wrap.current.children) { if (p.offsetTop > mid) break; n = Number(p.dataset.page); }
    if (n !== at) { onAt(n); try { localStorage.setItem(place, String(n)); } catch { /* private mode */ } }
  };
  // Two fingers: the picture grows at once, the sharp one follows when they let go.
  useLayoutEffect(() => { if (!goal.current) return; const b = box.current; const g = goal.current; goal.current = null; b.scrollLeft = g.x; b.scrollTop = g.y; }, [zoom]);
  const zoomTo = useCallback((next, cx, cy) => {
    const b = box.current; const n = Math.min(5, Math.max(1, next)); const k = n / z.current;
    if (Math.abs(k - 1) < 0.01) return;
    goal.current = { x: (b.scrollLeft + cx) * k - cx, y: (b.scrollTop + cy) * k - cy };
    setZoom(n);
  }, []);
  useEffect(() => {
    const b = box.current; let two = null; let tap = { t: 0 };
    const mid = (e) => { const r = b.getBoundingClientRect(); return [(e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top]; };
    const gap = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const start = (e) => { if (e.touches.length === 2) { const [x, y] = mid(e); two = { d: gap(e), x, y, k: 1 }; wrap.current.style.transformOrigin = `${b.scrollLeft + x}px ${b.scrollTop + y}px`; } };
    const move = (e) => { if (!two || e.touches.length !== 2) return; e.preventDefault(); two.k = Math.min(5 / z.current, Math.max(0.8 / z.current, gap(e) / two.d)); wrap.current.style.transform = `scale(${two.k})`; };
    const end = (e) => {
      if (two && e.touches.length < 2) { const t = two; two = null; wrap.current.style.transform = ''; zoomTo(z.current * t.k, t.x, t.y); return; }
      if (e.changedTouches.length === 1 && !e.touches.length) {
        const c = e.changedTouches[0]; const now = Date.now();
        if (now - tap.t < 300 && Math.hypot(c.clientX - tap.x, c.clientY - tap.y) < 26) { const r = b.getBoundingClientRect(); zoomTo(z.current > 1.2 ? 1 : 2.3, c.clientX - r.left, c.clientY - r.top); tap = { t: 0 }; } else tap = { t: now, x: c.clientX, y: c.clientY };
      }
    };
    b.addEventListener('touchstart', start, { passive: true }); b.addEventListener('touchmove', move, { passive: false }); b.addEventListener('touchend', end, { passive: true });
    return () => { b.removeEventListener('touchstart', start); b.removeEventListener('touchmove', move); b.removeEventListener('touchend', end); };
  }, [zoomTo]);
  const hits = useMemo(() => { const m = new Map(); find?.hits?.forEach((h, i) => { const l = m.get(h.page) || []; h.boxes.forEach((x) => l.push({ ...x, on: i === find.at })); m.set(h.page, l); }); return m; }, [find]);
  const w = Math.min(900, width - 16) * zoom;
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={box} onScroll={seen} className="h-full overflow-auto overscroll-contain bg-line" style={{ touchAction: 'pan-x pan-y' }} dir="ltr">
        <div ref={wrap} className="mx-auto space-y-2 py-2" style={{ width: w > 0 ? w : '100%', marginInline: w + 16 > width ? 8 : undefined }}>
          {sizes && w > 0 && sizes.map((r, i) => <Sheet key={i} doc={doc} n={i + 1} w={w} h={w * r} night={night} hits={hits.get(i + 1)} root={box} label={L(`Page ${i + 1}`, `पेज ${i + 1}`, `صفحہ ${i + 1}`)} />)}
        </div>
      </div>
      <p dir="ltr" className="num pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-letter/85 px-3.5 py-1.5 text-[14px] font-semibold text-white">{at} / {doc.numPages}</p>
    </div>
  );
});

/* One page. It is painted when it comes near, and its memory is given back when it is far. */
function Sheet({ doc, n, w, h, night, hits, root, label }) {
  const el = useRef(null);
  const canvas = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { root: root.current, rootMargin: '900px 200px' }); o.observe(el.current); return () => o.disconnect(); }, [root]);
  useEffect(() => {
    const c = canvas.current;
    if (!near) { c.width = 0; c.height = 0; return undefined; }
    let task; let gone = false;
    const t = setTimeout(async () => {
      try {
        const page = await doc.getPage(n);
        const off = document.createElement('canvas'); // painted apart, so the old picture stays until the new one is there
        task = await P.paint(page, off, w * Math.min(window.devicePixelRatio || 1, 2.5));
        await task.promise;
        if (gone) return;
        c.width = off.width; c.height = off.height; c.getContext('2d').drawImage(off, 0, 0); off.width = 0;
      } catch { /* scrolled away */ }
    }, c.width ? 120 : 0);
    return () => { gone = true; clearTimeout(t); task?.cancel(); };
  }, [doc, n, near, Math.round(w)]); // eslint-disable-line
  return (
    <div ref={el} data-page={n} role="img" aria-label={label} className="relative overflow-hidden bg-white shadow-soft" style={{ width: w, height: h, filter: night ? 'invert(.92) hue-rotate(180deg)' : undefined }}>
      <canvas ref={canvas} className="h-full w-full" />
      {hits?.map((b, i) => <span key={i} aria-hidden="true" className="absolute rounded-[2px] mix-blend-multiply" style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%`, background: b.on ? '#FF9A3D' : '#FFE27A' }} />)}
    </div>
  );
}

/* ---------- pages ---------- */

function Tile({ doc, from, turn }) {
  const el = useRef(null);
  const [url, setUrl] = useState('');
  useEffect(() => {
    let gone = false; let u;
    const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; o.disconnect(); P.photoOf(doc, from + 1, 220, 0.8).then((p) => { if (gone) return; u = URL.createObjectURL(p.blob); setUrl(u); }).catch(() => {}); }, { rootMargin: '300px' });
    o.observe(el.current);
    return () => { gone = true; o.disconnect(); if (u) URL.revokeObjectURL(u); };
  }, [doc, from]);
  return <span ref={el} className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg bg-white">{url ? <img src={url} alt="" className="max-h-full max-w-full transition-transform" style={{ transform: `rotate(${turn * 90}deg) ${turn % 2 ? 'scale(.75)' : ''}` }} /> : <Loader2 size={20} className="animate-spin text-soft" />}</span>;
}
function Pages({ L, doc, busy, onApply, onAdd, onOut }) {
  const begin = useCallback(() => Array.from({ length: doc.numPages }, (_, from) => ({ from, turn: 0 })), [doc]);
  const [list, setList] = useState(begin);
  const [on, setOn] = useState([]); // picked pages (their first numbers)
  const pick = useRef(null);
  useEffect(() => { setList(begin()); setOn([]); }, [begin]);
  const changed = list.length !== doc.numPages || list.some((p, i) => p.from !== i || p.turn % 4);
  const some = on.length > 0;
  const shift = (by) => setList((l) => { const n = [...l]; const order = by < 0 ? n.map((_, i) => i) : n.map((_, i) => n.length - 1 - i); for (const i of order) { const j = i + by; if (on.includes(n[i].from) && j >= 0 && j < n.length && !on.includes(n[j].from)) [n[i], n[j]] = [n[j], n[i]]; } return n; });
  const act = 'flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[12px] font-medium disabled:opacity-30';
  const to = some ? Math.max(...list.map((p, i) => (on.includes(p.from) ? i : -1))) + 1 : list.length;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <input ref={pick} type="file" hidden multiple accept=".pdf,application/pdf,image/*" onChange={(e) => { const f = Array.from(e.target.files); e.target.value = ''; if (f.length) onAdd(f, to); }} />
      <div className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto max-w-3xl p-4">
        <p className="mb-3 flex items-center justify-between gap-3 text-[15px]"><span className="font-semibold">{some ? L(`${on.length} picked`, `${on.length} चुने`, `${on.length} چنے`) : L('Tap the pages you want to change.', 'जो पेज बदलने हैं उन्हें दबाएँ।', 'جو صفحے بدلنے ہیں انہیں دبائیں۔')}</span><button type="button" className="min-h-[40px] shrink-0 font-semibold text-violet" onClick={() => setOn(on.length === list.length ? [] : list.map((p) => p.from))}>{on.length === list.length ? L('None', 'कोई नहीं', 'کوئی نہیں') : L('All', 'सभी', 'سبھی')}</button></p>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {list.map((p, i) => { const yes = on.includes(p.from); return (
            <button key={p.from} type="button" aria-pressed={yes} aria-label={L(`Page ${i + 1}`, `पेज ${i + 1}`, `صفحہ ${i + 1}`)} onClick={() => setOn((l) => (yes ? l.filter((x) => x !== p.from) : [...l, p.from]))} className={`relative rounded-xl p-1.5 ${yes ? 'bg-violet' : 'bg-tint'}`}>
              <Tile doc={doc} from={p.from} turn={p.turn} /><span className={`num mt-1 block text-[13px] font-semibold ${yes ? 'text-paper' : ''}`}>{i + 1}</span>
              {yes && <span className="absolute end-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-sun text-letter"><Check size={17} strokeWidth={3} /></span>}
            </button>); })}
          {!changed && <button type="button" disabled={busy} onClick={() => pick.current.click()} className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-soft/40 p-2 text-[14px] font-semibold"><FilePlus2 size={26} />{L('Add PDF or photos', 'PDF या फ़ोटो जोड़ें', 'PDF یا فوٹو جوڑیں')}</button>}
        </div>
      </div></div>
      <div className="safe-b border-t border-line bg-paper"><div className="mx-auto max-w-lg px-1">
        {changed ? <div className="flex gap-2 p-2.5"><button type="button" className="btn-line flex-1" disabled={busy} onClick={() => { setList(begin()); setOn([]); }}><Undo2 size={19} />{L('Undo', 'वापस', 'واپس')}</button><button type="button" className="btn flex-1 bg-sun text-letter" disabled={busy || !list.length} onClick={() => onApply(list)}><Check size={20} />{L('Save', 'सेव करें', 'محفوظ کریں')}</button></div> : null}
        <div className="flex" dir="ltr">
          <button type="button" className={act} disabled={!some || busy} onClick={() => shift(-1)}><ChevronLeft size={22} />{L('Earlier', 'पहले', 'پہلے')}</button>
          <button type="button" className={act} disabled={!some || busy} onClick={() => shift(1)}><ChevronRight size={22} />{L('Later', 'बाद में', 'بعد میں')}</button>
          <button type="button" className={act} disabled={!some || busy} onClick={() => setList((l) => l.map((p) => (on.includes(p.from) ? { ...p, turn: (p.turn + 1) % 4 } : p)))}><RotateCw size={21} />{L('Turn', 'घुमाएँ', 'گھمائیں')}</button>
          <button type="button" className={act} disabled={!some || busy || changed} onClick={() => onOut(list.filter((p) => on.includes(p.from)).map((p) => p.from))}><Copy size={21} />{L('New PDF', 'नई PDF', 'نئی PDF')}</button>
          <button type="button" className={`${act} text-bad`} disabled={!some || busy || on.length >= list.length} onClick={() => { setList((l) => l.filter((p) => !on.includes(p.from))); setOn([]); }}><Trash2 size={21} />{L('Delete', 'हटाएँ', 'ہٹائیں')}</button>
        </div>
      </div></div>
    </div>
  );
}

/* ---------- writing ---------- */

const INKS = ['#15132B', '#1457D9', '#C4213A', '#0B7A4B'];
const PENS = ['#FFE14D', '#8BE36B', '#7CC8FF', '#FF9AC4'];
const SIGN = 'najam_sign';
const line = (pts) => `M${pts.map((p) => `${p[0].toFixed(4)} ${p[1].toFixed(4)}`).join('L')}${pts.length === 1 ? 'l.0001 0' : ''}`;

/* Pen, highlighter, words, signature, photo and cover on one page after another. Places count in page widths. */
function Writer({ L, doc, first, onClose, onDone }) {
  const [n, setN] = useState(first);
  const [items, setItems] = useState([]);
  const [tool, setTool] = useState('pen'); // move | pen | mark | text | box
  const [ink, setInk] = useState(INKS[1]);
  const [glow, setGlow] = useState(PENS[0]);
  const [on, setOn] = useState(null); // id of the picked thing
  const [ratio, setRatio] = useState(1.414);
  const [room, setRoom] = useState(null);
  const [look, setLook] = useState({ k: 1, x: 0, y: 0 }); // two fingers zoom and shift the page
  const [sign, setSign] = useState(false);
  const [quit, setQuit] = useState(false);
  const area = useRef(null);
  const canvas = useRef(null);
  const paper = useRef(null);
  const photo = useRef(null);
  const now = useRef(null);
  const touch = useRef(new Map());
  const two = useRef(null);
  const leave = () => { if (items.length && !quit) setQuit(true); else onClose(); };
  useBack(leave);
  useEffect(() => { let gone = false; doc.getPage(n).then((p) => { const v = p.getViewport({ scale: 1 }); if (!gone) { setRatio(v.height / v.width); setLook({ k: 1, x: 0, y: 0 }); setOn(null); } }); return () => { gone = true; }; }, [doc, n]);
  useEffect(() => { const see = () => { const r = area.current.getBoundingClientRect(); const w = Math.min(r.width - 16, (r.height - 16) / ratio); setRoom({ w, h: w * ratio }); }; see(); const o = new ResizeObserver(see); o.observe(area.current); return () => o.disconnect(); }, [ratio]);
  useEffect(() => { if (!room) return undefined; let t; let gone = false; const wait = setTimeout(async () => { try { const off = document.createElement('canvas'); t = await P.paint(await doc.getPage(n), off, room.w * Math.min(4, (window.devicePixelRatio || 1) * Math.max(1, look.k))); await t.promise; if (gone) return; const c = canvas.current; c.width = off.width; c.height = off.height; c.getContext('2d').drawImage(off, 0, 0); } catch { /* another page is wanted */ } }, 60); return () => { gone = true; clearTimeout(wait); t?.cancel(); }; }, [doc, n, room?.w, Math.round(look.k * 2)]); // eslint-disable-line

  // Every finished step is remembered: a line, a move, a new size, a changed word.
  const steps = useRef({ l: [[]], i: 0 });
  const [, look2] = useState(0);
  const keepStep = () => { const h = steps.current; if (h.l[h.i] !== items) { h.l = [...h.l.slice(0, h.i + 1), items].slice(-60); h.i = h.l.length - 1; } };
  useEffect(() => { const t = setTimeout(() => { keepStep(); look2((x) => x + 1); }, 350); return () => clearTimeout(t); }, [items]);
  const jump = (by) => { keepStep(); const h = steps.current; if (h.l[h.i + by]) { h.i += by; setItems(h.l[h.i]); setOn(null); } };
  const canRedo = steps.current.i < steps.current.l.length - 1 && steps.current.l[steps.current.i] === items;

  const here = items.filter((i) => i.page === n);
  const cur = items.find((i) => i.id === on);
  const set = (id, change) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...(typeof change === 'function' ? change(i) : change) } : i)));
  const put = (it) => { const x = { id: fresh(), page: n, ...it }; setItems((l) => [...l, x]); return x.id; };
  const boxOf = (i) => { if (i.kind === 'text') { const b = P.textBox(i.text || ' ', 100, i.bold); return { x: i.x, y: i.y, w: (b.w * i.size) / 100, h: (b.h * i.size) / 100 }; } if (i.kind === 'pic') return { x: i.x, y: i.y, w: i.w, h: i.w * i.ratio }; return i.kind === 'box' ? i : null; };
  const point = (e) => { const b = paper.current.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.width]; };
  const hit = ([x, y]) => [...here].reverse().find((i) => { const b = boxOf(i); return b && x > b.x - 0.015 && x < b.x + b.w + 0.015 && y > b.y - 0.012 && y < b.y + b.h + 0.012; });

  const down = (e) => {
    touch.current.set(e.pointerId, [e.clientX, e.clientY]);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (touch.current.size === 2) { // the first finger's dot was no drawing
      if (now.current?.id && now.current.short) setItems((l) => l.filter((i) => i.id !== now.current.id));
      now.current = null;
      const [a, b] = [...touch.current.values()];
      two.current = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, look };
      return;
    }
    if (touch.current.size > 2) return;
    const p = point(e);
    if (tool === 'pen' || tool === 'mark') { setOn(null); now.current = { id: put({ kind: tool, colour: tool === 'pen' ? ink : glow, width: tool === 'pen' ? 0.0045 / Math.sqrt(look.k) : 0.024, pts: [p] }), draw: true, short: true, t: Date.now() }; return; }
    const got = hit(p);
    if (got) { setOn(got.id); now.current = { drag: got.id, at: p, x: got.x, y: got.y }; return; }
    if (tool === 'box') { now.current = { id: put({ kind: 'box', colour: '#ffffff', x: p[0], y: p[1], w: 0.001, h: 0.001 }), box: p }; setOn(null); return; }
    if (tool === 'text' && !cur) { const id = put({ kind: 'text', text: '', size: 0.03 / Math.sqrt(look.k), colour: ink, bold: false, x: p[0], y: p[1] - 0.02 }); setOn(id); return; }
    setOn(null);
    if (cur?.kind === 'text' && !cur.text.trim()) setItems((l) => l.filter((i) => i.id !== cur.id));
  };
  const move = (e) => {
    if (!touch.current.has(e.pointerId)) return;
    touch.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (two.current && touch.current.size === 2) {
      const [a, b] = [...touch.current.values()]; const t = two.current;
      const k = Math.min(6, Math.max(1, (t.look.k * Math.hypot(a[0] - b[0], a[1] - b[1])) / t.d));
      const r = area.current.getBoundingClientRect(); const cx = t.mx - r.left - r.width / 2; const cy = t.my - r.top - r.height / 2;
      const x = cx - ((cx - t.look.x) * k) / t.look.k + (a[0] + b[0]) / 2 - t.mx; const y = cy - ((cy - t.look.y) * k) / t.look.k + (a[1] + b[1]) / 2 - t.my;
      const mx = Math.max(0, (room.w * k - r.width) / 2 + 40); const my = Math.max(0, (room.h * k - r.height) / 2 + 40);
      setLook({ k, x: k === 1 ? 0 : Math.min(mx, Math.max(-mx, x)), y: k === 1 ? 0 : Math.min(my, Math.max(-my, y)) });
      return;
    }
    const c = now.current;
    if (!c) return;
    const p = point(e);
    if (c.draw) { set(c.id, (i) => { const q = i.pts[i.pts.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.0025) return {}; c.short = i.pts.length < 6; return { pts: i.kind === 'mark' ? [i.pts[0], p] : [...i.pts, p] }; }); } else if (c.drag) set(c.drag, { x: c.x + p[0] - c.at[0], y: c.y + p[1] - c.at[1] }); else if (c.box) set(c.id, { x: Math.min(c.box[0], p[0]), y: Math.min(c.box[1], p[1]), w: Math.max(0.004, Math.abs(p[0] - c.box[0])), h: Math.max(0.004, Math.abs(p[1] - c.box[1])) }); else if (c.size) { const i = c.size; const k = Math.max(0.15, (p[0] - i.x) / c.w); set(i.id, i.kind === 'text' ? { size: Math.min(0.3, Math.max(0.01, i.size * k)) } : i.kind === 'pic' ? { w: Math.min(1.2, Math.max(0.03, i.w * k)) } : { w: Math.max(0.01, p[0] - i.x), h: Math.max(0.008, p[1] - i.y) }); }
  };
  const up = (e) => { touch.current.delete(e.pointerId); if (touch.current.size < 2) two.current = null; const c = now.current; if (c?.box) { const i = items.find((x) => x.id === c.id); if (i && i.w < 0.012 && i.h < 0.012) setItems((l) => l.filter((x) => x.id !== c.id)); else setOn(c.id); } now.current = null; };
  const grab = (e) => { e.stopPropagation(); touch.current.set(e.pointerId, [e.clientX, e.clientY]); paper.current.setPointerCapture(e.pointerId); now.current = { size: { ...cur }, w: boxOf(cur).w }; };

  const addPic = (src, r, w) => { const id = put({ kind: 'pic', src, ratio: r, w, x: 0.5 - w / 2, y: Math.max(0.02, ratio * 0.45 - (w * r) / 2) }); setOn(id); setTool('move'); };
  const fromPhoto = async (f) => { if (!f) return; const p = await pictureFrom(f); const c = document.createElement('canvas'); const b = await createImageBitmap(p); c.width = b.width; c.height = b.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0); addPic(c.toDataURL('image/jpeg', 0.88), b.height / b.width, 0.4); };
  const useSign = () => { const s = (() => { try { return JSON.parse(localStorage.getItem(SIGN)); } catch { return null; } })(); if (s?.src) addPic(s.src, s.ratio, 0.3); else setSign(true); };
  const tools = [['pen', PenLine, L('Pen', 'पेन', 'پین')], ['mark', Highlighter, L('Highlight', 'हाइलाइट', 'ہائی لائٹ')], ['text', Type, L('Text', 'लिखें', 'لکھیں')], ['sign', Signature, L('Sign', 'साइन', 'سائن')], ['photo', ImagePlus, L('Photo', 'फ़ोटो', 'فوٹو')], ['box', Eraser, L('Cover', 'ढकें', 'ڈھکیں')]];
  const choose = (t) => { if (t === 'sign') useSign(); else if (t === 'photo') photo.current.click(); else { setTool(t); setOn(null); } };
  const colours = cur?.kind === 'text' ? INKS : tool === 'mark' ? PENS : tool === 'pen' || tool === 'text' ? INKS : null;
  const colour = cur?.kind === 'text' ? cur.colour : tool === 'mark' ? glow : ink;
  const b = cur && boxOf(cur);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={L('Write on the PDF', 'PDF पर लिखें', 'PDF پر لکھیں')} className="fixed inset-0 z-[48] flex flex-col bg-page text-ink">
      <input ref={photo} type="file" accept="image/*" hidden onChange={(e) => { const [f] = e.target.files; e.target.value = ''; fromPhoto(f); }} />
      <header className="safe-t bg-brand text-white"><div className="mx-auto flex min-h-[58px] max-w-3xl items-center gap-1 px-1">
        <button type="button" className={iconBtn} onClick={leave} aria-label={L('Close', 'बंद करें', 'بند کریں')}><X size={24} /></button>
        <div className="flex flex-1 items-center justify-center" dir="ltr"><button type="button" className={iconBtn} disabled={n === 1} onClick={() => setN(n - 1)} aria-label={L('Previous page', 'पिछला पेज', 'پچھلا صفحہ')}><ChevronLeft size={23} /></button><span className="num font-semibold">{n} / {doc.numPages}</span><button type="button" className={iconBtn} disabled={n === doc.numPages} onClick={() => setN(n + 1)} aria-label={L('Next page', 'अगला पेज', 'اگلا صفحہ')}><ChevronRight size={23} /></button></div>
        <button type="button" className={iconBtn} disabled={!items.length && !steps.current.i} onClick={() => jump(-1)} aria-label={L('Undo', 'वापस', 'واپس')}><Undo2 size={22} /></button>
        <button type="button" className={iconBtn} disabled={!canRedo} onClick={() => jump(1)} aria-label={L('Redo', 'फिर से', 'پھر سے')}><Redo2 size={22} /></button>
        <button type="button" className="btn min-h-[44px] bg-sun px-5 text-letter" onClick={() => onDone(items.filter((i) => i.kind !== 'text' || i.text.trim()))}>{L('Save', 'सेव करें', 'محفوظ کریں')}</button>
      </div></header>
      <div ref={area} className="relative min-h-0 flex-1 touch-none overflow-hidden bg-line" dir="ltr">
        {room && <div ref={paper} className="absolute left-1/2 top-1/2 touch-none select-none bg-white shadow-soft" style={{ width: room.w, height: room.h, marginLeft: -room.w / 2, marginTop: -room.h / 2, transform: `translate(${look.x}px, ${look.y}px) scale(${look.k})` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <canvas ref={canvas} className="pointer-events-none h-full w-full" />
          <svg viewBox={`0 0 1 ${ratio}`} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            {here.map((i) => {
              if (i.kind === 'pen' || i.kind === 'mark') return <path key={i.id} d={line(i.pts)} fill="none" stroke={i.colour} strokeWidth={i.width} strokeLinecap="round" strokeLinejoin="round" opacity={i.kind === 'mark' ? 0.45 : 1} style={i.kind === 'mark' ? { mixBlendMode: 'multiply' } : undefined} />;
              if (i.kind === 'box') return <rect key={i.id} x={i.x} y={i.y} width={i.w} height={i.h} fill={i.colour} stroke="#8A8799" strokeWidth=".0015" strokeDasharray=".006 .005" />;
              if (i.kind === 'pic') return <image key={i.id} href={i.src} x={i.x} y={i.y} width={i.w} height={i.w * i.ratio} preserveAspectRatio="none" />;
              return null;
            })}
          </svg>
          {here.filter((i) => i.kind === 'text').map((i) => { const x = boxOf(i); const s = i.size * room.w; return <p key={i.id} className="pointer-events-none absolute m-0 whitespace-pre" style={{ left: i.x * room.w, top: i.y * room.w, width: x.w * room.w, fontSize: s, lineHeight: P.LINE, letterSpacing: 0, paddingInline: s * 0.15, color: i.colour, fontWeight: i.bold ? 600 : 400, fontFamily: "Poppins, 'Noto Nastaliq Urdu', 'Noto Sans Devanagari', sans-serif", direction: /[\u0600-\u06ff]/.test(i.text) ? 'rtl' : 'ltr' }}>{i.text || ' '}</p>; })}
          {b && <span className="pointer-events-none absolute border-2 border-dashed border-violet" style={{ left: b.x * room.w - 4, top: b.y * room.w - 4, width: b.w * room.w + 8, height: b.h * room.w + 8, borderWidth: 2 / look.k }}>
            <button type="button" onPointerDown={grab} aria-label={L('Bigger or smaller', 'छोटा बड़ा करें', 'چھوٹا بڑا کریں')} className="pointer-events-auto absolute -bottom-5 -right-5 flex h-10 w-10 touch-none items-center justify-center" style={{ transform: `scale(${1 / look.k})` }}><span className="h-5 w-5 rounded-full border-[3px] border-white bg-violet shadow-soft" /></button></span>}
        </div>}
      </div>
      <div className="safe-b border-t border-line bg-paper"><div className="mx-auto max-w-lg">
        {cur ? (
          <div className="flex items-center gap-2 px-3 pt-2.5">
            {cur.kind === 'text' ? <><textarea rows={1} autoFocus key={cur.id} className="field min-w-0 flex-1 resize-none" dir="auto" value={cur.text} placeholder={L('Write here', 'यहाँ लिखें', 'یہاں لکھیں')} aria-label={L('Write here', 'यहाँ लिखें', 'یہاں لکھیں')} onChange={(e) => set(cur.id, { text: e.target.value.slice(0, 600) })} /><button type="button" aria-pressed={cur.bold} aria-label={L('Bold', 'मोटा', 'موٹا')} onClick={() => set(cur.id, { bold: !cur.bold })} className={`h-12 w-12 shrink-0 rounded-2xl text-[19px] font-bold ${cur.bold ? 'bg-act text-onact' : 'bg-tint'}`}>B</button></>
              : <p className="flex-1 text-[15px] font-semibold">{L('Pull to move, use the dot to resize.', 'खींचकर हटाएँ, बिंदु से छोटा बड़ा करें।', 'کھینچ کر ہٹائیں، نقطے سے چھوٹا بڑا کریں۔')}</p>}
            {cur.kind === 'pic' && cur.src.startsWith('data:image/png') && <button type="button" className="btn-line min-h-[46px] shrink-0 px-3 text-[14px]" onClick={() => { setItems((l) => l.filter((i) => i.id !== cur.id)); setOn(null); setSign(true); }}>{L('New sign', 'नया साइन', 'نیا سائن')}</button>}
            <button type="button" className="flex h-12 w-11 shrink-0 items-center justify-center text-bad" aria-label={L('Delete', 'हटाएँ', 'ہٹائیں')} onClick={() => { setItems((l) => l.filter((i) => i.id !== cur.id)); setOn(null); }}><Trash2 size={21} /></button>
            <button type="button" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-act text-onact" aria-label={L('Done', 'हो गया', 'ہو گیا')} onClick={() => { if (cur.kind === 'text' && !cur.text.trim()) setItems((l) => l.filter((i) => i.id !== cur.id)); setOn(null); }}><Check size={21} /></button>
          </div>
        ) : null}
        {colours && <div className="flex justify-center gap-3 pt-2.5" role="radiogroup" aria-label={L('Colour', 'रंग', 'رنگ')}>{colours.map((c) => <button key={c} type="button" role="radio" aria-checked={colour === c} aria-label={c} onClick={() => { if (cur?.kind === 'text') set(cur.id, { colour: c }); if (tool === 'mark' && !cur) setGlow(c); else setInk(c); }} className={`h-9 w-9 rounded-full ${colour === c ? 'ring-[3px] ring-violet ring-offset-2 ring-offset-paper' : ''}`} style={{ background: c }} />)}</div>}
        <div className="flex px-1 pt-1">{tools.map(([k, Icon, t]) => <button key={k} type="button" aria-pressed={tool === k && !cur} onClick={() => choose(k)} className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[12px] font-medium ${tool === k && !cur ? 'bg-tint text-violet' : ''}`}><Icon size={22} />{t}</button>)}</div>
      </div></div>
      {sign && <SignPad L={L} onClose={() => setSign(false)} onDone={(s) => { try { localStorage.setItem(SIGN, JSON.stringify(s)); } catch { /* full */ } setSign(false); addPic(s.src, s.ratio, 0.3); }} />}
      {quit && <Modal title={L('Leave without saving?', 'बिना सेव किए बाहर जाएँ?', 'بغیر محفوظ کیے باہر جائیں؟')} onClose={() => setQuit(false)}><div className="flex gap-2"><button type="button" className="btn flex-1 bg-bad text-paper" onClick={onClose}>{L('Leave', 'बाहर जाएँ', 'باہر جائیں')}</button><button type="button" className="btn-line flex-1" onClick={() => setQuit(false)}>{L('Stay', 'यहीं रहें', 'یہیں رہیں')}</button></div></Modal>}
    </div>, document.body);
}

function SignPad({ L, onDone, onClose }) {
  const [paths, setPaths] = useState([]);
  const el = useRef(null);
  const on = useRef(false);
  const at = (e) => { const b = el.current.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.width]; };
  const done = () => {
    const all = paths.flat(); const xs = all.map((p) => p[0]); const ys = all.map((p) => p[1]); const m = 0.02;
    const x = Math.min(...xs) - m; const y = Math.min(...ys) - m; const w = Math.max(...xs) - x + m; const h = Math.max(...ys) - y + m;
    const k = 700 / Math.max(w, h); const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    const g = c.getContext('2d'); g.strokeStyle = '#16308F'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 0.011 * k;
    paths.forEach((p) => { g.beginPath(); p.forEach(([a, b], i) => { if (i) g.lineTo((a - x) * k, (b - y) * k); else { g.moveTo((a - x) * k, (b - y) * k); if (p.length === 1) g.lineTo((a - x) * k + 0.1, (b - y) * k); } }); g.stroke(); });
    onDone({ src: c.toDataURL('image/png'), ratio: c.height / c.width });
  };
  return (
    <Modal title={L('Your signature', 'आपका साइन', 'آپ کا سائن')} onClose={onClose}>
      <div ref={el} className="relative aspect-[2/1] w-full touch-none rounded-2xl border-2 border-line bg-white" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); on.current = true; const p = at(e); setPaths((l) => [...l, [p]]); }} onPointerMove={(e) => { if (!on.current) return; const p = at(e); setPaths((l) => [...l.slice(0, -1), [...l[l.length - 1], p]]); }} onPointerUp={() => { on.current = false; }} onPointerCancel={() => { on.current = false; }}>
        <svg viewBox="0 0 1 .5" className="pointer-events-none h-full w-full" aria-hidden="true"><path d="M.08 .39H.92" stroke="#D8D4E8" strokeWidth=".003" />{paths.map((p, i) => <path key={i} d={line(p)} fill="none" stroke="#16308F" strokeWidth=".011" strokeLinecap="round" strokeLinejoin="round" />)}</svg>
        {!paths.length && <p className="pointer-events-none absolute inset-x-0 top-1/3 text-center text-[#686580]">{L('Sign here with your finger', 'यहाँ उँगली से साइन करें', 'یہاں انگلی سے سائن کریں')}</p>}
      </div>
      <p className="mt-2 text-[14px] text-soft">{L('It is kept on this phone only, for the next time.', 'यह सिर्फ़ इसी फ़ोन में रहेगा, अगली बार के लिए।', 'یہ صرف اسی فون میں رہے گا، اگلی بار کے لیے۔')}</p>
      <div className="mt-3 flex gap-2"><button type="button" className="btn-line flex-1" disabled={!paths.length} onClick={() => setPaths([])}>{L('Again', 'दोबारा', 'دوبارہ')}</button><button type="button" className="btn-main flex-1" disabled={!paths.length} onClick={done}>{L('Use it', 'लगाएँ', 'لگائیں')}</button></div>
    </Modal>
  );
}
