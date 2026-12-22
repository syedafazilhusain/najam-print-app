import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Bike, FileUp, Loader2, Lock, MapPin, Megaphone, MessageCircle, Phone, Printer, ReceiptText, Store, Trash2, UserRound, Wallet } from 'lucide-react';
import BillModal from '../components/BillModal';
import History from '../components/History';
import ShareApp from '../components/ShareApp';
import Login, { loadMe } from '../components/Login';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';
import LangPicker, { LANGS } from '../components/LangPicker';
import { VoiceRecorder } from '../components/Voice';
import { useLang, useTheme } from '../lib/prefs';
import { isApp } from '../lib/native';
import { canWatch, startAlerts, watchOffers } from '../lib/alerts';
import { deliveryCharge, kmFromShop } from '../lib/delivery';
import { countRange, officePages } from '../lib/files';
import { goodUpi, upiLink } from '../lib/upi';
import OtherServices from '../components/OtherServices';
import { readJson } from '../lib/hash';
import { mergeSettings, rateRows, shopIsOpen, sizeName, withSale } from '../lib/shop';
import { createOrder, ensureCustomer, fetchOffers, fetchOrders, fetchSettings, hasSession, subscribeOffers, subscribeOrders, subscribeSettings, uploadOrderFile } from '../lib/supabase';
import { Dock, Labelled, Modal, Segmented, SheetPreview, Stepper, Toast, TopBar, lookOf } from '../ui';
import { formatTime12h, getPickupDateOptions, playChime, requestNotificationPermission, sendDeviceNotification, triggerVibration } from '../utils/notify';
import { calculateItemPricing, formatBytes, formatDateTime, formatINR, generatePickupCode, loadSavedOrders, readFileAsDataUrl, readPdf, saveOrders } from '../utils/pdfUtils';

const MAX_MB = 25;
const ALLOWED = /\.(pdf|jpe?g|png|webp|docx?|xlsx?|pptx?)$/i;

const badRange = (f) => f.range != null && f.fileType === 'pdf' && !countRange(f.range, f.filePages);

function greeting(L) {
  const h = new Date().getHours();
  return h < 12 ? L('Good morning', 'सुप्रभात') : h < 17 ? L('Good afternoon', 'नमस्ते') : L('Good evening', 'शुभ संध्या');
}

const MapPicker = lazy(() => import('../components/MapPicker')); // the map loads only for home delivery

const orderNews = (L, code) => ({
  accepted: L(`The shop approved ${code}. Printing starts soon.`, `दुकान ने ${code} मंज़ूर किया। जल्दी प्रिंट होगा।`, `دکان نے ${code} منظور کیا۔ جلدی پرنٹ ہوگا۔`),
  cancelled: L(`The shop could not take ${code}. Call them to know why.`, `दुकान ने ${code} नहीं लिया। कारण जानने के लिए कॉल करें।`, `دکان نے ${code} نہیں لیا۔ وجہ جاننے کے لیے کال کریں۔`),
  printed: L(`${code} is printed. Come and collect it.`, `${code} प्रिंट हो गया। आकर ले जाइए।`, `${code} پرنٹ ہو گیا۔ آ کر لے جائیں۔`),
  printed_home: L(`${code} is printed. We will bring it to you.`, `${code} प्रिंट हो गया। हम आपके घर ला रहे हैं।`, `${code} پرنٹ ہو گیا۔ ہم آپ کے گھر لا رہے ہیں۔`),
  out_home: L(`${code} is on the way to you. Keep the money ready.`, `${code} रास्ते में है। पैसे तैयार रखें।`, `${code} راستے میں ہے۔ پیسے تیار رکھیں۔`),
});
const newsOf = (L, o) => { const n = orderNews(L, o.code); return n[`${o.status}${o.delivery ? '_home' : ''}`] || n[o.status]; };

