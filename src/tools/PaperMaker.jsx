import React, { useContext, useEffect, useRef, useState } from 'react';
import { ChevronRight, LayoutGrid, FilePlus2, Eye, FileText, FolderOpen, Image as Picture, Loader2, Mail, Pencil, Plus, Trash2 } from 'lucide-react';
import { DATES, FIELDS, LETTERS } from '../data/letters';
import { JOB_KINDS, SECTIONS } from '../data/jobs';
import { BIO, BIODATAS, BIO_LINES, HEADS, JOBS, RESUMES, SAMPLE_BIO, SAMPLE_JOB, bioWords, biodata, biodataStart, coverText, letter, letterText, resume, resumeWords, yearsOld } from '../lib/papers';
import { paperPdf, smallPicture } from '../lib/paper';
import { keepScan } from '../lib/scans';
import { Labelled, Segmented } from '../ui';
import { PhotoField, SignField } from './PhotoField';
import { Chips, Outs, Screen, Shop, Previous, fileOf, useDraft } from './shell';

const PAGE_LANGS = [['en', 'English'], ['hi', 'हिंदी'], ['mr', 'मराठी'], ['ur', 'اردو']];
const COLOURS = ['#1F3A5F', '#5B3DF5', '#0B6B4F', '#9B1C31', '#15132B', '#A34E00'];
const Colours = ({ L, value, onChange, list = COLOURS }) => <Labelled group label={L('Colour', 'रंग', 'رنگ')}><div role="radiogroup" className="flex flex-wrap gap-3">{list.map((c, i) => <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={`${L('Colour', 'रंग', 'رنگ')} ${i + 1}`} onClick={() => onChange(c)} style={{ background: c }} className={`h-11 w-11 rounded-full ring-offset-2 ring-offset-page ${value === c ? 'ring-[3px] ring-violet' : ''}`} />)}</div></Labelled>;
const Field = ({ label, hint, value, onChange, long, max = 90, ...o }) => <Labelled label={label} hint={hint}>{long ? <textarea className="field" dir="auto" rows={3} maxLength={max} value={value || ''} onChange={(e) => onChange(e.target.value)} {...o} /> : <input className="field" dir="auto" maxLength={max} value={value || ''} onChange={(e) => onChange(e.target.value)} {...o} />}</Labelled>;

// Customers whose paper was made here before, on this phone only. Gone after 60 days.
const peopleKey = (kind) => `najam_people_${kind}`;
const people = (kind) => { try { return JSON.parse(localStorage.getItem(peopleKey(kind)) || '[]').filter((p) => Date.now() - p.at < 60 * 864e5); } catch { return []; } };
const putPeople = (kind, l) => { let list = l.slice(0, 40); while (list.length > 1 && JSON.stringify(list).length > 1500000) list = list.slice(0, -1); while (list.length) { try { localStorage.setItem(peopleKey(kind), JSON.stringify(list)); return; } catch { list = list.slice(0, -5); } } try { localStorage.removeItem(peopleKey(kind)); } catch { /* private mode */ } };
const Ready = ({ items, onPick, on }) => <div className="flex flex-wrap gap-2">{items.map((t) => <button key={t} type="button" aria-pressed={on?.(t)} onClick={() => onPick(t)} className={`min-h-[44px] rounded-[18px] px-3.5 py-2 text-start text-[14px] font-medium leading-snug ${on?.(t) ? 'bg-act text-onact' : 'bg-tint'}`}>{t}</button>)}</div>;
const load = (src) => (src ? new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }) : null);

const Rows = ({ L, title, rows, onChange, cols, add }) => (
  <section className="panel space-y-3 p-4">
    <h3 className="text-[18px]">{title}</h3>
    {rows.map((r, i) => (
      <div key={i} className="space-y-2.5 border-b border-line pb-4">
        {cols.map(([k, name, o]) => <Field key={k} label={name} value={r[k]} onChange={(x) => onChange(rows.map((y, j) => (j === i ? { ...y, [k]: x } : y)))} {...o} />)}
        {rows.length > 1 && <button type="button" className="btn min-h-[44px] px-2 text-[15px] text-bad" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 size={17} />{L('Remove', 'हटाएँ', 'ہٹائیں')}</button>}
      </div>
    ))}
    {rows.length < 8 && <button type="button" className="btn-line w-full" onClick={() => onChange([...rows, {}])}><Plus size={19} />{add}</button>}
  </section>
);

/* The pages as they will come out of the printer. */
function Pages({ paper }) {
  const box = useRef(null);
  useEffect(() => { const b = box.current; b.replaceChildren(...paper.pages.map(({ canvas }) => { canvas.className = 'mb-3 block w-full rounded-[10px] shadow-soft'; return canvas; })); }, [paper]);
  return <div ref={box} />;
}

