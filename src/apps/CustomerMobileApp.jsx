import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileUp, Languages, Loader2, Lock, MapPin, MessageCircle, Phone, Printer, ReceiptText, Store, Trash2 } from 'lucide-react';
import BillModal, { describeItem } from '../components/BillModal';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';
import { useLang, useTheme } from '../lib/prefs';
import { isApp } from '../lib/native';
import { mergeSettings, rateRows, shopIsOpen } from '../lib/shop';
import { createOrder, ensureCustomer, fetchOrders, fetchSettings, hasSession, subscribeOrders, subscribeSettings, uploadOrderFile } from '../lib/supabase';
import { Dock, Labelled, Modal, Segmented, SheetPreview, Stepper, Toast, TopBar, lookOf, roundBtn } from '../ui';
import { formatTime12h, getPickupDateOptions, playChime, requestNotificationPermission, sendDeviceNotification, triggerVibration } from '../utils/notify';
import { calculateItemPricing, formatBytes, formatDateTime, formatINR, generatePickupCode, loadSavedOrders, readFileAsDataUrl, readPdf, saveOrders } from '../utils/pdfUtils';

const MAX_MB = 25;
const ALLOWED = /\.(pdf|jpe?g|png|webp)$/i;
const HIDDEN_KEY = 'najam_hidden_orders';
const loadHidden = () => { try { return JSON.parse(localStorage.getItem(HIDDEN_KEY)) || []; } catch { return []; } };

function greeting(L) {
  const h = new Date().getHours();
  return h < 12 ? L('Good morning', 'सुप्रभात') : h < 17 ? L('Good afternoon', 'नमस्ते') : L('Good evening', 'शुभ संध्या');
}

