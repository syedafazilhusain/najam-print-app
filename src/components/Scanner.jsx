import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpenText, Camera, Check, ChevronLeft, ChevronRight, Copy, Crop, Download, Eraser, Flashlight, FlashlightOff, FolderOpen, IdCard, Images, Layers, Loader2, Pencil, Plus, Printer, RotateCw, ScanText, Share2, Timer, Trash2, Undo2, X, Redo2 } from 'lucide-react';
import { FILTERS, WHOLE, goodShape, halves, makePdf, turnStrokes } from '../lib/scan';
import { develop, draw, forget, spot, straighten, warm } from '../lib/darkroom';
import { allScans, dropScan, keepScan, loadDraft, markOpen, saveDraft, getPast, getScan, keepPast, trimPast } from '../lib/scans';
import { appVersion, canSendFile, isApp, saveBlob, sendFile } from '../lib/native';
import { useBack } from '../lib/back';
import { Shop } from '../tools/shell';
import { useSwipe } from '../lib/swipe';
import WordsSheet, { copyText } from './WordsSheet';
import { Modal } from '../ui';

const MAX_PAGES = 60;
const canSee = () => Boolean(navigator.mediaDevices?.getUserMedia) && (!isApp() || appVersion() >= 14); // older apps may not use the camera inside
const id = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const recall = (k) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const keepPref = (k, on) => { try { localStorage.setItem(k, on ? '1' : '0'); } catch { /* private mode */ } };
const sig = (p) => JSON.stringify([p.photo, p.quad, p.turn, p.tilt, p.filter, p.card, p.wipe]);
export const pdfName = (name) => `${(name || 'PDF').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 60) || 'PDF'}.pdf`;
export const fileOf = (s) => new File([s.pdf], pdfName(s.name), { type: 'application/pdf' });

