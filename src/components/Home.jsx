import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, FileUp, Loader2, Lock, MapPin, MessageCircle, ScanLine, Search, UserRound, X } from 'lucide-react';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';
import { formatINR } from '../utils/pdfUtils';
import { rateRows } from '../lib/shop';
import { openLine, opensLine } from '../lib/hours';
import { ClosedArt, closedTitle } from './ClosedScreen';
import { sawService } from '../lib/nudge';
import { fuzzy } from '../lib/places';
import { Modal, lookOf } from '../ui';
import LangPicker from './LangPicker';
import Location, { kindName } from './Location';
import { FormInfo, formName } from './OtherServices';
import Sec from './Sec';
import Videos from './Videos';
import { TOOLS } from '../tools/list';
import { mediaUrl, say, secVars, shownForms } from '../lib/look';

/* Violet strip behind the phone's clock, so the page never shows through it. */
export const ClockStrip = ({ ui }) => <div aria-hidden="true" className={`safe-t fixed inset-x-0 top-0 z-[31] mx-auto max-w-lg ${barOf(ui)}`} />;
export const barOf = (ui) => ({ bold: 'bg-brand', market: 'bg-paper', poster: 'bg-sun', fast: 'bg-paper' }[ui || 'bold'] || 'bg-page');

/* Where to deliver, language, profile. */
export function HomeBar({ L, lang, setLang, me, places, onPlaces, delivery, toMe, title, ui = 'bold' }) {
  const calm = ui !== 'bold'; // dark words on a light bar
  const [show, setShow] = useState(false);
  const at = places[places.main];
  return (
    <div className={`flex min-h-[64px] items-center gap-2.5 px-4 py-2 ${barOf(ui)} ${ui === 'poster' ? 'text-letter' : calm ? 'text-ink' : 'text-white'}`}>
      {delivery.on && !title ? (
        <button type="button" onClick={() => setShow(true)} className="min-h-[48px] min-w-0 flex-1 text-start leading-tight">
          <span className="flex items-center gap-1.5 text-[18px] font-semibold"><MapPin size={20} className={`shrink-0 ${ui === 'poster' ? '' : calm ? 'text-violet' : 'fill-sun text-brand'}`} /><span className="truncate" dir="auto">{places.main === 'here' && at ? at.name || kindName(L, 'here') : at ? kindName(L, places.main) : L('Set location', 'लोकेशन चुनें', 'لوکیشن چنیں')}</span><ChevronDown size={18} className="shrink-0" /></span>
          <span className="mt-0.5 block truncate text-[14px] opacity-80 rtl:text-right" dir="auto">{places.main === 'here' && at ? at.about || L('Tap to add your address', 'पता जोड़ने के लिए दबाएँ', 'پتہ جوڑنے کے لیے دبائیں') : at ? at.address : L('For home delivery', 'होम डिलीवरी के लिए')}</span>
        </button>
      ) : <p className="min-w-0 flex-1 truncate text-[21px] font-semibold tracking-tight">{title || SHOP.shortName}</p>}
      <LangPicker L={L} lang={lang} setLang={setLang} className={`flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full px-3 font-semibold ${ui === 'poster' ? 'bg-letter text-white' : calm ? 'bg-tint text-ink' : 'bg-white/15 text-white'}`} />
      <button type="button" onClick={toMe} aria-label={me ? me.name : L('Log in', 'लॉगिन')} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[18px] font-semibold ${ui === 'poster' ? 'bg-letter text-white' : 'bg-sun text-letter'}`}>{me ? me.name[0].toUpperCase() : <UserRound size={21} />}</button>
      {show && <Location L={L} places={places} onSave={onPlaces} maxKm={delivery.maxKm} onClose={() => setShow(false)} />}
    </div>
  );
}

// Words that are the same in every language; the shop can still change them.
const same = (L, text) => L(text, text, text);

const PriceTag = ({ r }) => (
  <span className="num absolute -bottom-2.5 start-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-[10px] bg-sun px-2 py-0.5 text-[15px] font-bold leading-snug text-letter rtl:translate-x-1/2">
    <bdi dir="ltr">{r.was != null && <s className="me-1 text-[12px] font-medium opacity-65">₹{formatINR(r.was)}</s>}₹{formatINR(r.rate)}</bdi></span>
);

export default function Home({ L, bar, offers, settings, st, now, order, reading, rejected, pick, scan, openTool = () => {}, ready, still, play }) {
  const { look } = settings;
  const { top } = look;
  const { ui } = look;
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const rows = useMemo(() => rateRows(settings, L), [settings, L]);
  return (
    <div>
      {bar}
      <div className={`clock-top sticky z-30 px-4 pb-3 pt-1 ${barOf(ui)} ${ui === 'market' || ui === 'fast' ? 'border-b border-line' : ''}`}>
        <SearchBox L={L} value={q} onChange={setQ} calm={ui !== 'bold'} />
      </div>
      {q.trim() ? <Results L={L} q={q} look={settings.look} rows={rows} pick={pick} scan={scan} openTool={openTool} reading={reading} openForm={(f) => { sawService('forms'); setForm(f); }} /> : (
        <>
          <Sec id="top" sec={top} motion={look.motion} still={still} play={play}><Top L={L} look={look} rows={rows} st={st} now={now} pick={pick} scan={scan} openTool={openTool} reading={reading} /></Sec>
          <div className="space-y-7 pt-5">
            {(rejected || order || settings.announcement) && (
              <div className="space-y-3 px-4">
                {rejected && <p role="alert" className="panel p-4 text-bad">{rejected}</p>}
                {order}
                {settings.announcement && <p className="rounded-[20px] bg-mango px-5 py-3 font-semibold text-letter">{same(L, settings.announcement)}</p>}
              </div>
            )}

            {look.sections.filter((x) => x.on).map((sec) => (
              <Sec key={sec.id} id={sec.id} sec={sec} motion={look.motion} still={still} play={play}>{sec.id === 'offers' ? <Banners auto={!still && look.motion.on && look.motion.auto} L={L} sec={sec} offers={offers} settings={settings} pick={pick} reading={reading} />
                : sec.id === 'print' ? <Prints ui={ui} L={L} sec={sec} rows={rows} pick={pick} reading={reading} />
                  : sec.id === 'tools' ? <Tools ui={ui} L={L} sec={sec} open={openTool} /> : sec.id === 'videos' ? <Videos L={L} now={now} look={look} sec={sec} ready={ready} still={still} />
                    : sec.id === 'forms' ? <Forms L={L} sec={sec} look={settings.look} onForm={(f) => { sawService('forms'); setForm(f); }} />
                      : sec.id === 'note' ? (
                        <p style={secVars(sec)} className="mx-4 flex gap-3 rounded-[var(--r)] bg-tint p-4 text-[14px]"><Lock size={19} className="mt-0.5 shrink-0 text-violet" /><span data-ed={`title:${sec.id}`}>{say(L, sec.title,
                          'Only you and the shop can open your files. The shop app clears them after pickup.',
                          'आपकी फ़ाइल सिर्फ़ आप और दुकान खोल सकते हैं। पिकअप के बाद दुकान का ऐप उन्हें हटा देता है।')}</span></p>
                      ) : <OwnCard L={L} sec={sec} pick={pick} reading={reading} />}</Sec>
            ))}
          </div>
        </>
      )}
      {form && <Modal title={<span dir="auto">{formName(L, form)}</span>} label={formName(L, form)} onClose={() => setForm(null)}><FormInfo L={L} s={form} /></Modal>}
    </div>
  );
}

/* The first thing on the screen: the line, the picture and the button to choose a file. */
function Top({ L, look, rows, st, now, pick, scan, openTool, reading }) {
  const { top, ui } = look;
  const pic = { s: 124, m: 158, l: 190 }[top.size];
  const line = say(L, top.title, 'Send it. We print it.', 'आप भेजिए। हम छापेंगे।');
  const when = st.open ? openLine(L, st) : <><b className="block font-semibold">{closedTitle(L, st)}</b><span className={['bold', 'market', 'night'].includes(ui) ? 'text-sun' : ''}>{opensLine(L, st, now)}</span></>;
  const words = reading ? L('Reading your file', 'फ़ाइल पढ़ी जा रही है') : <span data-ed="top.button">{say(L, top.button, 'Choose a file or photo', 'फ़ाइल या फ़ोटो चुनें')}</span>;
  const Mark = reading ? Loader2 : FileUp;
  const image = (w) => (top.pic === 'none' ? null : top.pic !== 'kagzu' ? <img src={mediaUrl(top.pic)} alt="" style={{ width: w, height: w }} className="shrink-0 rounded-[var(--r)] object-cover" />
    : <span className="shrink-0" style={{ width: w }}>{st.open ? <img src="./art/printu-hi.webp" alt="" width="520" height="595" className="printu w-full" /> : <ClosedArt st={st} now={now} className="w-full" />}</span>);
  const quick = [['scan', ScanLine, L('Scan', 'स्कैन', 'اسکین'), scan], ...['pdf', 'qr', 'age'].map((id) => { const t = TOOLS.find((x) => x.id === id); return [id, t.icon, L(...t.name), () => openTool(id)]; })];

  if (ui === 'market') return (
    <section className="px-4 pt-4">
      <div className="overflow-hidden rounded-[var(--r)] bg-brand text-white">
        <div className="flex items-end gap-2 pe-2 ps-4 pt-4">
          <div className="min-w-0 flex-1 self-center pb-4"><h1 data-ed="top.title" className="break-words text-[25px] leading-[1.14]">{line}</h1><p className="mt-1.5 text-[14px] text-white/90">{when}</p></div>
          {image(pic * 0.78)}
        </div>
        <button type="button" onClick={() => pick()} disabled={reading} className="flex min-h-[58px] w-full items-center gap-3 bg-sun px-4 text-start text-[17px] font-semibold text-letter">
          <Mark size={23} className={`shrink-0 ${reading ? 'animate-spin' : ''}`} /><span className="min-w-0 flex-1">{words}</span><ChevronRight size={22} className="shrink-0 rtl:rotate-180" />
        </button>
      </div>
    </section>
  );
  if (ui === 'blocks') return (
    <section className="px-4 pt-1">
      <h1 data-ed="top.title" className="break-words text-[26px] leading-[1.14]">{line}</h1><p className="mt-1 text-[15px] text-soft">{when}</p>
      <div className="mt-3.5 grid grid-cols-[1.35fr_1fr] grid-rows-2 gap-3">
        <button type="button" onClick={() => pick()} disabled={reading} className="relative row-span-2 flex min-h-[244px] flex-col justify-end overflow-hidden rounded-[var(--r)] bg-brand p-4 text-start text-[20px] font-semibold leading-tight text-white transition active:scale-[.98]">
          <span className="absolute end-2 top-3 flex">{image(pic * 0.72)}</span><span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-sun text-letter"><Mark size={24} className={reading ? 'animate-spin' : ''} /></span><span className="relative mt-3">{words}</span></button>
        {[quick[0], quick[1]].map(([id, Icon, name, go], i) => <button key={id} type="button" onClick={go} className={`flex flex-col justify-between rounded-[var(--r)] p-4 text-start text-[17px] font-semibold leading-tight text-letter transition active:scale-[.98] ${i ? 'bg-c5' : 'bg-c4'}`}><Icon size={30} strokeWidth={1.9} /><span>{name}</span></button>)}
      </div>
    </section>
  );
  if (ui === 'night') return (
    <section className="relative overflow-hidden px-4 pb-2 pt-1 text-center">
      <span aria-hidden="true" className="absolute left-1/2 top-[-30px] h-[330px] w-[330px] -translate-x-1/2 rounded-full bg-brand opacity-45 blur-[70px]" />
      <div className="relative flex justify-center">{image(pic * 1.05)}</div>
      <h1 data-ed="top.title" className="relative mt-3 break-words text-[33px] leading-[1.12]">{line}</h1><p className="relative mt-2 text-[15px] text-soft">{when}</p>
      <button type="button" onClick={() => pick()} disabled={reading} className="btn relative mt-4 min-h-[62px] w-full bg-sun text-[18px] text-letter shadow-[0_10px_36px_-8px_rgb(var(--sun)/.6)]"><Mark size={23} className={reading ? 'animate-spin' : ''} />{words}</button>
    </section>
  );
  if (ui === 'menu') return (
    <section className="px-4 pt-1">
      <div className="rounded-[var(--r)] border-2 border-dashed border-ink/35 bg-paper px-4 pb-4 pt-5 text-center">
        <div className="mx-auto flex justify-center">{image(pic * 0.6)}</div>
        <h1 data-ed="top.title" className="mt-2 break-words text-[28px] leading-[1.14]">{line}</h1><p className="mt-1.5 text-[15px] text-soft">{when}</p>
        <button type="button" onClick={() => pick()} disabled={reading} className="btn mt-4 min-h-[60px] w-full bg-brand text-[18px] text-white"><Mark size={23} className={reading ? 'animate-spin' : ''} />{words}</button>
      </div>
    </section>
  );
  if (ui === 'poster') return (
    <section className="relative overflow-hidden rounded-b-[40px] bg-sun px-4 pb-5 pt-1 text-letter">
      <h1 data-ed="top.title" className="max-w-[92%] break-words text-[42px] font-bold leading-[1.02] min-[380px]:text-[48px] [[lang=ur]_&]:text-[32px] [[lang=ur]_&]:leading-[1.9] [&:lang(hi)]:leading-[1.25] [&:lang(mr)]:leading-[1.25]">{line}</h1>
      <div className="flex items-end justify-between gap-3"><p className="pb-5 text-[16px] font-medium">{when}</p>{image(pic * 1.02)}</div>
      <button type="button" onClick={() => pick()} disabled={reading} className="btn relative -mt-3 min-h-[64px] w-full bg-letter text-[18px] text-white"><Mark size={23} className={reading ? 'animate-spin' : ''} />{words}</button>
    </section>
  );
  if (ui === 'fast') return <Fast L={L} line={line} when={when} rows={rows} pick={pick} reading={reading} words={words} Mark={Mark} />;
  if (ui === 'simple') return (
    <section className="px-4 pt-2">
      <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><h1 data-ed="top.title" className="break-words text-[28px] leading-[1.12]">{line}</h1><p className="mt-1.5 text-[15px] text-soft">{when}</p></div>{image(pic * 0.56)}</div>
      <button type="button" onClick={() => pick()} disabled={reading} className="mt-4 flex min-h-[148px] w-full flex-col items-center justify-center gap-3 rounded-[var(--r)] bg-brand px-4 text-[19px] font-semibold text-white transition active:scale-[.98]">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sun text-letter"><Mark size={27} className={reading ? 'animate-spin' : ''} /></span><span>{words}</span>
      </button>
      <div data-list="" className="mt-3 grid grid-cols-4 gap-2.5">{quick.map(([id, Icon, name, go]) => (
        <button key={id} type="button" onClick={go} className="flex min-h-[88px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[min(var(--r),20px)] bg-paper px-1 py-2 text-center text-[13px] font-semibold leading-tight shadow-soft"><Icon size={25} className="shrink-0 text-violet" /><span className="max-w-full break-words">{name}</span></button>))}</div>
    </section>
  );
  return (
    <section className="relative overflow-hidden rounded-b-[34px] bg-brand px-4 pb-6 pt-2 text-white">
  <div className="relative" style={top.pic === 'none' ? { minHeight: 96, paddingBottom: 18 } : { minHeight: pic + 18, paddingInlineEnd: pic - 8 }}>
    <h1 data-ed="top.title" className="break-words pt-3 text-[25px] min-[350px]:text-[31px] leading-[1.12] [[lang=ur]_&]:text-[25px]">{say(L, top.title, 'Send it. We print it.', 'आप भेजिए। हम छापेंगे।')}</h1>
    <p className="mt-2 text-[15px] text-white/85">{st.open ? openLine(L, st) : <><b className="block font-semibold text-white">{closedTitle(L, st)}</b><span className="text-sun">{opensLine(L, st, now)}</span></>}</p>
    {top.pic === 'none' ? null : top.pic !== 'kagzu' ? <img src={mediaUrl(top.pic)} alt="" style={{ width: pic - 8, height: pic - 8 }} className="absolute end-0 top-1 rounded-[var(--r)] object-cover" />
      : <span className="absolute -end-1 -top-1" style={{ width: pic }}>{st.open ? <img src="./art/printu-hi.webp" alt="" width="520" height="595" className="printu w-full" /> : <ClosedArt st={st} now={now} className="w-full" />}</span>}
  </div>
  <button type="button" onClick={() => pick()} disabled={reading} className="btn relative min-h-[60px] w-full bg-sun text-[18px] text-letter">
    {reading ? <Loader2 size={23} className="animate-spin" /> : <FileUp size={23} />}
    {reading ? L('Reading your file', 'फ़ाइल पढ़ी जा रही है') : <span data-ed="top.button">{say(L, top.button, 'Choose a file or photo', 'फ़ाइल या फ़ोटो चुनें')}</span>}
  </button>
</section>
  );
}

/* Choose what to print, see the price, choose the file: all in one box. */
function Fast({ L, line, when, rows, pick, reading, words, Mark }) {
  const [at, setAt] = useState(0); const r = rows[Math.min(at, rows.length - 1)];
  if (!r) return null;
  const [bg, art] = lookOf(r.preset.paperSize, r.preset.colorMode);
  return (
    <section className="pt-4">
      <div className="px-4"><h1 data-ed="top.title" className="break-words text-[26px] leading-[1.14]">{line}</h1><p className="mt-1 text-[15px] text-soft">{when}</p></div>
      <div role="radiogroup" aria-label={L('What do you want to print?', 'क्या प्रिंट करना है?')} className="noscroll mt-4 flex gap-2 overflow-x-auto px-4 pb-1">{rows.map((x, i) => <button key={x.key} type="button" role="radio" aria-checked={i === at} onClick={() => setAt(i)} className={`min-h-[46px] shrink-0 rounded-full px-4 text-[15px] font-semibold ${i === at ? 'bg-act text-onact' : 'bg-paper shadow-soft'}`}>{x.name}</button>)}</div>
      <div className="mx-4 mt-3 overflow-hidden rounded-[var(--r)] bg-paper shadow-soft">
        <div className="flex items-center gap-4 p-4"><span className={`flex h-[104px] w-[104px] shrink-0 items-center justify-center rounded-[min(var(--r),20px)] ${bg}`}><img src={`./art/${art}.webp`} alt="" className="w-[78%]" /></span>
          <span className="min-w-0 flex-1"><b className="block text-[18px] font-semibold leading-tight">{r.name}</b><bdi dir="ltr" className="num mt-1 block text-[34px] font-bold leading-tight">₹{formatINR(r.rate)}{r.was != null && <s className="ms-2 text-[17px] font-medium text-soft">₹{formatINR(r.was)}</s>}</bdi><span className="num block text-[14px] text-soft">{r.rate2 != null ? <>{r.unit}, {r.unit2} <bdi dir="ltr">₹{formatINR(r.rate2)}</bdi></> : r.unit}</span></span></div>
        <button type="button" onClick={() => pick(r.preset)} disabled={reading} className="flex min-h-[64px] w-full items-center justify-center gap-3 bg-brand px-4 text-[18px] font-semibold text-white"><Mark size={23} className={reading ? 'animate-spin' : ''} />{words}</button>
      </div>
    </section>
  );
}

const columns = (n) => ({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` });

