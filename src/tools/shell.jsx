import React, { createContext, useContext, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Download, History, Loader2, Printer, Share2 } from 'lucide-react';
import { useBack } from '../lib/back';
import { canSendFile, saveBlob, sendFile } from '../lib/native';

// In the shop's own app a print goes straight to the printer.
export const Shop = createContext(false);

/* A free tool as a full screen of its own. The phone's back button goes one step back. */
export function Screen({ L, title, onClose, children, foot }) {
  const box = useRef(null);
  useBack(onClose);
  return createPortal(
    <div ref={box} role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[47] flex flex-col bg-page text-ink">
      <header className="safe-t bg-brand text-white">
        <div className="mx-auto flex min-h-[60px] max-w-lg items-center gap-1 pe-4 ps-1.5">
          <button type="button" onClick={onClose} aria-label={L('Go back', 'वापस जाएँ', 'واپس جائیں')} className="flex h-12 w-12 items-center justify-center"><ArrowLeft size={24} className="rtl:rotate-180" /></button>
          <h2 className="min-w-0 flex-1 truncate text-[20px]">{title}</h2>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto"><div className={`mx-auto max-w-lg p-4 ${foot ? '' : 'safe-b'}`}>{children}</div></div>
      {foot && <div className="safe-b border-t border-line bg-paper"><div className="mx-auto max-w-lg px-4 pt-3">{foot}</div></div>}
    </div>, document.body);
}

/* What to do with something that is ready. make() gives the file, so it is made only when it is wanted. */
export function Outs({ L, make, onPrint, printName, busy, setBusy, say }) {
  const shop = useContext(Shop);
  const go = (what) => async () => {
    if (busy) return;
    setBusy(what); say('');
    try {
      const f = await make(what);
      if (f) {
        if (what === 'print') await onPrint(f);
        else if (what === 'share') await sendFile(f);
        else { await saveBlob(f, f.name); say(L('Saved on your phone.', 'फ़ोन में सेव हो गया।', 'فون میں محفوظ ہو گیا۔')); }
      }
    } catch { say(L('This did not work. Please try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔')); }
    setBusy('');
  };
  const pic = (what, Icon) => (busy === what ? <Loader2 size={20} className="animate-spin" /> : <Icon size={20} />);
  const share = canSendFile();
  return (
    <div className="space-y-2">
      {onPrint && <button type="button" disabled={Boolean(busy)} onClick={go('print')} className="btn min-h-[58px] w-full bg-sun text-[17px] text-letter">{pic('print', Printer)}{shop ? L('Print', 'प्रिंट') : printName || L('Print this at the shop', 'दुकान से प्रिंट करवाएँ', 'دکان سے پرنٹ کروائیں')}</button>}
      <div className={`grid gap-2 ${share ? 'grid-cols-2' : ''}`}>
        {share && <button type="button" disabled={Boolean(busy)} onClick={go('share')} className="btn-line px-3">{pic('share', Share2)}{L('Share', 'शेयर करें', 'شیئر کریں')}</button>}
        <button type="button" disabled={Boolean(busy)} onClick={go('save')} className="btn-line px-3">{pic('save', Download)}{L('Save on phone', 'फ़ोन में सेव', 'فون میں محفوظ')}</button>
      </div>
    </div>
  );
}

export const Chips = ({ label, value, onChange, options, disabled }) => (
  <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
    {options.map(([id, name]) => <button key={id} type="button" role="radio" aria-checked={value === id} disabled={disabled} onClick={() => onChange(id)} className={`min-h-[44px] rounded-full px-4 text-[15px] font-semibold ${value === id ? 'bg-act text-onact' : 'bg-tint text-ink'}`}>{name}</button>)}
  </div>
);

const NAME = /[\\/:*?"<>|]+/g;
export const fileOf = (blob, name, ext) => new File([blob], `${name.replace(NAME, ' ').trim().slice(0, 60) || 'Najam Print'}.${ext}`, { type: blob.type });
export const kept = (key, usual) => { try { return { ...usual, ...JSON.parse(localStorage.getItem(key)) }; } catch { return usual; } };
export const keep = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* full or private */ } };

/* A form that is empty every time it is opened. What was in it the last time can be brought back with one button.
   hold: what stays as it was (language, design, colour). Gives [values, put, previous, bring, clear]. */
const filled = (v, start, hold) => Object.keys(v || {}).some((k) => !hold.includes(k) && k !== 'date' && JSON.stringify(v[k]) !== JSON.stringify(start[k]) && (typeof v[k] !== 'string' || v[k].trim()));
export function useDraft(key, start, hold = [], clean = (v) => v) {
  const PREV = `${key}_prev`; const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const first = useRef(null);
  if (!first.current) {
    const old = read(key); if (filled(old, start, hold)) { keep(PREV, old); try { localStorage.removeItem(key); } catch { /* private mode */ } } const same = {}; hold.forEach((k) => { if (old && old[k] !== undefined) same[k] = old[k]; });
    first.current = { v: { ...start, ...same }, prev: read(PREV) }; keep(key, first.current.v);
  }
  const [v, setV] = useState(first.current.v); const [prev, setPrev] = useState(first.current.prev);
  const put = (x) => setV((o) => { const n = { ...o, ...x }; keep(key, clean(n)); return n; });
  const all = (n) => { keep(key, clean(n)); setV(n); };
  const bring = () => { const n = { ...start, ...prev }; all(n); setPrev(null); return n; };
  const clear = () => { const n = { ...start }; hold.forEach((k) => { n[k] = v[k]; }); if (filled(v, start, hold)) { keep(PREV, clean(v)); setPrev(clean(v)); } all(n); };
  return [v, put, prev, bring, clear, all];
}
export const Previous = ({ L, prev, name, onClick }) => (prev ? <button type="button" className="btn-line w-full" onClick={onClick}><History size={19} />{L('Bring back the previous one', 'पिछला वाला वापस लाएँ', 'پچھلا والا واپس لائیں', 'मागचे परत आणा')}{name ? <span className="max-w-[40%] truncate font-normal text-soft" dir="auto">{name}</span> : null}</button> : null);
