import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, ImagePlus, Loader2, Minus, Play, Plus, RotateCcw, Trash2, Undo2, Video, X } from 'lucide-react';
import { VIDEOS } from '../data/videos';
import { useBack } from '../lib/back';
import { ANIMS, CARD_COLOURS, DEFAULT_LOOK, NOTHING, PALETTES, SECTIONS, UIS, cleanLook, formsOf, goodLink, lookVars, mediaUrl, range, readable, videosOf, withScale } from '../lib/look';
import { addMedia, dropMedia, saveLook } from '../lib/supabase';
import { filmFrom, pictureFrom } from '../lib/media';
import { withOwn, wordsIn } from '../lib/prefs';
import { withSale } from '../lib/shop';
import { shopState } from '../lib/hours';
import { Labelled, Modal, Segmented } from '../ui';
import Home, { HomeBar } from './Home';

const SIZES = [{ id: 's', label: 'Small' }, { id: 'm', label: 'Normal' }, { id: 'l', label: 'Big' }];
const SHAPE = [{ id: 'round', label: 'Round' }, { id: 'soft', label: 'Soft' }, { id: 'square', label: 'Square' }];
const TILE = { c1: 'bg-c1', c2: 'bg-c2', c3: 'bg-c3', c4: 'bg-c4', c5: 'bg-c5', c6: 'bg-c6', brand: 'bg-brand', letter: 'bg-letter' };
const COLOUR_NAME = { c1: 'Orange', c2: 'Blue', c3: 'Pink', c4: 'Yellow', c5: 'Green', c6: 'Violet', brand: 'Main colour', letter: 'Black' };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Every file the shop uploaded that this design uses.
const filesOf = (look) => [look.top.pic, ...look.sections.map((s) => s.img), ...(look.videos || []).flatMap((v) => [v.src, v.poster])].filter((p) => p && p.includes('/'));

const small = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-25';
const swap = (list, i, by) => { const l = [...list]; [l[i], l[i + by]] = [l[i + by], l[i]]; return l; };

/* One name for everybody, or a separate one for Hindi and Urdu. */
function Words({ label, value, onChange, usual, max = 60, long }) {
  const [more, setMore] = useState(Boolean(value[1] || value[2] || value[3]));
  const put = (i, v) => onChange(value.map((x, n) => (n === i ? v : x)));
  const Box = long ? 'textarea' : 'input';
  return (
    <div className="space-y-2">
      <Labelled label={label}><Box className="field font-semibold" rows={long ? 3 : undefined} maxLength={max} value={value[0]} placeholder={usual} onChange={(e) => put(0, e.target.value)} dir="auto" /></Labelled>
      {more ? ['Hindi', 'Urdu', 'Marathi'].map((n, i) => <Labelled key={n} label={`${label}, in ${n}`} hint="empty: same as above"><Box className="field" rows={long ? 3 : undefined} maxLength={max} value={value[i + 1]} onChange={(e) => put(i + 1, e.target.value)} dir="auto" /></Labelled>)
        : <button type="button" className="min-h-[40px] text-[15px] font-semibold underline underline-offset-4" onClick={() => setMore(true)}>Write it in Hindi, Urdu and Marathi too</button>}
    </div>
  );
}