/* Every print type with its price. */
function Prints({ ui, L, sec, rows, pick, reading }) {
  const grid = sec.layout === 'grid';
  const cols = { s: 4, m: 3, l: 2 }[sec.size];
  const left = rows.length % cols;
  if (grid && ['blocks', 'night', 'menu', 'poster'].includes(ui)) return <PrintCards ui={ui} L={L} sec={sec} rows={rows} pick={pick} reading={reading} />;
  if (grid && ui !== 'bold') return <PriceList ui={ui} L={L} sec={sec} rows={rows} pick={pick} reading={reading} />;
  return (
    <section style={secVars(sec)}>
      <h2 data-ed={`title:${sec.id}`} className="mb-3 px-4 text-[21px]">{say(L, sec.title, 'What do you want to print?', 'क्या प्रिंट करना है?')}</h2>
      <div data-list="" className={grid ? 'grid gap-x-3 gap-y-5 px-4' : 'noscroll flex items-start snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1'} style={grid ? columns(cols) : undefined}>
        {rows.map((r) => {
          const [bg, art] = lookOf(r.preset.paperSize, r.preset.colorMode);
          return (
            <button key={r.key} type="button" onClick={() => pick(r.preset)} disabled={reading} style={grid ? undefined : { width: { s: 88, m: 108, l: 146 }[sec.size] }} className="flex shrink-0 snap-start flex-col items-center text-center transition active:scale-[.97]">
              <span className={`relative flex aspect-square w-full items-center justify-center rounded-[var(--r)] ${bg}`}>
                <img src={`./art/${art}.webp`} alt="" loading="lazy" className={sec.shape === 'circle' ? 'w-[64%]' : 'w-[78%]'} /><PriceTag r={r} />
              </span>
              <span className={`mt-4 font-semibold leading-tight ${sec.size === 's' ? 'text-[12px]' : sec.size === 'l' ? 'text-[16px]' : 'text-[14px]'}`}>{r.name}</span>
              <span className={`num mt-0.5 leading-tight text-soft ${sec.size === 's' ? 'text-[12px]' : 'text-[13px]'}`}>{r.rate2 != null ? <>{r.unit}, {r.unit2} <bdi dir="ltr">₹{formatINR(r.rate2)}</bdi></> : r.unit}</span>
            </button>
          );
        })}
        {grid && left > 0 && (
          <a href={buildWhatsAppUrl(SHOP.phones[0].raw, 'Hello, I need ')} target="_blank" rel="noopener noreferrer" style={{ gridColumn: `span ${cols - left}` }} className={`mb-4 flex min-w-0 flex-col justify-between gap-2 bg-brand p-3 text-white ${sec.shape === 'circle' ? 'rounded-[24px]' : 'rounded-[var(--r)]'}`}>
            <MessageCircle size={26} className="shrink-0 text-sun" />
            <span className={`font-semibold leading-snug ${cols === 4 && cols - left === 1 ? 'text-[12px]' : 'text-[15px]'}`}>{L('Need something else? Ask the shop.', 'कुछ और चाहिए? दुकान से पूछिए।')}</span>
          </a>
        )}
      </div>
    </section>
  );
}