export default function CustomerMobileApp() {
  const [lang, setLang, L] = useLang();
  const [theme, setTheme] = useTheme();
  const [tab, setTab] = useState('print');
  const [settings, setSettings] = useState(() => mergeSettings(null));
  const [orders, setOrders] = useState(loadSavedOrders);
  const [hidden, setHidden] = useState(loadHidden);
  const [signedIn, setSignedIn] = useState(false);
  const [files, setFiles] = useState([]);
  const [reading, setReading] = useState(false);
  const [rejected, setRejected] = useState('');
  const [checkout, setCheckout] = useState(false);
  const [placed, setPlaced] = useState(null);
  const [bill, setBill] = useState(null);
  const [toast, setToast] = useState('');
  const me = useMemo(() => { try { return (JSON.parse(localStorage.getItem('najam_me')) || {}).name; } catch { return ''; } }, [placed]);
  const picker = useRef(null);
  const preset = useRef(null);
  const known = useRef(orders);
  known.current = orders;

  const say = (msg, ms = 5000) => { setToast(msg); setTimeout(() => setToast((t) => (t === msg ? '' : t)), ms); };

  useEffect(() => saveOrders(orders), [orders]);
  useEffect(() => { try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden)); } catch { /* full */ } }, [hidden]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab, placed]);

  useEffect(() => {
    hasSession('customer').then((s) => setSignedIn(Boolean(s)));
    fetchSettings('customer').then((s) => s && setSettings(mergeSettings(s))).catch(() => {});
    return subscribeSettings('customer', (s) => setSettings((old) => {
      if (s.announcement && s.announcement !== old.announcement) { playChime('ready'); say(s.announcement); }
      return mergeSettings(s);
    }));
  }, []);

  useEffect(() => {
    if (!signedIn) return undefined;
    const load = () => fetchOrders('customer').then(setOrders).catch(() => {});
    load();
    const off = subscribeOrders('customer', (row) => {
      const before = known.current.find((o) => o.id === row.id);
      if (row.status === 'printed' && before?.status === 'pending') {
        playChime('ready');
        triggerVibration();
        const msg = L(`${row.code} is printed. Come and collect it.`, `${row.code} प्रिंट हो गया। आकर ले जाइए।`);
        sendDeviceNotification('Najam Print', msg, row.code);
        say(msg, 8000);
      }
      setOrders((list) => (list.some((o) => o.id === row.id) ? list.map((o) => (o.id === row.id ? row : o)) : [row, ...list]));
    });
    const wake = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', wake);
    return () => { off(); document.removeEventListener('visibilitychange', wake); };
  }, [signedIn]);

  const sizes = settings.paperSizes.filter((s) => s.active !== false);
  const addOns = settings.addOns.filter((a) => a.active !== false || a.id === 'none');

  const pick = (p = null) => { preset.current = p; picker.current?.click(); };

  const addFiles = async (list) => {
    const all = Array.from(list || []);
    if (!all.length) return;
    const good = all.filter((f) => ALLOWED.test(f.name) && f.size <= MAX_MB * 1048576);
    const bad = all.filter((f) => !good.includes(f));
    setRejected(bad.length ? L(
      `Not added: ${bad.map((f) => f.name).join(', ')}. Send a PDF, JPG or PNG up to ${MAX_MB} MB. For Word files, save as PDF first.`,
      `नहीं जुड़ी: ${bad.map((f) => f.name).join(', ')}। ${MAX_MB} MB तक की PDF, JPG या PNG भेजें। Word फ़ाइल को पहले PDF में सेव करें।`) : '');
    const p = preset.current;
    preset.current = null;
    if (!good.length) return;
    setReading(true);
    const ready = await Promise.all(good.map(async (file) => {
      const pdf = /\.pdf$/i.test(file.name);
      const info = pdf ? await readPdf(file).catch(() => ({ count: 1, thumb: null, problem: 'unreadable' })) : { count: 1, thumb: await readFileAsDataUrl(file), problem: null };
      const paperSize = p?.paperSize || (sizes.find((s) => s.id === 'A4') || sizes[0]).id;
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fileName: file.name, fileSize: file.size, fileType: pdf ? 'pdf' : 'image',
        rawFile: file, thumb: info.thumb, problem: info.problem,
        pages: info.count, copies: 1, sides: 'single', lamination: 'none',
        paperSize, colorMode: p?.colorMode || (pdf ? 'bw' : 'color-photo'),
      };
    }));
    setFiles((f) => [...f, ...ready]);
    setPlaced(null);
    setReading(false);
  };

  const patch = (id, change) => setFiles((list) => list.map((f) => (f.id === id ? { ...f, ...change } : f)));

  const { items, totals, a4bw } = useMemo(() => {
    const n = (x) => Math.max(1, parseInt(x, 10) || 1);
    const bulk = files.reduce((s, f) => s + (f.paperSize === 'A4' && f.colorMode === 'bw' ? n(f.pages) * n(f.copies) : 0), 0);
    const priced = files.map((f) => ({
      ...f, pages: f.pages, copies: f.copies,
      sizeLabel: sizes.find((s) => s.id === f.paperSize)?.label || f.paperSize,
      calc: calculateItemPricing(f, bulk, settings),
    }));
    const sum = (k) => priced.reduce((s, i) => s + (i.calc[k] || 0), 0);
    return { items: priced, a4bw: bulk, totals: { totalAmount: sum('lineTotal'), totalSavings: sum('bulkSavings'), totalImpressions: sum('totalImpressions'), totalSheets: sum('totalSheets') } };
  }, [files, settings]);

  const mine = orders.filter((o) => !hidden.includes(o.id));
  const active = mine.filter((o) => o.status === 'pending' || o.status === 'printed');
  const open = shopIsOpen(settings);

  const onPlaced = (order) => {
    setOrders((l) => [order, ...l.filter((o) => o.id !== order.id)]);
    setFiles([]);
    setCheckout(false);
    setPlaced(order);
    setSignedIn(true);
    requestNotificationPermission();
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-lg flex-col bg-page sm:border-x sm:border-line">
      <input ref={picker} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*" className="hidden"
        onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      <Toast toast={toast} />
      <header className="safe-t sticky top-0 z-30 bg-page">
        <TopBar over={greeting(L)} name={me || 'Najam Cyber Cafe'}>
          <button type="button" onClick={() => setLang(lang === 'en' ? 'hi' : 'en')} className={`${roundBtn} gap-1.5`} aria-label={lang === 'en' ? 'हिंदी में बदलें' : 'Change to English'}>
            <Languages size={19} />{lang === 'en' ? 'हिं' : 'EN'}
          </button>
        </TopBar>
      </header>

      <main className="flex-1 pb-52">
        {tab === 'print' && (placed ? (
          <Placed order={orders.find((o) => o.id === placed.id) || placed} L={L} open={open} onBill={setBill} onNew={() => setPlaced(null)} />
        ) : files.length === 0 ? (
          <Start L={L} settings={settings} open={open} active={active} reading={reading} rejected={rejected} pick={pick} toOrders={() => setTab('orders')} />
        ) : (
          <div className="space-y-3 px-4 py-1">
            {rejected && <p role="alert" className="panel p-4 text-bad">{rejected}</p>}
            {items.map((it) => (
              <FileCard key={it.id} item={it} L={L} sizes={sizes} addOns={addOns} settings={settings}
                patch={(c) => patch(it.id, c)} remove={() => setFiles((l) => l.filter((f) => f.id !== it.id))} />
            ))}
            <button type="button" onClick={() => pick()} disabled={reading} className="btn w-full border-2 border-dashed border-soft/40 text-ink">
              {reading ? <Loader2 size={20} className="animate-spin" /> : <FileUp size={20} />}{L('Add another file', 'एक और फ़ाइल जोड़ें')}
            </button>
          </div>
        ))}

        {tab === 'orders' && (
          <div className="space-y-3 px-4 py-1">
            <h1 className="px-1 text-[26px]">{L('Your orders', 'आपके ऑर्डर')}</h1>
            {mine.length === 0 && (
              <div className="panel p-6 text-center">
                <img src="./art/bw.webp" alt="" className="mx-auto mb-3 h-32" />
                <p className="mb-4">{L('No orders yet. Send a file and its pickup code will show here.', 'अभी कोई ऑर्डर नहीं। फ़ाइल भेजिए, उसका पिकअप कोड यहाँ दिखेगा।')}</p>
                <button type="button" className="btn-main" onClick={() => setTab('print')}>{L('Send a file', 'फ़ाइल भेजें')}</button>
              </div>
            )}
            {mine.map((o) => (
              <article key={o.id} className="panel p-4">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="num text-[21px] font-semibold">{o.code}</p><p className="text-[15px] text-soft">{formatDateTime(o.createdAt)}</p></div>
                  <p className="num text-[21px] font-semibold">₹{formatINR(o.totalAmount)}</p>
                </div>
                <Progress status={o.status} L={L} />
                <ul className="mt-3 space-y-1 text-[15px] text-soft">
                  {o.items.map((it) => <li key={it.id}><span className="break-all font-semibold text-ink">{it.fileName}</span><br />{describeItem(it)}</li>)}
                </ul>
                <div className="mt-3 flex gap-2">
                  <button type="button" className="btn-line flex-1" onClick={() => setBill(o)}><ReceiptText size={18} />{L('Bill', 'बिल')}</button>
                  <a className="btn-line flex-1" href={`tel:${SHOP.phones[0].tel}`}><Phone size={18} />{L('Call shop', 'कॉल करें')}</a>
                  {(o.status === 'delivered' || o.status === 'cancelled') && (
                    <button type="button" className="btn-line px-3.5" aria-label={L('Remove from this list', 'सूची से हटाएँ')} onClick={() => setHidden((h) => [...h, o.id])}><Trash2 size={18} /></button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {tab === 'shop' && <Shop L={L} settings={settings} open={open} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} />}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg">
        {tab === 'print' && files.length > 0 && (
          <div className="mx-4 rounded-[28px] bg-mango px-5 py-3.5 text-letter shadow-soft">
            {a4bw > 0 && a4bw < settings.bulkThreshold && settings.bulkRate < (sizes.find((s) => s.id === 'A4')?.bwRate || 0) && settings.bulkThreshold - a4bw <= 25 && (
              <p className="num mb-1.5 text-[15px]">{L(`${settings.bulkThreshold - a4bw} more A4 pages and every page is ₹${formatINR(settings.bulkRate)}.`, `${settings.bulkThreshold - a4bw} पेज और, फिर हर पेज ₹${formatINR(settings.bulkRate)}।`)}</p>
            )}
            <div className="flex items-center justify-between gap-4">
              <div className="num"><p className="text-3xl font-bold leading-none tracking-tight">₹{formatINR(totals.totalAmount)}</p>
                <p className="mt-1 text-[15px]">{totals.totalSavings > 0 ? L(`Bulk rate saves ₹${formatINR(totals.totalSavings)}`, `₹${formatINR(totals.totalSavings)} की बचत`) : L('Pay at the shop', 'दुकान पर दें')}</p></div>
              <button type="button" disabled={reading} onClick={() => setCheckout(true)} className="btn bg-letter px-8 text-lg text-white">{L('Continue', 'आगे बढ़ें')}</button>
            </div>
          </div>
        )}
        <div className="safe-b pointer-events-none bg-gradient-to-t from-page from-55% to-transparent pt-3">
          <Dock className="pointer-events-auto" active={tab} onChange={setTab} tabs={[['print', Printer, L('Print', 'प्रिंट')], ['orders', ReceiptText, L('Orders', 'ऑर्डर'), active.length], ['shop', Store, L('Shop', 'दुकान')]]} />
        </div>
      </div>

      {checkout && <Checkout L={L} items={items} totals={totals} open={open} patch={patch} onClose={() => setCheckout(false)} onPlaced={onPlaced} />}
      {bill && <BillModal order={bill} onClose={() => setBill(null)} />}
    </div>
  );
}

function Start({ L, settings, open, active, reading, rejected, pick, toOrders }) {
  const next = active.find((o) => o.status === 'printed') || active[0];
  const rows = rateRows(settings, L);
  const cols = [rows.filter((_, i) => i % 2 === 0), rows.filter((_, i) => i % 2 === 1)];
  return (
    <div className="space-y-5 px-4 pt-1">
      <section className="relative overflow-hidden rounded-[32px] bg-board p-5 text-letter shadow-soft">
        <img src="./art/printer.webp" alt="" className="absolute -right-5 -top-1 w-[196px]" />
        <h1 className="relative max-w-[6.2em] text-[29px]">{L('Send it. We print it.', 'आप भेजिए। हम छापेंगे।')}</h1>
        <p className="relative mt-2 max-w-[17ch] text-[15px]">{open ? L('Open till 11:30 PM', 'रात 11:30 तक खुली है') : L('Closed now. Prints start after 10 AM', 'अभी बंद है। सुबह 10 के बाद प्रिंट होगा')}</p>
        <button type="button" onClick={() => pick()} disabled={reading} className="btn relative mt-6 min-h-[58px] w-full bg-letter text-[17px] text-white">
          {reading ? <Loader2 size={22} className="animate-spin" /> : <FileUp size={22} />}
          {reading ? L('Reading your file', 'फ़ाइल पढ़ी जा रही है') : L('Choose PDF or photo', 'PDF या फ़ोटो चुनें')}
        </button>
      </section>

      {settings.announcement && <p className="rounded-[22px] bg-mango px-5 py-3 font-semibold text-letter">{settings.announcement}</p>}
      {rejected && <p role="alert" className="panel p-4 text-bad">{rejected}</p>}

      {next && (
        <button type="button" onClick={toOrders} className="panel flex w-full items-center gap-3.5 p-3.5 text-left">
          <Ring part={next.status === 'printed' ? 1 : 0.5} />
          <span className="min-w-0 flex-1"><span className="num block text-[17px] font-semibold">{next.code}</span>
            <span className={`text-[14px] ${next.status === 'printed' ? 'font-semibold text-ok' : 'text-soft'}`}>{next.status === 'printed' ? L('Ready. Come and collect it', 'तैयार है। ले जाइए') : L('Sent to the shop', 'दुकान को भेज दिया')}</span></span>
          <span className="num text-xl font-semibold">₹{formatINR(next.totalAmount)}</span>
        </button>
      )}

      <section>
        <h2 className="mb-3 text-[21px]">{L('Pick a print', 'क्या प्रिंट करना है?')}</h2>
        <div className="grid grid-cols-2 gap-3">
          {cols.map((col, c) => (
            <div key={c} className="space-y-3">
              {col.map((r, i) => {
                const [bg, art] = lookOf(r.preset.paperSize, r.preset.colorMode);
                return (
                  <button key={r.key} type="button" onClick={() => pick(r.preset)} disabled={reading}
                    className={`relative block w-full overflow-hidden rounded-[28px] p-4 text-left text-letter transition active:scale-[.98] ${bg} ${(c + i) % 2 === 0 ? 'h-[214px]' : 'h-[178px]'}`}>
                    <span className="absolute inset-x-4 top-4 z-10"><span className="block text-[17px] font-semibold leading-tight">{r.name}</span>
                      <span className="num mt-2 inline-block rounded-full bg-white/70 px-2.5 py-1 text-[13px] font-medium"><b className="text-[15px] font-semibold">₹{formatINR(r.rate)}</b> {r.unit}</span></span>
                    <img src={`./art/${art}.webp`} alt="" loading="lazy" className={`absolute -bottom-3 -right-2 ${(c + i) % 2 === 0 ? 'w-[128px]' : 'w-[92px]'}`} />
                  </button>
                );
              })}
              {c === cols.length - 1 && (
                <div className={`flex flex-col justify-between rounded-[28px] bg-letter p-4 text-white ${rows.length % 2 ? 'h-[178px]' : 'min-h-[130px]'}`}>
                  <p className="num text-[15px] leading-snug text-white/85">{L(`${settings.bulkThreshold}+ pages of A4 black & white`, `A4 ब्लैक एंड व्हाइट ${settings.bulkThreshold}+ पेज`)}</p>
                  <p className="num"><b className="text-[30px] font-semibold leading-none text-c1">₹{formatINR(settings.bulkRate)}</b> <span className="text-[14px] text-white/85">{L('per page', 'प्रति पेज')}</span></p>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <p className="flex gap-3 rounded-[22px] bg-tint p-4 text-[14px]"><Lock size={19} className="mt-0.5 shrink-0 text-violet" />{L(
        'Only you and the shop can open your files. The shop app clears them after pickup.',
        'आपकी फ़ाइल सिर्फ़ आप और दुकान खोल सकते हैं। पिकअप के बाद दुकान का ऐप उन्हें हटा देता है।')}</p>
    </div>
  );
}

function Ring({ part }) {
  const full = 2 * Math.PI * 20;
  return (
    <svg width="54" height="54" viewBox="0 0 54 54" aria-hidden="true" className="shrink-0">
      <circle cx="27" cy="27" r="20" fill="none" stroke="rgb(var(--tint))" strokeWidth="7" />
      <circle cx="27" cy="27" r="20" fill="none" stroke={part === 1 ? '#3FBF7F' : 'rgb(var(--violet))'} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${full * part} ${full}`} transform="rotate(-90 27 27)" />
      {part === 1 && <path d="M20 27.500l5 5 9-10" fill="none" stroke="#3FBF7F" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

function FileCard({ item, L, sizes, addOns, settings, patch, remove }) {
  const size = sizes.find((s) => s.id === item.paperSize) || sizes[0];
  const flat = size.flatPerCopy;
  const setSize = (id) => {
    const s = sizes.find((x) => x.id === id);
    const change = { paperSize: id };
    if (s.bwOnly) change.colorMode = 'bw';
    if (s.flatPerCopy) { change.colorMode = 'color-photo'; change.sides = 'single'; }
    patch(change);
  };
  const rate = (r) => `₹${formatINR(r)}`;
  return (
    <article className="panel p-3">
      <div className={`relative flex min-h-[196px] items-center justify-center rounded-[22px] text-letter transition-colors ${lookOf(item.paperSize, item.calc.effectiveMode)[0]}`}>
        <SheetPreview item={item} size={112} />
        {!flat && <span className="num absolute bottom-3 left-3 rounded-full bg-white/65 px-3 py-1 text-[14px] font-medium">{item.pages || 1} {L(item.pages > 1 ? 'pages' : 'page', 'पेज')}</span>}
        <button type="button" onClick={remove} aria-label={`${L('Remove', 'हटाएँ')} ${item.fileName}`} className="absolute right-2.5 top-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/65"><Trash2 size={18} /></button>
      </div>
      <div className="flex items-start justify-between gap-3 px-1.5 pt-3.5">
        <div className="min-w-0"><h2 className="line-clamp-2 break-all text-[16px] leading-snug">{item.fileName}</h2>
          <p className="num mt-0.5 text-[14px] text-soft">{flat ? `${item.copies || 1} × ₹${formatINR(item.calc.unitRate)}` : `${item.pages || 1} × ${item.copies || 1} × ₹${formatINR(item.calc.unitRate)}`}{item.calc.lamCost > 0 && ` + ₹${formatINR(item.calc.lamCost)}`}</p>
          {item.calc.bulkOfferApplied && <p className="text-[14px] font-semibold text-ok">{L('Bulk rate applied', 'बल्क रेट लगा')}</p>}</div>
        <p className="num shrink-0 text-[28px] font-semibold leading-none tracking-tight">₹{formatINR(item.calc.lineTotal)}</p>
      </div>
      {item.problem && (
        <p className="mt-3 rounded-2xl bg-mango/30 px-3 py-2.5 text-[15px]">{item.problem === 'locked'
          ? L('This PDF has a password. Set the page count below, and write the password in the note on the next step so the shop can open it.', 'इस PDF में पासवर्ड है। नीचे पेज की गिनती भरें, और अगले स्टेप के नोट में पासवर्ड लिखें ताकि दुकान इसे खोल सके।')
          : L('Pages could not be counted. Set the page count below.', 'पेज गिने नहीं जा सके। नीचे पेज की गिनती भरें।')}</p>
      )}
      <div className="mt-4 space-y-3 px-1 pb-1.5">
        {sizes.length <= 4 ? (
          <Segmented label={L('Paper size', 'पेपर साइज़')} value={item.paperSize} onChange={setSize}
            options={sizes.map((s) => ({ id: s.id, label: s.id === 'Passport-4x6' ? L('Passport', 'पासपोर्ट') : s.label }))} />
        ) : (
          <select className="field font-semibold" aria-label={L('Paper size', 'पेपर साइज़')} value={item.paperSize} onChange={(e) => setSize(e.target.value)}>
            {sizes.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        )}
        {!size.bwOnly && !flat && (
          <Segmented label={L('Colour', 'कलर')} value={item.colorMode} onChange={(colorMode) => patch({ colorMode })} options={[
            { id: 'bw', label: L('B & W', 'ब्लैक-व्हाइट'), sub: rate(item.colorMode === 'bw' ? item.calc.unitRate : size.bwRate) },
            { id: 'color-text', label: L('Colour text', 'कलर टेक्स्ट'), sub: rate(size.colorTextRate) },
            { id: 'color-photo', label: L('Colour photo', 'कलर फ़ोटो'), sub: rate(size.colorPhotoRate) }]} />
        )}
        {size.bwOnly && <p className="text-[15px] text-soft">{L(`${size.label} prints in black & white only.`, `${size.label} सिर्फ़ ब्लैक एंड व्हाइट में प्रिंट होता है।`)}</p>}
        {!flat && item.fileType === 'pdf' && (
          <Segmented label={L('Sides', 'साइड')} value={item.sides} onChange={(sides) => patch({ sides })}
            options={[{ id: 'single', label: L('One side', 'एक तरफ़') }, { id: 'double', label: L('Both sides', 'दोनों तरफ़') }]} />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Labelled label={flat ? L('Sets', 'सेट') : L('Copies', 'कॉपी')}><Stepper label={L('Copies', 'कॉपी')} value={item.copies} onChange={(copies) => patch({ copies })} /></Labelled>
          {!flat && item.fileType === 'pdf' && (
            <Labelled label={L('Pages', 'पेज')}>
              {item.problem ? <Stepper label={L('Pages', 'पेज')} value={item.pages} max={2000} onChange={(pages) => patch({ pages })} />
                : <span className="num flex h-[46px] items-center text-lg font-bold">{item.pages}</span>}
            </Labelled>
          )}
        </div>
        {addOns.length > 1 && !flat && (
          <Labelled label={L('Lamination and extras', 'लैमिनेशन और बाकी')}>
            <select className="field" value={item.lamination} onChange={(e) => patch({ lamination: e.target.value })}>
              {addOns.map((a) => <option key={a.id} value={a.id}>{a.id === 'none' ? L('None', 'नहीं') : `${a.label}, ₹${formatINR(a.price)} ${a.per === 'sheet' ? L('per sheet', 'प्रति शीट') : L('per copy', 'प्रति कॉपी')}`}</option>)}
            </select>
          </Labelled>
        )}
      </div>
    </article>
  );
}

// Hourly pickup times while the shop is open; past hours of today are left out.
function slots(day) {
  const from = day === 0 ? Math.max(10, new Date().getHours() + 1) : 10;
  return Array.from({ length: Math.max(0, 24 - from) }, (_, i) => `${from + i}:00`);
}

function Checkout({ L, items, totals, open, patch, onClose, onPlaced }) {
  const days = useMemo(getPickupDateOptions, []);
  const saved = useMemo(() => { try { return JSON.parse(localStorage.getItem('najam_me')) || {}; } catch { return {}; } }, []);
  const [name, setName] = useState(saved.name || '');
  const [phone, setPhone] = useState(saved.phone || '');
  const [when, setWhen] = useState('soon');
  const [day, setDay] = useState(0);
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState({});
  const [step, setStep] = useState('');
  const [fail, setFail] = useState('');
  const paths = useRef({});
  const locked = items.some((i) => i.problem === 'locked');

  const place = async () => {
    const digits = phone.replace(/\D/g, '').slice(-10);
    const e = {};
    if (!name.trim()) e.name = L('Write your name so the shop can call it out.', 'अपना नाम लिखिए।');
    if (phone && digits.length !== 10) e.phone = L('Phone number should have 10 digits.', 'फ़ोन नंबर 10 अंकों का होना चाहिए।');
    if (locked && !note.trim()) e.note = L('Write the PDF password here.', 'PDF का पासवर्ड यहाँ लिखें।');
    setErrs(e);
    if (Object.keys(e).length || step) return;
    setFail('');
    try { localStorage.setItem('najam_me', JSON.stringify({ name: name.trim(), phone: digits })); } catch { /* full */ }
    try {
      setStep(L('Connecting', 'कनेक्ट हो रहा है'));
      const uid = await ensureCustomer();
      let code = generatePickupCode();
      const sent = [];
      for (let i = 0; i < items.length; i += 1) {
        const { rawFile, thumb, problem, ...rest } = items[i];
        setStep(L(`Sending file ${i + 1} of ${items.length}`, `फ़ाइल ${i + 1}/${items.length} भेजी जा रही है`));
        // An uploaded file is remembered, so trying again does not send it twice.
        if (!paths.current[rest.id]) paths.current[rest.id] = await uploadOrderFile(uid, code, rawFile);
        sent.push({ ...rest, pages: rest.calc.pages, copies: rest.calc.copies, locked: problem === 'locked', storagePath: paths.current[rest.id] });
      }
      setStep(L('Placing order', 'ऑर्डर हो रहा है'));
      const pickup = when === 'later' ? `[Pickup: ${days[day].fullLabel} at ${formatTime12h(time)}] ` : '';
      const order = { customerName: name.trim(), customerPhone: digits, notes: (pickup + note.trim()).trim(), items: sent, ...totals };
      for (let tries = 0; ; tries += 1) {
        try { onPlaced(await createOrder(uid, { ...order, code })); return; } catch (err) {
          if (err.code !== '23505' || tries > 4) throw err;
          code = generatePickupCode();
        }
      }
    } catch (err) {
      setStep('');
      setFail(`${L('Order was not placed. Check your internet and press the button again, or send the file on WhatsApp.', 'ऑर्डर नहीं हुआ। इंटरनेट देखकर बटन फिर दबाइए, या फ़ाइल WhatsApp पर भेजिए।')} (${err.message || err})`);
    }
  };

  return (
    <Modal title={L('Your details', 'आपकी जानकारी')} onClose={() => !step && onClose()} footer={
      <>
        {fail && <p role="alert" className="mb-3 text-[15px] text-bad">{fail}</p>}
        <button type="button" onClick={place} disabled={Boolean(step)} className="btn-main min-h-[58px] w-full text-[17px]">
          {step ? <><Loader2 size={20} className="animate-spin" />{step}</> : L(`Place order, ₹${formatINR(totals.totalAmount)}`, `ऑर्डर करें, ₹${formatINR(totals.totalAmount)}`)}
        </button>
      </>}>
      <div className="space-y-4">
        <Labelled label={L('Name', 'नाम')} error={errs.name}><input className="field" autoComplete="name" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setErrs((x) => ({ ...x, name: '' })); }} /></Labelled>
        <Labelled label={L('Phone', 'फ़ोन')} hint={L('optional, if the shop needs to call', 'ज़रूरी नहीं')} error={errs.phone}><input className="field num" type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => { setPhone(e.target.value); setErrs((x) => ({ ...x, phone: '' })); }} /></Labelled>
        <div>
          <p className="mb-1.5 text-[15px] font-semibold">{L('When will you come?', 'कब आएँगे?')}</p>
          <div role="radiogroup" aria-label={L('Pickup day', 'पिकअप का दिन')} className="grid grid-cols-4 gap-2">
            {[{ v: -1, top: L('Soon', 'जल्दी'), low: open ? L('when ready', 'तैयार होते ही') : L('after 10 AM', '10 के बाद') },
              ...days.map((d, i) => ({ v: i, top: d.shortDate.split(' ')[0], low: L(['Today', 'Tomorrow', d.shortDate.split(' ')[1]][i], ['आज', 'कल', 'परसों'][i]), off: i === 0 && !slots(0).length }))].map((c) => {
              const on = when === 'soon' ? c.v === -1 : day === c.v;
              return (
                <button key={c.v} type="button" role="radio" aria-checked={on} disabled={c.off} onClick={() => { if (c.v < 0) setWhen('soon'); else { setWhen('later'); setDay(c.v); if (!slots(c.v).includes(time)) setTime(slots(c.v)[0]); } }}
                  className={`num flex h-[84px] flex-col items-center justify-center rounded-[24px] border text-center transition disabled:opacity-35 ${on ? 'border-act bg-act text-onact' : 'border-line bg-paper'}`}>
                  <span className={`font-semibold leading-tight ${c.v < 0 ? 'text-[16px]' : 'text-[21px]'}`}>{c.top}</span><span className="mt-0.5 px-1 text-[12px] leading-tight opacity-80">{c.low}</span>
                </button>
              );
            })}
          </div>
          {when === 'later' && (
            <div role="radiogroup" aria-label={L('Time', 'समय')} className="noscroll -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
              {slots(day).map((t) => <button key={t} type="button" role="radio" aria-checked={time === t} onClick={() => setTime(t)} className={`num min-h-[44px] shrink-0 rounded-full px-4 text-[15px] font-medium ${time === t ? 'bg-act text-onact' : 'bg-tint'}`}>{formatTime12h(t)}</button>)}
            </div>
          )}
        </div>
        <Labelled label={L('Note for the shop', 'दुकान के लिए नोट')} hint={locked ? '' : L('optional', 'ज़रूरी नहीं')} error={errs.note}>
          <textarea className="field" rows={2} maxLength={400} value={note} onChange={(e) => { setNote(e.target.value); setErrs((x) => ({ ...x, note: '' })); }} placeholder={locked ? L('PDF password', 'PDF का पासवर्ड') : L('Example: staple the pages', 'जैसे: पेज स्टेपल कर दें')} />
        </Labelled>
        <p className="text-[15px] text-soft">{L('Pay cash or UPI at the counter when you collect.', 'लेते समय काउंटर पर कैश या UPI से पैसे दें।')}</p>
      </div>
    </Modal>
  );
}

function Placed({ order, L, open, onBill, onNew }) {
  const ready = order.status === 'printed';
  return (
    <section className="mx-4 rounded-[34px] bg-board px-5 pb-6 pt-4 text-center text-letter">
      <img src="./art/done.webp" alt="" className="pop mx-auto h-[132px]" />
      <h1 className="mt-1 text-[27px]">{ready ? L('Your print is ready', 'आपका प्रिंट तैयार है') : L('Sent to the shop', 'दुकान को भेज दिया')}</h1>
      <p className="mt-1 text-[15px]">{L('Show this code at the counter', 'काउंटर पर यह कोड दिखाइए')}</p>
      <div className="ticket mt-5 px-6 pb-5 pt-6" style={{ '--cut': '64%' }}>
        <p className="num text-[37px] font-bold leading-none tracking-tight">{order.code}</p>
        <p className="mt-2 text-[15px]">{order.customerName}</p>
        <div className="num mt-6 flex items-center justify-between border-t-2 border-dashed border-letter/20 pt-4"><span className="text-[15px]">{L('Pay at counter', 'काउंटर पर दें')}</span><b className="text-[22px] font-semibold">₹{formatINR(order.totalAmount)}</b></div>
      </div>
      {!open && <p className="mt-4 text-[15px] font-medium">{L('The shop opens at 10:00 AM.', 'दुकान सुबह 10:00 बजे खुलेगी।')}</p>}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" className="btn bg-letter text-white" onClick={() => onBill(order)}><ReceiptText size={18} />{L('See bill', 'बिल देखें')}</button>
        <button type="button" className="btn bg-white/55" onClick={onNew}>{L('New order', 'नया ऑर्डर')}</button>
      </div>
    </section>
  );
}

function Progress({ status, L }) {
  if (status === 'cancelled') return <p className="mt-3 font-semibold text-bad">{L('Cancelled by the shop. Call them to know why.', 'दुकान ने रद्द किया। कारण जानने के लिए कॉल करें।')}</p>;
  const at = { pending: 0, printed: 1, delivered: 2 }[status] ?? 0;
  return (
    <ol className="mt-3 grid grid-cols-3 gap-1.5">
      {[L('Sent', 'भेजा'), L('Ready', 'तैयार'), L('Collected', 'ले लिया')].map((s, i) => (
        <li key={s} aria-current={i === at ? 'step' : undefined}>
          <span className={`block h-2 rounded-full ${i <= at ? 'bg-violet' : 'bg-line'}`} />
          <span className={`mt-1 block text-[15px] ${i === at ? 'font-bold' : 'text-soft'}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function Shop({ L, settings, open, theme, setTheme, lang, setLang }) {
  const [install, setInstall] = useState(window.__najamInstall || null);
  useEffect(() => {
    const on = () => setInstall(window.__najamInstall);
    window.addEventListener('najam-install', on);
    return () => window.removeEventListener('najam-install', on);
  }, []);
  const extras = settings.addOns.filter((a) => a.id !== 'none' && a.active !== false);
  return (
    <div>
      <div className="relative mx-4 h-[190px] overflow-hidden rounded-[32px] bg-c2 p-5 text-letter">
        <h1 className="max-w-[7em] text-[26px]">{SHOP.name}</h1>
        <p className="mt-2 inline-block rounded-full bg-white/60 px-3 py-1 text-[14px] font-medium">{open ? L('Open now', 'अभी खुली है') : L('Closed now', 'अभी बंद है')}</p>
        <img src="./art/shop.webp" alt="" className="absolute -bottom-3 -right-4 w-[190px]" />
      </div>
      <div className="space-y-3 px-4 py-1">
        <section className="panel p-4">
          <p>{SHOP.addressFull}</p>
          <p className="num mt-1.5 text-soft">{L('Every day, 10:00 AM to 11:30 PM', 'रोज़, सुबह 10:00 से रात 11:30')}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a className="btn-main" href={SHOP.mapsShareUrl} target="_blank" rel="noopener noreferrer"><MapPin size={18} />{L('Directions', 'रास्ता')}</a>
            <a className="btn-line" href={buildWhatsAppUrl(SHOP.phones[0].raw, '')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />WhatsApp</a>
            {SHOP.phones.map((p) => <a key={p.raw} className="btn-line num px-2" href={`tel:${p.tel}`}><Phone size={16} />{p.display.replace('+91 ', '')}</a>)}
          </div>
        </section>
        {extras.length > 0 && (
          <section className="panel p-4">
            <h2 className="mb-1 text-xl">{L('Lamination and extras', 'लैमिनेशन और बाकी')}</h2>
            {extras.map((a) => <p key={a.id} className="num flex justify-between border-b border-line py-2.5 last:border-0"><span>{a.label}</span><span><b>₹{formatINR(a.price)}</b> <span className="text-soft">{a.per === 'sheet' ? L('per sheet', 'प्रति शीट') : L('per copy', 'प्रति कॉपी')}</span></span></p>)}
          </section>
        )}
        <section className="panel space-y-4 p-4">
          <h2 className="text-xl">{L('Settings', 'सेटिंग')}</h2>
          <Segmented label={L('Theme', 'थीम')} value={theme} onChange={setTheme} options={[{ id: 'light', label: L('Light', 'लाइट') }, { id: 'dark', label: L('Dark', 'डार्क') }]} />
          <Segmented label={L('Language', 'भाषा')} value={lang} onChange={setLang} options={[{ id: 'en', label: 'English' }, { id: 'hi', label: 'हिंदी' }]} />
          {!isApp() && /Android/.test(navigator.userAgent) && <a className="btn-main w-full" href="./app/NajamPrint.apk" download>{L('Download the Android app', 'Android ऐप डाउनलोड करें')}</a>}
          {install && !/Android/.test(navigator.userAgent) && <button type="button" className="btn-main w-full" onClick={() => install.prompt()}>{L('Install app on this phone', 'इस फ़ोन में ऐप लगाएँ')}</button>}
        </section>
      </div>
    </div>
  );
}