/* All the designs as small pages, to choose by eye. */
function Gallery({ L, kind, v, group, onPick }) {
  const box = useRef({}); const list = designs(kind, group);
  const [face, setFace] = useState(null);
  useEffect(() => { load(v.photo || './art/person.webp').then(setFace); }, [v.photo]);
  useEffect(() => {
    let on = true;
    (async () => {
      const own = kind === 'resume' ? (v.name && v.study?.some((x) => x.a) ? v : SAMPLE_JOB) : (v.values?.[0] || []).filter(Boolean).length > 4 ? v : { ...v, values: SAMPLE_BIO[v.lang], extra: [] };
      for (const [id, , colour] of list) {
        if (!on) return;
        const p = await (kind === 'resume' ? resume : biodata)({ ...own, design: id, colour }, v.withPhoto === false ? null : face, 0.46).catch(() => null);
        const c = box.current[id]; if (on && p && c) { const s = p.pages[0].canvas; c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); }
        await new Promise((ok) => { setTimeout(ok, 0); });
      }
    })();
    return () => { on = false; };
  }, [group, v.withPhoto, v.lang, face, kind]);
  return (
    <div role="radiogroup" aria-label={L('Design', 'डिज़ाइन', 'ڈیزائن')} className="grid grid-cols-2 gap-3 min-[430px]:grid-cols-3">
      {list.map(([id, name, colour], i) => (
        <button key={id} type="button" role="radio" aria-checked={v.design === id} onClick={() => onPick(id, colour)} className="text-center">
          <canvas ref={(c) => { box.current[id] = c; }} width="365" height="517" className={`block w-full rounded-[12px] bg-tint shadow-soft ${v.design === id ? 'ring-[3px] ring-violet ring-offset-2 ring-offset-page' : 'ring-1 ring-line'}`} />
          <span className="num mt-1.5 block text-[14px] font-semibold">{i + 1}. {name}</span>
        </button>
      ))}
    </div>
  );
}
const designs = (kind, group) => (kind === 'resume' ? RESUMES : Object.entries(BIODATAS).filter(([, d]) => !group || d.kind === group).map(([id, d]) => [id, d.name, d.colour]));