/* Four more ways to show the prices. */
function PrintCards({ ui, L, sec, rows, pick, reading }) {
  const price = (r, big) => <bdi dir="ltr" className={`num font-bold leading-none ${big}`}>₹{formatINR(r.rate)}{r.was != null && <s className="ms-1.5 text-[14px] font-medium opacity-60">₹{formatINR(r.was)}</s>}</bdi>;
  const more = (r) => (r.rate2 != null ? <>{r.unit}, {r.unit2} <bdi dir="ltr">₹{formatINR(r.rate2)}</bdi></> : r.unit);
  const box = { blocks: 'noscroll flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1', night: 'grid grid-cols-2 gap-3 px-4', menu: 'mx-4 rounded-[var(--r)] border-2 border-dashed border-ink/35 bg-paper px-4 py-2', poster: 'grid grid-cols-2 gap-3 px-4' }[ui];
  return (
    <section style={secVars(sec)}>
      <h2 data-ed={`title:${sec.id}`} className={`mb-3 px-4 text-[21px] ${ui === 'menu' ? 'text-center' : ''}`}>{say(L, sec.title, 'What do you want to print?', 'क्या प्रिंट करना है?')}</h2>
      <div data-list="" className={box}>{rows.map((r) => {
        const [bg, art] = lookOf(r.preset.paperSize, r.preset.colorMode); const go = { key: r.key, type: 'button', disabled: reading, onClick: () => pick(r.preset) }; const pic = <img src={`./art/${art}.webp`} alt="" loading="lazy" className={ui === 'night' ? 'w-[58px]' : ui === 'poster' ? 'absolute -bottom-3 -end-3 w-[96px]' : 'mx-auto w-[112px]'} />;
        const { key, ...on } = go;
        if (ui === 'blocks') return <button key={key} {...on} className={`flex w-[158px] shrink-0 snap-start flex-col rounded-[var(--r)] p-3.5 text-start text-letter transition active:scale-[.97] ${bg}`}>{pic}<b className="mt-2 block min-h-[40px] font-semibold leading-tight">{r.name}</b><span className="mt-2 block">{price(r, 'text-[25px]')}</span><span className="num mt-1 block text-[13px]">{more(r)}</span></button>;
        if (ui === 'night') return <button key={key} {...on} className="flex min-h-[148px] flex-col justify-between rounded-[var(--r)] border border-line bg-paper p-3.5 text-start transition active:scale-[.97]"><span className="flex items-start justify-between gap-1"><span className="text-violet">{price(r, 'text-[24px]')}</span>{pic}</span><span><b className="block font-semibold leading-tight">{r.name}</b><span className="num block text-[13px] text-soft">{more(r)}</span></span></button>;
        if (ui === 'poster') return <button key={key} {...on} className={`relative min-h-[168px] overflow-hidden rounded-[var(--r)] p-3.5 text-start text-letter transition active:scale-[.97] ${bg}`}><b className="block text-[17px] font-bold leading-tight">{r.name}</b><span className="mt-2 block">{price(r, 'text-[28px]')}</span><span className="num mt-1 block max-w-[60%] text-[13px] leading-tight">{more(r)}</span>{pic}</button>;
        return <button key={key} {...on} className="flex min-h-[56px] w-full items-baseline gap-2 py-2 text-start"><span className="max-w-[62%] leading-tight"><b className="font-semibold">{r.name}</b><span className="num block text-[13px] text-soft">{more(r)}</span></span><span aria-hidden="true" className="min-w-4 flex-1 border-b-2 border-dotted border-ink/30" />{price(r, 'text-[20px]')}</button>;
      })}</div>
      <a href={buildWhatsAppUrl(SHOP.phones[0].raw, 'Hello, I need ')} target="_blank" rel="noopener noreferrer" className="mx-4 mt-3 flex min-h-[50px] items-center gap-2.5 font-semibold text-violet"><MessageCircle size={21} className="shrink-0" />{L('Need something else? Ask the shop.', 'कुछ और चाहिए? दुकान से पूछिए।')}</a>
    </section>
  );
}

