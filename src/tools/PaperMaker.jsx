import React, { useEffect, useRef, useState } from 'react';
import { Camera, ChevronRight, Eye, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { DATES, FIELDS, LETTERS } from '../data/letters';
import { photoCanvas } from '../lib/cutout';
import { BIO, HEADS, JOBS, biodata, biodataStart, letter, letterText, resume } from '../lib/papers';
import { paperPdf, smallPicture } from '../lib/paper';
import { keepScan } from '../lib/scans';
import { Labelled } from '../ui';
import { Chips, Outs, Screen, fileOf, keep, kept } from './shell';

const COLOURS = ['#1F3A5F', '#5B3DF5', '#0B6B4F', '#9B1C31', '#15132B', '#A34E00'];
const Colours = ({ L, value, onChange, list = COLOURS }) => <Labelled group label={L('Colour', 'रंग', 'رنگ')}><div role="radiogroup" className="flex flex-wrap gap-3">{list.map((c, i) => <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={`${L('Colour', 'रंग', 'رنگ')} ${i + 1}`} onClick={() => onChange(c)} style={{ background: c }} className={`h-11 w-11 rounded-full ring-offset-2 ring-offset-page ${value === c ? 'ring-[3px] ring-violet' : ''}`} />)}</div></Labelled>;
const Field = ({ label, hint, value, onChange, long, max = 90, ...o }) => <Labelled label={label} hint={hint}>{long ? <textarea className="field" dir="auto" rows={3} maxLength={max} value={value || ''} onChange={(e) => onChange(e.target.value)} {...o} /> : <input className="field" dir="auto" maxLength={max} value={value || ''} onChange={(e) => onChange(e.target.value)} {...o} />}</Labelled>;

/* A photo for the paper, kept small so the form is still there next time. */
function PhotoField({ L, value, onChange }) {
  const pick = useRef(null);
  const take = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { onChange((await photoCanvas(f, 640)).toDataURL('image/jpeg', 0.88)); } catch { /* not a photo */ } };
  return (
    <div className="flex items-center gap-3">
      <input ref={pick} type="file" accept="image/*" hidden onChange={take} />
      {value && <img src={value} alt="" className="h-20 w-16 rounded-[14px] object-cover" />}
      <button type="button" className="btn-line flex-1" onClick={() => pick.current.click()}><Camera size={19} />{value ? L('Change photo', 'फ़ोटो बदलें', 'فوٹو بدلیں') : L('Add a photo', 'फ़ोटो जोड़ें', 'فوٹو جوڑیں')}</button>
      {value && <button type="button" onClick={() => onChange('')} aria-label={L('Remove photo', 'फ़ोटो हटाएँ', 'فوٹو ہٹائیں')} className="flex h-12 w-12 items-center justify-center text-bad"><Trash2 size={20} /></button>}
    </div>
  );
}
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

