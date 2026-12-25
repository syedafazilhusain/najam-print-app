import React, { useEffect, useRef, useState } from 'react';
import { useBack } from '../lib/back';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Download, Loader2, Play, WifiOff, X } from 'lucide-react';
import { KAGZU } from '../data/videos';
import { getVideo, saveAll, saveOnWifi, savedIds } from '../lib/videos';
import { say, secVars, videosOf } from '../lib/look';
import { saveBlob } from '../lib/native';

const mb = (list) => Math.max(1, Math.round(list.reduce((s, v) => s + v.bytes, 0) / 1048576));
const time = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// ready: the shop's own list has arrived, so nothing it added is cleared by mistake.
export default function Videos({ L, now, look, sec, ready, still }) {
  const list = videosOf(look, now);
  const key = list.map((v) => v.url).join();
  const [have, setHave] = useState([]);
  const [open, setOpen] = useState(null);
  const [job, setJob] = useState(''); // '' | busy | bad
  useEffect(() => {
    if (still) return undefined; // only a picture of the app, in the shop's design screen
    const see = () => savedIds(list).then(setHave);
    see();
    window.addEventListener('najam-videos', see);
    const t = ready && setTimeout(() => saveOnWifi(list), 6000); // the order screen loads first
    return () => { window.removeEventListener('najam-videos', see); clearTimeout(t); };
  }, [key, ready, still]);
  const left = list.filter((v) => !have.includes(v.id));
  const all = () => { setJob('busy'); saveAll(list).then(() => setJob('')).catch(() => setJob('bad')); };
  if (!list.length) return null;
  return (
    <section style={secVars(sec)}>
      <h2 data-ed={`title:${sec.id}`} className="px-4 text-[21px]">{say(L, sec.title, 'Kagzu’s videos', 'कागज़ू के वीडियो')}</h2>
      <p className="mt-0.5 px-4 text-[15px] text-soft">{L('Saved videos play without internet too.', 'सेव हुए वीडियो बिना इंटरनेट भी चलते हैं।')}</p>
      <div data-list="" className={sec.layout === 'grid' ? 'mt-3 grid items-start gap-3 px-4' : 'noscroll mt-3 flex items-start snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1'} style={sec.layout === 'grid' ? { gridTemplateColumns: `repeat(${{ s: 4, m: 3, l: 2 }[sec.size]}, minmax(0, 1fr))` } : undefined}>
        {list.map((v) => (
          <button key={v.id} type="button" onClick={() => setOpen(v.id)} style={sec.layout === 'grid' ? undefined : { width: { s: 104, m: 132, l: 178 }[sec.size] }} className="shrink-0 snap-start text-start transition active:scale-[.97]">
            <span className="relative block aspect-[9/16] w-full overflow-hidden rounded-[var(--r)] bg-tint">
              <img src={v.pic} alt="" loading="lazy" className="h-full w-full object-cover" />
              <span className="absolute bottom-2.5 start-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-white text-letter"><Play size={20} className="ms-0.5 fill-current" /></span>
              <span className="num absolute bottom-3.5 end-2.5 rounded-full bg-letter/80 px-2 py-0.5 text-[13px] font-medium text-white">{time(v.secs)}</span>
              {have.includes(v.id) && <span role="img" aria-label={L('Saved on this phone', 'फ़ोन में सेव है')} className="absolute end-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#1F9D5B] text-white"><Check size={17} strokeWidth={3} /></span>}
            </span>
            <span data-ed={`video:${v.id}`} className="mt-2 block text-[15px] font-semibold leading-tight">{say(L, v.name, '', '')}</span>
          </button>
        ))}
      </div>
      <div className="px-4 pt-3" aria-live="polite">
        {left.length === 0 ? <p className="flex items-center gap-2 text-[15px] font-semibold text-ok"><Check size={19} />{L('All videos are saved on this phone', 'सारे वीडियो फ़ोन में सेव हैं')}</p> : (
          <button type="button" onClick={all} disabled={job === 'busy'} className="btn-line w-full">
            {job === 'busy' ? <Loader2 size={19} className="animate-spin" /> : <WifiOff size={19} />}
            <span className="num">{job === 'busy' ? L(`Saving, ${left.length} left`, `सेव हो रहे हैं, ${left.length} बाकी`, `محفوظ ہو رہے ہیں، ${left.length} باقی`) : L(`Save all for offline (${mb(left)} MB)`, `ऑफ़लाइन के लिए सेव करें (${mb(left)} MB)`, `آف لائن کے لیے محفوظ کریں \u2066(${mb(left)} MB)\u2069`)}</span>
          </button>
        )}
        {job === 'bad' && left.length > 0 && <p className="mt-2 text-[15px] text-bad">{L('Some videos were not saved. Check your internet and try again.', 'कुछ वीडियो सेव नहीं हुए। इंटरनेट देखकर दोबारा दबाएँ।')}</p>}
      </div>
      <div className="mx-4 mt-3 flex flex-wrap items-center gap-2 rounded-[22px] bg-tint p-2 ps-4 text-[15px]">
        <span className="min-w-0 flex-1 font-semibold leading-tight">{L('More of Kagzu', 'कागज़ू के और वीडियो', 'کاغذو کی اور ویڈیوز')}</span>
        {KAGZU.map(([name, href]) => <a key={name} href={href} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center rounded-full bg-paper px-3.5 font-semibold">{name}</a>)}
      </div>
      {open && <Player L={L} list={list} id={open} go={setOpen} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Player({ L, list, id, go, onClose }) {
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useBack(onClose);
  const [film, setFilm] = useState(null); // {id, blob, url}
  const [part, setPart] = useState(0);
  const [bad, setBad] = useState(false);
  const [turn, setTurn] = useState(0);
  const [kept, setKept] = useState(''); // '' | busy | done | bad
  const i = list.findIndex((v) => v.id === id);
  const v = list[i];

  useEffect(() => {
    const back = document.activeElement;
    box.current?.focus();
    const key = (e) => e.key === 'Escape' && close.current();
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; back?.focus?.(); };
  }, []);

  useEffect(() => {
    let gone = false;
    let url;
    setFilm(null); setPart(0); setBad(false); setKept('');
    getVideo(v, (p) => !gone && setPart(p)).then((blob) => {
      if (gone) return;
      url = URL.createObjectURL(blob);
      setFilm({ id, blob, url });
    }).catch(() => !gone && setBad(true));
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
  }, [id, turn]);

  const ready = film?.id === id;
  const download = async () => {
    setKept('busy');
    try { await saveBlob(film.blob, `Najam Print ${(v.name[0] || v.id).replace(/[^\w ]/g, '')}.mp4`); setKept('done'); } catch { setKept('bad'); }
  };
  const step = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 disabled:opacity-35';
  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={say(L, v.name, '', '')} className="fixed inset-0 z-50 flex flex-col bg-letter text-white outline-none">
      <div className="safe-t" />
      <div className="flex items-center justify-between gap-3 py-2 pe-2 ps-5">
        <h2 className="min-w-0 truncate text-[19px]">{say(L, v.name, '', '')}</h2>
        <button type="button" onClick={onClose} aria-label={L('Close', 'बंद करें')} className="flex h-12 w-12 shrink-0 items-center justify-center"><X size={24} /></button>
      </div>
      <div className="relative min-h-0 flex-1">
        {ready ? <video key={film.url} src={film.url} poster={v.pic} controls autoPlay playsInline controlsList="nodownload" className="h-full w-full object-contain" />
          : <img src={v.pic} alt="" className="h-full w-full object-contain opacity-20" />}
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center" aria-live="polite">
            {bad ? <><WifiOff size={34} /><p className="text-[17px] font-semibold">{L('This video is not saved on your phone yet. Connect to the internet once to watch it.', 'यह वीडियो अभी फ़ोन में सेव नहीं है। एक बार इंटरनेट चालू करके देखें।')}</p>
              <button type="button" className="btn bg-sun px-7 text-letter" onClick={() => setTurn((n) => n + 1)}>{L('Try again', 'दोबारा कोशिश करें')}</button></>
              : <><Loader2 size={38} className="animate-spin" /><p className="num text-[17px] font-semibold">{Math.round(part * 100)}%</p></>}
          </div>
        )}
      </div>
      <div className="flex items-center gap-3 px-4 pb-3 pt-3">
        <button type="button" disabled={i <= 0} onClick={() => go(list[i - 1].id)} aria-label={L('Previous video', 'पिछला वीडियो')} className={step}><ChevronLeft size={24} className="rtl:rotate-180" /></button>
        <button type="button" disabled={!ready || kept === 'busy'} onClick={download} className="btn min-w-0 flex-1 bg-sun text-letter disabled:opacity-45">
          {kept === 'busy' ? <Loader2 size={20} className="animate-spin" /> : kept === 'done' ? <Check size={20} /> : <Download size={20} />}
          <span aria-live="polite">{kept === 'done' ? L('Downloaded', 'डाउनलोड हो गया') : kept === 'bad' ? L('Not saved. Try again', 'सेव नहीं हुआ। दोबारा दबाएँ') : L('Download video', 'वीडियो डाउनलोड करें')}</span>
        </button>
        <button type="button" disabled={i >= list.length - 1} onClick={() => go(list[i + 1].id)} aria-label={L('Next video', 'अगला वीडियो')} className={step}><ChevronRight size={24} className="rtl:rotate-180" /></button>
      </div>
      <div className="safe-b" />
    </div>, document.body);
}