/* The same, one under the other: with a picture and a Print button, or only names and prices. */
function PriceList({ ui, L, sec, rows, pick, reading }) {
  const big = ui === 'market';
  return (
    <section style={secVars(sec)}>
      <h2 data-ed={`title:${sec.id}`} className="mb-3 px-4 text-[21px]">{say(L, sec.title, 'What do you want to print?', 'क्या प्रिंट करना है?')}</h2>
      <div data-list="" className={big ? 'space-y-3 px-4' : 'mx-4 divide-y divide-line overflow-hidden rounded-[var(--r)] bg-paper shadow-soft'}>
        {rows.map((r) => {
          const [bg, art] = lookOf(r.preset.paperSize, r.preset.colorMode);
          const price = <bdi dir="ltr" className="num text-[18px] font-bold">₹{formatINR(r.rate)}{r.was != null && <s className="ms-1.5 text-[14px] font-medium text-soft">₹{formatINR(r.was)}</s>}</bdi>;
          const more = <span className="num block text-[14px] text-soft">{r.rate2 != null ? <>{r.unit}, {r.unit2} <bdi dir="ltr">₹{formatINR(r.rate2)}</bdi></> : r.unit}</span>;
          return big ? (
            <button key={r.key} type="button" onClick={() => pick(r.preset)} disabled={reading} className="flex w-full items-center gap-3 rounded-[var(--r)] bg-paper p-3 text-start shadow-soft transition active:scale-[.985]">
              <span className="min-w-0 flex-1 ps-1"><b className="block text-[17px] font-semibold leading-tight">{r.name}</b><span className="mt-1.5 block">{price}</span>{more}</span>
              <span className="relative mb-3 w-[104px] shrink-0"><span className={`flex aspect-[1.16] w-full items-center justify-center rounded-[min(var(--r),18px)] ${bg}`}><img src={`./art/${art}.webp`} alt="" loading="lazy" className="w-[64%]" /></span>
                <span className="absolute -bottom-3.5 start-1/2 flex min-h-[34px] -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-[12px] border border-line bg-paper px-4 text-[15px] font-bold text-violet shadow-soft rtl:translate-x-1/2">{L('Print', 'प्रिंट', 'پرنٹ')}</span></span>
            </button>
          ) : (
            <button key={r.key} type="button" onClick={() => pick(r.preset)} disabled={reading} className="flex min-h-[66px] w-full items-center gap-3 px-4 py-2.5 text-start active:bg-tint">
              <span className="min-w-0 flex-1"><b className="block font-semibold leading-tight">{r.name}</b>{more}</span>{price}<ChevronRight size={19} className="shrink-0 text-soft rtl:rotate-180" />
            </button>
          );
        })}
      </div>
      <a href={buildWhatsAppUrl(SHOP.phones[0].raw, 'Hello, I need ')} target="_blank" rel="noopener noreferrer" className="mx-4 mt-3 flex min-h-[50px] items-center gap-2.5 font-semibold text-violet"><MessageCircle size={21} className="shrink-0" />{L('Need something else? Ask the shop.', 'कुछ और चाहिए? दुकान से पूछिए।')}</a>
    </section>
  );
}