/* Paper in, clean PDF out. Everything happens on the phone. onPrint gets the PDF as a file, onRead opens it in the reader. */
export default function Scanner({ L, start, onPrint, onRead, onOpen, onClose, fresh, onSwipe, slide = '' }) {
  const shop = useContext(Shop);
  const [pages, setPagesNow] = useState([]);
  const list = useRef([]); // the same pages, for work that ends later
  const setPages = (f) => { const l = typeof f === 'function' ? f(list.current) : f; list.current = l; setPagesNow(l); };
  // Undo and redo of what was done to the pages. The small pictures stay until the scanner closes, so a step back is instant.
  const steps = useRef({ back: [], ahead: [] });
  const urls = useRef(new Set());
  const mark = () => { const s = steps.current; s.back = [...s.back.slice(-24), list.current]; s.ahead = []; };
  const [at, setAt] = useState(0);
  const [mode, setMode] = useState('paper'); // paper | card | book | qr
  const card = mode === 'card';
  const [step, setStep] = useState(() => (start === 'files' ? 'files' : canSee() ? 'camera' : 'files')); // camera | files | pages | crop | erase | done
  const [work, setWork] = useState(0); // photos being developed
  const [busy, setBusy] = useState(''); // '' | page | pdf
  const [part, setPart] = useState(0);
  const [peek, setPeek] = useState(null); // the photo just taken, until its page is ready
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [done, setDone] = useState([]);
  const [draft, setDraft] = useState(null);
  const [made, setMade] = useState(null);
  const [old, setOld] = useState(null); // the saved scan that is being changed
  const [words, setWords] = useState(null);
  const [many, setMany] = useState(() => recall('najam_scan_many'));
  const camera = useRef(null);
  const album = useRef(null);
  const pdf = useRef(null);
  const again = useRef(null); // the page whose photo is taken once more
  const box = useRef(null);
  const eye = useRef(canSee()); // false once the camera has said no
  const page = pages[Math.min(at, pages.length - 1)];

  // The phone's button: from a tool to the page, from the pages to the camera, and only then out.
  useBack(() => { if (step === 'crop' || step === 'erase') setStep('pages'); else if (step === 'pages' && !work && !busy && eye.current && pages.length) setStep('camera'); else onClose(); });
  useEffect(() => {
    const over = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus();
    warm();
    const seen = () => document.visibilityState === 'visible' && markOpen(false); // back from the phone's camera, still alive
    document.addEventListener('visibilitychange', seen);
    loadDraft().then(setDraft);
    return () => { document.removeEventListener('visibilitychange', seen); document.body.style.overflow = over; markOpen(false); forget(); urls.current.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);
  useEffect(() => { allScans().then(setDone); }, [fresh]);
  useEffect(() => { if (pages.length && !made) saveDraft({ at: Date.now(), mode, old: old && { id: old.id, name: old.name, at: old.at }, pages: pages.map(({ view, ...p }) => p) }); }, [pages, mode, made, old]);

  const show = async (p) => {
    const o = await draw(p, 1100);
    const view = URL.createObjectURL(o.blob); urls.current.add(view);
    return { ...p, view, vw: o.width, vh: o.height };
  };
  const sorry = () => setNote(L('This did not work. Try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔'));
  const change = async (what) => {
    setBusy('page'); setNote('');
    try { const p = await show({ ...page, ...(typeof what === 'function' ? await what(page) : what) }); mark(); setPages((l) => l.map((x) => (x.id === p.id ? p : x))); } catch { sorry(); }
    setBusy('');
  };

  /* The big pictures for the PDF are made while the person still looks at the page. */
  const big = useRef(new Map());
  const large = (p) => { const k = sig(p); if (!big.current.has(k)) { if (big.current.size > 80) big.current.delete(big.current.keys().next().value); const o = draw(p, p.card ? 1400 : 2200, p.filter === 'photo' ? 0.86 : 0.8); big.current.set(k, o); o.catch(() => big.current.delete(k)); } return big.current.get(k); };
  useEffect(() => {
    if (step !== 'pages' || work || busy) return undefined;
    const next = pages.find((p) => !big.current.has(sig(p)));
    if (!next) return undefined;
    const t = setTimeout(() => large(next).then(() => setPagesNow((l) => [...l])).catch(() => {}), 1100);
    return () => clearTimeout(t);
  }, [step, pages, work, busy]);

  // Photos are developed one after another; the camera does not wait for them.
  const line = useRef(Promise.resolve());
  const add = (photo, how, redo) => {
    setWork((n) => n + 1);
    line.current = line.current.then(async () => {
      try {
        const key = id();
        const isCard = how === 'card';
        const d = await develop(key, photo, isCard);
        const src = await d.src;
        const one = { photo: key, src, w: d.w, h: d.h, found: Boolean(d.quad), turn: d.turn, tilt: d.tilt, filter: list.current[list.current.length - 1]?.filter || 'enhance', card: isCard, wipe: [] };
        const quad = d.quad || WHOLE;
        let fine;
        if (how === 'book' && !redo) {
          fine = [];
          for (const q of halves(quad)) { const up = await straighten({ ...one, card: false }, q).catch(() => ({ turn: 0, tilt: 0 })); fine.push(await show({ ...one, id: id(), quad: q, turn: 0, tilt: up.turn ? 0 : up.tilt })); }
        } else fine = [await show({ ...one, id: redo || id(), quad })];
        if (redo || list.current.length) mark();
        setPages((l) => (redo ? l.map((p) => (p.id === redo ? fine[0] : p)) : [...l, ...fine]));
        const to = redo ? list.current.findIndex((p) => p.id === redo) : list.current.length - fine.length;
        setAt(to);
        return fine[0];
      } catch { setNote(L('A photo could not be opened. Take it again.', 'एक फ़ोटो नहीं खुली। दोबारा लें।', 'ایک فوٹو نہیں کھلی۔ دوبارہ لیں۔')); return null; } finally { setWork((n) => n - 1); }
    });
    return line.current;
  };
  const home = () => setStep(eye.current ? 'camera' : 'files');
  // After a photo: the page itself, its corners when they were not found, or the camera again for the back of a card.
  const goOn = (p, how, redo) => {
    setPeek(null);
    if (!p) { if (!list.current.length) home(); return; }
    if (!p.found) setStep('crop'); else setStep(how === 'card' && list.current.length === 1 && !redo && eye.current ? 'camera' : 'pages');
  };
  const shot = async (canvas) => {
    const redo = again.current; again.current = null;
    const how = mode;
    setNote('');
    if (many && how !== 'card' && !redo) { add(canvas, how); return; }
    setPeek(canvas.toDataURL('image/jpeg', 0.4)); setStep('pages');
    goOn(await add(canvas, how, redo), how, redo);
  };
  const files = async (l, how) => {
    const all = Array.from(l || []).filter((f) => f.type.startsWith('image/') || !f.type);
    if (!all.length) return;
    const redo = again.current; again.current = null;
    setNote(''); setStep('pages');
    const room = redo ? 1 : (how === 'card' ? 2 : MAX_PAGES) - list.current.length;
    const got = [];
    for (const f of all.slice(0, room)) got.push(await add(f, how, redo));
    if (all.length === 1) goOn(got[0], how, redo); else if (list.current.length) { setAt(list.current.length - got.filter(Boolean).length); setStep('pages'); } else home();
  };
  const snap = (how = mode, redo = null) => {
    again.current = redo; setMode(how); setNote('');
    if (eye.current) { setStep('camera'); return; }
    markOpen(true); camera.current.dataset.how = how; camera.current.click();
  };
  const fromAlbum = (how = mode) => { setMode(how); album.current.dataset.how = how; album.current.multiple = !again.current; album.current.click(); };

  const load = async (l, how, from) => {
    steps.current = { back: [], ahead: [] }; setMode(how); setOld(from || null); setMade(null); setDraft(null); setNote(''); setStep('pages'); setWork((n) => n + 1);
    const out = [];
    for (const p of l) { try { out.push(await show({ ...p, photo: p.photo || p.id, view: null })); setPages([...out]); } catch { /* a page the phone could not keep */ } }
    setAt(0); setWork((n) => n - 1);
    if (!out.length) { sorry(); setStep('files'); }
  };
  const drop = () => {
    const l = pages.filter((p) => p.id !== page.id);
    mark();
    setPages(l); setAt(Math.max(0, Math.min(at, l.length - 1)));
    if (!l.length) { saveDraft(null); home(); }
  };
  const swap = (by) => { const l = [...pages]; [l[at], l[at + by]] = [l[at + by], l[at]]; mark(); setPages(l); setAt(at + by); };
  const turn = () => { const r = page.vh / page.vw; change({ turn: (page.turn + 1) % 4, wipe: turnStrokes(page.wipe || [], r) }); };
  const corners = (quad) => {
    const first = !page.found;
    const n = list.current.length;
    setStep(first && card && n === 1 && eye.current ? 'camera' : 'pages');
    change(async (p) => { const up = quad === WHOLE ? { turn: p.turn, tilt: 0 } : await straighten(p, quad); return { quad, found: true, wipe: [], ...up }; });
  };

  const jump = (from, to) => {
    const s = steps.current; const l = s[from].pop();
    if (!l) return;
    s[to].push(list.current); setPages(l); setAt((n) => Math.max(0, Math.min(n, l.length - 1))); setNote('');
  };
  const finish = async () => {
    setBusy('pdf'); setNote(''); setPart(1);
    try {
      const pics = [];
      for (const p of pages) {
        setPart(pics.length + 1);
        const o = await large(p);
        pics.push({ jpeg: new Uint8Array(await o.blob.arrayBuffer()), width: o.width, height: o.height, card: p.card });
      }
      const isCard = pages.every((p) => p.card) && pages.length <= 2;
      const day = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      const usual = old?.name || (isCard ? `ID card ${day}` : `Scan ${day}`);
      const s = {
        id: old?.id || id(), at: Date.now(), name: usual, pages: isCard ? 1 : pages.length, pdf: makePdf(isCard ? [pics] : pics.map((p) => [p])),
        thumb: (await draw(pages[0], 260, 0.8)).blob, work: { mode, pages: pages.map(({ view, ...p }) => p) },
      };
      setMade(s); setName(usual); setStep('done'); saveDraft(null);
      const was = old?.id ? await getScan(old.id) : null; // the version before this one can be brought back in the reader
      if (was?.pdf) { const h = await getPast(old.id); await keepPast(old.id, trimPast([...h.past, new Uint8Array(await was.pdf.arrayBuffer())]), []); }
      await keepScan(s);
      setDone(await allScans());
    } catch { setNote(L('The PDF could not be made. Try with fewer pages.', 'PDF नहीं बन पाई। कम पेज के साथ कोशिश करें।', 'PDF نہیں بن سکی۔ کم صفحوں کے ساتھ کوشش کریں۔')); }
    setBusy('');
  };
  const rename = async (s, n) => { const t = { ...s, name: n.trim() || s.name }; await keepScan(t); setDone(await allScans()); return t; };
  const named = () => { if (name.trim() && name.trim() !== made.name) { const s = { ...made, name: name.trim() }; setMade(s); rename(made, name); return s; } return made; };
  const over = () => { named(); saveDraft(null); steps.current = { back: [], ahead: [] }; setPages([]); setMade(null); setOld(null); setNote(''); setAt(0); home(); };
  const keep = async (s) => { await saveBlob(s.pdf, pdfName(s.name)); setNote(L('Saved on your phone.', 'फ़ोन में सेव हो गया।', 'فون میں محفوظ ہو گیا۔')); };
  const edit = (s) => load(s.work.pages, s.work.mode, s);

  const off = Boolean(busy) || work > 0;
  // As one of the app's screens: a finger sideways goes on to the next one, unless pages are being worked on.
  useSwipe(box, box, (way, ask) => { if (!ask) onSwipe(way); return true; }, (step === 'camera' || step === 'files') && !pages.length && !off, true);

  const looks = { enhance: L('Enhance', 'एन्हांस', 'اینہانس'), clean: L('Clean', 'साफ़', 'صاف'), grey: L('Grey', 'ग्रे', 'گرے'), bw: L('Black & white', 'ब्लैक एंड व्हाइट', 'بلیک اینڈ وائٹ'), photo: L('Original', 'असली', 'اصلی') };
  const second = card && pages.length === 1 && !old;
  const wide = 'flex w-full items-center gap-4 rounded-[var(--r)] p-5 text-start transition active:scale-[.98] disabled:opacity-50';
  const tool = 'flex min-h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[12px] font-medium leading-tight disabled:opacity-30';
  const title = { crop: L('Set the corners', 'कोने सेट करें', 'کونے سیٹ کریں'), erase: L('Rub out', 'मिटाएँ', 'مٹائیں'), done: L('Your PDF is ready', 'PDF तैयार है', 'PDF تیار ہے'), files: L('My files', 'मेरी फ़ाइलें', 'میری فائلیں') }[step]
    || (!pages.length ? L('One moment', 'एक पल', 'ایک لمحہ') : card ? L('ID card', 'आईडी कार्ड', 'آئی ڈی کارڈ') : L(`Page ${at + 1} of ${pages.length}`, `पेज ${at + 1} / ${pages.length}`, `صفحہ ${at + 1} / ${pages.length}`));

  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={L('Scanner', 'स्कैनर', 'اسکینر')} className={`fixed inset-0 z-[46] flex flex-col bg-page text-ink outline-none ${slide}`}>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { markOpen(false); const l = Array.from(e.target.files); e.target.value = ''; files(l, e.target.dataset.how); }} />
      <input ref={album} type="file" accept="image/*" multiple hidden onChange={(e) => { const l = Array.from(e.target.files); e.target.value = ''; files(l, e.target.dataset.how); }} />
      <input ref={pdf} type="file" accept=".pdf,application/pdf" hidden onChange={(e) => { const [f] = e.target.files; e.target.value = ''; if (f) onOpen(f); }} />
      {step === 'camera' && (
        <Eye L={L} mode={mode} setMode={setMode} count={pages.length} locked={pages.length > 0} note={note} work={work} drafts={draft && !pages.length ? draft.pages.length : 0} onDraft={() => load(draft.pages, draft.mode || (draft.card ? 'card' : 'paper'), draft.old)}
          many={many} setMany={(on) => { setMany(on); keepPref('najam_scan_many', on); }} last={pages[pages.length - 1]?.view} full={pages.length >= MAX_PAGES}
          onShot={shot} onAlbum={() => fromAlbum()} onBack={() => { if (pages.length || work) { again.current = null; setStep('pages'); } else setStep('files'); }} onClose={onClose}
          onBad={() => { eye.current = false; setNote(L('The camera is not allowed for this app. Allow it in your phone’s settings, or use the buttons here.', 'इस ऐप को कैमरे की इजाज़त नहीं है। फ़ोन की सेटिंग में दें, या यहाँ के बटन दबाएँ।', 'اس ایپ کو کیمرے کی اجازت نہیں ہے۔ فون کی سیٹنگ میں دیں، یا یہاں کے بٹن دبائیں۔')); setStep(pages.length ? 'pages' : 'files'); }} />
      )}
      <header className="safe-t bg-brand text-white">
        <div className="mx-auto flex min-h-[60px] max-w-lg items-center gap-1 ps-4 pe-1.5">
          <h2 className="num min-w-0 flex-1 truncate text-[20px]">{title}</h2>
          {step === 'pages' && (steps.current.back.length > 0 || steps.current.ahead.length > 0) && <>
            <button type="button" onClick={() => jump('back', 'ahead')} disabled={off || !steps.current.back.length} aria-label={L('Undo', 'वापस', 'واپس')} className="flex h-12 w-11 items-center justify-center disabled:opacity-30"><Undo2 size={22} /></button>
            <button type="button" onClick={() => jump('ahead', 'back')} disabled={off || !steps.current.ahead.length} aria-label={L('Redo', 'फिर से', 'پھر سے')} className="flex h-12 w-11 items-center justify-center disabled:opacity-30"><Redo2 size={22} /></button></>}
          <button type="button" onClick={onClose} aria-label={L('Close', 'बंद करें', 'بند کریں')} className="flex h-12 w-12 items-center justify-center"><X size={24} /></button>
        </div>
      </header>
      {note && step !== 'camera' && <p role="status" className="mx-auto w-full max-w-lg px-4 pt-3 font-semibold">{note}</p>}

      {step === 'files' && (
        <div className="min-h-0 flex-1 overflow-y-auto"><div className="safe-b mx-auto max-w-lg space-y-3 p-4">
          {draft && !pages.length && (
            <div className="panel p-4"><p className="font-semibold">{L('You have a scan that is not finished.', 'एक स्कैन अधूरा है।', 'ایک اسکین ادھورا ہے۔')}</p>
              <div className="mt-3 flex gap-2"><button type="button" className="btn-main flex-1" onClick={() => load(draft.pages, draft.mode || (draft.card ? 'card' : 'paper'), draft.old)}>{L('Continue', 'आगे बढ़ें')}</button><button type="button" className="btn-line flex-1" onClick={() => { saveDraft(null); setDraft(null); }}>{L('Delete', 'हटाएँ', 'ہٹائیں')}</button></div></div>
          )}
          <button type="button" className={`${wide} bg-sun text-letter`} onClick={() => snap('paper')}><Camera size={34} className="shrink-0" /><span><b className="block text-[19px] font-semibold leading-tight">{L('Scan a paper', 'काग़ज़ स्कैन करें', 'کاغذ اسکین کریں')}</b><span className="mt-1 block text-[15px] leading-snug">{L('Notes, forms, certificates. As many pages as you like in one PDF.', 'नोट्स, फ़ॉर्म, सर्टिफ़िकेट। कई पेज, एक PDF।', 'نوٹس، فارم، سرٹیفکیٹ۔ کئی صفحے، ایک PDF۔')}</span></span></button>
          <button type="button" className={`${wide} bg-c2 text-letter`} onClick={() => snap('card')}><IdCard size={34} className="shrink-0" /><span><b className="block text-[19px] font-semibold leading-tight">{L('Scan an ID card', 'आईडी कार्ड स्कैन करें', 'آئی ڈی کارڈ اسکین کریں')}</b><span className="mt-1 block text-[15px] leading-snug">{L('Front and back come on one page, in card size.', 'आगे और पीछे, दोनों एक ही पेज पर, कार्ड के साइज़ में।', 'آگے اور پیچھے، دونوں ایک ہی صفحے پر، کارڈ کے سائز میں۔')}</span></span></button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-line px-3" onClick={() => fromAlbum('paper')}><Images size={20} />{L('From photos', 'फ़ोटो से', 'فوٹو سے')}</button>
            <button type="button" className="btn-line px-3" onClick={() => pdf.current.click()}><FolderOpen size={20} />{L('Open a PDF', 'PDF खोलें', 'PDF کھولیں')}</button>
          </div>
          {done.length > 0 ? <ul className="panel divide-y divide-line">{done.map((s) => <Saved key={s.id} L={L} s={s} onRead={() => onRead(s)} onPrint={() => onPrint([fileOf(s)])} onSave={() => keep(s)} onShare={canSendFile() ? () => sendFile(fileOf(s)) : null} onEdit={s.work ? () => edit(s) : null} onName={(n) => rename(s, n)} onDrop={() => dropScan(s.id).then(allScans).then(setDone)} />)}</ul>
            : <p className="px-1 text-[15px] text-soft">{L('Scan on a dark table, in good light, with all 4 corners in the photo.', 'गहरे रंग की मेज़ पर, अच्छी रोशनी में, चारों कोने फ़ोटो में रखें।', 'گہرے رنگ کی میز پر، اچھی روشنی میں، چاروں کونے فوٹو میں رکھیں۔')}</p>}
          <p className="px-1 text-[14px] text-soft">{L('Your files stay on this phone. The shop gets one only when you order its print.', 'आपकी फ़ाइलें इसी फ़ोन में रहती हैं। दुकान को तभी मिलती है जब आप प्रिंट ऑर्डर करें।', 'آپ کی فائلیں اسی فون میں رہتی ہیں۔ دکان کو تبھی ملتی ہے جب آپ پرنٹ آرڈر کریں۔')}</p>
        </div></div>
      )}

      {step === 'pages' && (
        <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col">
          <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
            {peek ? <img src={peek} alt="" className="max-h-full max-w-full rounded-lg opacity-60" /> : page?.view && <img src={page.view} alt={L(`Page ${at + 1}`, `पेज ${at + 1}`, `صفحہ ${at + 1}`)} className="max-h-full max-w-full rounded-lg shadow-soft ring-1 ring-line" />}
            {(busy || work > 0) && <p role="status" className="num absolute rounded-2xl bg-letter px-5 py-3.5 font-semibold text-white"><Loader2 size={20} className="me-2 inline animate-spin" />{busy === 'pdf' ? L(`Making the PDF, page ${part}`, `PDF बन रही है, पेज ${part}`, `PDF بن رہی ہے، صفحہ ${part}`) : work ? L('Straightening the paper', 'काग़ज़ सीधा हो रहा है', 'کاغذ سیدھا ہو رہا ہے') : L('One moment', 'एक पल', 'ایک لمحہ')}</p>}
          </div>
          {page && <>
            <div className="noscroll flex gap-2 overflow-x-auto px-4 pb-2" role="radiogroup" aria-label={L('Look', 'रंग', 'رنگ')}>
              {FILTERS.map((f) => <button key={f} type="button" role="radio" aria-checked={page.filter === f} disabled={off} onClick={() => page.filter !== f && change({ filter: f })} className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ${page.filter === f ? 'bg-act text-onact' : 'bg-tint'}`}>{looks[f]}</button>)}
            </div>
            <div className="flex px-1.5">
              <button type="button" className={tool} disabled={off} onClick={() => setStep('crop')}><Crop size={22} />{L('Corners', 'कोने', 'کونے')}</button>
              <button type="button" className={tool} disabled={off} onClick={turn}><RotateCw size={22} />{L('Turn', 'घुमाएँ', 'گھمائیں')}</button>
              <button type="button" className={tool} disabled={off} onClick={() => setStep('erase')}><Eraser size={22} />{L('Rub out', 'मिटाएँ', 'مٹائیں')}</button>
              <button type="button" className={tool} disabled={off} onClick={async () => setWords((await large(page)).blob)}><ScanText size={22} />{L('Get text', 'टेक्स्ट', 'ٹیکسٹ')}</button>
              <button type="button" className={tool} disabled={off} onClick={() => snap(mode, page.id)}><Camera size={22} />{L('Retake', 'दोबारा लें', 'دوبارہ لیں')}</button>
              <button type="button" className={`${tool} text-bad`} disabled={off} onClick={drop}><Trash2 size={22} />{L('Delete', 'हटाएँ', 'ہٹائیں')}</button>
            </div>
            {pages.length > 1 && (
              <div className="flex items-center gap-1 px-2 pt-1">
                <button type="button" className="flex h-11 w-9 items-center justify-center disabled:opacity-25" disabled={at === 0 || off} aria-label={L('Move this page earlier', 'पेज आगे लाएँ', 'صفحہ پہلے لائیں')} onClick={() => swap(-1)}><ChevronLeft size={22} className="rtl:rotate-180" /></button>
                <div className="noscroll flex min-w-0 flex-1 gap-2 overflow-x-auto py-1.5">{pages.map((p, i) => <button key={p.id} type="button" onClick={() => setAt(i)} aria-label={L(`Page ${i + 1}`, `पेज ${i + 1}`, `صفحہ ${i + 1}`)} aria-current={i === at} className={`relative h-[62px] w-[46px] shrink-0 overflow-hidden rounded-lg bg-white ${i === at ? 'ring-[3px] ring-violet' : 'ring-1 ring-line'}`}><img src={p.view} alt="" className="h-full w-full object-cover object-top" />{!p.found && <span className="absolute inset-x-0 top-0 bg-bad text-[10px] font-semibold text-white">{L('Corners', 'कोने', 'کونے')}</span>}<span className="num absolute bottom-0 end-0 rounded-tl-md bg-letter px-1.5 text-[12px] font-semibold text-white">{i + 1}</span></button>)}</div>
                <button type="button" className="flex h-11 w-9 items-center justify-center disabled:opacity-25" disabled={at === pages.length - 1 || off} aria-label={L('Move this page later', 'पेज पीछे ले जाएँ', 'صفحہ بعد میں لے جائیں')} onClick={() => swap(1)}><ChevronRight size={22} className="rtl:rotate-180" /></button>
              </div>
            )}
          </>}
          <div className="safe-b px-4 pt-3">
            {second && <p className="mb-2 text-center font-semibold">{L('Now turn the card and scan the back.', 'अब कार्ड पलटें और पीछे का हिस्सा स्कैन करें।', 'اب کارڈ پلٹیں اور پچھلا حصہ اسکین کریں۔')}</p>}
            <div className="flex gap-2">
              {(second || (!card && pages.length < MAX_PAGES)) && <button type="button" className={second ? 'btn flex-1 bg-sun text-letter' : 'btn-line flex-1'} disabled={off} onClick={() => snap()}>{second ? <Camera size={20} /> : <Plus size={20} />}{second ? L('Back side', 'पीछे का हिस्सा', 'پچھلا حصہ') : L('Add a page', 'पेज जोड़ें', 'صفحہ جوڑیں')}</button>}
              <button type="button" className={second ? 'btn-line flex-1' : 'btn flex-1 bg-sun text-letter'} disabled={off || !pages.length} onClick={finish}><Check size={20} />{second ? L('Only the front', 'सिर्फ़ आगे का', 'صرف اگلا') : old ? L('Save PDF', 'PDF सेव करें', 'PDF محفوظ کریں') : L('Make PDF', 'PDF बनाएँ', 'PDF بنائیں')}</button>
            </div>
          </div>
        </div>
      )}

      {step === 'crop' && page && <Corners key={page.id} L={L} page={page} lost={!page.found} onDone={corners} />}
      {step === 'erase' && page && <Rub key={page.id} L={L} page={page} onDone={(wipe) => { setStep('pages'); if (wipe) change({ wipe: [...(page.wipe || []), ...wipe] }); }} />}

      {step === 'done' && made && (
        <div className="min-h-0 flex-1 overflow-y-auto"><div className="safe-b mx-auto max-w-lg space-y-3 p-4">
          <div className="panel flex items-center gap-4 p-4"><button type="button" onClick={() => onRead(named())} aria-label={L('Open the PDF', 'PDF खोलें', 'PDF کھولیں')}><Thumb blob={made.thumb} className="h-[104px] w-[76px]" /></button><div className="min-w-0 flex-1"><label className="block text-[15px] font-semibold">{L('Name', 'नाम', 'نام')}<input className="field mt-1.5 font-semibold" dir="auto" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} onBlur={named} /></label>
            <p className="num mt-1.5 text-[14px] text-soft">{size(L, made)}</p></div></div>
          <button type="button" className="btn min-h-[60px] w-full bg-sun text-[18px] text-letter" onClick={() => onPrint([fileOf(named())])}><Printer size={22} />{shop ? L('Print', 'प्रिंट') : L('Print this at the shop', 'दुकान से प्रिंट करवाएँ', 'دکان سے پرنٹ کروائیں')}</button>
          <div className="grid grid-cols-2 gap-2">
            {canSendFile() && <button type="button" className="btn-line px-3" onClick={() => sendFile(fileOf(named()))}><Share2 size={20} />{L('Share', 'शेयर करें', 'شیئر کریں')}</button>}
            <button type="button" className={`btn-line px-3 ${canSendFile() ? '' : 'col-span-2'}`} onClick={() => keep(named())}><Download size={20} />{L('Save on phone', 'फ़ोन में सेव', 'فون میں محفوظ')}</button>
            <button type="button" className="btn-line px-3" onClick={() => { setOld(named()); setMade(null); setStep('pages'); }}><Pencil size={19} />{L('Change pages', 'पेज बदलें', 'صفحے بدلیں')}</button>
            <button type="button" className="btn-line px-3" onClick={() => onRead(named())}><BookOpenText size={20} />{L('Read, sign, lock', 'पढ़ें, साइन, लॉक', 'پڑھیں، سائن، لاک')}</button>
          </div>
          <button type="button" className="btn w-full" onClick={over}>{L('New scan', 'नया स्कैन', 'نیا اسکین')}</button>
        </div></div>
      )}
      {words && <WordsSheet L={L} blob={words} onClose={() => setWords(null)} />}
    </div>, document.body);
}

const size = (L, s) => { const kb = Math.max(1, Math.round(s.pdf.size / 1024)); const mb = kb > 999 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`; return L(`${s.pages} ${s.pages === 1 ? 'page' : 'pages'}, ${mb}`, `${s.pages} पेज, ${mb}`, `${s.pages} صفحے، \u2066${mb}\u2069`); };

function Thumb({ blob, className }) {
  const [url, setUrl] = useState('');
  useEffect(() => { if (!blob) return undefined; const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  return url ? <img src={url} alt="" className={`shrink-0 rounded-lg bg-white object-cover object-top ring-1 ring-line ${className}`} /> : <span className={`shrink-0 rounded-lg bg-tint ${className}`} />;
}

function Saved({ L, s, onRead, onPrint, onSave, onShare, onEdit, onName, onDrop }) {
  const [open, setOpen] = useState(''); // '' | menu | name | drop
  const [name, setName] = useState(s.name);
  const act = 'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[12px] font-medium';
  return (
    <li>
      <div className="flex items-center">
        <button type="button" onClick={onRead} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-start"><Thumb blob={s.thumb} className="h-14 w-[42px]" /><span className="min-w-0 flex-1"><b className="block truncate font-semibold" dir="auto">{s.name}</b><span className="num text-[14px] text-soft">{size(L, s)}</span></span></button>
        <button type="button" aria-expanded={Boolean(open)} aria-label={L(`More for ${s.name}`, `${s.name}: और`, `${s.name}: مزید`)} onClick={() => setOpen(open ? '' : 'menu')} className="flex h-14 w-12 items-center justify-center text-[24px] font-bold leading-none">⋮</button>
      </div>
      {open === 'menu' && <div className="flex px-1 pb-2">
        <button type="button" className={act} onClick={onPrint}><Printer size={20} />{L('Print', 'प्रिंट')}</button>
        {onShare && <button type="button" className={act} onClick={onShare}><Share2 size={20} />{L('Share', 'शेयर', 'شیئر')}</button>}
        <button type="button" className={act} onClick={onSave}><Download size={20} />{L('Save', 'सेव', 'محفوظ')}</button>
        {onEdit && <button type="button" className={act} onClick={onEdit}><Layers size={20} />{L('Pages', 'पेज', 'صفحے')}</button>}
        <button type="button" className={act} onClick={() => setOpen('name')}><Pencil size={20} />{L('Rename', 'नाम', 'نام')}</button>
        <button type="button" className={`${act} text-bad`} onClick={() => setOpen('drop')}><Trash2 size={20} />{L('Delete', 'हटाएँ', 'ہٹائیں')}</button>
      </div>}
      {open === 'name' && <form className="flex gap-2 px-3 pb-3" onSubmit={(e) => { e.preventDefault(); onName(name); setOpen(''); }}><input className="field min-w-0 flex-1" autoFocus dir="auto" maxLength={60} aria-label={L('New name', 'नया नाम', 'نیا نام')} value={name} onChange={(e) => setName(e.target.value)} /><button type="submit" className="btn-main px-4">{L('Done', 'हो गया', 'ہو گیا')}</button></form>}
      {open === 'drop' && <div className="flex items-center gap-2 px-3 pb-3"><span className="flex-1 font-semibold">{L('Delete this file?', 'यह फ़ाइल हटाएँ?', 'یہ فائل ہٹائیں؟')}</span><button type="button" className="btn min-h-[44px] bg-bad px-4 text-[15px] text-paper" onClick={onDrop}>{L('Delete', 'हटाएँ', 'ہٹائیں')}</button><button type="button" className="btn-line min-h-[44px] px-4 text-[15px]" onClick={() => setOpen('')}>{L('No', 'नहीं', 'نہیں')}</button></div>}
    </li>
  );
}

/* Rubbing out with a finger: stains, fingers at the edge, words that should not be there. */
function Rub({ L, page, onDone }) {
  const [strokes, setStrokes] = useState([]);
  const [width, setWidth] = useState(0.05);
  const now = useRef(null);
  const pic = useRef(null);
  const ratio = page.vh / page.vw;
  const point = (e) => { const b = pic.current.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.width]; };
  const down = (e) => { if (now.current !== null && now.current !== e.pointerId) return; now.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); const p = point(e); setStrokes((l) => [...l, { pts: [p], width }]); };
  const move = (e) => { if (now.current !== e.pointerId) return; const p = point(e); setStrokes((l) => { const s = l[l.length - 1]; const q = s.pts[s.pts.length - 1]; return Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.004 ? l : [...l.slice(0, -1), { ...s, pts: [...s.pts, p] }]; }); };
  const up = () => { now.current = null; };
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col">
      <p className="px-4 pt-3 text-center font-semibold">{L('Rub over what should go.', 'जो हटाना है उस पर उँगली फेरें।', 'جو ہٹانا ہے اس پر انگلی پھیریں۔')}</p>
      <div className="flex min-h-0 flex-1 items-center justify-center p-4" dir="ltr">
        <div ref={pic} className="relative max-h-full max-w-full touch-none select-none shadow-soft" style={{ aspectRatio: `${page.vw} / ${page.vh}`, height: ratio > 1.1 ? '100%' : undefined, width: ratio > 1.1 ? undefined : '100%' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <img src={page.view} alt="" draggable={false} className="h-full w-full" />
          <svg viewBox={`0 0 1 ${ratio}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">{strokes.map((s, i) => <path key={i} d={`M${s.pts.map((p) => p.join(' ')).join('L')}${s.pts.length === 1 ? 'l.0001 0' : ''}`} fill="none" stroke="rgb(255 255 255 / .93)" strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" />)}</svg>
        </div>
      </div>
      <div className="safe-b space-y-3 px-4 pt-3">
        <div className="flex items-center gap-3"><span className="text-[15px] font-semibold">{L('Size', 'साइज़', 'سائز')}</span><input type="range" min="0.015" max="0.16" step="0.005" value={width} onChange={(e) => setWidth(Number(e.target.value))} className="h-11 min-w-0 flex-1 accent-[rgb(var(--act))]" aria-label={L('Size', 'साइज़', 'سائز')} />
          <button type="button" className="btn-line min-h-[44px] px-4" disabled={!strokes.length} onClick={() => setStrokes((l) => l.slice(0, -1))}><Undo2 size={19} />{L('Undo', 'वापस', 'واپس')}</button></div>
        <div className="flex gap-2"><button type="button" className="btn-line flex-1" onClick={() => onDone(null)}>{L('Cancel', 'रहने दें', 'رہنے دیں')}</button><button type="button" className="btn flex-1 bg-sun text-letter" disabled={!strokes.length} onClick={() => onDone(strokes)}><Check size={20} />{L('Done', 'हो गया', 'ہو گیا')}</button></div>
      </div>
    </div>
  );
}

/* The live camera, with the paper's edges drawn while it is found. */
function Eye({ L, mode, setMode, many, setMany, count, locked, note, work, last, full, drafts, onDraft, onShot, onAlbum, onBack, onClose, onBad }) {
  const card = mode === 'card';
  const video = useRef(null);
  const track = useRef(null);
  const [on, setOn] = useState(false);
  const [quad, setQuad] = useState(null);
  const [lamp, setLamp] = useState(null); // null: this phone has none
  const [white, setWhite] = useState(false); // the blink of the shutter
  const [box, setBox] = useState(null); // how the picture lies in the window
  const [auto, setAuto] = useState(() => recall('najam_scan_auto'));
  const [near, setNear] = useState(0); // 0 to 1: how long the paper has been still
  const [code, setCode] = useState('');
  const bad = useRef(onBad);
  bad.current = onBad;
  const kind = useRef(mode);
  kind.current = mode;
  const hands = useRef({ auto, shoot: null, free: true });
  hands.current.auto = auto && !full;

  useEffect(() => {
    let gone = false; let stream = null;
    const stop = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; };
    const start = async () => {
      if (gone || stream) return;
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } } });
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
    if (!on || code) return undefined;
    let t; let gone = false; let miss = 0; let last = null; let still = 0; let taken = null;
    const c = document.createElement('canvas');
    const g = c.getContext('2d', { willReadFrequently: true });
    const look = async () => {
      const v = video.current;
      if (gone || !v) return;
      const a = performance.now();
      if (v.videoWidth) {
        const qr = kind.current === 'qr';
        const k = Math.min(1, (qr ? 640 : 300) / Math.max(v.videoWidth, v.videoHeight));
        c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
        g.drawImage(v, 0, 0, c.width, c.height);
        const img = g.getImageData(0, 0, c.width, c.height);
        if (qr) {
          setQuad(null);
          const { default: read } = await import('jsqr');
          const hit = read(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (gone) return;
          if (hit?.data) { navigator.vibrate?.(40); setCode(hit.data); return; }
        } else {
          const q = await spot(img, kind.current === 'card').catch(() => null);
          if (gone) return;
          const far = (x, y) => Math.max(...x.map((p, i) => Math.hypot(p[0] - y[i][0], p[1] - y[i][1])));
          if (q) { // small shakes are smoothed, a jump is followed at once
            const jump = last ? far(q, last) : 1;
            still = jump < 0.022 ? still + 1 : 0;
            last = jump < 0.06 ? q.map((p, i) => [last[i][0] * 0.4 + p[0] * 0.6, last[i][1] * 0.4 + p[1] * 0.6]) : q;
            miss = 0; setQuad(last);
          } else { miss += 1; still = 0; if (miss > 2) { last = null; taken = null; setQuad(null); } }
          // by itself: the paper lies still for a moment, and it is not the page that was just taken
          const again = taken && last && far(last, taken) < 0.09;
          const ready = hands.current.auto && last && !again;
          setNear(ready ? Math.min(1, still / 6) : 0);
          if (ready && still >= 6) { taken = last; still = 0; setNear(0); hands.current.shoot(); }
        }
        const r = v.getBoundingClientRect(); const s = Math.max(r.width / v.videoWidth, r.height / v.videoHeight);
        setBox((b) => { const n = { w: v.videoWidth * s, h: v.videoHeight * s, x: (r.width - v.videoWidth * s) / 2, y: (r.height - v.videoHeight * s) / 2 }; return b && Math.abs(b.w - n.w) + Math.abs(b.h - n.h) < 1 ? b : n; });
      }
      t = setTimeout(look, Math.max(90, (performance.now() - a) * 0.8)); // a slow phone gets time to breathe
    };
    look();
    return () => { gone = true; clearTimeout(t); };
  }, [on, code]);

  const light = () => { const n = !lamp; track.current?.applyConstraints({ advanced: [{ torch: n }] }).then(() => setLamp(n)).catch(() => setLamp(null)); };
  const shoot = () => {
    const v = video.current;
    if (!v?.videoWidth || full || (work > 0 && !many)) return;
    setWhite(true); setTimeout(() => setWhite(false), 130);
    navigator.vibrate?.(25);
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d', { willReadFrequently: true }).drawImage(v, 0, 0);
    onShot(c);
  };
  hands.current.shoot = shoot;
  const link = /^https?:\/\//i.test(code) ? code : '';
  const chip = (yes) => `min-h-[42px] whitespace-nowrap rounded-full px-4 text-[15px] font-semibold ${yes ? 'bg-sun text-letter' : 'text-white'}`;
  const side = 'flex w-[84px] flex-col items-center gap-1 text-[13px] font-medium text-white';
  const round = 'flex h-12 w-12 items-center justify-center rounded-full bg-white/15';
  return (
    <div className="fixed inset-0 z-10 flex flex-col bg-black text-white">
      <div className="safe-t z-10 bg-black"><div className="mx-auto flex h-14 max-w-lg items-center gap-1 px-1.5">
        <button type="button" onClick={onClose} aria-label={L('Close', 'बंद करें', 'بند کریں')} className="flex h-12 w-12 items-center justify-center"><X size={25} /></button>
        <p role="status" className="min-w-0 flex-1 text-center text-[16px] font-semibold leading-tight">{note || (mode === 'qr' ? L('Point at the QR code', 'QR कोड सामने रखें', 'کیو آر کوڈ سامنے رکھیں') : full ? L('No more pages fit in this PDF', 'इस PDF में और पेज नहीं आएँगे', 'اس PDF میں اور صفحے نہیں آئیں گے') : near > 0.3 ? L('Hold still', 'हिलाएँ नहीं', 'ہلائیں نہیں') : mode === 'book' && !count ? L('Open book, both pages in the photo', 'खुली किताब, दोनों पेज फ़ोटो में', 'کھلی کتاب، دونوں صفحے فوٹو میں') : card ? (count ? L('Now the back side', 'अब पीछे का हिस्सा', 'اب پچھلا حصہ') : L('Front side of the card', 'कार्ड का आगे का हिस्सा', 'کارڈ کا اگلا حصہ')) : count ? L(`Page ${count + 1}`, `पेज ${count + 1}`, `صفحہ ${count + 1}`) : quad ? L('Paper found', 'काग़ज़ मिल गया', 'کاغذ مل گیا') : L('Point at the paper', 'काग़ज़ सामने रखें', 'کاغذ سامنے رکھیں'))}</p>
        {lamp === null ? <span className="w-12" /> : <button type="button" onClick={light} aria-pressed={lamp} aria-label={L('Light', 'लाइट', 'لائٹ')} className={`flex h-12 w-12 items-center justify-center ${lamp ? 'text-sun' : ''}`}>{lamp ? <Flashlight size={24} /> : <FlashlightOff size={24} />}</button>}
      </div></div>
      <div className="relative min-h-0 flex-1 overflow-hidden" dir="ltr">
        <video ref={video} playsInline muted autoPlay className="h-full w-full object-cover" />
        {on && box && quad && <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="pointer-events-none absolute" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} aria-hidden="true"><path d={`M${quad.map((p) => p.join(' ')).join('L')}Z`} fill="rgb(var(--sun) / .2)" stroke="rgb(var(--sun))" strokeWidth="4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>}
        {on && card && !quad && <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 aspect-[1.586] w-[82%] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border-[3px] border-dashed border-white/80" />}
        {!on && <Loader2 size={34} className="absolute left-1/2 top-1/2 -ml-[17px] -mt-[17px] animate-spin" />}
        {white && <span className="absolute inset-0 bg-white" />}
        {on && mode === 'qr' && <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[64%] max-w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-3xl border-[4px] border-sun" />}
        {on && mode !== 'qr' && <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2" dir="auto">
          <button type="button" aria-pressed={auto} onClick={() => { setAuto(!auto); keepPref('najam_scan_auto', !auto); }} className={`flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold ${auto ? 'bg-sun text-letter' : 'bg-letter/75'}`}><Timer size={18} />{L('Auto photo', 'अपने आप फ़ोटो', 'خود بخود فوٹو')}</button>
          {mode !== 'card' && <button type="button" aria-pressed={many} onClick={() => setMany(!many)} className={`flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold ${many ? 'bg-sun text-letter' : 'bg-letter/75'}`}><Layers size={18} />{L('Many pages', 'कई पेज', 'کئی صفحے')}</button>}
        </div>}
        {drafts > 0 && <button type="button" onClick={onDraft} className="absolute inset-x-4 top-3 mx-auto max-w-sm rounded-2xl bg-letter/85 px-4 py-3 text-[15px] font-semibold" dir="auto">{L('Continue your unfinished scan', 'अधूरा स्कैन पूरा करें', 'ادھورا اسکین پورا کریں')}</button>}
      </div>
      <div className="safe-b bg-black pt-2">
        <div role="radiogroup" aria-label={L('What to scan', 'क्या स्कैन करना है', 'کیا اسکین کرنا ہے')} className={`noscroll flex overflow-x-auto px-3 [justify-content:safe_center] ${locked ? 'invisible' : ''}`}>
          {[['paper', L('Paper', 'काग़ज़', 'کاغذ')], ['card', L('ID card', 'आईडी कार्ड', 'آئی ڈی کارڈ')], ['book', L('Book', 'किताब', 'کتاب')], ['qr', 'QR']].map(([k, n]) => <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={chip(mode === k)}>{n}</button>)}
        </div>
        <div className="mx-auto flex max-w-sm items-center justify-between px-3 pb-3 pt-2">
          <button type="button" onClick={onAlbum} disabled={mode === 'qr'} className={side}><span className={round}><Images size={23} /></span>{L('Photos', 'फ़ोटो', 'فوٹو')}</button>
          <button type="button" onClick={shoot} disabled={!on || full || mode === 'qr' || (work > 0 && !many)} aria-label={L('Take the photo', 'फ़ोटो लें', 'فوٹو لیں')} className="flex h-[78px] w-[78px] items-center justify-center rounded-full border-[4px] border-white p-1 transition active:scale-95 disabled:opacity-40" style={near > 0 ? { borderColor: 'transparent', background: `conic-gradient(rgb(var(--sun)) ${near * 360}deg, rgb(255 255 255 / .35) 0) border-box` } : undefined}><span className="h-full w-full rounded-full bg-white" /></button>
          {count + work > 0 ? <button type="button" onClick={onBack} className={side}><span className="relative flex h-12 w-12 items-center justify-center overflow-visible rounded-xl bg-white">{last ? <img src={last} alt="" className="h-full w-full rounded-xl object-cover object-top" /> : <Loader2 size={22} className="animate-spin text-letter" />}<span className="num absolute -end-2 -top-2 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-sun px-1 text-[14px] font-semibold text-letter">{count + work}</span></span>{L('Done', 'हो गया', 'ہو گیا')}</button>
            : <button type="button" onClick={onBack} className={side}><span className={round}><FolderOpen size={23} /></span>{L('My files', 'मेरी फ़ाइलें', 'میری فائلیں')}</button>}
        </div>
      </div>
      {code && <Modal title={L('QR code', 'QR कोड', 'کیو آر کوڈ')} onClose={() => setCode('')}>
        <p className="select-text whitespace-pre-wrap break-words rounded-2xl bg-tint p-4 text-[17px]" dir="auto">{code}</p>
        <div className="mt-4 flex gap-2"><button type="button" className="btn-line flex-1" onClick={() => copyText(code)}><Copy size={19} />{L('Copy', 'कॉपी', 'کاپی')}</button>{link && <a className="btn-main flex-1" href={link} target="_blank" rel="noopener noreferrer">{L('Open the link', 'लिंक खोलें', 'لنک کھولیں')}</a>}</div>
        {link && <p className="mt-3 text-[14px] text-soft">{L('Open it only if you trust where this code came from.', 'तभी खोलें जब आपको इस कोड पर भरोसा हो।', 'تبھی کھولیں جب آپ کو اس کوڈ پر بھروسہ ہو۔')}</p>}
      </Modal>}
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