export default function CustomerMobileApp() {
  const [lang, setLang, L] = useLang();
  const [theme, setTheme] = useTheme();
  const [tab, setTab] = useState('print');
  const [saved, setSettings] = useState(() => mergeSettings(null));
  const [orders, setOrders] = useState(loadSavedOrders);
  const [me, setMe] = useState(loadMe);
  const [login, setLogin] = useState(() => (loadMe() ? null : 'welcome')); // welcome | order | edit
  const [uid, setUid] = useState(null);
  const [offers, setOffers] = useState([]);
  const [now, setNow] = useState(Date.now);
  const settings = useMemo(() => withSale(saved, offers, now), [saved, offers, now]); // an offer starts and ends by itself
  const [signedIn, setSignedIn] = useState(false);
  const [files, setFiles] = useState([]);
  const [reading, setReading] = useState(false);
  const [rejected, setRejected] = useState('');
  const [checkout, setCheckout] = useState(false);
  const [placed, setPlaced] = useState(null);
  const [bill, setBill] = useState(null);
  const [toast, setToast] = useState('');
  const picker = useRef(null);
  const preset = useRef(null);
  const known = useRef(orders);
  known.current = orders;

  const say = (msg, ms = 5000) => { setToast(msg); setTimeout(() => setToast((t) => (t === msg ? '' : t)), ms); };

  useEffect(() => saveOrders(orders), [orders]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab, placed]);

  useEffect(() => {
    hasSession('customer').then((s) => setSignedIn(Boolean(s)));
    const news = () => fetchOffers('customer').then((l) => { setOffers(l); return l; });
    news().then((l) => watchOffers(l[0]?.id || 0)).catch(() => {});
    const offOffers = subscribeOffers('customer', (o) => {
      news().catch(() => {});
      if (!o) return;
      playChime('ready');
      sendDeviceNotification(o.title, o.body, `offer-${o.id}`);
      say(o.title, 8000);
      watchOffers(o.id);
    });
    fetchSettings('customer').then((s) => s && setSettings(mergeSettings(s))).catch(() => {});
    const offSettings = subscribeSettings('customer', (s) => setSettings((old) => {
      if (s.announcement && s.announcement !== old.announcement) { playChime('ready'); say(s.announcement); }
      return mergeSettings(s);
    }));
    const again = () => { setNow(Date.now()); news().catch(() => {}); };
    const wake = () => document.visibilityState === 'visible' && again();
    document.addEventListener('visibilitychange', wake);
    const timer = setInterval(wake, 60000);
    return () => { offOffers(); offSettings(); document.removeEventListener('visibilitychange', wake); clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!signedIn) return undefined;
    hasSession('customer').then((s) => setUid(s?.user.id));
    const load = () => fetchOrders('customer').then(setOrders).catch(() => {});
    load();
    const off = subscribeOrders('customer', (row) => {
      const before = known.current.find((o) => o.id === row.id);
      const news = before && before.status !== row.status && newsOf(L, row);
      if (news) {
        playChime('ready');
        triggerVibration();
        const msg = news;
        if (!canWatch()) sendDeviceNotification('Najam Print', msg, row.code);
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
      `Not added: ${bad.map((f) => f.name).join(', ')}. Send a PDF, photo, Word, Excel or PowerPoint file up to ${MAX_MB} MB.`,
      `नहीं जुड़ी: ${bad.map((f) => f.name).join(', ')}। ${MAX_MB} MB तक की PDF, फ़ोटो, Word, Excel या PowerPoint फ़ाइल भेजें।`,
      `نہیں جڑی: ${bad.map((f) => f.name).join(', ')}۔ ${MAX_MB} MB تک کی PDF، فوٹو، Word، Excel یا PowerPoint فائل بھیجیں۔`) : '');
    const p = preset.current;
    preset.current = null;
    if (!good.length) return;
    setReading(true);
    const ready = await Promise.all(good.map(async (file) => {
      const pdf = /\.pdf$/i.test(file.name);
      const photo = /\.(jpe?g|png|webp)$/i.test(file.name);
      const info = !pdf && !photo ? { count: (await officePages(file)) || 1, thumb: null, problem: 'office' } : pdf ? await readPdf(file).catch(() => ({ count: 1, thumb: null, problem: 'unreadable' })) : { count: 1, thumb: await readFileAsDataUrl(file), problem: null };
      const paperSize = p?.paperSize || (sizes.find((s) => s.id === 'A4') || sizes[0]).id;
      const plain = sizes.find((s) => s.id === paperSize)?.oneColour;
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fileName: file.name, fileSize: file.size, fileType: pdf ? 'pdf' : photo ? 'image' : 'doc',
        rawFile: file, thumb: info.thumb, problem: info.problem,
        pages: info.count, filePages: info.count, copies: 1, sides: 'single', lamination: 'none',
        paperSize, colorMode: (plain ? '' : p?.colorMode) || (photo ? 'color-photo' : 'bw'),
      };
    }));
    // Photos of an ID card usually come as front, back, front, back.
    if (p?.paperSize === 'ID-card') ready.filter((r) => r.fileType === 'image').forEach((r, i) => { r.idSide = i % 2 ? 'back' : 'front'; });
    setFiles((f) => [...f, ...ready]);
    setPlaced(null);
    setReading(false);
  };

  const patch = (id, change) => setFiles((list) => list.map((f) => (f.id === id ? { ...f, ...change } : f)));

  const { items, totals, a4bw } = useMemo(() => {
    const n = (x) => Math.max(1, parseInt(x, 10) || 1);
    const bulk = files.reduce((s, f) => s + (f.paperSize === 'A4' && f.colorMode === 'bw' ? n(f.pages) * n(f.copies) : 0), 0);
    // Each ID card front (or PDF) covers one back. A back without a front is charged as a card.
    let fronts = files.filter((f) => f.paperSize === 'ID-card' && f.idSide !== 'back').length;
    const priced = files.map((f) => {
      const freeBack = f.paperSize === 'ID-card' && f.idSide === 'back' && fronts > 0;
      if (freeBack) fronts -= 1;
      return { ...f, freeBack, sizeLabel: sizes.find((s) => s.id === f.paperSize)?.label || f.paperSize, calc: calculateItemPricing({ ...f, freeBack }, bulk, settings) };
    });
    const sum = (k) => priced.reduce((s, i) => s + (i.calc[k] || 0), 0);
    return { items: priced, a4bw: bulk, totals: { totalAmount: sum('lineTotal'), totalSavings: sum('bulkSavings'), totalImpressions: sum('totalImpressions'), totalSheets: sum('totalSheets') } };
  }, [files, settings]);

  const active = orders.filter((o) => ['pending', 'accepted', 'printed', 'out'].includes(o.status));
  const waiting = active.some((o) => o.delivery || o.status !== 'printed');
  // The phone keeps an eye on the order until it is ready, even with the app closed.
  useEffect(() => { if (signedIn && waiting) startAlerts('customer', { say: orderNews(L, '%s'), on: L('We will tell you when your print is ready', 'प्रिंट तैयार होते ही बताएँगे') }).catch(() => {}); }, [signedIn, waiting, active.length, lang]);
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
      <input ref={picker} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf,image/*,application/msword,application/vnd.ms-excel,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation" className="hidden"
        onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      <Toast toast={toast} />
      <header className="safe-t sticky top-0 z-30 bg-page">
        <TopBar over={greeting(L)} name={me?.name || 'Najam Cyber Cafe'}>
          <LangPicker L={L} lang={lang} setLang={setLang} />
        </TopBar>
      </header>

      <main className="flex-1 pb-52">
        {tab === 'print' && (placed ? (
          <Placed upi={settings.upi} order={orders.find((o) => o.id === placed.id) || placed} L={L} open={open} onBill={setBill} onNew={() => setPlaced(null)} />
        ) : files.length === 0 ? (
          <Start L={L} offers={offers} settings={settings} open={open} active={active} reading={reading} rejected={rejected} pick={pick} toOrders={() => setTab('orders')} />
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

        {tab === 'orders' && <History L={L} uid={uid} upi={settings.upi} waiting={me?.asked && !orders.some((o) => o.userId && o.userId !== uid)} orders={orders} onBill={setBill} toPrint={() => setTab('print')} Progress={Progress} PriceNews={PriceNews} PayUpi={PayUpi} />}

        {tab === 'shop' && <Shop L={L} me={me} count={orders.length} onLogin={() => setLogin(me ? 'edit' : 'welcome')} settings={settings} open={open} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} />}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg">
        {tab === 'print' && files.length > 0 && (
          <div className="mx-4 rounded-[28px] bg-mango px-5 py-3.5 text-letter shadow-soft">
            {a4bw > 0 && a4bw < settings.bulkThreshold && settings.bulkRate < (sizes.find((s) => s.id === 'A4')?.bwRate || 0) && settings.bulkThreshold - a4bw <= 25 && (
              <p className="num mb-1.5 text-[15px]">{L(`${settings.bulkThreshold - a4bw} more A4 pages and every page is ₹${formatINR(settings.bulkRate)}.`, `${settings.bulkThreshold - a4bw} पेज और, फिर हर पेज ₹${formatINR(settings.bulkRate)}।`, `${settings.bulkThreshold - a4bw} صفحے اور، پھر ہر صفحہ ₹${formatINR(settings.bulkRate)}۔`)}</p>
            )}
            <div className="flex items-center justify-between gap-4">
              <div className="num"><p className="text-3xl font-bold leading-none tracking-tight">₹{formatINR(totals.totalAmount)}</p>
                <p className="mt-1 text-[15px]">{totals.totalSavings > 0 ? L(`Bulk rate saves ₹${formatINR(totals.totalSavings)}`, `₹${formatINR(totals.totalSavings)} की बचत`, `₹${formatINR(totals.totalSavings)} کی بچت`) : L('Pay at the shop', 'दुकान पर दें')}</p></div>
              <button type="button" disabled={reading || files.some(badRange)} onClick={() => (me ? setCheckout(true) : setLogin('order'))} className="btn bg-letter px-8 text-lg text-white">{L('Continue', 'आगे बढ़ें')}</button>
            </div>
          </div>
        )}
        <div className="safe-b pointer-events-none bg-gradient-to-t from-page from-55% to-transparent pt-3">
          <Dock className="pointer-events-auto" active={tab} onChange={setTab} tabs={[['print', Printer, L('Print', 'प्रिंट')], ['orders', ReceiptText, L('Orders', 'ऑर्डर'), active.length], ['shop', Store, L('Shop', 'दुकान')]]} />
        </div>
      </div>

      {login && (
        <Login L={L} me={me} mode={login} lang={lang} setLang={setLang} onClose={() => setLogin(null)}
          onSaved={(m) => {
            setMe(m); setSignedIn(true); requestNotificationPermission();
            fetchOrders('customer').then(setOrders).catch(() => {});
            if (m.asked) say(L('Welcome back. Your old orders return once the shop confirms your number.', 'फिर स्वागत है। दुकान आपका नंबर पक्का कर ले, फिर पुराने ऑर्डर आ जाएँगे।'), 9000);
            if (login === 'order') setCheckout(true); if (login === 'edit') say(L('Saved', 'सेव हो गया')); setLogin(null); }} />
      )}
      {checkout && me && <Checkout L={L} ship={settings.delivery} me={me} onEdit={() => { setCheckout(false); setLogin('order'); }} items={items} totals={totals} open={open} patch={patch} onClose={() => setCheckout(false)} onPlaced={onPlaced} />}
      {bill && <BillModal order={bill} onClose={() => setBill(null)} />}
    </div>
  );
}

function Start({ L, offers, settings, open, active, reading, rejected, pick, toOrders }) {
  const next = active.find((o) => o.status === 'printed') || active[0];
  const rows = rateRows(settings, L);
  const was = settings.paperSizes.find((s) => s.id === 'A4')?.bwWas;
  const cols = [rows.filter((_, i) => i % 2 === 0), rows.filter((_, i) => i % 2 === 1)];
  return (
    <div className="space-y-5 px-4 pt-1">
      <section className="relative overflow-hidden rounded-[32px] bg-board p-5 text-letter shadow-soft">
        <img src="./art/printer.webp" alt="" className="absolute -end-5 -top-1 w-[196px] [[lang=ur]_&]:w-[158px]" />
        <h1 className="relative max-w-[6.2em] text-[29px] [[lang=ur]_&]:text-[25px]">{L('Send it. We print it.', 'आप भेजिए। हम छापेंगे।')}</h1>
        <p className="relative mt-2 max-w-[17ch] text-[15px]">{open ? L('Open till 11:30 PM', 'रात 11:30 तक खुली है') : L('Closed now. Prints start after 10 AM', 'अभी बंद है। सुबह 10 के बाद प्रिंट होगा')}</p>
        <button type="button" onClick={() => pick()} disabled={reading} className="btn relative mt-6 min-h-[58px] w-full bg-letter text-[17px] text-white">
          {reading ? <Loader2 size={22} className="animate-spin" /> : <FileUp size={22} />}
          {reading ? L('Reading your file', 'फ़ाइल पढ़ी जा रही है') : L('Choose a file or photo', 'फ़ाइल या फ़ोटो चुनें')}
        </button>
      </section>

      {settings.sale && (
        <button type="button" onClick={() => pick({ paperSize: 'A4', colorMode: 'bw' })} disabled={reading} className="relative block w-full overflow-hidden rounded-[32px] bg-letter p-5 text-start text-white">
          <img src="./art/party.webp" alt="" className="absolute -bottom-3 -end-3 w-[150px]" />
          <span className="relative block max-w-[62%] break-words text-[19px] font-semibold leading-snug" dir="auto">{settings.sale.title}</span>
          <span className="num relative mt-3 flex items-end gap-2.5"><b className="text-[58px] font-semibold leading-none text-c1">₹{formatINR(settings.sale.bwRate)}</b>{was > settings.sale.bwRate && <s className="text-[24px] text-white/70">₹{formatINR(was)}</s>}</span>
          <span className="relative mt-1.5 block max-w-[60%] text-[15px]">{L('per A4 black & white page', 'हर A4 ब्लैक एंड व्हाइट पेज')}</span>
          {settings.sale.body && <span className="relative mt-1.5 block max-w-[60%] break-words text-[14px] text-white/80" dir="auto">{settings.sale.body}</span>}
        </button>
      )}
      {offers.filter((o) => o.id !== settings.sale?.id && new Date(o.endsAt) > Date.now()).slice(0, 2).map((o) => (
        <div key={o.id} className="flex items-center gap-3.5 rounded-[26px] bg-c3 p-4 text-letter">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/65"><Megaphone size={22} /></span>
          <div className="min-w-0"><p className="break-words text-[17px] font-semibold leading-snug" dir="auto">{o.title}</p>{o.body && <p className="mt-0.5 break-words text-[15px]" dir="auto">{o.body}</p>}</div>
        </div>
      ))}
      {settings.delivery.on && (
        <p className="num flex items-center gap-3.5 rounded-[26px] bg-c5 p-4 text-[15px] font-medium text-letter"><Bike size={26} className="shrink-0" />
          <span>{L(`Home delivery in Amravati from ₹${formatINR(settings.delivery.stepRate)}.`, `अमरावती में होम डिलीवरी ₹${formatINR(settings.delivery.stepRate)} से।`, `امراوتی میں ہوم ڈیلیوری ₹${formatINR(settings.delivery.stepRate)} سے۔`)}{settings.delivery.freeAbove > 0 && <> {L(`Free from ₹${formatINR(settings.delivery.freeAbove)}.`, `₹${formatINR(settings.delivery.freeAbove)} के ऑर्डर पर फ़्री।`, `₹${formatINR(settings.delivery.freeAbove)} کے آرڈر پر مفت۔`)}</>}</span></p>
      )}
      {settings.announcement && <p className="rounded-[22px] bg-mango px-5 py-3 font-semibold text-letter">{settings.announcement}</p>}
      {rejected && <p role="alert" className="panel p-4 text-bad">{rejected}</p>}

      {next && (
        <button type="button" onClick={toOrders} className="panel flex w-full items-center gap-3.5 p-3.5 text-start">
          <Ring part={{ pending: 0.33, accepted: 0.66 }[next.status] || 1} />
          <span className="min-w-0 flex-1"><span className="num block text-[17px] font-semibold">{next.code}</span>
            <span className={`text-[14px] ${next.status === 'printed' ? 'font-semibold text-ok' : 'text-soft'}`}>{next.status === 'out' ? L('On the way to you', 'आपके पास आ रहा है') : next.status === 'printed' && next.delivery ? L('Printed. Leaving soon', 'प्रिंट हो गया। जल्दी निकलेगा') : next.status === 'printed' ? L('Ready. Come and collect it', 'तैयार है। ले जाइए') : next.status === 'accepted' ? L('Approved. Printing soon', 'मंज़ूर हुआ। जल्दी प्रिंट होगा') : L('Sent to the shop', 'दुकान को भेज दिया')}</span></span>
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
                    className={`relative block w-full overflow-hidden rounded-[28px] p-4 text-start text-letter transition active:scale-[.98] ${bg} ${(c + i) % 2 === 0 ? 'h-[222px]' : r.hint || r.rate2 != null ? 'h-[206px]' : 'h-[178px]'}`}>
                    <span className="absolute inset-x-4 top-4 z-10"><span className="block text-[17px] font-semibold leading-tight">{r.name}</span>
                      <span className="num mt-2 inline-block rounded-full bg-white/70 px-2.5 py-1 text-[13px] font-medium">{r.was != null && <s className="me-1 opacity-60">₹{formatINR(r.was)}</s>}<b className="text-[15px] font-semibold">₹{formatINR(r.rate)}</b> {r.unit}</span>
                      {r.rate2 != null && <br />}{r.rate2 != null && <span className="num mt-1 inline-block rounded-full bg-white/70 px-2.5 py-1 text-[13px] font-medium"><b className="text-[15px] font-semibold">₹{formatINR(r.rate2)}</b> {r.unit2}</span>}
                      {r.hint && <span className="mt-1.5 block text-[13px] leading-tight">{r.hint}</span>}</span>
                    <img src={`./art/${art}.webp`} alt="" loading="lazy" className={`absolute -bottom-3 -end-2 ${(c + i) % 2 === 0 ? 'w-[128px]' : 'w-[92px]'}`} />
                  </button>
                );
              })}
              {c === cols.length - 1 && !settings.sale && (
                <div className={`flex flex-col justify-between rounded-[28px] bg-letter p-4 text-white ${rows.length % 2 ? 'h-[178px]' : 'min-h-[130px]'}`}>
                  <p className="num text-[15px] leading-snug text-white/85">{L(`${settings.bulkThreshold}+ pages of A4 black & white`, `A4 ब्लैक एंड व्हाइट ${settings.bulkThreshold}+ पेज`, `A4 بلیک اینڈ وائٹ کے ${settings.bulkThreshold} سے زیادہ صفحے`)}</p>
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
  const card = size.id === 'ID-card';
  const setSize = (id) => {
    const s = sizes.find((x) => x.id === id);
    const change = { paperSize: id, idSide: id === 'ID-card' && item.fileType === 'image' ? item.idSide || 'front' : undefined };
    // Leaving a colour-only paper: a document goes back to black & white, never silently to the dearer rate.
    if (size.colorForced && item.fileType !== 'image') change.colorMode = 'bw';
    if (s.bwOnly) change.colorMode = 'bw';
    if (s.oneColour && item.colorMode === 'color-text') change.colorMode = 'color-photo';
    if (s.colorForced || s.flatPerCopy) change.colorMode = 'color-photo';
    if (s.flatPerCopy) change.lamination = 'none';
    if (s.flatPerCopy || s.oneSide) change.sides = 'single';
    patch(change);
  };
  const rate = (r) => `₹${formatINR(r)}`;
  return (
    <article className="panel p-3">
      <div className={`relative flex min-h-[196px] items-center justify-center rounded-[22px] text-letter transition-colors ${lookOf(item.paperSize, item.calc.effectiveMode)[0]}`}>
        <SheetPreview item={item} size={112} />
        {!flat && <span className="num absolute bottom-3 start-3 rounded-full bg-white/65 px-3 py-1 text-[14px] font-medium">{item.pages || 1} {L(item.pages > 1 ? 'pages' : 'page', 'पेज')}</span>}
        <button type="button" onClick={remove} aria-label={`${L('Remove', 'हटाएँ')} ${item.fileName}`} className="absolute end-2.5 top-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/65"><Trash2 size={18} /></button>
      </div>
      <div className="flex items-start justify-between gap-3 px-1.5 pt-3.5">
        <div className="min-w-0"><h2 className="line-clamp-2 break-all text-[16px] leading-snug" dir="auto">{item.fileName}</h2>
          <p className="num mt-0.5 text-[14px] text-soft"><bdi dir="ltr">{flat ? `${item.copies || 1} × ₹${formatINR(item.calc.unitRate)}` : `${item.pages || 1} × ${item.copies || 1} × ₹${formatINR(item.calc.unitRate)}`}{item.calc.lamCost > 0 && ` + ₹${formatINR(item.calc.lamCost)}`}</bdi></p>
          {item.calc.bulkOfferApplied && <p className="text-[14px] font-semibold text-ok">{L('Bulk rate applied', 'बल्क रेट लगा')}</p>}</div>
        <p className="num shrink-0 text-[28px] font-semibold leading-none tracking-tight">₹{formatINR(item.calc.lineTotal)}</p>
      </div>
      {item.problem && (
        <p className="mt-3 rounded-2xl bg-mango/30 px-3 py-2.5 text-[15px]">{item.problem === 'locked'
          ? L('This PDF has a password. Set the page count below, and write the password in the note on the next step so the shop can open it.', 'इस PDF में पासवर्ड है। नीचे पेज की गिनती भरें, और अगले स्टेप के नोट में पासवर्ड लिखें ताकि दुकान इसे खोल सके।')
          : item.problem === 'office' ? L('Check the page count below. If it is different when the shop opens the file, they will correct the price and you will see it.', 'नीचे पेज की गिनती देख लें। दुकान में खोलने पर अलग निकली तो वे रेट ठीक करेंगे और आपको दिखेगा।')
          : L('Pages could not be counted. Set the page count below.', 'पेज गिने नहीं जा सके। नीचे पेज की गिनती भरें।')}</p>
      )}
      <div className="mt-4 space-y-3 px-1 pb-1.5">
        {sizes.length <= 4 ? (
          <Segmented label={L('What to print on', 'किस पर प्रिंट करना है')} value={item.paperSize} onChange={setSize}
            options={sizes.map((s) => ({ id: s.id, label: s.id === 'Passport-4x6' ? L('Passport', 'पासपोर्ट') : sizeName(s, L) }))} />
        ) : (
          <Labelled label={L('What to print on', 'किस पर प्रिंट करना है')}>
            <select className="field font-semibold" value={item.paperSize} onChange={(e) => setSize(e.target.value)}>
              {sizes.map((s) => <option key={s.id} value={s.id}>{sizeName(s, L)}</option>)}
            </select>
          </Labelled>
        )}
        {card && item.fileType === 'image' && (
          <Labelled group label={L('Which side is this photo?', 'यह कौन सी तरफ़ है?')}>
            <Segmented label={L('Which side is this photo?', 'यह कौन सी तरफ़ है?')} value={item.idSide} onChange={(idSide) => patch({ idSide, copies: idSide === 'back' ? 1 : item.copies })} options={[
              { id: 'front', label: L('Front', 'सामने'), sub: rate(size.bwRate) },
              { id: 'back', label: L('Back', 'पीछे'), sub: L('free with the front', 'सामने के साथ फ़्री') }]} />
          </Labelled>
        )}
        {card && <p className="text-[15px] text-soft">{L('Add photos of the front and back. You pay once for both.', 'सामने और पीछे, दोनों की फ़ोटो जोड़ें। पैसे एक ही बार लगेंगे।')}</p>}
        {size.oneColour && (
          <Segmented label={L('Colour', 'कलर')} value={item.colorMode === 'bw' ? 'bw' : 'color-photo'} onChange={(colorMode) => patch({ colorMode })} options={[
            { id: 'bw', label: L('B & W', 'ब्लैक-व्हाइट'), sub: rate(size.bwRate) },
            { id: 'color-photo', label: L('Colour print', 'कलर'), sub: rate(size.colorPhotoRate) }]} />
        )}
        {!size.bwOnly && !flat && !size.oneColour && !size.colorForced && (
          <Segmented label={L('Colour', 'कलर')} value={item.colorMode} onChange={(colorMode) => patch({ colorMode })} options={[
            { id: 'bw', label: L('B & W', 'ब्लैक-व्हाइट'), sub: rate(item.colorMode === 'bw' ? item.calc.unitRate : size.bwRate) },
            { id: 'color-text', label: L('Colour text', 'कलर टेक्स्ट'), sub: rate(size.colorTextRate) },
            { id: 'color-photo', label: L('Colour photo', 'कलर फ़ोटो'), sub: rate(size.colorPhotoRate) }]} />
        )}
        {size.bwOnly && <p className="text-[15px] text-soft">{L(`${size.label} prints in black & white only.`, `${size.label} सिर्फ़ ब्लैक एंड व्हाइट में प्रिंट होता है।`, `${size.label} صرف بلیک اینڈ وائٹ میں پرنٹ ہوتا ہے۔`)}</p>}
        {!flat && !size.oneSide && item.fileType !== 'image' && (
          <Segmented label={L('Sides', 'साइड')} value={item.sides} onChange={(sides) => patch({ sides })}
            options={[{ id: 'single', label: L('One side', 'एक तरफ़') }, { id: 'double', label: L('Both sides', 'दोनों तरफ़') }]} />
        )}
        <div className="grid grid-cols-2 gap-3">
          {!(card && item.idSide === 'back') && <Labelled group label={card ? L('Cards', 'कार्ड') : flat ? L('Sets', 'सेट') : L('Copies', 'कॉपी')}><Stepper label={L('Copies', 'कॉपी')} value={item.copies} onChange={(copies) => patch({ copies })} /></Labelled>}
          {!flat && item.fileType !== 'image' && (
            <Labelled group label={L('Pages', 'पेज')}>
              {item.problem ? <Stepper label={L('Pages', 'पेज')} value={item.pages} max={2000} onChange={(pages) => patch({ pages })} />
                : <span className="num flex h-[46px] items-center text-lg font-bold">{item.pages}</span>}
            </Labelled>
          )}
        </div>
        {!flat && item.fileType === 'pdf' && !item.problem && item.filePages > 1 && (
          <div>
            <Segmented label={L('Which pages', 'कौन से पेज')} value={item.range != null} onChange={(some) => patch(some ? { range: '', pages: item.filePages } : { range: undefined, pages: item.filePages })}
              options={[{ id: false, label: L('All pages', 'सारे पेज') }, { id: true, label: L('Some pages', 'कुछ पेज') }]} />
            {item.range != null && (
              <div className="mt-2.5"><Labelled label={L('Page numbers', 'पेज नंबर')} error={item.range && !countRange(item.range, item.filePages) ? L(`Write it like 1-5, 8. The file has ${item.filePages} pages.`, `ऐसे लिखें: 1-5, 8। फ़ाइल में ${item.filePages} पेज हैं।`, `ایسے لکھیں: 1-5, 8۔ فائل میں ${item.filePages} صفحے ہیں۔`) : ''}>
                <input dir="ltr" className="field num font-semibold" inputMode="text" maxLength={80} value={item.range} placeholder="1-5, 8" onChange={(e) => { const range = e.target.value.replace(/[–—]/g, '-').replace(/[^\d,\s-]/g, ''); patch({ range, pages: countRange(range, item.filePages) || item.filePages }); }} />
              </Labelled></div>
            )}
          </div>
        )}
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

function Checkout({ L, ship, me, onEdit, items, totals, open, patch, onClose, onPlaced }) {
  const days = useMemo(getPickupDateOptions, []);
  const [when, setWhen] = useState('soon');
  const [day, setDay] = useState(0);
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [voice, setVoice] = useState(null);
  const [recording, setRecording] = useState(false);
  const [errs, setErrs] = useState({});
  const [step, setStep] = useState('');
  const [fail, setFail] = useState('');
  const paths = useRef({});
  const locked = items.some((i) => i.problem === 'locked');
  const saved = useMemo(() => readJson('najam_home'), []);
  const [home, setHome] = useState(false);
  const [spot, setSpot] = useState(saved?.lat ? { lat: saved.lat, lng: saved.lng } : null);
  const [address, setAddress] = useState(saved?.address || '');
  const print = totals.totalAmount;
  const km = spot ? kmFromShop(spot.lat, spot.lng) : null;
  const far = home && km > ship.maxKm;
  const small = ship.minOrder > 0 && print < ship.minOrder;
  const charge = home && spot && !far ? deliveryCharge(ship, km, print) : 0;
  const total = print + (home ? charge + ship.handling : 0);

  const place = async () => {
    const e = {};
    if (locked && !note.trim() && !voice) e.note = L('Write the PDF password here.', 'PDF का पासवर्ड यहाँ लिखें।');
    if (home && !spot) e.spot = L('Put the pin on your house first.', 'पहले पिन अपने घर पर लाएँ।');
    if (home && address.trim().length < 8) e.address = L('Write your house number, street and a landmark.', 'घर नंबर, गली और पास की कोई पहचान लिखें।');
    setErrs(e);
    if (Object.keys(e).length || far || step || recording) return;
    setFail('');
    try {
      setStep(L('Connecting', 'कनेक्ट हो रहा है'));
      const uid = await ensureCustomer();
      let code = generatePickupCode();
      const sent = [];
      for (let i = 0; i < items.length; i += 1) {
        const { rawFile, thumb, problem, ...rest } = items[i];
        setStep(L(`Sending file ${i + 1} of ${items.length}`, `फ़ाइल ${i + 1}/${items.length} भेजी जा रही है`, `فائل ${i + 1} بھیجی جا رہی ہے (کل ${items.length})`));
        // An uploaded file is remembered, so trying again does not send it twice.
        if (!paths.current[rest.id]) paths.current[rest.id] = await uploadOrderFile(uid, code, rawFile);
        sent.push({ ...rest, pages: rest.calc.pages, copies: rest.calc.copies, locked: problem === 'locked', storagePath: paths.current[rest.id] });
      }
      if (voice && !paths.current[voice.name + voice.size]) {
        setStep(L('Sending your voice note', 'आपकी आवाज़ भेजी जा रही है'));
        paths.current[voice.name + voice.size] = await uploadOrderFile(uid, code, voice);
      }
      setStep(L('Placing order', 'ऑर्डर हो रहा है'));
      const pickup = when === 'later' ? `[Pickup: ${days[day].fullLabel} at ${formatTime12h(time)}] ` : '';
      const order = { customerName: me.name, customerPhone: me.phone, notes: (pickup + note.trim()).trim(), items: sent, voicePath: voice ? paths.current[voice.name + voice.size] : null, ...totals, totalAmount: total };
      if (home) {
        order.delivery = { ...spot, km: +km.toFixed(1), address: address.trim(), charge, handling: ship.handling };
        try { localStorage.setItem('najam_home', JSON.stringify({ ...spot, address: address.trim() })); } catch { /* full */ }
      }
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
    <Modal title={L('Place your order', 'ऑर्डर करें')} onClose={() => !step && onClose()} footer={
      <>
        {fail && <p role="alert" className="mb-3 text-[15px] text-bad">{fail}</p>}
        <button type="button" onClick={place} disabled={Boolean(step) || recording || far} className="btn-main min-h-[58px] w-full text-[17px]">
          {step ? <><Loader2 size={20} className="animate-spin" />{step}</> : recording ? L('Stop the recording first', 'पहले रिकॉर्डिंग रोकें') : L(`Place order, ₹${formatINR(total)}`, `ऑर्डर करें, ₹${formatINR(total)}`, `آرڈر کریں، ₹${formatINR(total)}`)}
        </button>
      </>}>
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-[22px] bg-tint p-3 ps-4">
          <div className="min-w-0 flex-1"><p className="truncate font-semibold">{me.name}</p><p className="num text-[15px] text-soft">{me.phone}</p></div>
          <button type="button" className="min-h-[44px] px-3 font-semibold underline underline-offset-4" onClick={() => !step && onEdit()}>{L('Change', 'बदलें')}</button>
        </div>
        {ship.on && (
          <div>
            <Segmented label={L('How do you want it?', 'कैसे लेंगे?')} value={home} onChange={setHome} options={[
              { id: false, label: L('I will collect', 'खुद ले जाऊँगा'), sub: L('no charge', 'कोई चार्ज नहीं') },
              { id: true, label: L('Home delivery', 'होम डिलीवरी'), sub: ship.freeAbove > 0 && print >= ship.freeAbove ? L('free', 'फ़्री') : L(`from ₹${formatINR(ship.stepRate)}`, `₹${formatINR(ship.stepRate)} से`, `₹${formatINR(ship.stepRate)} سے`) }].filter((o) => !o.id || !small)} />
            {small && <p className="num mt-1.5 text-[14px] text-soft">{L(`Home delivery is for orders of ₹${formatINR(ship.minOrder)} or more.`, `होम डिलीवरी ₹${formatINR(ship.minOrder)} या ज़्यादा के ऑर्डर पर है।`, `ہوم ڈیلیوری ₹${formatINR(ship.minOrder)} یا زیادہ کے آرڈر پر ہے۔`)}</p>}
          </div>
        )}
        {home && (
          <div className="space-y-3">
            <p className="text-[15px] font-medium">{L(`Home delivery is only in Amravati and up to ${ship.maxKm} km around the shop.`, `होम डिलीवरी सिर्फ़ अमरावती और दुकान के आसपास ${ship.maxKm} km तक है।`, `ہوم ڈیلیوری صرف امراوتی اور دکان کے آس پاس ${ship.maxKm} km تک ہے۔`)}</p>
            <Suspense fallback={<div className="h-[290px] rounded-[24px] bg-tint" />}><MapPicker L={L} value={spot} onChange={(s) => { setSpot(s); setErrs((x) => ({ ...x, spot: '' })); }} /></Suspense>
            {errs.spot && <p role="alert" className="text-[15px] text-bad">{errs.spot}</p>}
            {far && <p role="alert" className="num rounded-[20px] bg-c1 px-4 py-3 text-[15px] font-semibold text-letter">{L(`This is ${km.toFixed(1)} km from the shop, so we cannot deliver here.`, `यह दुकान से ${km.toFixed(1)} km दूर है, यहाँ डिलीवरी नहीं हो पाएगी।`, `یہ دکان سے ${km.toFixed(1)} km دور ہے، یہاں ڈیلیوری نہیں ہو سکے گی۔`)}</p>}
            <Labelled label={L('Full address', 'पूरा पता')} error={errs.address}>
              <textarea className="field" rows={2} maxLength={250} autoComplete="street-address" value={address} onChange={(e) => { setAddress(e.target.value); setErrs((x) => ({ ...x, address: '' })); }} placeholder={L('House number, street, landmark', 'घर नंबर, गली, पास की पहचान')} />
            </Labelled>
          </div>
        )}
        <div>
          <p className="mb-1.5 text-[15px] font-semibold">{home ? L('When should we bring it?', 'कब लाएँ?') : L('When will you come?', 'कब आएँगे?')}</p>
          <div role="radiogroup" aria-label={L('Pickup day', 'पिकअप का दिन')} className="grid grid-cols-4 gap-2">
            {[{ v: -1, top: L('Soon', 'जल्दी'), low: open ? L('when ready', 'तैयार होते ही') : L('after 10 AM', '10 के बाद') },
              ...days.map((d, i) => ({ v: i, top: d.shortDate.split(' ')[0], low: L(['Today', 'Tomorrow', d.shortDate.split(' ')[1]][i], ['आज', 'कल', 'परसों'][i], ['آج', 'کل', 'پرسوں'][i]), off: i === 0 && !slots(0).length }))].map((c) => {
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
              {slots(day).map((t) => <button key={t} type="button" role="radio" aria-checked={time === t} onClick={() => setTime(t)} className={`num min-h-[44px] shrink-0 rounded-full px-4 text-[15px] font-medium ${time === t ? 'bg-act text-onact' : 'bg-tint'}`}><bdi dir="ltr">{formatTime12h(t)}</bdi></button>)}
            </div>
          )}
        </div>
        <Labelled label={L('Note for the shop', 'दुकान के लिए नोट')} hint={locked ? '' : L('optional', 'ज़रूरी नहीं')} error={errs.note}>
          <textarea className="field" rows={2} maxLength={400} value={note} onChange={(e) => { setNote(e.target.value); setErrs((x) => ({ ...x, note: '' })); }} placeholder={locked ? L('PDF password', 'PDF का पासवर्ड') : L('Example: staple the pages', 'जैसे: पेज स्टेपल कर दें')} />
        </Labelled>
        <VoiceRecorder L={L} value={voice} onRecording={setRecording} onChange={(v) => { setVoice(v); setErrs((x) => ({ ...x, note: '' })); }} />
        {home && spot && !far && (
          <div className="num space-y-1.5 rounded-[22px] bg-tint p-4 text-[15px]">
            <p className="flex justify-between"><span>{L('Printing', 'प्रिंट')}</span><span>₹{formatINR(print)}</span></p>
            <p className="flex justify-between"><span>{L('Delivery', 'डिलीवरी')} (<bdi dir="ltr">{km.toFixed(1)} km</bdi>)</span><span>{charge ? `₹${formatINR(charge)}` : L('Free', 'फ़्री')}</span></p>
            {ship.handling > 0 && <p className="flex justify-between"><span>{L('Handling fee', 'हैंडलिंग फ़ीस')}</span><span>₹{formatINR(ship.handling)}</span></p>}
            <p className="flex justify-between border-t border-line pt-1.5 text-[17px] font-semibold"><span>{L('Total', 'कुल')}</span><span>₹{formatINR(total)}</span></p>
            {charge > 0 && ship.freeAbove > 0 && <p className="text-soft">{L(`Delivery is free from ₹${formatINR(ship.freeAbove)} of printing.`, `₹${formatINR(ship.freeAbove)} के प्रिंट पर डिलीवरी फ़्री है।`, `₹${formatINR(ship.freeAbove)} کے پرنٹ پر ڈیلیوری مفت ہے۔`)}</p>}
          </div>
        )}
        <p className="text-[15px] text-soft">{home ? L('Pay cash or UPI when it reaches you.', 'सामान मिलने पर कैश या UPI से पैसे दें।') : L('Pay cash or UPI at the counter when you collect.', 'लेते समय काउंटर पर कैश या UPI से पैसे दें।')}</p>
      </div>
    </Modal>
  );
}