/* Free tools that work on the phone itself. */
function Tools({ ui, L, sec, open }) {
  const grid = sec.layout === 'grid';
  const round = ui === 'market' || ui === 'night';
  const cols = { s: 4, m: 3, l: 2 }[sec.size];
  return (
    <section style={secVars(sec)}>
      <h2 data-ed={`title:${sec.id}`} className="px-4 text-[21px]">{say(L, sec.title, 'Free tools', 'फ़्री टूल्स', 'مفت ٹولز')}</h2>
      <p className="mt-0.5 px-4 text-[15px] text-soft">{L('They work on your phone. Nothing to pay.', 'आपके फ़ोन में ही चलते हैं। कोई पैसा नहीं।', 'آپ کے فون میں ہی چلتے ہیں۔ کوئی پیسہ نہیں۔')}</p>
      {grid && !['bold', 'poster', 'blocks'].includes(ui) ? (
        <div data-list="" className={round ? 'mt-3 grid grid-cols-3 gap-x-2 gap-y-4 px-3' : 'mt-3 grid grid-cols-3 gap-2.5 px-4'}>
          {TOOLS.map(({ id, icon: Icon, bg, name }) => (round
            ? <button key={id} type="button" onClick={() => open(id)} className="flex min-w-0 flex-col items-center gap-1.5 text-center text-[13px] font-semibold leading-tight transition active:scale-[.97]"><span className={`flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-full text-letter ${bg}`}><Icon size={27} strokeWidth={1.9} /></span><span className="max-w-full break-words">{L(...name)}</span></button>
            : <button key={id} type="button" onClick={() => open(id)} className="flex min-h-[88px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[min(var(--r),20px)] bg-paper px-2 py-2 text-center text-[14px] font-semibold leading-tight shadow-soft"><Icon size={23} className="shrink-0 text-violet" /><span className="min-w-0 break-words">{L(...name)}</span></button>))}
        </div>
      ) : (
      <div data-list="" className={grid ? 'mt-3 grid gap-3 px-4' : 'noscroll mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1'} style={grid ? columns(cols) : undefined}>
        {TOOLS.map(({ id, icon: Icon, bg, name }) => (
          <button key={id} type="button" onClick={() => open(id)} style={{ minHeight: { s: 96, m: 112, l: 126 }[sec.size], width: grid ? undefined : { s: 100, m: 116, l: 150 }[sec.size] }} className={`flex min-w-0 shrink-0 snap-start flex-col justify-between gap-2 rounded-[var(--r)] p-3 text-start text-letter transition active:scale-[.97] ${bg}`}>
            <Icon size={{ s: 24, m: 29, l: 36 }[sec.size]} strokeWidth={1.9} />
            <span className={`break-words font-semibold leading-tight ${{ s: 'text-[12px]', m: 'text-[14px]', l: 'text-[17px]' }[sec.size]}`}>{L(...name)}</span>
          </button>
        ))}
      </div>
      )}
    </section>
  );
}

