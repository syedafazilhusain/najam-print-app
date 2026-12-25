import React, { useEffect, useRef, useState } from 'react';
import { paperPdf } from '../lib/paper';
import { CARDS, LABELS, NOTICES, billRows, cards, invoice, labels, notice, rent, showCards, showLabels } from '../lib/shopPapers';
import { Labelled, Segmented } from '../ui';
import { PhotoField } from './PhotoField';
import { Chips, Outs, Screen, Previous, fileOf, useDraft } from './shell';

const COLOURS = ['#5B3DF5', '#15132B', '#0B6B4F', '#C4213A', '#1457D9', '#A34E00', '#B8246F'];
const today = () => new Date().toLocaleDateString('en-GB').replace(/\//g, '/');

/* What each paper asks for: [key, words, more]. */
const KINDS = {
  notice: { draw: notice, start: { big: '', small: '', phone: '', design: 'band', colour: '#C4213A' }, designs: [['band', ['Half colour', 'आधा रंग', 'آدھا رنگ', 'अर्धा रंग']], ['full', ['Full colour', 'पूरा रंग', 'پورا رنگ', 'पूर्ण रंग']], ['frame', ['Border', 'बॉर्डर', 'بارڈر', 'बॉर्डर']]],
    fields: [['big', ['Big words', 'बड़े शब्द', 'بڑے الفاظ', 'मोठे शब्द'], { long: true, max: 90 }], ['small', ['Small words below', 'नीचे छोटे शब्द', 'نیچے چھوٹے الفاظ', 'खाली लहान शब्द'], { long: true, max: 200 }], ['phone', ['Mobile number', 'मोबाइल नंबर'], { mode: 'tel', max: 20 }]], ready: (v) => v.big.trim() },
  cards: { draw: cards, start: { shop: '', name: '', work: '', phone: '', mail: '', address: '', design: 'top', colour: '#1457D9', logo: '', qr: '', link: '' }, exact: true, note: ['10 cards on one A4 sheet. Print on thick paper and cut on the lines.', 'एक A4 पर 10 कार्ड। मोटे काग़ज़ पर प्रिंट करके लाइन पर काटें।', 'ایک A4 پر 10 کارڈ۔ موٹے کاغذ پر پرنٹ کر کے لائن پر کاٹیں۔', 'एका A4 वर 10 कार्ड. जाड कागदावर प्रिंट करून रेघेवर कापा.'],
    show: showCards, colourOf: (id) => CARDS[id][1], names: Object.entries(CARDS).map(([id, [n]]) => [id, n]), pic: 'logo', wide: true,
    fields: [['shop', ['Name of the shop or firm', 'दुकान या फ़र्म का नाम', 'دکان یا فرم کا نام', 'दुकान किंवा फर्मचे नाव']], ['name', ['Name', 'नाम', 'نام']], ['work', ['Work', 'काम', 'کام', 'काम'], { eg: 'Electrician' }], ['phone', ['Mobile number', 'मोबाइल नंबर'], { mode: 'tel', max: 30 }], ['mail', ['Email', 'ईमेल', 'ای میل'], { mode: 'email' }], ['address', ['Address', 'पता', 'پتہ', 'पत्ता'], { max: 110 }]], ready: (v) => v.shop.trim() || v.name.trim() },
  labels: { draw: labels, start: { school: '', name: '', cls: '', roll: '', subject: '', lang: 'en', design: 'classic', colour: '#1457D9', size: '24', many: false, kids: '', photo: '' }, exact: true, langs: true, note: ['Print on A4 sticker paper and cut.', 'A4 स्टिकर पेपर पर प्रिंट करके काटें।', 'A4 اسٹیکر پیپر پر پرنٹ کر کے کاٹیں۔', 'A4 स्टिकर पेपरवर प्रिंट करून कापा.'],
    show: showLabels, colourOf: (id) => LABELS[id].colour, names: Object.entries(LABELS).map(([id, d]) => [id, d.name]), pic: 'photo',
    fields: [['school', ['Name of the school or college', 'स्कूल या कॉलेज का नाम', 'اسکول یا کالج کا نام'], { max: 45 }], ['name', ["Student's name", 'बच्चे का नाम', 'بچے کا نام', 'मुलाचे नाव'], { max: 40 }], ['cls', ['Class and section', 'क्लास और सेक्शन', 'کلاس اور سیکشن'], { max: 16 }], ['roll', ['Roll number', 'रोल नंबर', 'رول نمبر'], { max: 8 }], ['subject', ['Subjects', 'विषय', 'مضامین', 'विषय'], { max: 200, eg: 'Marathi, Hindi, English, Maths', hint: ['put a comma between them', 'बीच में कॉमा लगाएँ', 'بیچ میں کوما لگائیں'] }]], ready: (v) => (v.many ? v.kids.trim() : v.name.trim()) },
  invoice: { draw: invoice, start: { shop: '', address: '', phone: '', gst: '', tax: '18', no: '', date: today(), to: '', items: '', off: '', note: '', logo: '', colour: '#1457D9' }, pic: 'logo', 
    fields: [['shop', ['Name of the shop or firm', 'दुकान या फ़र्म का नाम', 'دکان یا فرم کا نام', 'दुकान किंवा फर्मचे नाव']], ['address', ['Address', 'पता', 'پتہ', 'पत्ता'], { max: 110 }], ['phone', ['Mobile number', 'मोबाइल नंबर'], { mode: 'tel', max: 30 }], ['gst', ['GST number (if there is one)', 'GST नंबर (हो तो)', 'GST نمبر (ہو تو)', 'GST नंबर (असल्यास)'], { max: 15 }], ['tax', ['GST percent', 'GST कितना %', 'GST کتنا %', 'GST किती %'], { mode: 'numeric', max: 2 }], ['to', ["Customer's name", 'ग्राहक का नाम', 'گاہک کا نام', 'ग्राहकाचे नाव']], ['no', ['Bill number', 'बिल नंबर', 'بل نمبر', 'बिल क्रमांक'], { max: 12 }], ['date', ['Date', 'तारीख', 'تاریخ']], ['items', ['Items', 'सामान', 'سامان', 'वस्तू'], { long: true, rows: 6, max: 4000, eg: 'Notebook, 5, 40\nPen, 10, 10', hint: ['one on each line: name, quantity, rate', 'हर लाइन में एक: नाम, कितने, दाम', 'ہر لائن میں ایک: نام، کتنے، دام', 'प्रत्येक ओळीत एक: नाव, किती, दर'] }], ['off', ['Discount in rupees', 'छूट, रुपये में', 'چھوٹ، روپے میں', 'सूट, रुपयांत'], { mode: 'numeric', max: 7 }], ['note', ['Line at the bottom', 'नीचे की लाइन', 'نیچے کی لائن', 'खालची ओळ'], { max: 90 }]], ready: (v) => billRows(v.items).length > 0 },
  rent: { draw: rent, start: { no: '', date: today(), tenant: '', owner: '', amount: '', month: '', address: '', how: '', colour: '#15132B' }, note: ['Two receipts on one page. The owner signs them.', 'एक पेज पर दो रसीद। मकान मालिक साइन करेगा।', 'ایک صفحے پر دو رسید۔ مکان مالک سائن کرے گا۔', 'एका पानावर दोन पावत्या. घरमालक सही करेल.'],
    fields: [['tenant', ['Who pays the rent', 'किराएदार का नाम', 'کرایہ دار کا نام', 'भाडेकरूचे नाव']], ['owner', ["Owner's name", 'मकान मालिक का नाम', 'مکان مالک کا نام', 'घरमालकाचे नाव']], ['amount', ['Amount', 'रकम', 'رقم'], { mode: 'numeric', max: 9 }], ['month', ['Month', 'महीना', 'مہینہ', 'महिना'], { eg: 'December 2026' }], ['address', ['Address of the house', 'मकान का पता', 'مکان کا پتہ', 'घराचा पत्ता'], { max: 120 }], ['date', ['Date', 'तारीख', 'تاریخ']], ['no', ['Receipt number', 'रसीद नंबर', 'رسید نمبر', 'पावती क्रमांक'], { max: 10 }], ['how', ['Paid by', 'कैसे दिए', 'کیسے دیے', 'कसे दिले'], { eg: 'Cash, UPI' }]], ready: (v) => v.tenant.trim() || v.amount },
};

/* All the designs with the words already on them, to choose by eye. */
function Designs({ L, K, v, onPick }) {
  const box = useRef({}); const same = JSON.stringify({ ...v, design: 0, colour: 0 });
  useEffect(() => { let on = true; const t = setTimeout(() => K.show(v, (id, c) => { const b = box.current[id]; if (on && b) { b.width = c.width; b.height = c.height; b.getContext('2d').drawImage(c, 0, 0); } }, () => on).catch(() => {}), 400); return () => { on = false; clearTimeout(t); }; }, [same]);
  return <div role="radiogroup" aria-label={L('Design', 'डिज़ाइन', 'ڈیزائن')} className="grid grid-cols-2 gap-3">{K.names.map(([id, name], i) => <button key={id} type="button" role="radio" aria-checked={v.design === id} onClick={() => onPick(id)} className="text-center"><canvas ref={(c) => { box.current[id] = c; }} width="482" height="306" className={`block w-full rounded-[10px] bg-tint shadow-soft ${v.design === id ? 'ring-[3px] ring-violet ring-offset-2 ring-offset-page' : 'ring-1 ring-line'}`} /><span className="num mt-1.5 block text-[14px] font-semibold">{i + 1}. {name}</span></button>)}</div>;
}

/* One screen for the small papers: words, colour, design, and the paper itself below. */
export default function SheetMaker({ L, lang, kind, title, onClose, onPrint }) {
  const K = KINDS[kind]; const KEY = `najam_${kind}`;
  const [v, put, prev, bring, clear] = useDraft(KEY, kind === 'rent' || kind === 'invoice' ? { ...K.start, date: today() } : K.start, ['design', 'colour', 'lang', 'size', 'many']);
  const [busy, setBusy] = useState(''); const [note, setNote] = useState(''); const [pages, setPages] = useState(1);
  const view = useRef(null); const ok = Boolean(K.ready(v)); const i = { en: 0, hi: 1, ur: 2, mr: 3 }[lang] || 0;
  useEffect(() => {
    if (!ok) return undefined; let on = true;
    const t = setTimeout(() => K.draw(v, 1.2).then((p) => { const c = view.current; const s = p.pages[0].canvas; if (on) setPages(p.pages.length); if (on && c) { c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); } }).catch(() => {}), 250);
    return () => { on = false; clearTimeout(t); };
  }, [v, ok]);
  const make = async () => { const p = await K.draw(v, 3.125); return fileOf(await paperPdf(p, title), title, 'pdf'); };
  return (
    <Screen L={L} title={title} onClose={onClose} foot={ok && <Outs L={L} make={make} onPrint={(f) => onPrint(f, { exact: true })} busy={busy} setBusy={setBusy} say={setNote} />}>
      <div className="space-y-4">
        <Previous L={L} prev={!ok && prev} name={prev?.shop || prev?.name || prev?.big || prev?.tenant} onClick={bring} />
        {K.note && <p className="text-[15px] text-soft">{L(...K.note)}</p>}
        {kind === 'notice' && <div className="noscroll -mx-4 flex gap-2 overflow-x-auto px-4">{NOTICES.map(([id, w]) => <button key={id} type="button" onClick={() => put({ big: w[i] || w[0] })} className="btn-line min-h-[44px] shrink-0 px-4 text-[15px]">{w[i] || w[0]}</button>)}</div>}
        {K.langs && <Segmented label={L('Language', 'भाषा')} value={v.lang} onChange={(x) => put({ lang: x })} options={[{ id: 'en', label: 'English' }, { id: 'hi', label: 'हिंदी' }, { id: 'mr', label: 'मराठी' }, { id: 'ur', label: 'اردو' }]} />}
        {kind === 'labels' && <>
          <Segmented label={title} value={v.many} onChange={(many) => put({ many })} options={[{ id: false, label: L('One child', 'एक बच्चा', 'ایک بچہ', 'एक मूल') }, { id: true, label: L('A whole class', 'पूरी क्लास', 'پوری کلاس', 'पूर्ण वर्ग') }]} />
          <Labelled group label={L('How many on one A4?', 'एक A4 पर कितने?', 'ایک A4 پر کتنے؟', 'एका A4 वर किती?')}><Chips label={L('Size', 'साइज़', 'سائز')} value={v.size} onChange={(size) => put({ size })} options={[['40', `40, ${L('small', 'छोटे', 'چھوٹے', 'लहान')}`], ['24', '24'], ['12', '12'], ['8', `8, ${L('big', 'बड़े', 'بڑے', 'मोठे')}`]]} /></Labelled>
          {v.many && <Labelled label={L('The children', 'बच्चों के नाम', 'بچوں کے نام', 'मुलांची नावे')} hint={L('one on each line: name, class, roll', 'हर लाइन में एक: नाम, क्लास, रोल', 'ہر لائن میں ایک: نام، کلاس، رول', 'प्रत्येक ओळीत एक: नाव, इयत्ता, रोल')}><textarea className="field" rows={6} dir="auto" maxLength={9000} placeholder={'Ayesha Khan, 5 B, 21\nRahul Patil, 5 B, 22'} value={v.kids} onChange={(e) => put({ kids: e.target.value })} /></Labelled>}
        </>}
        {K.fields.filter(([k]) => !(v.many && ['name', 'roll'].includes(k))).map(([k, w, o = {}]) => (
          <Labelled key={k} label={L(...w)} hint={o.hint && L(...o.hint)}>{o.long ? <textarea className="field" rows={o.rows || 2} dir="auto" placeholder={o.eg} maxLength={o.max} value={v[k]} onChange={(e) => put({ [k]: e.target.value })} />
            : <input className="field" dir="auto" inputMode={o.mode} autoCapitalize={o.mode === 'email' ? 'none' : undefined} maxLength={o.max || 60} placeholder={o.eg} value={v[k]} onChange={(e) => put({ [k]: o.mode === 'numeric' ? e.target.value.replace(/\D/g, '') : e.target.value })} />}</Labelled>
        ))}
        {kind === 'cards' && <><Labelled group label={L('QR code on the card', 'कार्ड पर QR कोड', 'کارڈ پر QR کوڈ', 'कार्डवर QR कोड')}><Chips label="QR" value={v.qr} onChange={(qr) => put({ qr })} options={[['', L('No', 'नहीं', 'نہیں')], ['wa', L('Opens WhatsApp', 'व्हाट्सएप खुले', 'واٹس ایپ کھلے', 'व्हॉट्सअ‍ॅप उघडेल')], ['own', L('My own link', 'अपना लिंक', 'اپنا لنک', 'स्वतःची लिंक')]]} /></Labelled>{v.qr === 'own' && <Labelled label={L('Link', 'लिंक', 'لنک')}><input className="field" inputMode="url" autoCapitalize="none" maxLength={300} placeholder="https://" value={v.link} onChange={(e) => put({ link: e.target.value })} /></Labelled>}</>}
        {K.pic && !v.many && <PhotoField L={L} value={v[K.pic]} onChange={(x) => put({ [K.pic]: x })} logo={K.pic === 'logo'} />}
        {K.show && <Labelled group label={L('Design', 'डिज़ाइन', 'ڈیزائن')}><Designs L={L} K={K} v={v} onPick={(design) => put({ design, colour: K.colourOf(design) })} /></Labelled>}
        {K.designs && <Labelled group label={L('Design', 'डिज़ाइन', 'ڈیزائن')}><Chips label={L('Design', 'डिज़ाइन', 'ڈیزائن')} value={v.design} onChange={(design) => put({ design })} options={K.designs.map(([id, w]) => [id, L(...w)])} /></Labelled>}
        <Labelled group label={L('Colour', 'रंग', 'رنگ')}><div role="radiogroup" className="flex flex-wrap gap-3">{COLOURS.map((c, n) => <button key={c} type="button" role="radio" aria-checked={v.colour === c} aria-label={`${L('Colour', 'रंग', 'رنگ')} ${n + 1}`} onClick={() => put({ colour: c })} style={{ background: c }} className={`h-11 w-11 rounded-full ring-offset-2 ring-offset-page ${v.colour === c ? 'ring-[3px] ring-violet' : ''}`} />)}</div></Labelled>
        {note && <p role="status" className="rounded-[20px] bg-c4 px-4 py-3 font-medium text-letter">{note}</p>}
        {ok && pages > 1 && <p className="num text-center font-semibold">{pages} {L('pages', 'पेज', 'صفحے')}</p>}
        {ok && <canvas ref={view} role="img" aria-label={title} className="block w-full rounded-[10px] shadow-soft" />}
        <button type="button" className="btn w-full text-soft" onClick={clear}>{L('Clear', 'हटाएँ')}</button>
      </div>
    </Screen>
  );
}