export default function PaperMaker({ L, lang, kind, me, onClose, onPrint, onRead }) {
  const KEY = `najam_${kind}`;
  const [v, setV] = useState(() => {
    if (kind === 'resume') return kept(KEY, { ...JOBS, name: me?.name || '', phone: me?.phone || '' });
    if (kind === 'biodata') return kept(KEY, biodataStart(lang));
    return kept(KEY, { lang: lang === 'hi' ? 'hi' : 'en', name: me?.name || '', mobile: me?.phone || '', city: '' });
  });
  const put = (x) => setV((o) => { const n = { ...o, ...x }; keep(KEY, n); return n; });
  const [id, setId] = useState(''); // the chosen application
  const [text, setText] = useState(null); // its words, once the person looks at them
  const [paper, setPaper] = useState(null);
  const [busy, setBusy] = useState(''); const [note, setNote] = useState('');
  const today = new Date(); const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const chosen = LETTERS.find((x) => x.id === id);

  const show = async (over = {}, words = text) => {
    setBusy('see'); setNote('');
    try {
      const n = { ...v, ...over };
      const p = kind === 'resume' ? await resume(n, await load(n.photo)) : kind === 'biodata' ? await biodata(n, await load(n.photo)) : await letter({ lang: n.lang, ...words, name: n.name, date: day });
      setPaper(p);
    } catch { setNote(L('This did not work. Please try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔')); }
    setBusy('');
  };
  const file = kind === 'letter' ? (chosen ? chosen.name[0].replace(/[:()]/g, '') : 'Application') : `${v.name || v.values?.[0]?.[0] || 'My'} ${kind === 'resume' ? 'Resume' : 'Biodata'}`;
  const held = useRef(null);
  const make = async () => {
    if (held.current?.paper === paper) return held.current.file;
    const pdf = await paperPdf(paper, file); const f = fileOf(pdf, file, 'pdf');
    held.current = { paper, file: f, id: held.current?.id || `made-${Date.now().toString(36)}` };
    keepScan({ id: held.current.id, at: Date.now(), name: file, pages: paper.pages.length, pdf, thumb: await smallPicture(paper.pages[0].canvas), work: null });
    return f;
  };
  const title = { resume: L('Resume maker', 'रिज़्यूमे बनाएँ', 'ریزیومے بنائیں'), biodata: L('Marriage biodata', 'शादी का बायोडाटा', 'شادی کا بایوڈاٹا'), letter: L('Write an application', 'आवेदन लिखें', 'درخواست لکھیں') }[kind];
  const See = <button type="button" className="btn-main min-h-[58px] w-full text-[17px]" disabled={Boolean(busy)} onClick={() => show()}>{busy === 'see' ? <Loader2 size={20} className="animate-spin" /> : <Eye size={21} />}{L('See it ready', 'तैयार देखें', 'تیار دیکھیں')}</button>;
  const Note = note && <p role="status" className="rounded-[20px] bg-c4 px-4 py-3 font-medium text-letter">{note}</p>;

  if (paper) return (
    <Screen L={L} key="see" title={title} onClose={() => { setPaper(null); setNote(''); }} foot={<Outs L={L} make={make} onPrint={onPrint} busy={busy} setBusy={setBusy} say={setNote} />}>
      <div className="space-y-4">
        {kind === 'resume' && <Chips label={L('Design', 'डिज़ाइन', 'ڈیزائن')} value={v.design} disabled={Boolean(busy)} onChange={(design) => { put({ design }); show({ design }); }} options={[['side', L('Design 1', 'डिज़ाइन 1', 'ڈیزائن 1')], ['top', L('Design 2', 'डिज़ाइन 2', 'ڈیزائن 2')], ['plain', L('Simple', 'सादा', 'سادہ')]]} />}
        {kind !== 'letter' && <Colours L={L} value={v.colour} onChange={(colour) => { put({ colour }); show({ colour }); }} />}
        {Note}
        <Pages paper={paper} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-line px-3" onClick={() => setPaper(null)}><Pencil size={19} />{L('Change', 'बदलें', 'بدلیں')}</button>
          <button type="button" className="btn-line px-3" disabled={Boolean(busy)} onClick={async () => { setBusy('read'); try { onRead({ name: file, pdf: await make() }); } catch { setNote(L('This did not work. Please try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔')); } setBusy(''); }}>{L('Sign, lock and more', 'साइन, लॉक और बहुत कुछ', 'سائن، لاک اور بہت کچھ')}</button>
        </div>
        <p className="text-[14px] text-soft">{L('A copy stays in Scan, My files.', 'एक कॉपी स्कैन की "मेरी फ़ाइलें" में रहती है।', 'ایک کاپی اسکین کی "میری فائلیں" میں رہتی ہے۔')}</p>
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
    <Screen L={L} title={title} onClose={onClose} foot={See}>
      <div className="space-y-4">{Note}
        <p className="text-[15px] text-soft">{L('Write in English. Leave out what you do not need.', 'अंग्रेज़ी में लिखें। जो ज़रूरी नहीं, खाली छोड़ दें।', 'انگریزی میں لکھیں۔ جو ضروری نہیں، خالی چھوڑ دیں۔')}</p>
        <PhotoField L={L} value={v.photo} onChange={(photo) => put({ photo })} />
        <Field label={L('Your name', 'आपका नाम')} value={v.name} onChange={(name) => put({ name })} />
        <Field label={L('What work do you do or want?', 'कौन सा काम करते हैं या चाहिए?', 'کون سا کام کرتے ہیں یا چاہیے؟')} value={v.title} placeholder="Accountant" onChange={(t) => put({ title: t })} />
        <Field label={L('Mobile number', 'मोबाइल नंबर')} value={v.phone} inputMode="tel" onChange={(phone) => put({ phone })} />
        <Field label={L('Email', 'ईमेल', 'ای میل')} value={v.mail} inputMode="email" autoCapitalize="none" onChange={(mail) => put({ mail })} />
        <Field label={L('City or address', 'शहर या पता', 'شہر یا پتہ')} value={v.address} max={140} onChange={(address) => put({ address })} />
        <Field long max={600} label={L('About you in 2 lines', 'अपने बारे में 2 लाइन', 'اپنے بارے میں 2 لائن')} value={v.about} onChange={(about) => put({ about })} />
        <Rows L={L} title={L('Education', 'पढ़ाई', 'پڑھائی')} rows={v.study} onChange={(study) => put({ study })} add={L('Add more', 'और जोड़ें', 'اور جوڑیں')} cols={[['a', L('Course or class', 'कोर्स या क्लास', 'کورس یا کلاس'), { placeholder: 'B.Com' }], ['b', L('School, college or board', 'स्कूल, कॉलेज या बोर्ड', 'اسکول، کالج یا بورڈ')], ['c', L('Year', 'साल', 'سال'), { placeholder: '2024', max: 20 }], ['d', L('Marks', 'नंबर', 'نمبر'), { placeholder: '72%', max: 20 }]]} />
        <Rows L={L} title={L('Work done before', 'पहले किया हुआ काम', 'پہلے کیا ہوا کام')} rows={v.work} onChange={(work) => put({ work })} add={L('Add more', 'और जोड़ें', 'اور جوڑیں')} cols={[['a', L('Post', 'पद', 'عہدہ')], ['b', L('Company or shop', 'कंपनी या दुकान', 'کمپنی یا دکان')], ['c', L('From when to when', 'कब से कब तक', 'کب سے کب تک'), { placeholder: '2022 to 2024', max: 30 }], ['d', L('What did you do there?', 'वहाँ क्या काम किया?', 'وہاں کیا کام کیا؟'), { long: true, max: 500 }]]} />
        <Field long max={300} label={L('Skills', 'क्या क्या आता है', 'کیا کیا آتا ہے')} hint={L('put a comma between them', 'बीच में कॉमा लगाएँ', 'بیچ میں کوما لگائیں')} placeholder="Tally, MS Excel, Typing" value={v.skills} onChange={(skills) => put({ skills })} />
        <Field label={L('Languages you speak', 'कौन सी भाषाएँ आती हैं', 'کون سی زبانیں آتی ہیں')} placeholder="Hindi, Marathi, English" value={v.langs} onChange={(langs) => put({ langs })} />
        <Field label={L('Anything else', 'और कुछ', 'اور کچھ')} hint={L('hobbies, licence, awards', 'शौक, लाइसेंस, इनाम', 'شوق، لائسنس، انعام')} max={200} value={v.more} onChange={(more) => put({ more })} />
      </div>
    </Screen>
  );

  const parts = BIO[v.lang].slice(1);
  return (
    <Screen L={L} title={title} onClose={onClose} foot={See}>
      <div className="space-y-4">{Note}
        <Labelled group label={L('Language of the biodata', 'बायोडाटा की भाषा', 'بایوڈاٹا کی زبان')}><Chips label={L('Language', 'भाषा')} value={v.lang} onChange={(x) => put({ lang: x })} options={[['en', 'English'], ['hi', 'हिंदी'], ['mr', 'मराठी'], ['ur', 'اردو']]} /></Labelled>
        <PhotoField L={L} value={v.photo} onChange={(photo) => put({ photo })} />
        <Labelled label={L('Line at the top', 'सबसे ऊपर की लाइन', 'سب سے اوپر کی لائن')}><select className="field" value={v.head} onChange={(e) => put({ head: e.target.value })}>{HEADS.map((h) => <option key={h} value={h}>{h || L('Nothing', 'कुछ नहीं', 'کچھ نہیں')}</option>)}</select></Labelled>
        <p className="text-[15px] text-soft">{L('Only what you fill in is printed.', 'जो भरेंगे, सिर्फ़ वही छपेगा।', 'جو بھریں گے، صرف وہی چھپے گا۔')}</p>
        {parts.map(([name, labels], i) => (
          <section key={i} className="panel space-y-3 p-4"><h3 className="text-[18px]" dir="auto">{name}</h3>
            {labels.map((l, j) => <Field key={j} label={l} max={160} value={v.values[i]?.[j]} onChange={(x) => put({ values: v.values.map((r, a) => (a === i ? Object.assign([], r, { [j]: x }) : r)) })} />)}
            {i === 1 && v.extra.map((e, j) => <div key={`x${j}`} className="flex gap-2"><input className="field min-w-0 flex-1" dir="auto" maxLength={40} placeholder={L('Heading', 'शीर्षक', 'سرخی')} value={e.a || ''} onChange={(z) => put({ extra: v.extra.map((y, k) => (k === j ? { ...y, a: z.target.value } : y)) })} /><input className="field min-w-0 flex-[1.4]" dir="auto" maxLength={160} placeholder={L('Details', 'जानकारी', 'معلومات')} value={e.b || ''} onChange={(z) => put({ extra: v.extra.map((y, k) => (k === j ? { ...y, b: z.target.value } : y)) })} /></div>)}
            {i === 1 && v.extra.length < 6 && <button type="button" className="btn-line w-full" onClick={() => put({ extra: [...v.extra, {}] })}><Plus size={19} />{L('Add your own line', 'अपनी लाइन जोड़ें', 'اپنی لائن جوڑیں')}</button>}
          </section>
        ))}
      </div>
    </Screen>
  );
}