function Forms({ L, sec, look, onForm }) {
  const forms = shownForms(look);
  const grid = sec.layout === 'grid';
  if (!forms.length) return null;
  return (
    <section style={secVars(sec)}>
      <h2 data-ed={`title:${sec.id}`} className="px-4 text-[21px]">{say(L, sec.title, 'Forms and certificates', 'फ़ॉर्म और सर्टिफ़िकेट')}</h2>
      <p className="mt-0.5 px-4 text-[15px] text-soft">{L('Tap one to see which papers to bring.', 'कौन से काग़ज़ लाने हैं, देखने के लिए दबाएँ।')}</p>
      <div data-list="" className={grid ? 'mt-3 grid gap-3 px-4' : 'noscroll mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1'} style={grid ? columns({ s: 3, m: 2, l: 1 }[sec.size]) : undefined}>
        {forms.map((s, i) => (
          <button key={s.id} type="button" onClick={() => onForm(s)} style={{ minHeight: { s: 96, m: 118, l: grid ? 84 : 146 }[sec.size], width: grid ? undefined : { s: 128, m: 152, l: 196 }[sec.size] }} className={`flex min-w-0 shrink-0 snap-start flex-col justify-between rounded-[var(--r)] p-3.5 text-start text-letter ${['bg-c2', 'bg-c4', 'bg-c5', 'bg-c3'][i % 4]}`}>
            <span data-ed={`form:${s.id}`} dir="auto" className={`max-w-full break-words font-semibold leading-snug ${sec.size === 's' ? 'text-[13px]' : sec.size === 'l' ? 'text-[17px]' : 'text-[15px]'}`}>{formName(L, s)}</span>
            <ChevronRight size={20} className="self-end rtl:rotate-180" />
          </button>
        ))}
      </div>
    </section>
  );
}

const CARD_BG = { c1: 'bg-c1 text-letter', c2: 'bg-c2 text-letter', c3: 'bg-c3 text-letter', c4: 'bg-c4 text-letter', c5: 'bg-c5 text-letter', c6: 'bg-c6 text-letter', brand: 'bg-brand text-white', letter: 'bg-letter text-white' };
/* A card the shop made itself: words, a picture, and what a tap does. */
function OwnCard({ L, sec, pick, reading }) {
  const title = say(L, sec.title, '', '');
  const text = say(L, sec.text, '', '');
  const name = `mx-4 block overflow-hidden rounded-[var(--r)] text-start ${CARD_BG[sec.bg]}`;
  const inside = (
    <>
      {sec.img && <img src={mediaUrl(sec.img)} alt="" loading="lazy" className="w-full object-cover" style={{ height: { s: 110, m: 170, l: 250 }[sec.size] }} />}
      {(title || text || !sec.img) && <span className={`block ${sec.size === 's' ? 'p-4' : 'p-5'}`}>
        {title && <b data-ed={`title:${sec.id}`} className={`block break-words font-semibold leading-tight ${{ s: 'text-[17px]', m: 'text-[21px]', l: 'text-[28px]' }[sec.size]}`} dir="auto">{title}</b>}
        {text && <span data-ed={`text:${sec.id}`} className={`block whitespace-pre-line break-words leading-snug ${title ? 'mt-1.5' : ''} ${sec.size === 'l' ? 'text-[17px]' : 'text-[15px]'}`} dir="auto">{text}</span>}
      </span>}
    </>
  );
  if (!title && !text && !sec.img) return null;
  const href = sec.tap === 'whatsapp' ? buildWhatsAppUrl(SHOP.phones[0].raw, `Hello, ${sec.title.find(Boolean) || ''}`) : sec.tap === 'link' ? sec.link : '';
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" style={secVars(sec)} className={name}>{inside}</a>;
  if (sec.tap === 'file') return <button type="button" onClick={() => pick()} disabled={reading} style={secVars(sec)} className={`${name} w-[calc(100%-2rem)]`}>{inside}</button>;
  return <div data-card="" style={secVars(sec)} className={name}>{inside}</div>;
}