/* Smaller or bigger, by a little or a lot. */
function Size({ id, s, put, bare }) {
  const [a, b] = range(id);
  const go = (n) => put(withScale(id, n));
  const bar = (
    <div className="flex items-center gap-2">
      <button type="button" className={`${small} bg-tint`} disabled={s.scale <= a} aria-label="Smaller" onClick={() => go(s.scale - 5)}><Minus size={21} /></button>
      <input type="range" min={a} max={b} step={1} value={s.scale} aria-label="Size" aria-valuetext={`${s.scale}%`} onChange={(e) => go(Number(e.target.value))} className="h-11 min-w-0 flex-1 accent-[rgb(var(--act))]" />
      <button type="button" className={`${small} bg-tint`} disabled={s.scale >= b} aria-label="Bigger" onClick={() => go(s.scale + 5)}><Plus size={21} /></button>
      <button type="button" className="num min-h-[44px] w-[52px] text-[15px] font-semibold" aria-label={`${s.scale}%, put back 100%`} onClick={() => go(100)}>{s.scale}%</button>
    </div>
  );
  return bare ? bar : <Labelled label="Size" group>{bar}</Labelled>;
}
const Anim = ({ value, onChange, className = '' }) => <select className={`field ${className}`} aria-label="Animation" value={value} onChange={(e) => onChange(e.target.value)}>{Object.entries(ANIMS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;

export default function AppDesign({ settings, offers, onSaved, onClose }) {
  const [look, setLook] = useState(settings.look);
  const [saved, setSaved] = useState(settings.look);
  const [view, setView] = useState('edit'); // on a phone: edit | see
  const [open, setOpen] = useState('');
  const [form, setForm] = useState(''); // the form that is open for changing
  const [state, setState] = useState(''); // '' | saving | words
  const [busy, setBusy] = useState(''); // what is being uploaded
  const [leave, setLeave] = useState(false);
  const [reset, setReset] = useState(false);
  const fresh = useRef([]); // uploaded in this visit
  const file = useRef(null);
  const target = useRef(null);
  const dirty = !same(cleanLook(look), cleanLook(saved));

  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);

  const set = (change) => { setLook((l) => ({ ...l, ...change })); setState(''); };
  const top = (change) => set({ top: { ...look.top, ...change } });
  const sec = (id, change) => set({ sections: look.sections.map((s) => (s.id === id ? { ...s, ...change } : s)) });
  const films = look.videos || VIDEOS.map((v) => ({ id: v.id, name: v.name }));
  const away = VIDEOS.filter((v) => !films.some((x) => x.id === v.id));
  const forms = formsOf(look);
  const putForms = (f) => set({ forms: f });
  const frm = (id, change) => putForms(forms.map((f) => (f.id === id ? { ...f, ...change } : f)));
  const goneForms = formsOf({ words: look.words }).filter((f) => !forms.some((x) => x.id === f.id));
  const toForm = (id) => { setView('edit'); setForm(id); setTimeout(() => document.getElementById(`form-${id}`)?.scrollIntoView({ block: 'start' }), 60); };
  const shown = useMemo(() => videosOf(look), [look]);

  const ask = (to, video) => { target.current = to; file.current.accept = video ? 'video/mp4,.mp4' : 'image/*'; file.current.click(); };
  const upload = async (f) => {
    const to = target.current;
    if (!f || !to) return;
    setState('');
    setBusy(to === 'video' ? 'video' : 'picture');
    try {
      if (to === 'video') {
        const { poster, secs } = await filmFrom(f);
        const src = await addMedia('videos', new File([f], 'film.mp4', { type: 'video/mp4' }), 'mp4');
        fresh.current.push(src);
        const pic = await addMedia('videos', poster, poster.type === 'image/webp' ? 'webp' : 'jpg');
        fresh.current.push(pic);
        const v = { id: `own-${src.split('/')[1].split('.')[0]}`, name: [f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40), '', ''], src, poster: pic, bytes: f.size, secs };
        setLook((l) => ({ ...l, videos: [v, ...(l.videos || VIDEOS.map((x) => ({ id: x.id, name: x.name })))] }));
      } else {
        const pic = await pictureFrom(f);
        const path = await addMedia('pictures', pic, pic.type === 'image/webp' ? 'webp' : 'jpg');
        fresh.current.push(path);
        if (to === 'top') setLook((l) => ({ ...l, top: { ...l.top, pic: path } }));
        else setLook((l) => ({ ...l, sections: l.sections.map((s) => (s.id === to ? { ...s, img: path } : s)) }));
      }
    } catch (e) { setState(`Not added: ${e.message}`); }
    setBusy('');
  };

  const save = async () => {
    const bad = look.sections.find((s) => s.tap === 'link' && !goodLink(s.link));
    if (bad) { setOpen(bad.id); setView('edit'); setState('Not saved: the link of your card should start with https:// or tel:'); return; }
    const noName = forms.find((f) => !f.title.some((t) => t.trim()));
    if (noName) { toForm(noName.id); setState('Not saved: write the name of your form'); return; }
    setState('saving');
    try {
      const next = cleanLook(look);
      const row = await saveLook(next);
      const keep = filesOf(row.look);
      dropMedia([...new Set([...filesOf(saved), ...fresh.current])].filter((p) => !keep.includes(p))).catch(() => {});
      fresh.current = [];
      setLook(row.look); setSaved(row.look); onSaved(row);
      setState('Saved. Customers see it now.');
    } catch (e) { setState(`Not saved: ${e.message}`); }
  };
  const close = () => {
    if (dirty && !leave) { setLeave(true); return; }
    const keep = filesOf(saved);
    dropMedia(fresh.current.filter((p) => !keep.includes(p))).catch(() => {});
    onClose();
  };

  useBack(() => (view === 'see' ? setView('edit') : close()));

  const card = 'panel p-4';
  const head = 'mb-3 text-xl';
  const move = (list, i, put, name) => (
    <>
      <button type="button" className={small} disabled={i === 0} onClick={() => put(swap(list, i, -1))} aria-label={`${name}: move up`}><ArrowUp size={20} /></button>
      <button type="button" className={small} disabled={i === list.length - 1} onClick={() => put(swap(list, i, 1))} aria-label={`${name}: move down`}><ArrowDown size={20} /></button>
    </>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="App design" className="fixed inset-0 z-[45] flex flex-col bg-page text-ink">
      <input ref={file} type="file" hidden onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} />
      <header className="safe-t border-b border-line bg-paper">
        <div className="flex items-center gap-3 px-4 py-2">
          <h1 className="flex-1 text-[21px]">App design</h1>
          <div className="w-[164px] lg:hidden"><Segmented label="Screen" value={view} onChange={setView} options={[{ id: 'edit', label: 'Change' }, { id: 'see', label: 'See it' }]} /></div>
          <button type="button" onClick={close} aria-label="Close" className={small}><X size={23} /></button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className={`min-w-0 flex-1 overflow-y-auto ${view === 'edit' ? '' : 'hidden'} lg:block`}>
          <div className="mx-auto max-w-2xl space-y-4 px-4 py-4">

            <section className={card}>
              <h2 className="text-xl">Choose the look</h2>
              <p className="mb-3 mt-1 text-[14px] text-soft">Your names, colours, pictures and videos stay the same in all of them.</p>
              <div role="radiogroup" aria-label="Look of the app" className="grid grid-cols-3 gap-2.5 sm:grid-cols-4" style={lookVars(look)}>
                {Object.entries(UIS).map(([id, name]) => {
                  const on = (look.ui || 'bold') === id;
                  return <button key={id} type="button" role="radio" aria-checked={on} onClick={() => set({ ui: id })} className={`rounded-[22px] p-2 text-center text-[15px] font-semibold leading-tight ${on ? 'bg-tint ring-[3px] ring-act' : 'ring-1 ring-line'}`}><LookPicture id={id} /><span className="mt-2 flex min-h-[36px] items-center justify-center">{name}</span></button>;
                })}
              </div>
              <button type="button" className="btn-line mt-3 w-full lg:hidden" onClick={() => setView('see')}><Eye size={19} />See it on the phone</button>
            </section>

            <section className={card}>
              <h2 className={head}>Videos</h2>
              <button type="button" className="btn-main w-full" disabled={Boolean(busy)} onClick={() => ask('video', true)}>{busy === 'video' ? <><Loader2 size={19} className="animate-spin" />Uploading the video</> : <><Video size={19} />Add a video</>}</button>
              <p className="mt-2 text-[14px] text-soft">MP4, up to 40 MB. Short ones open faster and use less data.</p>
              <ul className="mt-2 divide-y divide-line">
                {films.map((v, i) => {
                  const s = shown.find((x) => x.id === v.id);
                  return (
                    <li key={v.id} className="flex items-center gap-2 py-2.5">
                      <img src={v.src ? mediaUrl(v.poster) : `./videos/${v.id}.webp`} alt="" className="h-[72px] w-[44px] shrink-0 rounded-xl bg-tint object-cover" />
                      <div className="min-w-0 flex-1"><input className="field min-h-[44px] px-3 text-[15px] font-semibold" aria-label="Video name" maxLength={60} value={v.name[0]} dir="auto" onChange={(e) => set({ videos: films.map((x) => (x.id === v.id ? { ...x, name: [e.target.value, '', ''] } : x)) })} />
                        {!s && <p className="mt-1 text-[13px] text-soft">Not shown now: its offer is over</p>}
                        <div className="flex items-center">{move(films, i, (videos) => set({ videos }), v.name[0])}
                          <button type="button" className={`${small} text-bad`} aria-label={`Remove ${v.name[0]}`} onClick={() => set({ videos: films.filter((x) => x.id !== v.id) })}><Trash2 size={19} /></button></div></div>
                    </li>
                  );
                })}
                {!films.length && <li className="py-3 text-soft">No videos. The section is hidden from customers.</li>}
              </ul>
              {away.length > 0 && (
                <div className="mt-3 border-t border-line pt-3"><p className="mb-2 text-[15px] font-semibold">Removed videos</p>
                  <div className="flex flex-wrap gap-2">{away.map((v) => <button key={v.id} type="button" className="btn-line min-h-[44px] px-4 text-[15px]" onClick={() => set({ videos: [...films, { id: v.id, name: v.name }] })}><Undo2 size={17} />{v.name[0]}</button>)}</div></div>
              )}
            </section>

            <section className={card}>
              <h2 className={head}>Forms and certificates</h2>
              <button type="button" className="btn-main w-full" disabled={forms.length >= 60} onClick={() => { const id = `own-${Date.now().toString(36)}`; putForms([{ id, on: true, title: ['', '', ''], about: '', docs: [''] }, ...forms]); setForm(id); }}><Plus size={19} />Add a form</button>
              <p className="mt-2 text-[14px] text-soft">Tap a form to change its name and the papers to bring.</p>
              <ul className="mt-3 space-y-2">
                {forms.map((f, i) => {
                  const name = f.title.find((t) => t.trim()) || 'New form';
                  const docs = (d) => frm(f.id, { docs: d });
                  return (
                    <li key={f.id} id={`form-${f.id}`} className="rounded-[20px] border border-line">
                      <div className={`flex items-center ps-4 pe-1 ${f.on ? '' : 'opacity-55'}`}>
                        <button type="button" onClick={() => setForm(form === f.id ? '' : f.id)} aria-expanded={form === f.id} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-1.5 py-2 text-start font-semibold"><span className="min-w-0 break-words leading-snug" dir="auto">{name}</span><ChevronDown size={18} className={`shrink-0 transition ${form === f.id ? 'rotate-180' : ''}`} /></button>
                        {move(forms, i, putForms, name)}
                        <button type="button" className={small} onClick={() => frm(f.id, { on: !f.on })} aria-label={f.on ? `Hide ${name}` : `Show ${name}`}>{f.on ? <Eye size={20} /> : <EyeOff size={20} />}</button>
                      </div>
                      {form === f.id && (
                        <div className="space-y-4 border-t border-line p-4">
                          <Words label="Name of the form" value={f.title} usual="Driving licence" onChange={(title) => frm(f.id, { title })} />
                          <Labelled label="About it" hint="can be empty"><textarea className="field" rows={3} maxLength={400} dir="auto" value={f.about} placeholder="What you do for the customer, fees, how many days" onChange={(e) => frm(f.id, { about: e.target.value })} /></Labelled>
                          <Labelled label="Papers to bring" group>
                            <ul className="space-y-2">{f.docs.map((d, n) => (
                              <li key={n} className="flex items-center gap-1"><input className="field min-w-0 flex-1" aria-label={`Paper ${n + 1}`} maxLength={150} dir="auto" value={d} placeholder="Aadhaar Card" enterKeyHint="next" onChange={(e) => docs(f.docs.map((x, k) => (k === n ? e.target.value : x)))} />
                                <button type="button" className={`${small} text-bad`} aria-label={`Remove paper ${n + 1}`} onClick={() => docs(f.docs.filter((_, k) => k !== n))}><Trash2 size={19} /></button></li>))}</ul>
                            <button type="button" className="btn-line mt-2 w-full" disabled={f.docs.length >= 25} onClick={(e) => { const box = e.currentTarget.parentElement; docs([...f.docs, '']); setTimeout(() => [...box.querySelectorAll('input')].pop()?.focus(), 30); }}><Plus size={18} />Add a paper</button>
                          </Labelled>
                          <button type="button" className="btn w-full text-bad" onClick={() => putForms(forms.filter((x) => x.id !== f.id))}><Trash2 size={18} />Remove this form</button>
                        </div>
                      )}
                    </li>
                  );
                })}
                {!forms.length && <li className="py-2 text-soft">No forms. The section is hidden from customers.</li>}
              </ul>
              {goneForms.length > 0 && (
                <div className="mt-3 border-t border-line pt-3"><p className="mb-2 text-[15px] font-semibold">Removed forms</p>
                  <div className="flex flex-wrap gap-2">{goneForms.map((f) => <button key={f.id} type="button" className="btn-line min-h-[44px] px-4 text-[15px]" onClick={() => putForms([...forms, f])}><Undo2 size={17} />{f.title[0]}</button>)}</div></div>
              )}
            </section>

            <section className={card}>
              <h2 className={head}>Sections</h2>
              <ul className="space-y-2">
                {look.sections.map((s, i) => {
                  const own = !SECTIONS[s.id];
                  const name = s.title[0] || SECTIONS[s.id] || 'My card';
                  return (
                    <li key={s.id} className="rounded-[20px] border border-line">
                      <div className={`flex items-center ps-4 pe-1 ${s.on ? '' : 'opacity-55'}`}>
                        <button type="button" onClick={() => setOpen(open === s.id ? '' : s.id)} aria-expanded={open === s.id} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-1.5 text-start font-semibold"><span className="truncate" dir="auto">{name}</span><ChevronDown size={18} className={`shrink-0 transition ${open === s.id ? 'rotate-180' : ''}`} /></button>
                        {move(look.sections, i, (sections) => set({ sections }), name)}
                        <button type="button" className={small} onClick={() => sec(s.id, { on: !s.on })} aria-label={s.on ? `Hide ${name}` : `Show ${name}`}>{s.on ? <Eye size={20} /> : <EyeOff size={20} />}</button>
                      </div>
                      {open === s.id && (
                        <div className="space-y-4 border-t border-line p-4">
                          <Words label={own ? 'Heading' : s.id === 'note' ? 'Words' : 'Name'} value={s.title} usual={SECTIONS[s.id] || 'Write here, like: New year offer'} long={s.id === 'note'} max={s.id === 'note' ? 200 : 60} onChange={(title) => sec(s.id, { title })} />
                          {own && <Words label="Text" long max={200} value={s.text} usual="" onChange={(t) => sec(s.id, { text: t })} />}
                          {own && (
                            <div className="flex items-center gap-3">
                              {s.img && <img src={mediaUrl(s.img)} alt="" className="h-16 w-16 rounded-2xl object-cover" />}
                              <button type="button" className="btn-line flex-1" disabled={Boolean(busy)} onClick={() => ask(s.id)}>{busy === 'picture' ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}{s.img ? 'Change picture' : 'Add a picture'}</button>
                              {s.img && <button type="button" className={`${small} text-bad`} aria-label="Remove picture" onClick={() => sec(s.id, { img: '' })}><Trash2 size={19} /></button>}
                            </div>
                          )}
                          {own && <Labelled label="Colour" group><div className="flex flex-wrap gap-2">{CARD_COLOURS.map((c) => <button key={c} type="button" aria-label={COLOUR_NAME[c]} aria-pressed={s.bg === c} onClick={() => sec(s.id, { bg: c })} style={lookVars(look)} className={`h-11 w-11 rounded-full ${TILE[c]} ${s.bg === c ? 'ring-[3px] ring-ink ring-offset-2 ring-offset-paper' : ''}`} />)}</div></Labelled>}
                          {own && <Labelled label="When someone taps it" group><Segmented label="When someone taps it" value={s.tap} onChange={(tap) => sec(s.id, { tap })} options={[{ id: 'none', label: 'Nothing' }, { id: 'file', label: 'Choose file' }, { id: 'whatsapp', label: 'WhatsApp' }, { id: 'link', label: 'Link' }]} /></Labelled>}
                          {own && s.tap === 'link' && <Labelled label="Link"><input className="field" inputMode="url" autoCapitalize="none" value={s.link} placeholder="https://" onChange={(e) => sec(s.id, { link: e.target.value.slice(0, 300) })} /></Labelled>}
                          <Size id={s.id} s={s} put={(v) => sec(s.id, v)} />
                          <Labelled label="Animation"><Anim value={s.anim} onChange={(anim) => sec(s.id, { anim })} /></Labelled>
                          <Labelled label="Shape" group><Segmented label="Shape" value={s.shape} onChange={(shape) => sec(s.id, { shape })} options={[{ id: '', label: 'Usual' }, ...SHAPE, ...(s.id === 'print' ? [{ id: 'circle', label: 'Circle' }] : [])]} /></Labelled>
                          {['print', 'tools', 'videos', 'forms'].includes(s.id) && <Labelled label="Arrange" group><Segmented label="Arrange" value={s.layout} onChange={(layout) => sec(s.id, { layout })} options={[{ id: 'row', label: 'One line, swipe' }, { id: 'grid', label: 'All together' }]} /></Labelled>}
                          {own && <button type="button" className="btn w-full text-bad" onClick={() => set({ sections: look.sections.filter((x) => x.id !== s.id) })}><Trash2 size={18} />Delete this card</button>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <button type="button" className="btn-line mt-3 w-full" disabled={look.sections.length >= 25} onClick={() => { const id = `card-${Date.now().toString(36)}`; set({ sections: [{ id, on: true, title: ['', '', ''], text: ['', '', ''], size: 'm', scale: 100, anim: 'zoom', shape: '', layout: 'row', bg: 'c4', img: '', tap: 'none', link: '' }, ...look.sections] }); setOpen(id); }}><Plus size={18} />Add your own card</button>
            </section>

            <section className={`${card} space-y-4`}>
              <h2 className="text-xl">Top of the app</h2>
              <Words label="Heading" value={look.top.title} usual="Send it. We print it." onChange={(title) => top({ title })} />
              <Words label="Button" value={look.top.button} usual="Choose a file or photo" max={40} onChange={(button) => top({ button })} />
              <Labelled label="Picture" group><Segmented label="Picture" value={['kagzu', 'none'].includes(look.top.pic) ? look.top.pic : 'own'} onChange={(v) => (v === 'own' ? ask('top') : top({ pic: v }))} options={[{ id: 'kagzu', label: 'Kagzu' }, { id: 'own', label: busy === 'picture' ? 'Uploading' : 'My picture' }, { id: 'none', label: 'No picture' }]} /></Labelled>
              {look.top.pic !== 'none' && <Labelled label="Picture size" group><Segmented label="Picture size" value={look.top.size} onChange={(size) => top({ size })} options={SIZES} /></Labelled>}
              <Size id="top" s={look.top} put={top} />
              <Labelled label="Animation"><Anim value={look.top.anim} onChange={(anim) => top({ anim })} /></Labelled>
            </section>

            <section className={`${card} space-y-4`}>
              <h2 className="text-xl">Animation</h2>
              <Labelled label="Animation in the app" group><Segmented label="Animation in the app" value={look.motion.on} onChange={(on) => set({ motion: { ...look.motion, on } })} options={[{ id: true, label: 'On' }, { id: false, label: 'Off' }]} /></Labelled>
              {look.motion.on && <>
                <Labelled label="Speed" group><Segmented label="Speed" value={look.motion.speed} onChange={(speed) => set({ motion: { ...look.motion, speed } })} options={[{ id: 'slow', label: 'Slow' }, { id: 'normal', label: 'Normal' }, { id: 'fast', label: 'Fast' }]} /></Labelled>
                <Labelled label="Offers slide by themselves" group><Segmented label="Offers slide by themselves" value={look.motion.auto} onChange={(auto) => set({ motion: { ...look.motion, auto } })} options={[{ id: true, label: 'Yes' }, { id: false, label: 'No' }]} /></Labelled>
                <Labelled label="Print, Orders and Shop slide" group><Segmented label="Print, Orders and Shop slide" value={look.motion.pages} onChange={(pages) => set({ motion: { ...look.motion, pages } })} options={[{ id: true, label: 'Yes' }, { id: false, label: 'No' }]} /></Labelled>
                <p className="text-[14px] text-soft">Each section has its own animation: open it under Sections. Phones that are set to show no motion stay still.</p>
              </>}
            </section>

            <section className={`${card} space-y-4`}>
              <h2 className="text-xl">Colours and corners</h2>
              <div className="grid grid-cols-4 gap-2">
                {PALETTES.map(([name, a, b]) => {
                  const on = look.colour === readable(a, true) && look.accent === readable(b, false);
                  return <button key={name} type="button" aria-pressed={on} onClick={() => set({ colour: readable(a, true), accent: readable(b, false) })} className={`rounded-[18px] p-1.5 text-[14px] font-medium ${on ? 'bg-tint ring-2 ring-act' : ''}`}><span className="mb-1 flex h-11 overflow-hidden rounded-[13px]"><span className="flex-[2]" style={{ background: a }} /><span className="flex-1" style={{ background: b }} /></span>{name}</button>;
                })}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Labelled label="Main colour"><input type="color" className="h-12 w-full cursor-pointer rounded-2xl border border-line bg-paper p-1" value={look.colour} onChange={(e) => set({ colour: readable(e.target.value, true) })} /></Labelled>
                <Labelled label="Button colour"><input type="color" className="h-12 w-full cursor-pointer rounded-2xl border border-line bg-paper p-1" value={look.accent} onChange={(e) => set({ accent: readable(e.target.value, false) })} /></Labelled>
              </div>
              <p className="text-[14px] text-soft">A colour that makes words hard to read is made a little darker or lighter.</p>
              <Labelled label="Corners" group><Segmented label="Corners" value={look.shape} onChange={(shape) => set({ shape })} options={SHAPE} /></Labelled>
            </section>

            <section className={`${card} space-y-4`}>
              <h2 className="text-xl">Buttons at the bottom</h2>
              {[['print', 'Print'], ['orders', 'Orders'], ['scan', 'Scan'], ['shop', 'Shop']].map(([id, usual]) => <Words key={id} label={`"${usual}" button`} usual={usual} max={14} value={look.tabs[id]} onChange={(v) => set({ tabs: { ...look.tabs, [id]: v } })} />)}
            </section>

            {Object.keys(look.words).length > 0 && (
              <section className={card}>
                <h2 className={head}>Words you changed</h2>
                <ul className="divide-y divide-line">{Object.entries(look.words).map(([k, w]) => (
                  <li key={k} className="flex items-center gap-2 py-2"><span className="min-w-0 flex-1 break-words leading-snug" dir="auto"><b className="block font-semibold">{(w.find(Boolean) || '').replace(NOTHING, '') || 'Taken away'}</b><span className="text-[14px] text-soft">{k}</span></span>
                    <button type="button" className="btn-line min-h-[44px] px-4 text-[15px]" onClick={() => { const { [k]: _, ...rest } = look.words; set({ words: rest }); }}><Undo2 size={17} />Put back</button></li>))}</ul>
              </section>
            )}

            <section className={card}>
              {reset ? <div><p className="mb-3 font-semibold">Put back the first design? Your names, colours, cards and added videos go away when you save.</p>
                <div className="flex gap-2"><button type="button" className="btn flex-1 bg-bad text-paper" onClick={() => { setLook(cleanLook(DEFAULT_LOOK)); setReset(false); setState(''); }}>Yes, put it back</button><button type="button" className="btn-line flex-1" onClick={() => setReset(false)}>No</button></div></div>
                : <button type="button" className="btn-line w-full" onClick={() => setReset(true)}><RotateCcw size={18} />Put back the first design</button>}
            </section>
          </div>
        </div>
        <Preview toForm={toForm} look={look} setLook={(f) => { setLook(f); setState(''); }} settings={settings} offers={offers} className={view === 'see' ? 'flex' : 'hidden'} />
      </div>

      <footer className="safe-b border-t border-line bg-paper px-4 pt-3">
        {leave && dirty ? (
          <div className="mx-auto flex max-w-2xl items-center gap-2"><p className="flex-1 font-semibold">Leave without saving?</p><button type="button" className="btn bg-bad px-4 text-paper" onClick={close}>Leave</button><button type="button" className="btn-line px-4" onClick={() => setLeave(false)}>Stay</button></div>
        ) : (
          <div className="mx-auto flex max-w-2xl items-center gap-3"><p role="status" className={`flex-1 text-[15px] leading-snug ${/^Not/.test(state) ? 'text-bad' : 'text-soft'}`}>{state === 'saving' ? 'Saving' : state || (dirty ? 'Changes not saved yet' : 'Customers see this design')}</p>
            <button type="button" className="btn-main" disabled={!dirty || state === 'saving' || Boolean(busy)} onClick={save}>{state === 'saving' && <Loader2 size={18} className="animate-spin" />}Save</button></div>
        )}
      </footer>
    </div>, document.body);
}

/* A small drawing of each look, in the shop's own colours. */
function LookPicture({ id }) {
  const more = {
    blocks: <span className="flex h-full flex-col bg-[#F5F4FA] p-2"><i className="block h-2 w-3/4 rounded-full bg-letter/75" /><span className="mt-2 grid flex-[1.2] grid-cols-[1.3fr_1fr] grid-rows-2 gap-1.5"><i className="row-span-2 block rounded-[8px] bg-brand" /><i className="block rounded-[8px] bg-c4" /><i className="block rounded-[8px] bg-c5" /></span><span className="mt-2 flex flex-1 gap-1.5 overflow-hidden">{['bg-c2', 'bg-c3', 'bg-c1'].map((c) => <i key={c} className={`block w-1/2 shrink-0 rounded-[8px] ${c}`} />)}</span><i className="mt-2 block h-3.5 shrink-0 rounded-full bg-letter" /></span>,
    night: <span className="flex h-full flex-col items-center bg-[#100E20] p-2"><i className="mt-1 block h-10 w-10 rounded-full bg-brand" /><i className="mt-2 block h-2 w-3/4 rounded-full bg-white" /><i className="mt-2 block h-3.5 w-full rounded-full bg-sun" /><span className="mt-2 grid w-full flex-1 grid-cols-2 gap-1.5">{[1, 2, 3, 4].map((n) => <i key={n} className="block rounded-[7px] bg-[#1D1A36] ring-1 ring-white/10" />)}</span><i className="mt-2 block h-3.5 w-full shrink-0 rounded-full bg-[#1D1A36]" /></span>,
    menu: <span className="flex h-full flex-col bg-[#F7EEDC] p-2"><span className="block rounded-[7px] border border-dashed border-letter/40 bg-[#FFFCF3] p-1.5"><i className="mx-auto block h-2 w-3/4 rounded-full bg-letter/70" /><i className="mt-1.5 block h-3 rounded-full bg-brand" /></span><span className="mt-2 flex flex-1 flex-col justify-around rounded-[7px] border border-dashed border-letter/40 bg-[#FFFCF3] px-1.5">{[45, 38, 50, 34, 42].map((n) => <span key={n} className="flex items-end gap-1"><i className="block h-1.5 rounded-full bg-letter/50" style={{ width: `${n}%` }} /><i className="block flex-1 border-b border-dotted border-letter/50" /><i className="block h-1.5 w-2 rounded-full bg-letter/75" /></span>)}</span></span>,
    poster: <span className="flex h-full flex-col bg-[#F5F4FA]"><span className="block rounded-b-[12px] bg-sun p-2 pb-2.5"><i className="block h-3 w-11/12 rounded-[3px] bg-letter" /><i className="mt-1 block h-3 w-3/5 rounded-[3px] bg-letter" /><i className="mt-4 block h-3.5 rounded-full bg-letter" /></span><span className="grid flex-1 grid-cols-2 gap-1.5 p-2">{['bg-c2', 'bg-c3', 'bg-c5', 'bg-c6'].map((c) => <i key={c} className={`block rounded-[8px] ${c}`} />)}</span><i className="m-1.5 mt-0 block h-3.5 shrink-0 rounded-full bg-letter" /></span>,
    fast: <span className="flex h-full flex-col bg-[#F5F4FA] p-2"><i className="block h-2 w-3/4 rounded-full bg-letter/75" /><span className="mt-2 flex gap-1 overflow-hidden">{[1, 2, 3].map((n) => <i key={n} className={`block h-3 w-8 shrink-0 rounded-full ${n === 1 ? 'bg-letter' : 'bg-white'}`} />)}</span><span className="mt-2 block overflow-hidden rounded-[8px] bg-white"><span className="flex items-center gap-1.5 p-1.5"><i className="block h-8 w-8 rounded-[6px] bg-c2" /><i className="block h-3 w-6 rounded-[3px] bg-letter" /></span><i className="block h-4 bg-brand" /></span><span className="mt-2 block flex-1 space-y-1.5 rounded-[8px] bg-white p-1.5">{[70, 55, 62].map((n) => <i key={n} className="block h-1.5 rounded-full bg-letter/30" style={{ width: `${n}%` }} />)}</span></span>,
  }[id];
  if (more) return <span aria-hidden="true" className="block aspect-[9/16] w-full overflow-hidden rounded-[14px] text-start not-italic">{more}</span>;
  const bar = (w, c = 'bg-letter/25', h = 'h-1.5') => <span className={`block rounded-full ${h} ${c}`} style={{ width: w }} />;
  return (
    <span aria-hidden="true" className="flex aspect-[9/16] w-full flex-col overflow-hidden rounded-[14px] bg-[#F5F4FA] text-start">
      {id === 'bold' && <><span className="block space-y-1.5 rounded-b-[14px] bg-brand p-2 pb-2.5"><span className="block h-2.5 rounded-full bg-white" />{bar('60%', 'bg-white/90', 'h-2')}{bar('42%', 'bg-white/60')}<span className="block h-3.5 rounded-full bg-sun" /></span>
        <span className="grid flex-1 content-start grid-cols-3 gap-1.5 p-2">{['bg-c2', 'bg-c4', 'bg-c3', 'bg-c5', 'bg-c1', 'bg-c6'].map((c) => <span key={c} className={`block aspect-square rounded-[6px] ${c}`} />)}</span>
        <span className="m-1.5 block h-3.5 rounded-full bg-white shadow-soft" /></>}
      {id === 'market' && <><span className="block space-y-1.5 bg-white p-2">{bar('50%', 'bg-letter/70')}<span className="block h-2.5 rounded-[4px] ring-1 ring-letter/20" /></span>
        <span className="mx-2 mt-1.5 block overflow-hidden rounded-[7px] bg-brand"><span className="block p-1.5">{bar('55%', 'bg-white/90', 'h-2')}</span><span className="block h-2.5 bg-sun" /></span>
        <span className="block flex-1 space-y-1.5 p-2">{['bg-c2', 'bg-c3', 'bg-c4'].map((c) => <span key={c} className="flex items-center gap-1 rounded-[6px] bg-white p-1"><span className="block flex-1 space-y-1">{bar('80%', 'bg-letter/50')}{bar('40%')}</span><span className={`block h-5 w-6 rounded-[5px] ${c}`} /></span>)}</span>
        <span className="flex h-3.5 items-center justify-around bg-white">{[1, 2, 3, 4].map((n) => <span key={n} className={`block h-1.5 w-1.5 rounded-full ${n === 1 ? 'bg-brand' : 'bg-letter/25'}`} />)}</span></>}
      {id === 'simple' && <><span className="block space-y-1.5 p-2">{bar('70%', 'bg-letter/75', 'h-2')}{bar('45%')}</span>
        <span className="mx-2 flex h-9 items-center justify-center rounded-[8px] bg-brand"><span className="block h-4 w-4 rounded-full bg-sun" /></span>
        <span className="mx-2 mt-1.5 grid grid-cols-4 gap-1">{[1, 2, 3, 4].map((n) => <span key={n} className="block h-4 rounded-[5px] bg-white" />)}</span>
        <span className="mx-2 mt-1.5 block flex-1 space-y-1.5 rounded-[7px] bg-white p-1.5">{[70, 55, 64, 48].map((n) => <span key={n} className="flex justify-between">{bar(`${n}%`, 'bg-letter/40')}{bar('14%', 'bg-letter/70')}</span>)}</span>
        <span className="m-1.5 block h-3.5 rounded-full bg-letter" /></>}
    </span>
  );
}

const AT = { en: 0, hi: 1, ur: 2, mr: 3 };
const LANG = { en: 'English', hi: 'Hindi', ur: 'Urdu', mr: 'Marathi' };

/* What a tap can change: a line with its own place in the design, or any other words. */
function readAt(look, id) {
  const [kind, of] = id.split(/[.:](.*)/s);
  if (kind === 'top') return look.top[of];
  if (kind === 'title' || kind === 'text') return look.sections.find((s) => s.id === of)?.[kind];
  if (kind === 'form') return formsOf(look).find((f) => f.id === of)?.title;
  if (kind === 'video') return (look.videos || VIDEOS).find((v) => v.id === of)?.name;
  return look.words[of];
}
function writeAt(look, id, value) {
  const [kind, of] = id.split(/[.:](.*)/s);
  if (kind === 'top') return { ...look, top: { ...look.top, [of]: value } };
  if (kind === 'title' || kind === 'text') return { ...look, sections: look.sections.map((s) => (s.id === of ? { ...s, [kind]: value } : s)) };
  if (kind === 'form') return { ...look, forms: formsOf(look).map((f) => (f.id === of ? { ...f, title: value } : f)) };
  if (kind === 'video') return { ...look, videos: (look.videos || VIDEOS.map((v) => ({ id: v.id, name: v.name }))).map((v) => (v.id === of ? { ...v, name: value } : v)) };
  const { [of]: _, ...rest } = look.words;
  return { ...look, words: value.some(Boolean) ? { ...rest, [of]: value } : rest };
}
const limit = (id) => (/^(text|word):/.test(id) ? 200 : id === 'top.button' ? 40 : id === 'title:note' ? 200 : 60);

/* The real home screen with the changes in it. A tap on any words opens them for writing. */
function Preview({ toForm, look, setLook, settings, offers, className }) {
  const [lang, setLang] = useState('en');
  const [lines, setLines] = useState(null); // [{ id, usual }]: the tapped words first, then the others on that card
  const [mode, setMode] = useState('words'); // words | sections
  const [on, setOn] = useState('top'); // the section that is picked
  const [play, setPlay] = useState(null);
  const known = useRef(new Map()); // words on the screen -> the usual words behind them
  const now = Date.now();
  const clean = useMemo(() => cleanLook(look), [look]);
  const s = useMemo(() => withSale({ ...settings, look: clean }, offers, Date.now()), [settings, clean, offers]);
  const L = useMemo(() => {
    const usual = wordsIn(lang);
    const own = withOwn(usual, lang, clean.words);
    known.current = new Map();
    return (en, hi, ur) => { const out = own(en, hi, ur); if (en) known.current.set(out.trim(), { key: en, usual: usual(en, hi, ur) }); return out; };
  }, [lang, clean]);

  const tap = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (mode === 'sections') { const s = e.target.closest('[data-sec]'); if (s) setOn(s.dataset.sec); return; }
    const box = e.currentTarget;
    const card = e.target.closest('button, a, [data-card], h1, h2, p') || e.target;
    const group = card.closest('button, a, [data-card]') || card;
    const found = [];
    const walk = document.createTreeWalker(group === box ? card : group, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const place = n.parentElement.closest('[data-ed]');
      const words = known.current.get(n.textContent.trim());
      const id = place ? place.dataset.ed : words && `word:${words.key}`;
      if (!id || found.some((f) => f.id === id)) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const hit = [...r.getClientRects()].some((q) => e.clientX >= q.left - 4 && e.clientX <= q.right + 4 && e.clientY >= q.top - 4 && e.clientY <= q.bottom + 4);
      found.push({ id, hit, usual: place ? n.textContent : words.usual });
    }
    const keep = group.matches('button, a, [data-card], h1, h2, p, [data-ed]') ? found : found.filter((f) => f.hit);
    if (keep.length) setLines(keep.sort((a, b) => b.hit - a.hit));
  };
  const at = look.sections.findIndex((x) => x.id === on);
  const cur = on === 'top' ? look.top : look.sections[at];
  const put = (id, change) => setLook((l) => (id === 'top' ? { ...l, top: { ...l.top, ...change } } : { ...l, sections: l.sections.map((x) => (x.id === id ? { ...x, ...change } : x)) }));
  const move = (by) => { setLook((l) => ({ ...l, sections: swap(l.sections, at, by) })); setTimeout(show, 60); };
  const show = () => document.querySelector(`[data-pic] [data-sec="${on}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const replay = () => { show(); setPlay((p) => ({ id: on, n: (p?.n || 0) + 1 })); };
  const i = AT[lang];
  const write = (id, text) => setLook((l) => writeAt(l, id, [0, 1, 2, 3].map((n) => (n === i ? text : readAt(l, id)?.[n] || ''))));

  return (
    <div className={`min-w-0 flex-1 flex-col items-center overflow-hidden bg-tint p-3 lg:flex lg:max-w-[460px] ${className}`}>
      <div className={`w-full max-w-[300px] ${mode === 'sections' ? 'hidden' : ''}`}><Segmented label="Language" value={lang} onChange={setLang} options={[{ id: 'en', label: 'English' }, { id: 'hi', label: 'हिंदी' }, { id: 'mr', label: 'मराठी' }, { id: 'ur', label: 'اردو' }]} /></div>
      <div className="w-full max-w-[300px] pt-2"><Segmented label="What to change" value={mode} onChange={setMode} options={[{ id: 'words', label: 'Words' }, { id: 'sections', label: 'Size, animation' }]} /></div>
      <p className="py-2 text-center text-[15px] font-semibold">{mode === 'words' ? 'Tap any words to change them' : 'Tap a section to pick it'}</p>
      {mode === 'sections' && <style>{`[data-pic] [data-sec="${on}"] { outline: 3px solid rgb(var(--sun)); outline-offset: -1px; box-shadow: 0 0 0 5px rgb(28 25 48); position: relative; z-index: 1; }`}</style>}
      <div className="min-h-0 w-full max-w-[390px] flex-1 overflow-y-auto rounded-[30px] bg-page shadow-soft ring-4 ring-letter" aria-label="How customers see it" data-pic="">
        <div lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'} style={{ ...lookVars(clean), '--safe-area-inset-top': '0px' }} className={`select-none pb-8 bg-page text-ink ui-${clean.ui} ${clean.ui === 'night' ? '' : 'ui-light'}`} onClickCapture={tap} onMouseDownCapture={(e) => e.preventDefault()}>
          <Home still play={play} L={L} settings={s} st={shopState(settings, now)} now={now} offers={offers} pick={() => {}} bar={<HomeBar ui={clean.ui} L={L} lang={lang} setLang={() => {}} me={null} places={{}} onPlaces={() => {}} delivery={settings.delivery} toMe={() => {}} />} />
        </div>
      </div>
      {mode === 'sections' && cur && (
        <div className="mt-3 w-full max-w-[390px] rounded-[24px] bg-paper p-3 shadow-soft">
          <div className="flex items-center"><b className="min-w-0 flex-1 truncate ps-1 font-semibold" dir="auto">{on === 'top' ? 'Top of the app' : cur.title[0] || SECTIONS[on] || 'My card'}</b>
            {on !== 'top' && <>
              <button type="button" className={small} disabled={at === 0} onClick={() => move(-1)} aria-label="Move up"><ArrowUp size={20} /></button>
              <button type="button" className={small} disabled={at === look.sections.length - 1} onClick={() => move(1)} aria-label="Move down"><ArrowDown size={20} /></button>
              <button type="button" className={small} onClick={() => put(on, { on: !cur.on })} aria-label={cur.on ? 'Hide' : 'Show'}>{cur.on ? <Eye size={20} /> : <EyeOff size={20} />}</button>
            </>}
          </div>
          <Size bare id={on} s={cur} put={(v) => put(on, v)} />
          <div className="mt-1 flex items-center gap-2"><Anim className="min-h-[46px] min-w-0 flex-1 py-0" value={cur.anim} onChange={(anim) => { put(on, { anim }); setTimeout(replay, 60); }} />
            <button type="button" className="btn-line min-h-[46px] px-4" disabled={cur.anim === 'none' || !look.motion.on || (on !== 'top' && !cur.on)} onClick={replay}><Play size={17} className="fill-current" />Play</button></div>
          {!look.motion.on && <p className="mt-1 text-[14px] text-soft">Animation is off. Turn it on under Change.</p>}
        </div>
      )}
      {lines && (
        <Modal title="Change the words" onClose={() => setLines(null)} footer={<button type="button" className="btn-main mb-3 w-full" onClick={() => setLines(null)}>Done</button>}>
          <div className="space-y-5">
            {lines.map((f, n) => <Line key={f.id} f={f} first={n === 0} name={LANG[lang]} own={readAt(look, f.id)?.[i] || ''} put={(text) => write(f.id, text)} />)}
            {lines[0].id.startsWith('form:') && <button type="button" className="btn-line w-full" onClick={() => { const id = lines[0].id.slice(5); setLines(null); toForm(id); }}>Change the papers to bring</button>}
            <p className="text-[14px] text-soft">Customers see it after you press Save. Prices change in Settings, not here.</p>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Line({ f, first, name, own, put }) {
  const word = f.id.startsWith('word:');
  const [text, setText] = useState(own === NOTHING ? '' : own || f.usual);
  const changed = word && Boolean(own);
  return (
    <div>
      <Labelled label={first ? `New words (${name})` : 'Also on this card'} hint={changed ? `it was: ${f.usual}` : undefined}>
        <textarea rows={2} className="field font-semibold" dir="auto" autoFocus={first} maxLength={limit(f.id)} value={text} placeholder={word ? 'Nothing is shown here' : f.usual}
          onChange={(e) => { const v = e.target.value.replace(/\n/g, ' '); setText(v); put(v.trim() ? v : word ? NOTHING : ''); }} />
      </Labelled>
      {changed && <button type="button" className="mt-1 min-h-[40px] text-[15px] font-semibold underline underline-offset-4" onClick={() => { put(''); setText(f.usual); }}>Put back the usual words</button>}
    </div>
  );
}