function Placed({ upi, order, L, open, onBill, onNew }) {
  const ready = order.status === 'printed';
  const home = Boolean(order.delivery);
  return (
    <section className="mx-4 rounded-[34px] bg-board px-5 pb-6 pt-4 text-center text-letter">
      <img src="./art/done.webp" alt="" className="pop mx-auto h-[132px]" />
      <h1 className="mt-1 text-[27px]">{order.status === 'delivered' ? (home ? L('Delivered', 'पहुँच गया') : L('Collected', 'ले लिया')) : order.status === 'out' ? L('On the way to you', 'आपके पास आ रहा है') : ready ? L('Your print is ready', 'आपका प्रिंट तैयार है') : order.status === 'accepted' ? L('Approved. Printing soon', 'मंज़ूर हुआ। जल्दी प्रिंट होगा') : order.status === 'cancelled' ? L('The shop could not take this order', 'दुकान यह ऑर्डर नहीं ले पाई') : L('Sent to the shop', 'दुकान को भेज दिया')}</h1>
      <p className="mt-1 text-[15px]">{home ? L('We will bring it home. Tell us this code at the door.', 'हम घर ले आएँगे। दरवाज़े पर यह कोड बताइए।') : L('Show this code at the counter', 'काउंटर पर यह कोड दिखाइए')}</p>
      <div className="ticket mt-5 px-6 pb-5 pt-6" style={{ '--cut': '64%' }}>
        <p className="num text-[37px] font-bold leading-none tracking-tight">{order.code}</p>
        <p className="mt-2 text-[15px]">{order.customerName}</p>
        <div className="num mt-6 flex items-center justify-between border-t-2 border-dashed border-letter/20 pt-4"><span className="text-[15px]">{home ? L('Pay on delivery', 'मिलने पर दें') : L('Pay at counter', 'काउंटर पर दें')}</span><b className="text-[22px] font-semibold">₹{formatINR(order.totalAmount)}</b></div>
      </div>
      <PriceNews order={order} L={L} />
      {goodUpi(upi) && ['accepted', 'printed', 'out'].includes(order.status) && <PayUpi upi={upi} order={order} L={L} />}
      {!open && <p className="mt-4 text-[15px] font-medium">{L('The shop opens at 10:00 AM.', 'दुकान सुबह 10:00 बजे खुलेगी।')}</p>}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" className="btn bg-letter text-white" onClick={() => onBill(order)}><ReceiptText size={18} />{L('See bill', 'बिल देखें')}</button>
        <button type="button" className="btn bg-white/55" onClick={onNew}>{L('New order', 'नया ऑर्डर')}</button>
      </div>
    </section>
  );
}