function SearchBox({ L, value, onChange, calm }) {
  const hints = [L('passport photo', 'पासपोर्ट फ़ोटो'), L('ID card', 'आईडी कार्ड'), L('sticker', 'स्टिकर'), L('PAN card', 'पैन कार्ड')];
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % hints.length), 3200); return () => clearInterval(t); }, [hints.length]);
  return (
    <div className="relative">
      <Search size={21} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-violet" />
      <input value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} enterKeyHint="search" maxLength={60} autoComplete="off" dir="auto"
        aria-label={L('Search a print or form', 'प्रिंट या फ़ॉर्म खोजें')} placeholder={L(`Search "${hints[i]}"`, `"${hints[i]}" खोजें`, `${hints[i]} تلاش کریں`)}
        className={`h-[52px] w-full pe-12 ps-12 text-[16px] outline-none focus:ring-[3px] focus:ring-sun ${calm ? 'rounded-2xl border border-line bg-paper text-ink placeholder:text-soft' : 'rounded-[18px] border-0 bg-white text-letter placeholder:text-[#686580]'}`} />
      {value && <button type="button" onClick={() => onChange('')} aria-label={L('Clear', 'हटाएँ')} className={`absolute end-1 top-1 flex h-11 w-11 items-center justify-center ${calm ? 'text-ink' : 'text-letter'}`}><X size={20} /></button>}
    </div>
  );
}

// What people call these things at the counter.
const ALSO = {
  bw: 'xerox photocopy zerox black white print pdf document notes assignment resume form जेरॉक्स फोटोकॉपी', 'color-text': 'colour color print pdf resume chart project रंगीन कलर', 'color-photo': 'photo colour color picture image फोटो',
  A3: 'big poster drawing chart plan', 'Passport-4x6': 'passport size photo 4x6 पासपोर्ट फोटो', 'ID-card': 'aadhaar aadhar adhar voter pan license licence pvc lamination card आधार वोटर कार्ड', 'Sticker-A4': 'label school name sticker स्टिकर', 'Glossy-A4': 'glossy photo paper shiny फोटो', 'Bond-A4': 'bond paper certificate resume agreement', A5: 'small half page',
};
function Results({ L, q, look, rows, pick, scan, openTool, reading, openForm }) {
  const hit = (text) => fuzzy(q, text);
  const prints = rows.map((r) => ({ r, s: Math.max(hit(`${r.name} ${r.hint || ''}`) + 0.2 * (hit(r.name) > 0), hit(`${r.name} ${ALSO[r.preset.paperSize] || ''} ${r.preset.paperSize === 'A4' || r.preset.paperSize === 'A3' ? ALSO[r.preset.colorMode] || '' : ''}`)) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  const forms = shownForms(look).map((s) => { const t = s.title.join(' ').trim(); return { s, k: Math.max(hit(t) + 0.2 * (hit(t) > 0), hit(`${t} ${s.about} ${s.docs.join(' ')}`)) }; }).filter((x) => x.k > 0).sort((a, b) => b.k - a.k);
  const scans = hit('scan scanner camscanner camera pdf maker photo to pdf document स्कैन स्कैनर اسکین') > 0;
  const tools = TOOLS.filter((t) => hit(`${t.name.join(' ')} ${t.words}`) > 0);
  const line = 'flex min-h-[72px] w-full items-center gap-3.5 border-b border-line px-3.5 py-2.5 text-start last:border-0';
  return (
    <div className="min-h-[60dvh] px-4 pt-4" role="region" aria-label={L('Search results', 'खोज के नतीजे')} aria-live="polite">
      {(scans || prints.length + forms.length + tools.length > 0) && (
        <div className="panel overflow-hidden">
          {scans && <button type="button" onClick={scan} className={line}><span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] bg-c6 text-letter"><ScanLine size={26} /></span><span className="min-w-0 flex-1 font-semibold leading-tight">{L('Scan with your phone', 'फ़ोन से स्कैन करें', 'فون سے اسکین کریں')}</span><ChevronRight size={20} className="shrink-0 rtl:rotate-180" /></button>}
          {tools.map(({ id, icon: Icon, bg, name }) => <button key={id} type="button" onClick={() => openTool(id)} className={line}><span className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] text-letter ${bg}`}><Icon size={26} /></span><span className="min-w-0 flex-1 font-semibold leading-tight">{L(...name)}<span className="block text-[14px] font-normal text-soft">{L('Free tool', 'फ़्री टूल', 'مفت ٹول')}</span></span><ChevronRight size={20} className="shrink-0 rtl:rotate-180" /></button>)}
          {prints.map(({ r }) => { const [bg, art] = lookOf(r.preset.paperSize, r.preset.colorMode); return (
            <button key={r.key} type="button" onClick={() => pick(r.preset)} disabled={reading} className={line}>
              <span className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] ${bg}`}><img src={`./art/${art}.webp`} alt="" className="w-[84%]" /></span>
              <span className="min-w-0 flex-1 font-semibold leading-tight">{r.name}{r.hint && <span className="block text-[14px] font-normal text-soft">{r.hint}</span>}</span>
              <span className="num shrink-0 text-end leading-tight"><b className="text-[17px] font-semibold">₹{formatINR(r.rate)}</b><span className="block text-[13px] text-soft">{r.unit}</span></span>
            </button>); })}
          {forms.map(({ s }) => (
            <button key={s.id} type="button" onClick={() => openForm(s)} className={line}>
              <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] bg-tint text-violet"><FileUp size={22} /></span>
              <span dir="auto" className="min-w-0 flex-1 break-words text-start font-semibold leading-tight">{formName(L, s)}</span><ChevronRight size={20} className="shrink-0 rtl:rotate-180" />
            </button>
          ))}
        </div>
      )}
      <div className="py-6 text-center">
        {!scans && !prints.length && !forms.length && !tools.length && <p className="mb-1 text-[18px] font-semibold">{L('Not in the list', 'लिस्ट में नहीं है')}</p>}
        <p className="text-[15px] text-soft">{L('Need something else? Ask the shop.', 'कुछ और चाहिए? दुकान से पूछिए।')}</p>
        <a className="btn-line mt-3" href={buildWhatsAppUrl(SHOP.phones[0].raw, `Hello, do you have this: ${q.trim()}`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />{L('Ask on WhatsApp', 'WhatsApp पर पूछें')}</a>
      </div>
    </div>
  );
}

