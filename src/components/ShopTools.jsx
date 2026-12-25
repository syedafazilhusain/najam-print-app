import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { wordsIn } from '../lib/prefs';
import { ALL_TOOLS, SHOP_GROUPS } from '../tools/list';
import { Shop } from '../tools/shell';
import { LANGS } from './LangPicker';

const Tools = lazy(() => import('../tools/Tools'));
const Scanner = lazy(() => import('./Scanner'));
const PdfStudio = lazy(() => import('./PdfStudio'));
const KEY = 'najam_shop_lang';

/* The tools the shop works with at the counter: photos, cards, papers, bill. In the language of whoever stands there. */
export default function ShopTools({ settings, say }) {
  const [lang, setLang] = useState(() => { try { return localStorage.getItem(KEY) || 'en'; } catch { return 'en'; } });
  const [tool, setTool] = useState(''); const [pdf, setPdf] = useState(null); const [filed, setFiled] = useState(0);
  const signed = useRef(null); const L = wordsIn(lang);
  useEffect(() => { // pop-ups stand outside this page, so the language is set on the whole document while it is open
    const d = document.documentElement; d.lang = lang; d.dir = lang === 'ur' ? 'rtl' : 'ltr';
    try { localStorage.setItem(KEY, lang); } catch { /* private mode */ }
    return () => { d.lang = 'en'; d.dir = 'ltr'; };
  }, [lang]);
  const print = async ([f], _, how) => { try { const { printFile } = await import('../lib/printFile'); await printFile(f, how); } catch { say(L('This did not work. Please try again.', 'यह नहीं हो पाया। दोबारा कोशिश करें।', 'یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔')); } };
  const open = (id) => { if (id === 'aadhaar') signed.current.click(); else setTool(id); };
  return (
    <Shop.Provider value>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-3"><h1 className="flex-1 text-[24px]">{L('Tools', 'टूल्स')}</h1></div>
        <div role="radiogroup" aria-label="Language" dir="ltr" className="!mt-3 flex gap-1.5">{LANGS.map((l) => <button key={l.id} type="button" role="radio" lang={l.id} aria-checked={lang === l.id} onClick={() => setLang(l.id)} className={`min-h-[44px] flex-1 rounded-full px-1 text-[15px] font-semibold ${lang === l.id ? 'bg-act text-onact' : 'bg-tint'}`}>{l.label}</button>)}</div>
        {SHOP_GROUPS.map(([name, ids]) => (
          <section key={name[0]}><h2 className="mb-2.5 text-[19px]">{L(...name)}</h2>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">{ids.map((id) => { const t = ALL_TOOLS.find((x) => x.id === id); const Icon = t.icon; return (
              <button key={id} type="button" onClick={() => open(id)} className={`flex min-h-[112px] min-w-0 flex-col justify-between gap-2 rounded-[22px] p-3 text-start text-letter transition active:scale-[.97] ${t.bg}`}><Icon size={29} strokeWidth={1.9} /><span className="break-words text-[14px] font-semibold leading-tight">{L(...t.name)}</span></button>); })}</div>
          </section>
        ))}
      </div>
      <input ref={signed} type="file" accept=".pdf,application/pdf" hidden onChange={(e) => { const [f] = e.target.files; e.target.value = ''; if (f) setPdf({ name: f.name.replace(/\.pdf$/i, ''), pdf: f }); }} />
      <Suspense fallback={null}>
        {(tool === 'scan' || tool === 'pdf') && <Scanner L={L} start={tool === 'scan' ? 'camera' : 'files'} fresh={filed} onClose={() => setTool('')} onRead={setPdf} onOpen={(f) => setPdf({ name: f.name, pdf: f })} onPrint={print} />}
        {tool && tool !== 'scan' && tool !== 'pdf' && <Tools tool={tool} L={L} lang={lang} me={null} settings={settings} onClose={() => setTool('')} onRead={setPdf} onPrint={print} />}
        {pdf && <PdfStudio key={pdf.id || pdf.name} shop L={L} file={pdf} onSaved={() => setFiled((n) => n + 1)} onClose={() => setPdf(null)} onPrint={print} />}
      </Suspense>
    </Shop.Provider>
  );
}
