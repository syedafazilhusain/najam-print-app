import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2 } from 'lucide-react';
import { READS, readWords } from '../lib/words';
import { Modal } from '../ui';

export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); } catch {
    const a = document.createElement('textarea');
    a.value = t; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.append(a); a.select(); document.execCommand('copy'); a.remove();
  }
}
const KEY = 'najam_read_in';

/* The writing in a photo or a page, as text to copy. text: already known (a normal PDF), so nothing has to be read. */
export default function WordsSheet({ L, blob, text: known, onClose }) {
  const [lang, setLang] = useState(() => { try { return localStorage.getItem(KEY) || 'eng'; } catch { return 'eng'; } });
  const [text, setText] = useState(known || '');
  const [state, setState] = useState(known ? 'done' : ''); // '' | get | read | done | bad
  const [part, setPart] = useState(0);
  const [copied, setCopied] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const read = async () => {
    setState('get'); setPart(0); setText('');
    try { localStorage.setItem(KEY, lang); } catch { /* private mode */ }
    try {
      const t = await readWords(blob, lang === 'eng' ? ['eng'] : [lang, 'eng'], (m) => { if (!alive.current) return; if (m.status === 'recognizing text') { setState('read'); setPart(Math.round(m.progress * 100)); } });
      if (alive.current) { setText(t); setState('done'); }
    } catch { if (alive.current) setState('bad'); }
  };
  const busy = state === 'get' || state === 'read';
  return (
    <Modal title={L('Text on this page', 'पेज का टेक्स्ट', 'صفحے کا ٹیکسٹ')} onClose={onClose}>
      {!known && <>
        <p className="mb-2 font-semibold">{L('In which language is it written?', 'किस भाषा में लिखा है?', 'کس زبان میں لکھا ہے؟')}</p>
        <div className="flex flex-wrap gap-2" role="radiogroup">{READS.map(([k, n]) => <button key={k} type="button" role="radio" aria-checked={lang === k} disabled={busy} onClick={() => setLang(k)} className={`min-h-[44px] rounded-full px-4 font-semibold ${lang === k ? 'bg-act text-onact' : 'bg-tint'}`}>{n}</button>)}</div>
        <button type="button" className="btn mt-4 w-full bg-sun text-letter" disabled={busy} onClick={read}>{busy && <Loader2 size={19} className="animate-spin" />}<span className="num">{state === 'get' ? L('Getting ready', 'तैयारी हो रही है', 'تیاری ہو رہی ہے') : state === 'read' ? L(`Reading, ${part}%`, `पढ़ रहे हैं, ${part}%`, `پڑھ رہے ہیں، ${part}%`) : L('Read the text', 'टेक्स्ट पढ़ें', 'ٹیکسٹ پڑھیں')}</span></button>
        {state === '' && <p className="mt-3 text-[14px] text-soft">{L('The first time it downloads 5 to 8 MB. Printed letters are read well, handwriting often not.', 'पहली बार 5 से 8 MB डाउनलोड होगा। छपे अक्षर अच्छे से पढ़े जाते हैं, हाथ का लिखा अक्सर नहीं।', 'پہلی بار 5 سے 8 MB ڈاؤن لوڈ ہوگا۔ چھپے حروف اچھے پڑھے جاتے ہیں، ہاتھ کا لکھا اکثر نہیں۔')}</p>}
      </>}
      {state === 'bad' && <p role="alert" className="mt-3 text-bad">{L('This did not work. Check your internet and try again.', 'यह नहीं हो पाया। इंटरनेट देखकर दोबारा दबाएँ।', 'یہ نہیں ہو سکا۔ انٹرنیٹ دیکھ کر دوبارہ دبائیں۔')}</p>}
      {state === 'done' && (text ? <>
        <textarea className="field mt-4 select-text" rows={10} dir="auto" value={text} onChange={(e) => setText(e.target.value)} aria-label={L('Text on this page', 'पेज का टेक्स्ट', 'صفحے کا ٹیکسٹ')} />
        <button type="button" className="btn-main mt-3 w-full" onClick={() => copyText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); })}>{copied ? <Check size={19} /> : <Copy size={19} />}{copied ? L('Copied', 'कॉपी हो गया', 'کاپی ہو گیا') : L('Copy all', 'सब कॉपी करें', 'سب کاپی کریں')}</button>
      </> : <p className="mt-4">{L('No text was found on this page.', 'इस पेज पर टेक्स्ट नहीं मिला।', 'اس صفحے پر ٹیکسٹ نہیں ملا۔')}</p>)}
    </Modal>
  );
}
