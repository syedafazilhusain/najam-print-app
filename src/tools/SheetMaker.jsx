import React, { useEffect, useRef, useState } from 'react';
import { paperPdf } from '../lib/paper';
import { NOTICES, cards, labels, notice, rent } from '../lib/shopPapers';
import { Labelled, Segmented } from '../ui';
import { Chips, Outs, Screen, fileOf, keep, kept } from './shell';

const COLOURS = ['#5B3DF5', '#15132B', '#0B6B4F', '#C4213A', '#1457D9', '#A34E00', '#B8246F'];
const today = () => new Date().toLocaleDateString('en-GB').replace(/\//g, '/');

/* What each paper asks for: [key, words, more]. */
const KINDS = {
  notice: { draw: notice, start: { big: '', small: '', phone: '', design: 'band', colour: '#C4213A' }, designs: [['band', ['Half colour', 'आधा रंग', 'آدھا رنگ', 'अर्धा रंग']], ['full', ['Full colour', 'पूरा रंग', 'پورا رنگ', 'पूर्ण रंग']], ['frame', ['Border', 'बॉर्डर', 'بارڈر', 'बॉर्डर']]],
    fields: [['big', ['Big words', 'बड़े शब्द', 'بڑے الفاظ', 'मोठे शब्द'], { long: true, max: 90 }], ['small', ['Small words below', 'नीचे छोटे शब्द', 'نیچے چھوٹے الفاظ', 'खाली लहान शब्द'], { long: true, max: 200 }], ['phone', ['Mobile number', 'मोबाइल नंबर'], { mode: 'tel', max: 20 }]], ready: (v) => v.big.trim() },
  cards: { draw: cards, start: { shop: '', name: '', work: '', phone: '', mail: '', address: '', design: 'top', colour: '#1457D9' }, exact: true, note: ['10 cards on one A4 sheet. Print on thick paper and cut on the lines.', 'एक A4 पर 10 कार्ड। मोटे काग़ज़ पर प्रिंट करके लाइन पर काटें।', 'ایک A4 پر 10 کارڈ۔ موٹے کاغذ پر پرنٹ کر کے لائن پر کاٹیں۔', 'एका A4 वर 10 कार्ड. जाड कागदावर प्रिंट करून रेघेवर कापा.'],
    designs: [['top', ['Colour on top', 'ऊपर रंग', 'اوپر رنگ', 'वर रंग']], ['left', ['Side line', 'साइड लाइन', 'سائیڈ لائن', 'बाजूची रेघ']], ['dark', ['Full colour', 'पूरा रंग', 'پورا رنگ', 'पूर्ण रंग']], ['serif', ['Classic', 'क्लासिक', 'کلاسک', 'क्लासिक']]],
    fields: [['shop', ['Name of the shop or firm', 'दुकान या फ़र्म का नाम', 'دکان یا فرم کا نام', 'दुकान किंवा फर्मचे नाव']], ['name', ['Name', 'नाम', 'نام']], ['work', ['Work', 'काम', 'کام', 'काम'], { eg: 'Electrician' }], ['phone', ['Mobile number', 'मोबाइल नंबर'], { mode: 'tel', max: 30 }], ['mail', ['Email', 'ईमेल', 'ای میل'], { mode: 'email' }], ['address', ['Address', 'पता', 'پتہ', 'पत्ता'], { max: 110 }]], ready: (v) => v.shop.trim() || v.name.trim() },
  labels: { draw: (v, k) => labels({ ...v, words: { en: ['Name', 'Class', 'Roll', 'Subject'], hi: ['नाम', 'कक्षा', 'रोल', 'विषय'], mr: ['नाव', 'इयत्ता', 'रोल', 'विषय'] }[v.lang] }, k), start: { school: '', name: '', cls: '', roll: '', subject: '', lang: 'en', colour: '#1457D9' }, exact: true, langs: true, note: ['24 labels on one A4 sticker sheet.', 'एक A4 स्टिकर शीट पर 24 लेबल।', 'ایک A4 اسٹیکر شیٹ پر 24 لیبل۔', 'एका A4 स्टिकर शीटवर 24 लेबल.'],
    fields: [['school', ['Name of the school or college', 'स्कूल या कॉलेज का नाम', 'اسکول یا کالج کا نام'], { max: 45 }], ['name', ["Student's name", 'बच्चे का नाम', 'بچے کا نام', 'मुलाचे नाव'], { max: 40 }], ['cls', ['Class and section', 'क्लास और सेक्शन', 'کلاس اور سیکشن'], { max: 16 }], ['roll', ['Roll number', 'रोल नंबर', 'رول نمبر'], { max: 8 }], ['subject', ['Subjects', 'विषय', 'مضامین', 'विषय'], { max: 200, eg: 'Marathi, Hindi, English, Maths', hint: ['put a comma between them', 'बीच में कॉमा लगाएँ', 'بیچ میں کوما لگائیں'] }]], ready: (v) => v.name.trim() },
  rent: { draw: rent, start: { no: '', date: today(), tenant: '', owner: '', amount: '', month: '', address: '', how: '', colour: '#15132B' }, note: ['Two receipts on one page. The owner signs them.', 'एक पेज पर दो रसीद। मकान मालिक साइन करेगा।', 'ایک صفحے پر دو رسید۔ مکان مالک سائن کرے گا۔', 'एका पानावर दोन पावत्या. घरमालक सही करेल.'],
    fields: [['tenant', ['Who pays the rent', 'किराएदार का नाम', 'کرایہ دار کا نام', 'भाडेकरूचे नाव']], ['owner', ["Owner's name", 'मकान मालिक का नाम', 'مکان مالک کا نام', 'घरमालकाचे नाव']], ['amount', ['Amount', 'रकम', 'رقم'], { mode: 'numeric', max: 9 }], ['month', ['Month', 'महीना', 'مہینہ', 'महिना'], { eg: 'December 2026' }], ['address', ['Address of the house', 'मकान का पता', 'مکان کا پتہ', 'घराचा पत्ता'], { max: 120 }], ['date', ['Date', 'तारीख', 'تاریخ']], ['no', ['Receipt number', 'रसीद नंबर', 'رسید نمبر', 'पावती क्रमांक'], { max: 10 }], ['how', ['Paid by', 'कैसे दिए', 'کیسے دیے', 'कसे दिले'], { eg: 'Cash, UPI' }]], ready: (v) => v.tenant.trim() || v.amount },
};

/* One screen for the small papers: words, colour, design, and the paper itself below. */
export default function SheetMaker({ L, lang, kind, title, onClose, onPrint }) {
  const K = KINDS[kind]; const KEY = `najam_${kind}`;
  const [v, setV] = useState(() => ({ ...kept(KEY, K.start), ...(kind === 'rent' ? { date: today() } : {}) }));
  const put = (x) => setV((o) => { const n = { ...o, ...x }; keep(KEY, n); return n; });
  const [busy, setBusy] = useState(''); const [note, setNote] = useState('');
  const view = useRef(null); const ok = Boolean(K.ready(v)); const i = { en: 0, hi: 1, ur: 2, mr: 3 }[lang] || 0;
  useEffect(() => {
    if (!ok) return undefined; let on = true;
    const t = setTimeout(() => K.draw(v, 1.2).then((p) => { const c = view.current; const s = p.pages[0].canvas; if (on && c) { c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); } }).catch(() => {}), 250);
    return () => { on = false; clearTimeout(t); };
  }, [v, ok]);
  const make = async () => { const p = await K.draw(v, 3.125); return fileOf(await paperPdf(p, title), title, 'pdf'); };
  return (
    <Screen L={L} title={title} onClose={onClose} foot={ok && <Outs L={L} make={make} onPrint={(f) => onPrint(f, { exact: true })} busy={busy} setBusy={setBusy} say={setNote} />}>
      <div className="space-y-4">
        {K.note && <p className="text-[15px] text-soft">{L(...K.note)}</p>}
        {kind === 'notice' && <div className="noscroll -mx-4 flex gap-2 overflow-x-auto px-4">{NOTICES.map(([id, w]) => <button key={id} type="button" onClick={() => put({ big: w[i] || w[0] })} className="btn-line min-h-[44px] shrink-0 px-4 text-[15px]">{w[i] || w[0]}</button>)}</div>}
        {K.langs && <Segmented label={L('Language', 'भाषा')} value={v.lang} onChange={(x) => put({ lang: x })} options={[{ id: 'en', label: 'English' }, { id: 'hi', label: 'हिंदी' }, { id: 'mr', label: 'मराठी' }]} />}
        {K.fields.map(([k, w, o = {}]) => (
          <Labelled key={k} label={L(...w)} hint={o.hint && L(...o.hint)}>{o.long ? <textarea className="field" rows={2} dir="auto" maxLength={o.max} value={v[k]} onChange={(e) => put({ [k]: e.target.value })} />
            : <input className="field" dir="auto" inputMode={o.mode} autoCapitalize={o.mode === 'email' ? 'none' : undefined} maxLength={o.max || 60} placeholder={o.eg} value={v[k]} onChange={(e) => put({ [k]: o.mode === 'numeric' ? e.target.value.replace(/\D/g, '') : e.target.value })} />}</Labelled>
        ))}
        {K.designs && <Labelled group label={L('Design', 'डिज़ाइन', 'ڈیزائن')}><Chips label={L('Design', 'डिज़ाइन', 'ڈیزائن')} value={v.design} onChange={(design) => put({ design })} options={K.designs.map(([id, w]) => [id, L(...w)])} /></Labelled>}
        <Labelled group label={L('Colour', 'रंग', 'رنگ')}><div role="radiogroup" className="flex flex-wrap gap-3">{COLOURS.map((c, n) => <button key={c} type="button" role="radio" aria-checked={v.colour === c} aria-label={`${L('Colour', 'रंग', 'رنگ')} ${n + 1}`} onClick={() => put({ colour: c })} style={{ background: c }} className={`h-11 w-11 rounded-full ring-offset-2 ring-offset-page ${v.colour === c ? 'ring-[3px] ring-violet' : ''}`} />)}</div></Labelled>
        {note && <p role="status" className="rounded-[20px] bg-c4 px-4 py-3 font-medium text-letter">{note}</p>}
        {ok && <canvas ref={view} role="img" aria-label={title} className="block w-full rounded-[10px] shadow-soft" />}
        <button type="button" className="btn w-full text-soft" onClick={() => put(K.start)}>{L('Clear', 'हटाएँ')}</button>
      </div>
    </Screen>
  );
}