export default function PaperMaker({ L, lang, kind, me, onClose, onPrint, onRead }) {
  const KEY = `najam_${kind}`; const shop = useContext(Shop);
  const START = kind === 'resume' ? { ...JOBS, name: me?.name || '', phone: me?.phone || '' } : kind === 'biodata' ? biodataStart(lang) : { lang: lang === 'hi' || lang === 'mr' ? lang : 'en', name: me?.name || '', mobile: me?.phone || '', city: '' };
  const [v, put, prev, bring, wipe, setAll] = useDraft(KEY, START, kind === 'letter' ? ['lang'] : ['v', 'design', 'colour', 'withPhoto', 'lang', 'zoom', 'head']);
  const [id, setId] = useState(''); // the chosen application
  const [pick, setPick] = useState(kind !== 'letter'); // choosing a design
  const [group, setGroup] = useState('modern');
  const [sure, setSure] = useState(false);
  const [old, setOld] = useState(null); // the list of earlier customers
  const [job, setJob] = useState('fresher'); const [cover, setCover] = useState(null); // { post, firm, to, subject, body }
  const [text, setText] = useState(null); // its words, once the person looks at them
  const [paper, setPaper] = useState(null);
  const [busy, setBusy] = useState(''); const [note, setNote] = useState('');
  const today = new Date(); const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const chosen = LETTERS.find((x) => x.id === id);

  const show = async (over = {}, words = text) => {
    setBusy('see'); setNote('');
    try {
      const n = { ...v, ...over };
      const p = kind === 'resume' ? await resume(n, n.withPhoto === false ? null : await load(n.photo), undefined, n.declare ? await load(n.sign) : null) : kind === 'biodata' ? await biodata(n, n.withPhoto === false ? null : await load(n.photo), undefined, n.withPhoto === false ? [] : (await Promise.all((n.photos || []).map(load))).filter(Boolean)) : await letter({ lang: n.lang, ...words, name: n.name, date: day });
      setPaper(p);
    } catch { setNote(L('This did not work. Please try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔')); }
    setBusy('');
  };
  const file = cover ? `${v.name || 'My'} Cover letter` : kind === 'letter' ? (chosen ? chosen.name[0].replace(/[:()]/g, '') : 'Application') : `${v.name || v.values?.[0]?.[0] || 'My'} ${kind === 'resume' ? 'Resume' : 'Biodata'}`;
  const held = useRef(null);
  const make = async () => {
    if (held.current?.paper === paper) return held.current.file;
    if (shop && kind !== 'letter') { const who = (kind === 'resume' ? v.name : v.values[0]?.[0] || '').trim(); if (who) putPeople(kind, [{ name: who, at: Date.now(), v }, ...people(kind).filter((x) => x.name !== who)]); }
    const pdf = await paperPdf(paper, file); const f = fileOf(pdf, file, 'pdf');
    held.current = { paper, file: f, id: held.current?.id || `made-${Date.now().toString(36)}` };
    keepScan({ id: held.current.id, at: Date.now(), name: file, pages: paper.pages.length, pdf, thumb: await smallPicture(paper.pages[0].canvas), work: null });
    return f;
  };
  const asPhoto = async () => { setBusy('photo'); setNote(''); try { await make(); const { asJpg } = await import('../lib/photoOps'); const { canSendFile, saveBlob, sendFile } = await import('../lib/native'); for (let i = 0; i < paper.pages.length; i += 1) { const f = fileOf(await asJpg(paper.pages[i].canvas, 0.93), paper.pages.length > 1 ? `${file} ${i + 1}` : file, 'jpg'); if (canSendFile() && paper.pages.length === 1) await sendFile(f); else await saveBlob(f, f.name); } } catch { setNote(L('This did not work. Please try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔')); } setBusy(''); };
  const asWord = async () => { setBusy('word'); setNote(''); try { const { word } = await import('../lib/pack'); const { saveBlob } = await import('../lib/native'); const l = kind === 'resume' ? resumeWords(v) : kind === 'biodata' ? bioWords(v) : [{ t: day.split('-').reverse().join('/'), align: 'right', size: 12, after: 10 }, { t: text.to, size: 12, after: 12 }, { t: text.subject, size: 12, bold: true, after: 12 }, { t: text.body, size: 12, after: 16 }, { t: v.name || '', size: 12, bold: true, align: 'right' }].filter((x) => x.t); await saveBlob(await word(l), `${file}.docx`); setNote(L('Word file saved. It has the words, not the design.', 'Word फ़ाइल सेव हो गई। इसमें शब्द हैं, डिज़ाइन नहीं।', 'Word فائل محفوظ ہو گئی۔ اس میں الفاظ ہیں، ڈیزائن نہیں۔', 'Word फाइल सेव्ह झाली. त्यात शब्द आहेत, डिझाइन नाही.')); } catch { setNote(L('This did not work. Please try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔')); } setBusy(''); };
  const title = { resume: L('Resume maker', 'रिज़्यूमे बनाएँ', 'ریزیومے بنائیں'), biodata: L('Marriage biodata', 'शादी का बायोडाटा', 'شادی کا بایوڈاٹا'), letter: L('Write an application', 'आवेदन लिखें', 'درخواست لکھیں') }[kind];
  const See = <button type="button" className="btn-main min-h-[58px] w-full text-[17px]" disabled={Boolean(busy)} onClick={() => show()}>{busy === 'see' ? <Loader2 size={20} className="animate-spin" /> : <Eye size={21} />}{L('See it ready', 'तैयार देखें', 'تیار دیکھیں')}</button>;
  const Note = note && <p role="status" className="rounded-[20px] bg-c4 px-4 py-3 font-medium text-letter">{note}</p>;

  if (paper) return (
    <Screen L={L} key="see" title={title} onClose={() => { setPaper(null); setNote(''); }} foot={<Outs L={L} make={make} onPrint={onPrint} busy={busy} setBusy={setBusy} say={setNote} />}>
      <div className="space-y-4">
        {kind !== 'letter' && !cover && <button type="button" className="btn-line w-full" onClick={() => { setPaper(null); setPick(true); }}><LayoutGrid size={19} />{L('Another design', 'दूसरा डिज़ाइन', 'دوسرا ڈیزائن', 'दुसरे डिझाइन')}</button>}
        {kind !== 'letter' && !cover && <Colours L={L} value={v.colour} onChange={(colour) => { put({ colour }); show({ colour }); }} />}
        {kind !== 'letter' && !cover && <Segmented label={L('Size of the letters', 'अक्षरों का साइज़', 'حروف کا سائز', 'अक्षरांचा साइज')} value={v.zoom || 1} onChange={(zoom) => { put({ zoom }); show({ zoom }); }} options={[{ id: 0.9, label: L('Small letters', 'छोटे अक्षर', 'چھوٹے حروف', 'लहान अक्षरे') }, { id: 1, label: L('Normal', 'नॉर्मल', 'نارمل') }, { id: 1.12, label: L('Big letters', 'बड़े अक्षर', 'بڑے حروف', 'मोठी अक्षरे') }]} />}
        {Note}
        <Pages paper={paper} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-line px-3" disabled={Boolean(busy)} onClick={asPhoto}><Picture size={19} />{L('As a photo', 'फ़ोटो बनाकर', 'فوٹو بنا کر', 'फोटो म्हणून')}</button>
          {!cover && <button type="button" className="btn-line px-3" disabled={Boolean(busy)} onClick={asWord}><FileText size={19} />{L('Word file', 'Word फ़ाइल', 'Word فائل', 'Word फाइल')}</button>}
          {kind === 'resume' && !cover && <button type="button" className="btn-line col-span-2 px-3" onClick={() => { const c = { post: v.title, firm: '' }; setCover({ ...c, ...coverText(v, c.post, c.firm) }); setPaper(null); held.current = null; }}><Mail size={19} />{L('Letter to go with it (cover letter)', 'साथ का लेटर (कवर लेटर)', 'ساتھ کا خط (کور لیٹر)', 'सोबतचे पत्र (कव्हर लेटर)')}</button>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-line px-3" onClick={() => setPaper(null)}><Pencil size={19} />{L('Change', 'बदलें', 'بدلیں')}</button>
          <button type="button" className="btn-line px-3" disabled={Boolean(busy)} onClick={async () => { setBusy('read'); try { onRead({ name: file, pdf: await make() }); } catch { setNote(L('This did not work. Please try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔')); } setBusy(''); }}>{L('Sign, lock and more', 'साइन, लॉक और बहुत कुछ', 'سائن، لاک اور بہت کچھ')}</button>
        </div>
        <p className="text-[14px] text-soft">{L('A copy stays in Scan, My files.', 'एक कॉपी स्कैन की "मेरी फ़ाइलें" में रहती है।', 'ایک کاپی اسکین کی "میری فائلیں" میں رہتی ہے۔')}</p>
      </div>
    </Screen>
  );

  if (cover) { const set = (x) => setCover((o) => ({ ...o, ...x })); return (
    <Screen L={L} key="cover" title={L('Cover letter', 'कवर लेटर', 'کور لیٹر', 'कव्हर लेटर')} onClose={() => { setCover(null); held.current = null; show(); }} foot={<button type="button" className="btn-main min-h-[58px] w-full text-[17px]" onClick={async () => setPaper(await letter({ lang: 'en', to: cover.to, subject: cover.subject, body: cover.body, name: v.name, date: day }))}><Eye size={21} />{L('See it ready', 'तैयार देखें', 'تیار دیکھیں')}</button>}>
      <div className="space-y-4">
        <Field label={L('For which post?', 'किस पद के लिए?', 'کس عہدے کے لیے؟', 'कोणत्या पदासाठी?')} value={cover.post} onChange={(post) => set({ post, ...coverText(v, post, cover.firm) })} />
        <Field label={L('Name of the company', 'कंपनी का नाम', 'کمپنی کا نام', 'कंपनीचे नाव')} value={cover.firm} onChange={(firm) => set({ firm, ...coverText(v, cover.post, firm) })} />
        <Field label={L('Subject', 'विषय', 'موضوع')} value={cover.subject} max={140} onChange={(subject) => set({ subject })} />
        <Labelled label={L('Letter', 'लेटर', 'خط', 'पत्र')}><textarea className="field leading-relaxed" rows={14} maxLength={4000} value={cover.body} onChange={(e) => set({ body: e.target.value })} /></Labelled>
      </div>
    </Screen>); }
  if (old) return (
    <Screen L={L} key="old" title={L('Earlier customers', 'पुराने ग्राहक', 'پرانے گاہک', 'आधीचे ग्राहक')} onClose={() => setOld(null)}>
      <div className="space-y-4"><p className="text-[15px] text-soft">{L('Kept only on this phone, for 60 days.', 'सिर्फ़ इसी फ़ोन में, 60 दिन तक रहते हैं।', 'صرف اسی فون میں، 60 دن تک رہتے ہیں۔', 'फक्त याच फोनमध्ये, 60 दिवस राहतात.')}</p>
        {!old.length && <p className="py-8 text-center text-soft">{L('Nobody yet. A customer comes here when you print, save or share.', 'अभी कोई नहीं। प्रिंट, सेव या शेयर करने पर ग्राहक यहाँ आता है।', 'ابھی کوئی نہیں۔ پرنٹ، محفوظ یا شیئر کرنے پر گاہک یہاں آتا ہے۔', 'अजून कोणी नाही. प्रिंट, सेव्ह किंवा शेअर केल्यावर ग्राहक इथे येतो.')}</p>}
        <ul className="panel divide-y divide-line">{old.map((p) => <li key={p.at} className="flex items-center"><button type="button" className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 px-4 text-start" onClick={() => { const n = { ...(kind === 'resume' ? JOBS : biodataStart(lang)), ...p.v }; setAll(n); held.current = null; setOld(null); setPick(false); }}><span className="min-w-0 flex-1"><span className="block truncate font-semibold" dir="auto">{p.name}</span><span className="num text-[14px] text-soft">{new Date(p.at).toLocaleDateString('en-GB')}</span></span></button><button type="button" aria-label={L('Remove', 'हटाएँ', 'ہٹائیں')} className="flex h-14 w-14 items-center justify-center text-bad" onClick={() => { const l = old.filter((x) => x.at !== p.at); putPeople(kind, l); setOld(l); }}><Trash2 size={20} /></button></li>)}</ul>
      </div>
    </Screen>
  );

  const clear = shop && (sure ? <div className="flex items-center gap-2 rounded-[20px] bg-tint p-2 ps-4"><span className="flex-1 font-semibold">{L('Clear everything?', 'सब हटा दें?', 'سب ہٹا دیں؟', 'सर्व काढायचे?')}</span><button type="button" className="btn min-h-[44px] bg-bad px-4 text-paper" onClick={() => { wipe(); held.current = null; setSure(false); }}>{L('Yes', 'हाँ', 'ہاں')}</button><button type="button" className="btn min-h-[44px] px-4" onClick={() => setSure(false)}>{L('No', 'नहीं', 'نہیں')}</button></div>
    : <button type="button" className="btn-line w-full" onClick={() => setSure(true)}><FilePlus2 size={19} />{L('New customer, empty form', 'नया ग्राहक, खाली फ़ॉर्म', 'نیا گاہک، خالی فارم', 'नवीन ग्राहक, रिकामा फॉर्म')}</button>);
  if (pick) return (
    <Screen L={L} key="pick" title={title} onClose={onClose}>
      <div className="space-y-4">
        <Previous L={L} prev={prev} name={prev?.name || prev?.values?.[0]?.[0]} onClick={() => { bring(); held.current = null; setPick(false); }} />
        {shop && <button type="button" className="btn-line w-full" onClick={() => setOld(people(kind))}><FolderOpen size={19} />{L('Earlier customers', 'पुराने ग्राहक', 'پرانے گاہک', 'आधीचे ग्राहक')}</button>}
        <Segmented label={L('Photo', 'फ़ोटो', 'فوٹو')} value={v.withPhoto !== false} onChange={(withPhoto) => put({ withPhoto })} options={[{ id: true, label: L('With photo', 'फ़ोटो के साथ', 'فوٹو کے ساتھ', 'फोटोसह') }, { id: false, label: L('Without photo', 'बिना फ़ोटो', 'بغیر فوٹو', 'फोटोशिवाय') }]} />
        {kind === 'biodata' && <Segmented label={L('Design', 'डिज़ाइन', 'ڈیزائن')} value={group} onChange={setGroup} options={[{ id: 'modern', label: L('Modern', 'मॉडर्न', 'ماڈرن', 'मॉडर्न') }, { id: 'rich', label: L('Rich', 'शाही', 'شاہی', 'शाही') }]} />}
        {kind === 'biodata' && <Chips label={L('Language', 'भाषा')} value={v.lang} onChange={(x) => put({ lang: x })} options={PAGE_LANGS} />}
        <p className="text-[15px] text-soft">{L('Tap a design. You can change it later too.', 'डिज़ाइन चुनें। बाद में भी बदल सकते हैं।', 'ڈیزائن چنیں۔ بعد میں بھی بدل سکتے ہیں۔', 'डिझाइन निवडा. नंतरही बदलता येते.')}</p>
        <Gallery L={L} kind={kind} v={v} group={kind === 'biodata' ? group : ''} onPick={(design, colour) => { put({ design, colour }); held.current = null; setPick(false); const full = kind === 'resume' ? v.name && (v.study.some((x) => x.a) || v.work.some((x) => x.a)) : v.values[0]?.length > 2; if (full) show({ design, colour }); }} />
      </div>
    </Screen>
  );

  if (kind === 'letter' && !id) return (
    <Screen L={L} title={title} onClose={onClose}>
      <ul className="panel divide-y divide-line">{LETTERS.map((l) => <li key={l.id}><button type="button" onClick={() => { setId(l.id); setText(null); held.current = null; }} className="flex min-h-[60px] w-full items-center gap-3 px-4 text-start font-semibold"><span className="min-w-0 flex-1">{L(...l.name)}</span><ChevronRight size={20} className="shrink-0 rtl:rotate-180" /></button></li>)}</ul>
    </Screen>
  );

  if (kind === 'letter') return (
    <Screen L={L} key={id} title={L(...chosen.name)} onClose={() => { if (text) setText(null); else setId(''); }} foot={text ? See : <button type="button" className="btn-main min-h-[58px] w-full text-[17px]" onClick={() => setText(letterText(id, v.lang, v))}>{L('Continue', 'आगे बढ़ें')}</button>}>
      {!text ? (
        <div className="space-y-4">
          <Previous L={L} prev={prev} name={prev?.name} onClick={bring} />
          <Labelled group label={L('Language of the application', 'आवेदन की भाषा', 'درخواست کی زبان')}><Chips label={L('Language', 'भाषा')} value={v.lang} onChange={(x) => put({ lang: x })} options={[['en', 'English'], ['hi', 'हिंदी'], ['mr', 'मराठी']]} /></Labelled>
          <p className="text-[15px] text-soft">{L('Write in the language you chose. What you leave empty becomes a line to fill by hand.', 'चुनी हुई भाषा में ही लिखें। जो खाली छोड़ेंगे, वहाँ हाथ से भरने की लाइन आएगी।', 'چنی ہوئی زبان میں ہی لکھیں۔ جو خالی چھوڑیں گے، وہاں ہاتھ سے بھرنے کی لائن آئے گی۔')}</p>
          {chosen.fields.map((f) => <Field key={f} label={L(...FIELDS[f])} value={v[f]} onChange={(x) => put({ [f]: x })} max={f === 'reason' || f === 'address' ? 200 : 80} {...(DATES.includes(f) ? { type: 'date' } : f === 'mobile' ? { inputMode: 'tel' } : {})} />)}
        </div>
      ) : (
        <div className="space-y-4">{Note}
          <p className="text-[15px] text-soft">{L('Read it once. You can change any word.', 'एक बार पढ़ लें। कोई भी शब्द बदल सकते हैं।', 'ایک بار پڑھ لیں۔ کوئی بھی لفظ بدل سکتے ہیں۔')}</p>
          <Labelled label={L('To', 'किसको', 'کس کو')}><textarea className="field" dir="auto" rows={3} value={text.to} onChange={(e) => setText({ ...text, to: e.target.value })} /></Labelled>
          <Labelled label={L('Subject', 'विषय', 'موضوع')}><input className="field font-semibold" dir="auto" value={text.subject} onChange={(e) => setText({ ...text, subject: e.target.value })} /></Labelled>
          <Labelled label={L('Application', 'आवेदन', 'درخواست')}><textarea className="field leading-relaxed" dir="auto" rows={14} maxLength={4000} value={text.body} onChange={(e) => setText({ ...text, body: e.target.value })} /></Labelled>
        </div>
      )}
    </Screen>
  );

  if (kind === 'resume') return (
    <Screen L={L} key="form" title={title} onClose={() => setPick(true)} foot={See}>
      <div className="space-y-4">{Note}{clear}
        <p className="text-[15px] text-soft">{L('Write in English. Leave out what you do not need.', 'अंग्रेज़ी में लिखें। जो ज़रूरी नहीं, खाली छोड़ दें।', 'انگریزی میں لکھیں۔ جو ضروری نہیں، خالی چھوڑ دیں۔')}</p>
        {v.withPhoto !== false && <PhotoField L={L} value={v.photo} onChange={(photo) => put({ photo })} />}
        <Field label={L('Your name', 'आपका नाम')} value={v.name} onChange={(name) => put({ name })} />
        <Field label={L('What work do you do or want?', 'कौन सा काम करते हैं या चाहिए?', 'کون سا کام کرتے ہیں یا چاہیے؟')} value={v.title} placeholder="Accountant" onChange={(t) => put({ title: t })} />
        <Field label={L('Mobile number', 'मोबाइल नंबर')} value={v.phone} inputMode="tel" onChange={(phone) => put({ phone })} />
        <Field label={L('Email', 'ईमेल', 'ای میل')} value={v.mail} inputMode="email" autoCapitalize="none" onChange={(mail) => put({ mail })} />
        <Field label={L('City or address', 'शहर या पता', 'شہر یا پتہ')} value={v.address} max={140} onChange={(address) => put({ address })} />
        <section className="panel space-y-3 p-4"><h3 className="text-[18px]">{L('Ready lines', 'तैयार लाइनें', 'تیار لائنیں', 'तयार ओळी')}</h3>
          <Labelled label={L('Kind of work', 'किस तरह का काम', 'کس طرح کا کام', 'कामाचा प्रकार')}><select className="field" value={job} onChange={(e) => setJob(e.target.value)}>{JOB_KINDS.map(([k, n]) => <option key={k} value={k}>{L(...n)}</option>)}</select></Labelled>
          <p className="text-[15px] text-soft">{L('Tap to put it in the resume. Take only what is true.', 'रिज़्यूमे में डालने के लिए दबाएँ। जो सच हो वही लें।', 'ریزیومے میں ڈالنے کے لیے دبائیں۔ جو سچ ہو وہی لیں۔', 'रिझ्युमेमध्ये टाकण्यासाठी दाबा. जे खरे आहे तेच घ्या.')}</p>
          {(([, , about, skills]) => <><Ready items={about} on={(t) => v.about === t} onPick={(t) => put({ about: v.about === t ? '' : t })} /><Ready items={skills} on={(t) => (v.skills || '').split(',').some((x) => x.trim() === t)} onPick={(t) => { const l = (v.skills || '').split(',').map((x) => x.trim()).filter(Boolean); put({ skills: (l.includes(t) ? l.filter((x) => x !== t) : [...l, t]).join(', ').slice(0, 300) }); }} /></>)(JOB_KINDS.find(([k]) => k === job))}
        </section>
        <Field long max={600} label={L('About you in 2 lines', 'अपने बारे में 2 लाइन', 'اپنے بارے میں 2 لائن')} value={v.about} onChange={(about) => put({ about })} />
        <Rows L={L} title={L('Education', 'पढ़ाई', 'پڑھائی')} rows={v.study} onChange={(study) => put({ study })} add={L('Add more', 'और जोड़ें', 'اور جوڑیں')} cols={[['a', L('Course or class', 'कोर्स या क्लास', 'کورس یا کلاس'), { placeholder: 'B.Com' }], ['b', L('School, college or board', 'स्कूल, कॉलेज या बोर्ड', 'اسکول، کالج یا بورڈ')], ['c', L('Year', 'साल', 'سال'), { placeholder: '2024', max: 20 }], ['d', L('Marks', 'नंबर', 'نمبر'), { placeholder: '72%', max: 20 }]]} />
        <Rows L={L} title={L('Work done before', 'पहले किया हुआ काम', 'پہلے کیا ہوا کام')} rows={v.work} onChange={(work) => put({ work })} add={L('Add more', 'और जोड़ें', 'اور جوڑیں')} cols={[['a', L('Post', 'पद', 'عہدہ')], ['b', L('Company or shop', 'कंपनी या दुकान', 'کمپنی یا دکان')], ['c', L('From when to when', 'कब से कब तक', 'کب سے کب تک'), { placeholder: '2022 to 2024', max: 30 }], ['d', L('What did you do there?', 'वहाँ क्या काम किया?', 'وہاں کیا کام کیا؟'), { long: true, max: 500 }]]} />
        <Field long max={300} label={L('Skills', 'क्या क्या आता है', 'کیا کیا آتا ہے')} hint={L('put a comma between them', 'बीच में कॉमा लगाएँ', 'بیچ میں کوما لگائیں')} placeholder="Tally, MS Excel, Typing" value={v.skills} onChange={(skills) => put({ skills })} />
        <Field label={L('Languages you speak', 'कौन सी भाषाएँ आती हैं', 'کون سی زبانیں آتی ہیں')} placeholder="Hindi, Marathi, English" value={v.langs} onChange={(langs) => put({ langs })} />
        <section className="panel space-y-3 p-4"><h3 className="text-[18px]">{L('Personal details', 'निजी जानकारी', 'ذاتی معلومات', 'वैयक्तिक माहिती')}</h3>
          <Field label={L("Father's name", 'पिता का नाम', 'والد کا نام', 'वडिलांचे नाव')} value={v.father} onChange={(father) => put({ father })} />
          <Field label={L('Date of birth', 'जन्म तारीख', 'تاریخ پیدائش')} value={v.dob} max={20} placeholder="12/04/2001" onChange={(dob) => put({ dob })} />
          <Field label={L('Gender', 'लिंग', 'جنس', 'लिंग')} value={v.gender} max={20} placeholder="Male" onChange={(gender) => put({ gender })} />
          <Field label={L('Married or single', 'शादीशुदा या अविवाहित', 'شادی شدہ یا غیر شادی شدہ', 'विवाहित की अविवाहित')} value={v.marital} max={20} placeholder="Single" onChange={(marital) => put({ marital })} />
          <label className="flex min-h-[48px] items-center gap-3 font-semibold"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--act))]" checked={Boolean(v.declare)} onChange={(e) => put({ declare: e.target.checked })} />{L('Declaration and place for the sign', 'घोषणा और साइन की जगह', 'اقرار اور سائن کی جگہ', 'घोषणा आणि सहीची जागा')}</label>
          {v.declare && <SignField L={L} value={v.sign} onChange={(sign) => put({ sign })} />}
        </section>
        <section className="panel space-y-3 p-4"><h3 className="text-[18px]">{L('More parts', 'और हिस्से', 'مزید حصے', 'आणखी भाग')}</h3>
          <Ready items={SECTIONS} on={(t) => (v.extra || []).some((e) => e.a === t)} onPick={(t) => put({ extra: (v.extra || []).some((e) => e.a === t) ? v.extra.filter((e) => e.a !== t || e.b) : [...(v.extra || []), { a: t, b: '' }].slice(0, 8) })} />
          {(v.extra || []).map((e, i) => <div key={i} className="space-y-2 border-t border-line pt-3"><div className="flex gap-2"><input className="field min-w-0 flex-1 font-semibold" maxLength={40} aria-label={L('Heading', 'शीर्षक', 'سرخی')} value={e.a} onChange={(z) => put({ extra: v.extra.map((y, k) => (k === i ? { ...y, a: z.target.value } : y)) })} /><button type="button" aria-label={L('Remove', 'हटाएँ', 'ہٹائیں')} className="flex h-12 w-12 items-center justify-center text-bad" onClick={() => put({ extra: v.extra.filter((_, k) => k !== i) })}><Trash2 size={20} /></button></div><textarea className="field" rows={3} maxLength={700} aria-label={e.a} placeholder={L('one on each line', 'हर लाइन में एक', 'ہر لائن میں ایک', 'प्रत्येक ओळीत एक')} value={e.b} onChange={(z) => put({ extra: v.extra.map((y, k) => (k === i ? { ...y, b: z.target.value } : y)) })} /></div>)}
          <button type="button" className="btn-line w-full" disabled={(v.extra || []).length >= 8} onClick={() => put({ extra: [...(v.extra || []), { a: '', b: '' }] })}><Plus size={19} />{L('Your own part', 'अपना हिस्सा', 'اپنا حصہ', 'स्वतःचा भाग')}</button>
        </section>
        <Field label={L('Anything else', 'और कुछ', 'اور کچھ')} hint={L('hobbies, licence, awards', 'शौक, लाइसेंस, इनाम', 'شوق، لائسنس، انعام')} max={200} value={v.more} onChange={(more) => put({ more })} />
      </div>
    </Screen>
  );

  const parts = BIO[v.lang].slice(1);
  return (
    <Screen L={L} key="form" title={title} onClose={() => setPick(true)} foot={See}>
      <div className="space-y-4">{Note}{clear}
        <Labelled group label={L('Language of the biodata', 'बायोडाटा की भाषा', 'بایوڈاٹا کی زبان')}><Chips label={L('Language', 'भाषा')} value={v.lang} onChange={(x) => put({ lang: x })} options={PAGE_LANGS} /></Labelled>
        {v.withPhoto !== false && <PhotoField L={L} value={v.photo} onChange={(photo) => put({ photo })} />}
        <Labelled label={L('Line at the top', 'सबसे ऊपर की लाइन', 'سب سے اوپر کی لائن')}><select className="field" value={v.head} onChange={(e) => put({ head: e.target.value })}>{HEADS.map((h) => <option key={h} value={h}>{h || L('Nothing', 'कुछ नहीं', 'کچھ نہیں')}</option>)}</select></Labelled>
        <p className="text-[15px] text-soft">{L('Only what you fill in is printed.', 'जो भरेंगे, सिर्फ़ वही छपेगा।', 'جو بھریں گے، صرف وہی چھپے گا۔')}</p>
        {parts.map(([name, labels], i) => (
          <section key={i} className="panel space-y-3 p-4"><h3 className="text-[18px]" dir="auto">{name}</h3>
            {labels.map((l, j) => <React.Fragment key={j}><Field label={l} max={160} value={v.values[i]?.[j]} onChange={(x) => put({ values: v.values.map((r, a) => (a === i ? Object.assign([], r, { [j]: x }) : r)) })} />{i === 0 && j === 1 && yearsOld(v.values[0]?.[1]) > 0 && <label className="flex min-h-[44px] items-center gap-3 font-semibold"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--act))]" checked={Boolean(v.age)} onChange={(e) => put({ age: e.target.checked })} />{L(`Write the age too: ${yearsOld(v.values[0][1])}`, `उम्र भी लिखें: ${yearsOld(v.values[0][1])}`, `عمر بھی لکھیں: ${yearsOld(v.values[0][1])}`, `वयही लिहा: ${yearsOld(v.values[0][1])}`)}</label>}</React.Fragment>)}
            {i === 2 && <label className="flex min-h-[48px] items-center gap-3 font-semibold"><input type="checkbox" className="h-6 w-6 shrink-0 accent-[rgb(var(--act))]" checked={Boolean(v.hide)} onChange={(e) => put({ hide: e.target.checked })} />{L('Do not print the number and address', 'नंबर और पता न छापें', 'نمبر اور پتہ نہ چھاپیں', 'नंबर आणि पत्ता छापू नका')}</label>}
            {i === 1 && v.extra.map((e, j) => <div key={`x${j}`} className="flex gap-2"><input className="field min-w-0 flex-1" dir="auto" maxLength={40} placeholder={L('Heading', 'शीर्षक', 'سرخی')} value={e.a || ''} onChange={(z) => put({ extra: v.extra.map((y, k) => (k === j ? { ...y, a: z.target.value } : y)) })} /><input className="field min-w-0 flex-[1.4]" dir="auto" maxLength={160} placeholder={L('Details', 'जानकारी', 'معلومات')} value={e.b || ''} onChange={(z) => put({ extra: v.extra.map((y, k) => (k === j ? { ...y, b: z.target.value } : y)) })} /></div>)}
            {i === 1 && v.extra.length < 6 && <button type="button" className="btn-line w-full" onClick={() => put({ extra: [...v.extra, {}] })}><Plus size={19} />{L('Add your own line', 'अपनी लाइन जोड़ें', 'اپنی لائن جوڑیں')}</button>}
          </section>
        ))}
        <section className="panel space-y-3 p-4"><h3 className="text-[18px]">{L('A few words', 'कुछ और बातें', 'کچھ اور باتیں', 'आणखी थोडे')}</h3>
          <Field long max={300} label={L('About the person', 'अपने बारे में', 'اپنے بارے میں', 'स्वतःबद्दल')} value={v.about} onChange={(about) => put({ about })} />
          <Ready items={BIO_LINES[v.lang][0]} on={(t) => (v.about || '').includes(t)} onPick={(t) => put({ about: (v.about || '').includes(t) ? v.about.replace(t, '').replace(/ {2,}/g, ' ').trim() : `${v.about || ''} ${t}`.trim().slice(0, 300) })} />
          <Field long max={300} label={L('Looking for', 'कैसा रिश्ता चाहिए', 'کیسا رشتہ چاہیے', 'कसे स्थळ हवे')} value={v.want} onChange={(want) => put({ want })} />
          <Ready items={BIO_LINES[v.lang][1]} on={(t) => (v.want || '').includes(t)} onPick={(t) => put({ want: (v.want || '').includes(t) ? v.want.replace(t, '').replace(/ {2,}/g, ' ').trim() : `${v.want || ''} ${t}`.trim().slice(0, 300) })} />
        </section>
        {v.withPhoto !== false && <section className="panel space-y-3 p-4"><h3 className="text-[18px]">{L('More photos on page 2', 'पेज 2 पर और फ़ोटो', 'صفحہ 2 پر اور فوٹو', 'पान 2 वर आणखी फोटो')}</h3>{[...(v.photos || []), ''].slice(0, 4).map((x, i) => <PhotoField key={i} L={L} plain value={x} onChange={(y) => put({ photos: Object.assign([...(v.photos || [])], { [i]: y }).filter(Boolean) })} />)}</section>}
      </div>
    </Screen>
  );
}