function PriceNews({ order, L }) {
  if (order.priceWas == null) return null;
  return <p className="num mt-3 rounded-[20px] bg-c1 px-4 py-3 text-start text-[15px] font-medium text-letter">{L(`The shop changed the price from ₹${formatINR(order.priceWas)} to ₹${formatINR(order.totalAmount)}.`, `दुकान ने रेट ₹${formatINR(order.priceWas)} से ₹${formatINR(order.totalAmount)} किया।`, `دکان نے ریٹ ₹${formatINR(order.priceWas)} سے ₹${formatINR(order.totalAmount)} کیا۔`)}{order.priceNote && <> <span dir="auto">{order.priceNote}</span></>}</p>;
}

function PayUpi({ upi, order, L }) {
  return (
    <div className="mt-3">
      <a className="btn min-h-[52px] w-full bg-c5 text-letter" href={upiLink(upi, order)}><Wallet size={19} />{L(`Pay ₹${formatINR(order.totalAmount)} by UPI`, `UPI से ₹${formatINR(order.totalAmount)} दें`, `UPI سے ₹${formatINR(order.totalAmount)} دیں`)}</a>
      <p className="mt-1.5 text-center text-[14px] opacity-80">{L('Opens your UPI app. Show the payment to the shop.', 'आपका UPI ऐप खुलेगा। पेमेंट दुकान को दिखाएँ।')}</p>
    </div>
  );
}