/* Offers side by side; swipe, or tap a dot. */
function Banners({ auto, L, sec, offers, settings, pick, reading }) {
  const rail = useRef(null);
  const [at, setAt] = useState(0);
  const d = settings.delivery;
  const was = settings.paperSizes.find((s) => s.id === 'A4')?.bwWas;
  const card = `relative w-full shrink-0 snap-center overflow-hidden rounded-[calc(var(--r)+4px)] p-5 text-start ${{ s: 'h-[176px]', m: 'h-[196px]', l: 'h-[236px]' }[sec.size]}`;
  const list = [];
  if (settings.sale) list.push(
    <button key="sale" type="button" onClick={() => pick({ paperSize: 'A4', colorMode: 'bw' })} disabled={reading} className={`${card} bg-letter text-white`}>
      <img src="./art/printu-jump.webp" alt="" className="absolute -bottom-2 end-1 w-[142px]" />
      <span className="relative block max-w-[58%]"><span className="line-clamp-2 block text-[18px] font-semibold leading-snug" dir="auto">{same(L, settings.sale.title)}</span>
        <span className="num mt-1.5 flex items-end gap-2"><b className="text-[56px] font-bold leading-none text-sun">₹{formatINR(settings.sale.bwRate)}</b>{was > settings.sale.bwRate && <s className="text-[22px] text-white/70">₹{formatINR(was)}</s>}</span>
        <span className="mt-1.5 block text-[14px] leading-snug text-white/85">{L('per A4 black & white page', 'हर A4 ब्लैक एंड व्हाइट पेज')}</span></span>
    </button>);
  if (d.on) list.push(
    <div key="home" data-card="" className={`${card} bg-c5 text-letter`}>
      <img src="./art/printu-run.webp" alt="" className="absolute -bottom-2 end-1 w-[142px]" />
      <div className="relative max-w-[56%]"><p className="text-[22px] font-semibold leading-tight">{L('Home delivery', 'होम डिलीवरी')}</p>
        <p className="num mt-2 text-[15px] leading-snug">{L(`Home delivery in Amravati from ₹${formatINR(d.stepRate)}.`, `अमरावती में होम डिलीवरी ₹${formatINR(d.stepRate)} से।`, `امراوتی میں ہوم ڈیلیوری ₹${formatINR(d.stepRate)} سے۔`)}</p>
        {d.freeAbove > 0 && <p className="num mt-2 inline-block rounded-[10px] bg-letter px-2.5 py-1 text-[14px] font-semibold text-white">{L(`Free from ₹${formatINR(d.freeAbove)}`, `₹${formatINR(d.freeAbove)} पर फ़्री`, `₹${formatINR(d.freeAbove)} پر مفت`)}</p>}</div>
    </div>);
  if (!settings.sale) list.push(
    <div key="bulk" data-card="" className={`${card} bg-c4 text-letter`}>
      <img src="./art/bw.webp" alt="" className="absolute -bottom-3 end-0 w-[140px]" />
      <div className="relative max-w-[58%]"><p className="num text-[18px] font-semibold leading-snug">{L(`${settings.bulkThreshold}+ pages of A4 black & white`, `A4 ब्लैक एंड व्हाइट ${settings.bulkThreshold}+ पेज`, `A4 بلیک اینڈ وائٹ کے ${settings.bulkThreshold} سے زیادہ صفحے`)}</p>
        <p className="num mt-3"><b className="text-[44px] font-bold leading-none">₹{formatINR(settings.bulkRate)}</b> <span className="text-[14px]">{L('per page', 'प्रति पेज')}</span></p></div>
    </div>);
  offers.filter((o) => o.id !== settings.sale?.id && new Date(o.endsAt) > Date.now()).slice(0, 3).forEach((o) => list.push(
    <div key={o.id} data-card="" className={`${card} bg-c3 text-letter`}>
      <img src="./art/party.webp" alt="" className="absolute -bottom-3 -end-3 w-[136px]" />
      <div className="relative max-w-[60%]"><p className="line-clamp-3 text-[20px] font-semibold leading-snug" dir="auto">{same(L, o.title)}</p>{o.body && <p className="mt-1.5 line-clamp-3 text-[14px] leading-snug" dir="auto">{same(L, o.body)}</p>}</div>
    </div>));
  const keys = list.map((c) => c.key).join();
  useEffect(() => { if (rail.current) rail.current.scrollLeft = 0; setAt(0); }, [keys]); // an offer that arrives late still comes first
  const held = useRef(false); // once a finger has moved them, they stay with the person
  useEffect(() => {
    if (!auto || list.length < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => {
      const r = rail.current;
      const box = r?.getBoundingClientRect();
      if (!r || held.current || document.hidden || box.bottom < 80 || box.top > window.innerHeight - 120) return;
      const wide = r.children[1].getBoundingClientRect().left - r.children[0].getBoundingClientRect().left; // negative in Urdu
      const n = Math.round(Math.abs(r.scrollLeft) / Math.abs(wide));
      r.scrollTo({ left: n >= list.length - 1 ? 0 : (n + 1) * wide, behavior: 'smooth' });
    }, 4500);
    return () => clearInterval(t);
  }, [auto, list.length]);
  if (!list.length) return null;
  const go = (i) => rail.current?.children[i]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  return (
    <section style={secVars(sec)} aria-label={L('Offers', 'ऑफ़र')}>
      {sec.title.some(Boolean) && <h2 data-ed={`title:${sec.id}`} className="mb-3 px-4 text-[21px]">{say(L, sec.title, '', '')}</h2>}
      <div ref={rail} data-list="" onPointerDown={() => { held.current = true; }} className="noscroll flex snap-x snap-mandatory gap-3 overflow-x-auto px-4" onScroll={(e) => { const b = e.currentTarget; const w = b.children[0].offsetWidth + 12; setAt(Math.min(list.length - 1, Math.round(Math.abs(b.scrollLeft) / w))); }}>{list}</div>
      {list.length > 1 && <div className="mt-1 flex justify-center">{list.map((c, i) => <button key={c.key} type="button" aria-label={`${i + 1} / ${list.length}`} aria-current={at === i} onClick={() => { held.current = true; go(i); }} className="flex h-8 items-center px-1"><span className={`h-[7px] rounded-full transition-all ${at === i ? 'w-7 bg-violet' : 'w-[7px] bg-soft/35'}`} /></button>)}</div>}
    </section>
  );
}