function Progress({ status, home, L }) {
  if (status === 'cancelled') return <p className="mt-3 font-semibold text-bad">{L('Cancelled by the shop. Call them to know why.', 'दुकान ने रद्द किया। कारण जानने के लिए कॉल करें।')}</p>;
  const at = { pending: 0, accepted: 1, printed: home ? 1 : 2, out: 2, delivered: 3 }[status] ?? 0;
  return (
    <ol className="mt-3 grid grid-cols-4 gap-1.5">
      {[L('Sent', 'भेजा'), L('Approved', 'मंज़ूर'), home ? L('On the way', 'रास्ते में') : L('Ready', 'तैयार'), home ? L('Delivered', 'पहुँच गया') : L('Collected', 'ले लिया')].map((s, i) => (
        <li key={s} aria-current={i === at ? 'step' : undefined}>
          <span className={`block h-2 rounded-full ${i <= at ? 'bg-violet' : 'bg-line'}`} />
          <span className={`mt-1 block text-[13px] ${i === at ? 'font-bold' : 'text-soft'}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function Shop({ L, me, count, onLogin, settings, open, theme, setTheme, lang, setLang }) {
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
        <h1 className="relative z-10 max-w-[7em] text-[26px]">{SHOP.name}</h1>
        <p className="mt-2 inline-block rounded-full bg-white/60 px-3 py-1 text-[14px] font-medium">{open ? L('Open now', 'अभी खुली है') : L('Closed now', 'अभी बंद है')}</p>
        <img src="./art/shop.webp" alt="" className="absolute -bottom-3 -end-6 w-[158px] min-[390px]:-end-4 min-[390px]:w-[176px]" />
      </div>
      <div className="space-y-3 px-4 py-1">
        <button type="button" onClick={onLogin} className="panel flex w-full items-center gap-3.5 p-3.5 text-start">
          <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-c1 text-[21px] font-semibold text-letter">{me ? me.name[0].toUpperCase() : <UserRound size={24} />}</span>
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{me ? me.name : L('Log in with your mobile', 'मोबाइल नंबर से लॉगिन करें')}</span>
            <span className="num text-[14px] text-soft">{me ? `${me.phone}, ${count} ${L(count === 1 ? 'order' : 'orders', 'ऑर्डर')}` : L('So you never type it again', 'ताकि बार-बार न लिखना पड़े')}</span></span>
          <span className="pe-1 font-semibold underline underline-offset-4">{me ? L('Edit', 'बदलें') : L('Log in', 'लॉगिन')}</span>
        </button>
        <ShareApp L={L} />
        <section className="panel p-4">
          <p dir="ltr" className="text-start">{SHOP.addressFull}</p>
          <p className="num mt-1.5 text-soft">{L('Every day, 10:00 AM to 11:30 PM', 'रोज़, सुबह 10:00 से रात 11:30')}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a className="btn-main" href={SHOP.mapsShareUrl} target="_blank" rel="noopener noreferrer"><MapPin size={18} />{L('Directions', 'रास्ता')}</a>
            <a className="btn-line" href={buildWhatsAppUrl(SHOP.phones[0].raw, '')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />WhatsApp</a>
            {SHOP.phones.map((p) => <a key={p.raw} className="btn-line num px-2" href={`tel:${p.tel}`}><Phone size={16} /><bdi dir="ltr">{p.display.replace('+91 ', '')}</bdi></a>)}
          </div>
        </section>
        <OtherServices L={L} />
        {extras.length > 0 && (
          <section className="panel p-4">
            <h2 className="mb-1 text-xl">{L('Lamination and extras', 'लैमिनेशन और बाकी')}</h2>
            {extras.map((a) => <p key={a.id} className="num flex justify-between border-b border-line py-2.5 last:border-0"><span>{a.label}</span><span><b>₹{formatINR(a.price)}</b> <span className="text-soft">{a.per === 'sheet' ? L('per sheet', 'प्रति शीट') : L('per copy', 'प्रति कॉपी')}</span></span></p>)}
          </section>
        )}
        <section className="panel space-y-4 p-4">
          <h2 className="text-xl">{L('Settings', 'सेटिंग')}</h2>
          <Segmented label={L('Theme', 'थीम')} value={theme} onChange={setTheme} options={[{ id: 'light', label: L('Light', 'लाइट') }, { id: 'dark', label: L('Dark', 'डार्क') }]} />
          <Segmented label={L('Language', 'भाषा')} value={lang} onChange={setLang} options={LANGS} />
          {!isApp() && /Android/.test(navigator.userAgent) && <a className="btn-main w-full" href="./app/NajamPrint.apk" download>{L('Download the Android app', 'Android ऐप डाउनलोड करें')}</a>}
          {install && !/Android/.test(navigator.userAgent) && <button type="button" className="btn-main w-full" onClick={() => install.prompt()}>{L('Install app on this phone', 'इस फ़ोन में ऐप लगाएँ')}</button>}
        </section>
      </div>
    </div>
  );
}
