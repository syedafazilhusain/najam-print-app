import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Clock3, FileUp, Loader2, MapPin, MessageCircle, Phone, Printer, ReceiptText, ScanLine, Store, Trash2, UserRound } from 'lucide-react';
import BillModal from '../components/BillModal';
import History from '../components/History';
import ShareApp from '../components/ShareApp';
import Login, { loadMe, saveMe } from '../components/Login';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';
import { LANGS } from '../components/LangPicker';
import { VoiceRecorder } from '../components/Voice';
import { useLang, useTheme, withOwn } from '../lib/prefs';
import { barStyle, canNudge } from '../lib/native';
import { canWatch, startAlerts, watchOffers } from '../lib/alerts';
import { deliveryCharge, kmFromShop } from '../lib/delivery';
import { countRange, officePages } from '../lib/files';
import { takeShared } from '../lib/shared';
import { useSwipe } from '../lib/swipe';
import { wasOpen } from '../lib/scans';
import { loadCart, saveCart } from '../lib/cart';
import { heldLook, holdLook, lookVars, say as words } from '../lib/look';
import { goodUpi } from '../lib/upi';
import PayUpi from '../components/PayUpi';
import OtherServices from '../components/OtherServices';
import { mergeSettings, sizeName, withSale } from '../lib/shop';
import { clockAt, hoursLines, openLine, opensLine, pickupHours, noOrderLine, shopState, waitLine } from '../lib/hours';
import { NEWS_PIC, newsLine, useLine } from '../lib/lines';
import { holdNudges, kindOf, nudgesOn, ordered, planNudges, sawService, setNudgesOn } from '../lib/nudge';
import ClosedScreen from '../components/ClosedScreen';
import { bringPlaces, createOrder, ensureCustomer, fetchOffers, fetchOrders, fetchSettings, hasSession, markPhone, sendPlaces, subscribeOffers, subscribeOrders, subscribeSettings, uploadOrderFile } from '../lib/supabase';
import CityCheck from '../components/CityCheck';
import { Back } from '../lib/back';
import { checkin, chosen, farAway } from '../lib/area';
import Account from '../components/Account';
import InstallApp from '../components/InstallApp';
import Home, { ClockStrip, HomeBar, barOf } from '../components/Home';
import Location, { KindIcon, PlacesRow, TooFar, kindName } from '../components/Location';
import { KINDS, keptPlaces, loadPlaces, savePlaces } from '../lib/places';
import { Dock, Labelled, Modal, Segmented, SheetPreview, Stepper, Toast, lookOf } from '../ui';
import { formatTime12h, getPickupDateOptions, playChime, requestNotificationPermission, sendDeviceNotification, triggerVibration } from '../utils/notify';
import { calculateItemPricing, formatBytes, formatDateTime, formatINR, generatePickupCode, loadSavedOrders, readFileAsDataUrl, readPdf, saveOrders } from '../utils/pdfUtils';

const MAX_MB = 25;
const ALLOWED = /\.(pdf|jpe?g|png|webp|docx?|xlsx?|pptx?)$/i;

const badRange = (f) => f.range != null && f.fileType === 'pdf' && !countRange(f.range, f.filePages);

const Scanner = lazy(() => import('../components/Scanner'));
const Tools = lazy(() => import('../tools/Tools'));
const PdfStudio = lazy(() => import('../components/PdfStudio'));

// Fresh words each time. The phone gets one set to use while the app is closed.
const NEWS_KEYS = ['accepted', 'cancelled', 'printed', 'printed_home', 'out_paid', 'out_home'];
const orderNews = (L) => Object.fromEntries(NEWS_KEYS.map((k) => [k, newsLine(L, k, '%s')]));
const newsOf = (L, o) => [`${o.status}${o.payState === 'paid' ? '_paid' : ''}`, `${o.status}${o.delivery ? '_home' : ''}`, o.status].map((k) => newsLine(L, k, o.code)).find(Boolean);

export default function CustomerMobileApp() {
  const [lang, setLang, usual] = useLang();
  const [theme, setTheme] = useTheme();
  const [tab, setTab] = useState('print');
  const [saved, setSettings] = useState(() => mergeSettings({ look: heldLook() }));
  const [orders, setOrders] = useState(loadSavedOrders);
  const [me, setMe] = useState(loadMe);
  const [savedPlaces, setPlaces] = useState(null);
  const places = savedPlaces || loadPlaces(orders);
  const keepPlaces = (p) => { setPlaces(savePlaces(p)); sendPlaces(keptPlaces(p)).catch(() => {}); };
  // After a reinstall the addresses come back from the shop's database; what this phone has goes there.
  const placesBack = () => {
    const mine = keptPlaces(loadPlaces());
    if (Object.keys(mine).length) { sendPlaces(mine).catch(() => {}); return; }
    bringPlaces().then((p) => { const old = keptPlaces(p); if (Object.keys(old).length && !Object.keys(keptPlaces(loadPlaces())).length) setPlaces(savePlaces({ ...loadPlaces(), ...old, main: KINDS.find((k) => old[k]) })); }).catch(() => {});
  };
  const [login, setLogin] = useState(() => (loadMe() ? null : 'welcome')); // welcome | order | edit
  // Orders are only for Amravati. A saved address or a chosen area is enough, the phone's own location is not needed.
  const [where, setWhere] = useState(false); // choosing the place before an order
  const [gate, setGate] = useState(false);
  useEffect(() => {
    checkin();
    markPhone().catch(() => {}).then(placesBack);
    markPhone().then((r) => { if (r === 'ok' && loadMe()?.asked) { const m = { ...loadMe(), asked: false }; saveMe(m); setMe(m); fetchOrders('customer').then((l) => setOrders(l.filter((o) => !o.hidden))).catch(() => {}); } }).catch(() => {});
  }, []);
  const [uid, setUid] = useState(null);
  const [offers, setOffers] = useState([]);
  const [now, setNow] = useState(Date.now);
  const settings = useMemo(() => withSale(saved, offers, now), [saved, offers, now]); // an offer starts and ends by itself
  const { look } = settings;
  const L = withOwn(usual, lang, look.words);
  useEffect(() => {
    holdLook(look);
    const vars = Object.entries(lookVars(look));
    document.documentElement.classList.add(`ui-${look.ui}`);
    vars.forEach(([k, v]) => document.documentElement.style.setProperty(k, v)); // on the page itself: pop-ups are drawn outside this screen
    return () => { document.documentElement.classList.remove(`ui-${look.ui}`); vars.forEach(([k]) => document.documentElement.style.removeProperty(k)); };
  }, [look]);
  const [hasTimes, setHasTimes] = useState(false); // the shop's own timing has arrived
  const [seenShut, setSeenShut] = useState('');
  const [askedShut, setAskedShut] = useState(false); // someone tried to order while the shop is closed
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
    checkin();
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
    fetchSettings('customer').then((s) => { if (s) setSettings(mergeSettings(s)); setHasTimes(true); }).catch(() => {});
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
    const load = () => fetchOrders('customer').then((l) => setOrders(l.filter((o) => !o.hidden))).catch(() => {});
    load();
    const off = subscribeOrders('customer', (row) => {
      const before = known.current.find((o) => o.id === row.id);
      const news = before && before.status !== row.status && newsOf(L, row);
      const paid = before && before.payState !== row.payState && row.status !== 'cancelled' && {
        paid: L(`The shop got ₹${formatINR(row.totalAmount)} for ${row.code}.`, `दुकान को ${row.code} के ₹${formatINR(row.totalAmount)} मिल गए।`, `دکان کو ${row.code} کے ₹${formatINR(row.totalAmount)} مل گئے۔`),
        missing: L(`The shop did not get the payment for ${row.code}. Call them.`, `दुकान को ${row.code} का पेमेंट नहीं मिला। कॉल करें।`, `دکان کو ${row.code} کی پیمنٹ نہیں ملی۔ کال کریں۔`),
      }[row.payState];
      if (paid && !news) { triggerVibration(); sendDeviceNotification('Najam Print', paid, `pay-${row.code}`); say(paid, 8000); }
      if (news) {
        playChime('ready');
        triggerVibration();
        const msg = news;
        if (!canWatch()) sendDeviceNotification('Najam Print', msg, row.code, NEWS_PIC[row.status]);
        say(msg, 8000);
      }
      if (row.hidden) { setOrders((list) => list.filter((o) => o.id !== row.id)); return; }
      setOrders((list) => (list.some((o) => o.id === row.id) ? list.map((o) => (o.id === row.id ? row : o)) : [row, ...list]));
    });
    const wake = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', wake);
    return () => { off(); document.removeEventListener('visibilitychange', wake); };
  }, [signedIn]);

  const sizes = settings.paperSizes.filter((s) => s.active !== false);
  const addOns = settings.addOns.filter((a) => a.active !== false || a.id === 'none');

  const pick = (p = null) => {
    sawService(kindOf(p));
    if (hasTimes && !shopState(settings).open && !settings.hours.orders) { setAskedShut(true); return; }
    preset.current = p; picker.current?.click();
  };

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

  // Files sent from WhatsApp and other apps with "Share" land straight on the print screen.
  const landed = useRef(null);
  landed.current = (list, p = null) => {
    setTab('print');
    setCheckout(false);
    preset.current = p && sizes.some((s) => s.id === p.paperSize) ? p : null;
    addFiles(list);
  };
  const [cartIn, setCartIn] = useState(false); // files left from a moment ago are back
  useEffect(() => { loadCart().then((l) => { if (l.length) setFiles((f) => [...l, ...f]); setCartIn(true); }); }, []);
  useEffect(() => { if (cartIn) saveCart(files); }, [files, cartIn]);
  useEffect(() => {
    if (!cartIn) return undefined;
    const look = () => takeShared().then((l) => { if (l.open) { if (l[0]?.arrayBuffer) setPdf({ name: l[0].name, pdf: l[0] }); } else if (l.length) landed.current(l); });
    look();
    window.addEventListener('najam-shared', look);
    return () => window.removeEventListener('najam-shared', look);
  }, [cartIn]);

  const [slide, setSlide] = useState(''); // the side the scanner comes in from
  const [scanning, setScanning] = useState(() => wasOpen() && 'files');
  const [pdf, setPdf] = useState(null); // a PDF that is open for reading: { id?, name, pdf }
  const [tool, setTool] = useState(null); // one of the free tools
  const openTool = (id) => { if (id === 'pdf') { setSlide(''); setScanning('files'); } else setTool(id); };
  const [gone, setGone] = useState(null); // a file taken out a moment ago
  const goneTimer = useRef(0);
  const [filed, setFiled] = useState(0); // goes up when a file in "My files" changes
  useEffect(() => { const t = setTimeout(() => { import('../components/Scanner'); }, 3500); return () => clearTimeout(t); }, []); // ready before it is asked for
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
  useEffect(() => { if (signedIn && waiting) startAlerts('customer', { say: orderNews(L), on: L('We will tell you when your print is ready', 'प्रिंट तैयार होते ही बताएँगे') }).catch(() => {}); }, [signedIn, waiting, active.length, lang]);
  const st = shopState(settings, now);
  const open = st.open;
  const canOrder = open || settings.hours.orders; // the owner decides if orders come in while closed
  const holds = !open && canOrder;
  // The closed screen comes each time the app is opened while the shop is closed, and when someone tries to order.
  const shutKey = open ? '' : `${st.kind} ${st.opens}`;
  const seen = () => { setSeenShut(shutKey); setAskedShut(false); };

  // Reminders are planned when the app goes away and dropped when it comes back.
  const leaving = useRef(null);
  leaving.current = () => planNudges(L, { now: Date.now(), settings, cart: files.length > 0 && !placed, active: active.length > 0, delivery: settings.delivery.on });
  useEffect(() => {
    const flip = () => (document.visibilityState === 'visible' || farAway() ? holdNudges() : leaving.current());
    flip();
    document.addEventListener('visibilitychange', flip);
    return () => document.removeEventListener('visibilitychange', flip);
  }, []);

  const onPlaced = (order) => {
    ordered();
    setOrders((l) => [order, ...l.filter((o) => o.id !== order.id)]);
    setFiles([]);
    setCheckout(false);
    setPlaced(order);
    setSignedIn(true);
    checkin();
    requestNotificationPermission();
  };

  // White clock and battery icons over the violet top; the login screen is light.
  useEffect(() => {
    const light = (login && !pdf) || gate || (look.ui !== 'bold' && !pdf && !scanning && !tool);
    const dark = !light || theme === 'dark' || (look.ui === 'night' && !gate);
    barStyle(dark);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', !light ? look.colour : dark ? '#100E20' : '#F5F4FA');
  }, [login, pdf, gate, theme, look.colour, look.ui, scanning, tool]);

  // The screens slide past each other, in the order of the buttons at the bottom.
  const was = useRef({ tab, way: '' });
  if (was.current.tab !== tab) { const n = ['print', 'orders', 'shop']; was.current = { tab, way: n.indexOf(tab) > n.indexOf(was.current.tab) ? 'page-next' : 'page-back' }; }
  const whole = useRef(null);
  const page = useRef(null);
  useSwipe(whole, page, (way, ask) => { // finger to the left: the next screen (the other way round in Urdu)
    const step = -way * (lang === 'ur' ? -1 : 1);
    const n = ['print', 'orders', 'scan', 'shop'];
    const to = n[n.indexOf(tab) + step];
    if (to && !ask) { if (to === 'scan') { setSlide(step > 0 ? 'page-next' : 'page-back'); setScanning('camera'); } else setTab(to); }
    return Boolean(to);
  }, !gate && !where);
  const offScan = (way) => { setScanning(false); setTab(-way * (lang === 'ur' ? -1 : 1) > 0 ? 'shop' : 'orders'); };
  const onward = () => { setGate(false); if (me) setCheckout(true); else setLogin('order'); };
  const outside = () => { setCheckout(false); setLogin(null); setGate(true); };
  const toOrder = () => {
    if (!canOrder) { setAskedShut(true); return; }
    const at = places[places.main];
    if (at && chosen(at)) onward(); else setWhere(true);
  };
  const start = tab === 'print' && !placed && files.length === 0;
  const shut = hasTimes && !open && !login && !gate && !tool && !reading && ((askedShut && !canOrder) || (seenShut !== shutKey && start));
  const barProps = { ui: look.ui, L, lang, setLang, me, places, onPlaces: keepPlaces, delivery: settings.delivery, toMe: () => (me ? setTab('shop') : setLogin('welcome')) };
  const nextOrder = active.find((o) => o.status === 'printed') || active[0];


  return (
    <div ref={whole} className="mx-auto flex min-h-[100dvh] max-w-lg flex-col overflow-x-clip bg-page sm:border-x sm:border-line">
      <input ref={picker} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf,image/*,application/msword,application/vnd.ms-excel,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation" className="hidden"
        onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      <Toast toast={toast} />
      {tab !== 'print' && <Back go={() => setTab('print')} />}
      {tab === 'print' && placed && <Back go={() => setPlaced(null)} />}
      {gone && (
        <div role="status" className="rise fixed inset-x-3 top-[76px] z-[38] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-letter py-1 pe-1 ps-4 text-white ring-1 ring-white/20">
          <span className="min-w-0 flex-1 truncate" dir="auto">{L('Removed', 'हटा दी', 'ہٹا دی')}: {gone.f.fileName}</span>
          <button type="button" className="btn min-h-[46px] text-sun" onClick={() => { setFiles((l) => [...l.slice(0, gone.i), gone.f, ...l.slice(gone.i)]); setGone(null); }}>{L('Bring back', 'वापस लाएँ', 'واپس لائیں')}</button>
        </div>
      )}
      {scanning && <Suspense fallback={null}><Scanner L={L} slide={slide} onSwipe={offScan} start={scanning} fresh={filed} onClose={() => setScanning(false)} onRead={(f) => setPdf(f)} onOpen={(f) => setPdf({ name: f.name, pdf: f })} onPrint={(l) => { setScanning(false); landed.current(l); }} /></Suspense>}
      {tool && <Suspense fallback={null}><Tools tool={tool} L={L} lang={lang} me={me} onClose={() => setTool(null)} onRead={setPdf} onPrint={(l, p) => { setTool(null); landed.current(l, p); }} /></Suspense>}
      {pdf && <Suspense fallback={null}><PdfStudio key={pdf.id || pdf.name} L={L} file={pdf} onSaved={() => setFiled((n) => n + 1)} onClose={() => setPdf(null)} onPrint={(l) => { setPdf(null); setScanning(false); setTool(null); landed.current(l); }} /></Suspense>}
      <ClockStrip ui={look.ui} />
      <div aria-hidden="true" className={`safe-t ${barOf(look.ui)}`} />
      {!start && <header className="clock-top sticky z-30"><HomeBar {...barProps} title={tab === 'orders' ? L('My orders', 'मेरे ऑर्डर') : tab === 'shop' ? L('Shop', 'दुकान') : placed ? L('Order placed', 'ऑर्डर हो गया') : files.length > 1 ? L(`${files.length} files`, `${files.length} फ़ाइलें`, `${files.length} فائلیں`) : L('Your files', 'आपकी फ़ाइलें')} /></header>}

      <main key={tab} ref={page} className={`flex-1 pb-52 ${settings.look.motion.on && settings.look.motion.pages ? was.current.way : ''} ${start ? "" : "pt-4"}`}>
        {tab === 'print' && (placed ? (
          <Placed upi={settings.upi} order={orders.find((o) => o.id === placed.id) || placed} L={L} st={st} now={now} holds={holds} onBill={setBill} onNew={() => setPlaced(null)} />
        ) : files.length === 0 ? (
          <Home openTool={openTool} L={L} ready={hasTimes} bar={<HomeBar {...barProps} />} offers={offers} settings={settings} st={st} now={now} order={nextOrder && <Tracking order={nextOrder} wait={nextOrder.status === 'pending' && holds && waitLine(L, st, now)} L={L} onClick={() => setTab('orders')} />} reading={reading} rejected={rejected} pick={pick} scan={() => setScanning('camera')} />
        ) : (
          <div className="space-y-3 px-4 py-1">
            {rejected && <p role="alert" className="panel p-4 text-bad">{rejected}</p>}
            {items.length > 1 && (
              <nav aria-label={L('Your files', 'आपकी फ़ाइलें')} className="noscroll -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
                {items.map((it, i) => (
                  <button key={it.id} type="button" onClick={() => document.getElementById(`file-${it.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                    className="panel flex w-[150px] shrink-0 items-center gap-2 p-2.5 text-start">
                    <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sun font-semibold text-letter">{i + 1}</span>
                    <span className="min-w-0"><span className="block truncate text-[14px] font-medium" dir="auto">{it.fileName}</span><span className="num block text-[14px] text-soft">₹{formatINR(it.calc.lineTotal)}</span></span>
                  </button>
                ))}
              </nav>
            )}
            {items.map((it) => (
              <FileCard key={it.id} item={it} L={L} sizes={sizes} addOns={addOns} settings={settings}
                patch={(c) => patch(it.id, c)} remove={() => { const i = files.findIndex((f) => f.id === it.id); const f = files[i]; setGone({ f, i }); setFiles((l) => l.filter((x) => x.id !== it.id)); clearTimeout(goneTimer.current); goneTimer.current = setTimeout(() => setGone(null), 7000); }} />
            ))}
            <button type="button" onClick={() => pick()} disabled={reading} className="btn w-full border-2 border-dashed border-soft/40 text-ink">
              {reading ? <Loader2 size={20} className="animate-spin" /> : <FileUp size={20} />}{L('Add another file', 'एक और फ़ाइल जोड़ें')}
            </button>
            <button type="button" onClick={() => setScanning('camera')} disabled={reading} className="btn w-full text-ink"><ScanLine size={20} />{L('Scan a paper', 'काग़ज़ स्कैन करें', 'کاغذ اسکین کریں')}</button>
          </div>
        ))}

        {tab === 'orders' && <History onCancelled={(o) => setOrders((l) => l.map((x) => (x.id === o.id ? o : x)))} L={L} uid={uid} upi={settings.upi} waiting={me?.asked && !orders.some((o) => o.userId && o.userId !== uid)} orders={orders} onHidden={(id) => setOrders((l) => l.filter((o) => (id ? o.id !== id : !['delivered', 'cancelled'].includes(o.status))))} onBill={setBill} toPrint={() => setTab('print')} Progress={(p) => <Progress {...p} wait={p.status === 'pending' && holds && waitLine(L, st, now)} />} PriceNews={PriceNews} />}

        {tab === 'shop' && <Shop L={L} me={me} count={orders.length} onLogin={() => setLogin(me ? 'edit' : 'welcome')} settings={settings} st={st} now={now} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} places={places} onPlaces={(p) => { keepPlaces(p); say(L('Saved', 'सेव हो गया')); }} />}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg">
        {tab === 'print' && files.length > 0 && (
          <div className="mx-4 rounded-[28px] bg-mango px-5 py-3.5 text-letter shadow-soft">
            {a4bw > 0 && a4bw < settings.bulkThreshold && settings.bulkRate < (sizes.find((s) => s.id === 'A4')?.bwRate || 0) && settings.bulkThreshold - a4bw <= 25 && (
              <p className="num mb-1.5 text-[15px]">{L(`${settings.bulkThreshold - a4bw} more A4 pages and every page is ₹${formatINR(settings.bulkRate)}.`, `${settings.bulkThreshold - a4bw} पेज और, फिर हर पेज ₹${formatINR(settings.bulkRate)}।`, `${settings.bulkThreshold - a4bw} صفحے اور، پھر ہر صفحہ ₹${formatINR(settings.bulkRate)}۔`)}</p>
            )}
            {!canOrder && <p className="num mb-2 border-b border-letter/15 pb-2 text-[15px] font-semibold">{L('The shop is closed now.', 'अभी दुकान बंद है।', 'ابھی دکان بند ہے۔')} {noOrderLine(L, st, now)}</p>}
            <div className="flex items-center justify-between gap-4">
              <div className="num"><p className="text-3xl font-bold leading-none tracking-tight">₹{formatINR(totals.totalAmount)}</p>
                <p className="mt-1 text-[15px]">{totals.totalSavings > 0 ? L(`Bulk rate saves ₹${formatINR(totals.totalSavings)}`, `₹${formatINR(totals.totalSavings)} की बचत`, `₹${formatINR(totals.totalSavings)} کی بچت`) : L('Pay at the shop', 'दुकान पर दें')}</p></div>
              <button type="button" disabled={reading || files.some(badRange)} onClick={toOrder} className="btn bg-letter px-8 text-lg text-white disabled:opacity-45">{canOrder ? L('Continue', 'आगे बढ़ें') : L('Closed', 'बंद है', 'بند ہے')}</button>
            </div>
          </div>
        )}
        <div className="safe-b pointer-events-none bg-gradient-to-t from-page from-55% to-transparent pt-3">
          <Dock light={['bold', 'night', 'fast'].includes(look.ui)} flat={['market', 'menu'].includes(look.ui)} className="pointer-events-auto" active={tab} onChange={(t) => { if (t === 'scan') { setSlide(''); setScanning('camera'); } else setTab(t); }} tabs={[['print', Printer, words(L, look.tabs.print, 'Print', 'प्रिंट')], ['orders', ReceiptText, words(L, look.tabs.orders, 'Orders', 'ऑर्डर'), active.length], ['scan', ScanLine, words(L, look.tabs.scan, 'Scan', 'स्कैन', 'اسکین')], ['shop', Store, words(L, look.tabs.shop, 'Shop', 'दुकान')]]} />
        </div>
      </div>

      {login && !pdf && (
        <Login L={L} me={me} mode={login} lang={lang} setLang={setLang} onClose={() => setLogin(null)}
          onSaved={(m) => {
            placesBack(); setMe(m); setSignedIn(true); checkin(); requestNotificationPermission();
            fetchOrders('customer').then(setOrders).catch(() => {});
            if (m.asked) say(L('Welcome back. Your old orders return once the shop confirms your number.', 'फिर स्वागत है। दुकान आपका नंबर पक्का कर ले, फिर पुराने ऑर्डर आ जाएँगे।'), 9000);
            if (login === 'order') setCheckout(true); if (login === 'edit') say(L('Saved', 'सेव हो गया')); setLogin(null); }} />
      )}
      {where && <Location L={L} order places={places} onSave={(p) => { keepPlaces(p); const at = p[p.main]; if (at) setTimeout(() => (chosen(at) ? onward() : setGate(true)), 0); }} maxKm={settings.delivery.maxKm} onClose={() => setWhere(false)} />}
      {gate && <CityCheck L={L} lang={lang} setLang={setLang} onIn={onward} onClose={() => setGate(false)} />}
      {checkout && me && <Checkout L={L} onOutside={outside} places={places} onPlaces={keepPlaces} ship={settings.delivery} canUpi={goodUpi(settings.upi)} me={me} onEdit={() => { setCheckout(false); setLogin('order'); }} items={items} totals={totals} st={st} settings={settings} patch={patch} onClose={() => setCheckout(false)} onPlaced={onPlaced} />}
      {bill && <BillModal order={bill} onClose={() => setBill(null)} />}
      {shut && <ClosedScreen L={L} st={st} now={now} canOrder={canOrder} onSend={() => { seen(); pick(); }} onClose={seen} />}
    </div>
  );
}

function Tracking({ order: next, wait, L, onClick }) {
  return (
    <button type="button" onClick={onClick} className="panel flex w-full items-center gap-3.5 p-3.5 text-start">
      <Ring part={{ pending: 0.33, accepted: 0.66 }[next.status] || 1} />
      <span className="min-w-0 flex-1"><span className="num block text-[17px] font-semibold">{next.code}</span>
        <span className={`text-[14px] ${next.status === 'printed' ? 'font-semibold text-ok' : 'text-soft'}`}>{next.status === 'out' ? L('On the way to you', 'आपके पास आ रहा है') : next.status === 'printed' && next.delivery ? L('Printed. Leaving soon', 'प्रिंट हो गया। जल्दी निकलेगा') : next.status === 'printed' ? L('Ready. Come and collect it', 'तैयार है। ले जाइए') : next.status === 'accepted' ? L('Approved. Printing soon', 'मंज़ूर हुआ। जल्दी प्रिंट होगा') : wait || L('Sent to the shop', 'दुकान को भेज दिया')}</span></span>
      <span className="num text-xl font-semibold">₹{formatINR(next.totalAmount)}</span>
    </button>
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
    <article id={`file-${item.id}`} className="panel p-3">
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


function Checkout({ onOutside, L, places, onPlaces, ship, canUpi, me, onEdit, items, totals, st, settings, patch, onClose, onPlaced }) {
  const now = Date.now();
  const holds = !st.open && settings.hours.orders;
  const refused = !st.open && !holds; // the shop closed while this was being filled in
  const slots = (d) => pickupHours(settings, d); // whole hours while the shop is open; past ones are left out
  const days = useMemo(getPickupDateOptions, []);
  const [when, setWhen] = useState('soon');
  const [day, setDay] = useState(0);
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [voice, setVoice] = useState(null);
  const [recording, setRecording] = useState(false);
  const [errs, setErrs] = useState({});
  const [step, setStep] = useState('');
  const [part, setPart] = useState(null); // of the file that is going, 0 to 1
  const [fail, setFail] = useState('');
  const paths = useRef({});
  const locked = items.some((i) => i.problem === 'locked');
  const spotId = KINDS.includes(places.main) && places[places.main] ? places.main : KINDS.find((k) => places[k]);
  const [ask, setAsk] = useState(false); // choosing the address
  const [home, setHome] = useState(false);
  const kept = places[spotId];
  const spot = kept ? { lat: kept.lat, lng: kept.lng } : null;
  const address = kept?.address || '';
  const print = totals.totalAmount;
  const km = spot ? kmFromShop(spot.lat, spot.lng) : null;
  const far = home && km > ship.maxKm;
  const small = ship.minOrder > 0 && print < ship.minOrder;
  const charge = home && spot && !far ? deliveryCharge(ship, km, print) : 0;
  const total = print + (home ? charge + ship.handling : 0);

  const place = async () => {
    const e = {};
    if (locked && !note.trim() && !voice) e.note = L('Write the PDF password here.', 'PDF का पासवर्ड यहाँ लिखें।');
    if (home && !spot) e.spot = L('Add your delivery address first.', 'पहले डिलीवरी का पता डालें।', 'پہلے ڈیلیوری کا پتہ ڈالیں۔');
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
        setPart(0);
        setStep(L(`Sending file ${i + 1} of ${items.length}`, `फ़ाइल ${i + 1}/${items.length} भेजी जा रही है`, `فائل ${i + 1} بھیجی جا رہی ہے (کل ${items.length})`));
        // An uploaded file is remembered, so trying again does not send it twice.
        if (!paths.current[rest.id]) paths.current[rest.id] = await uploadOrderFile(uid, code, rawFile, (part) => setPart(part));
        sent.push({ ...rest, pages: rest.calc.pages, copies: rest.calc.copies, locked: problem === 'locked', storagePath: paths.current[rest.id] });
      }
      if (voice && !paths.current[voice.name + voice.size]) {
        setStep(L('Sending your voice note', 'आपकी आवाज़ भेजी जा रही है'));
        paths.current[voice.name + voice.size] = await uploadOrderFile(uid, code, voice);
      }
      setPart(null);
      setStep(L('Placing order', 'ऑर्डर हो रहा है'));
      const pickup = when === 'later' ? `[Pickup: ${days[day].fullLabel} at ${formatTime12h(time)}] ` : '';
      const order = { customerName: me.name, customerPhone: me.phone, notes: (pickup + note.trim()).trim(), items: sent, voicePath: voice ? paths.current[voice.name + voice.size] : null, ...totals, totalAmount: total };
      if (home) {
        order.delivery = { ...spot, km: +km.toFixed(1), address: address.trim(), charge, handling: ship.handling };
      }
      for (let tries = 0; ; tries += 1) {
        try {
          if (!tries) await checkin(true).catch(() => {}); // the database takes orders only from a phone it knows to be in Amravati
          const done = await createOrder(uid, { ...order, code });
          onPlaced(done);
          return;
        } catch (err) {
          if (err.code !== '23505' || tries > 4) throw err;
          code = generatePickupCode();
        }
      }
    } catch (err) {
      setStep('');
      if (/NOT_IN_AREA/.test(err.message)) { onOutside(); return; }
      if (/SHOP_CLOSED/.test(err.message)) { setFail(L('The shop has just closed, so the order was not placed.', 'दुकान अभी बंद हो गई, इसलिए ऑर्डर नहीं हुआ।', 'دکان ابھی بند ہو گئی، اس لیے آرڈر نہیں ہوا۔')); return; }
      setFail(`${L('Order was not placed. Check your internet and press the button again, or send the file on WhatsApp.', 'ऑर्डर नहीं हुआ। इंटरनेट देखकर बटन फिर दबाइए, या फ़ाइल WhatsApp पर भेजिए।')} (${err.message || err})`);
    }
  };

  return (
    <Modal title={L('Place your order', 'ऑर्डर करें')} onClose={() => !step && onClose()} footer={
      <>
        {fail && <p role="alert" className="mb-3 text-[15px] text-bad">{fail}</p>}
        <button type="button" onClick={place} disabled={Boolean(step) || recording || far || refused} className="btn-main min-h-[58px] w-full text-[17px]">
          {step ? <><Loader2 size={20} className="animate-spin" /><span className="num">{step}{part > 0 ? `, ${Math.round(part * 100)}%` : ''}</span></> : recording ? L('Stop the recording first', 'पहले रिकॉर्डिंग रोकें') : refused ? L('The shop is closed now', 'अभी दुकान बंद है', 'ابھی دکان بند ہے') : holds ? L(`Send when shop opens, ₹${formatINR(total)}`, `दुकान खुलने पर भेजें, ₹${formatINR(total)}`, `دکان کھلنے پر بھیجیں، ₹${formatINR(total)}`) : L(`Place order, ₹${formatINR(total)}`, `ऑर्डर करें, ₹${formatINR(total)}`, `آرڈر کریں، ₹${formatINR(total)}`)}
        </button>
      </>}>
      <div className="space-y-4">
        {!st.open && (
          <div className="flex items-start gap-3 rounded-[22px] bg-night p-4 text-white">
            <Clock3 size={24} className="mt-0.5 shrink-0 text-sun" />
            <p className="num text-[15px]"><b className="block text-[17px] font-semibold">{L('The shop is closed now', 'अभी दुकान बंद है', 'ابھی دکان بند ہے')}</b>{refused ? noOrderLine(L, st, now) : waitLine(L, st, now)}</p>
          </div>
        )}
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
            {kept ? (
              <button type="button" onClick={() => setAsk(true)} className="flex w-full items-center gap-3 rounded-[22px] bg-tint p-3 text-start">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper"><KindIcon kind={spotId} /></span>
                <span className="min-w-0 flex-1"><b className="block font-semibold">{kindName(L, spotId)}</b><span className="block break-words text-[15px]" dir="auto">{kept.address}</span></span>
                <span className="shrink-0 px-1 font-semibold text-violet">{L('Change', 'बदलें')}</span>
              </button>
            ) : (
              <button type="button" onClick={() => setAsk(true)} className="btn min-h-[58px] w-full bg-sun text-letter"><MapPin size={21} />{L('Add delivery address', 'डिलीवरी का पता डालें', 'ڈیلیوری کا پتہ ڈالیں')}</button>
            )}
            {errs.spot && <p role="alert" className="text-[15px] text-bad">{errs.spot}</p>}
            {far && <TooFar L={L} km={km} />}
            {ask && <Location need L={L} places={places} onSave={(p) => { onPlaces(p); setErrs((x) => ({ ...x, spot: '' })); }} maxKm={ship.maxKm} onClose={() => setAsk(false)} />}
          </div>
        )}
        <div>
          <p className="mb-1.5 text-[15px] font-semibold">{home ? L('When should we bring it?', 'कब लाएँ?') : L('When will you come?', 'कब आएँगे?')}</p>
          <div role="radiogroup" aria-label={L('Pickup day', 'पिकअप का दिन')} className="grid grid-cols-4 gap-2">
            {[{ v: -1, top: L('Soon', 'जल्दी'), low: st.open ? L('when ready', 'तैयार होते ही') : st.opens ? L(`from ${clockAt(L, st.opens)}`, `${clockAt(L, st.opens)} से`, `${clockAt(L, st.opens)} سے`) : L('when we open', 'दुकान खुलते ही', 'دکان کھلتے ہی') },
              ...days.map((d, i) => ({ v: i, top: d.shortDate.split(' ')[0], low: L(['Today', 'Tomorrow', d.shortDate.split(' ')[1]][i], ['आज', 'कल', 'परसों'][i], ['آج', 'کل', 'پرسوں'][i], ['आज', 'उद्या', 'परवा'][i]), off: !slots(i).length }))].map((c) => {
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
        <p className="text-[15px] text-soft">{canUpi ? L('Pay by UPI here as soon as the shop approves, or pay cash when you get your print.', 'दुकान के मंज़ूर करते ही यहीं UPI से दें, या प्रिंट मिलने पर कैश दें।') : home ? L('Pay cash or UPI when it reaches you.', 'सामान मिलने पर कैश या UPI से पैसे दें।') : L('Pay cash or UPI at the counter when you collect.', 'लेते समय काउंटर पर कैश या UPI से पैसे दें।')}</p>
      </div>
    </Modal>
  );
}

function Placed({ upi, order, L, st, now, holds, onBill, onNew }) {
  const line = useLine(L, order.status === 'cancelled' ? '' : order.status);
  const ready = order.status === 'printed';
  const home = Boolean(order.delivery);
  return (
    <section className="mx-4 rounded-[34px] bg-board px-5 pb-6 pt-4 text-center text-letter">
      <img src="./art/done.webp" alt="" className="pop mx-auto h-[132px]" />
      <h1 className="mt-1 text-[27px]">{order.status === 'delivered' ? (home ? L('Delivered', 'पहुँच गया') : L('Collected', 'ले लिया')) : order.status === 'out' ? L('On the way to you', 'आपके पास आ रहा है') : ready ? L('Your print is ready', 'आपका प्रिंट तैयार है') : order.status === 'accepted' ? L('Approved. Printing soon', 'मंज़ूर हुआ। जल्दी प्रिंट होगा') : order.status === 'cancelled' ? L('The shop could not take this order', 'दुकान यह ऑर्डर नहीं ले पाई') : holds ? L('Your order is saved', 'ऑर्डर सेव हो गया', 'آرڈر محفوظ ہو گیا') : L('Sent to the shop', 'दुकान को भेज दिया')}</h1>
      {line && !holds && <p dir="auto" className="mt-1 text-balance text-[17px] font-semibold text-brand">{line}</p>}
      <p className="mt-1 text-[15px]">{home ? L('We will bring it home. Tell us this code at the door.', 'हम घर ले आएँगे। दरवाज़े पर यह कोड बताइए।') : L('Show this code at the counter', 'काउंटर पर यह कोड दिखाइए')}</p>
      <div className="ticket mt-5 px-6 pb-5 pt-6" style={{ '--cut': '64%' }}>
        <p className="num text-[37px] font-bold leading-none tracking-tight">{order.code}</p>
        <p className="mt-2 text-[15px]">{order.customerName}</p>
        <div className="num mt-6 flex items-center justify-between border-t-2 border-dashed border-letter/20 pt-4"><span className="text-[15px]">{order.payState === 'paid' ? L('Paid', 'पेमेंट हो गया') : home ? L('Pay on delivery', 'मिलने पर दें') : L('Pay at counter', 'काउंटर पर दें')}</span><b className="text-[22px] font-semibold">₹{formatINR(order.totalAmount)}</b></div>
      </div>
      <PriceNews order={order} L={L} />
      <PayUpi upi={upi} order={order} L={L} />
      {!st.open && !['delivered', 'cancelled'].includes(order.status) && <p className="num mt-4 text-[15px] font-medium">{holds && order.status === 'pending' ? waitLine(L, st, now) : <>{L('The shop is closed now.', 'अभी दुकान बंद है।', 'ابھی دکان بند ہے۔')} {opensLine(L, st, now)}</>}</p>}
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

function Progress({ status, home, wait, order, L }) {
  if (wait) return <p className="num mt-3 flex items-start gap-2 rounded-[18px] bg-tint px-3 py-2.5 text-[15px] font-medium"><Clock3 size={19} className="mt-0.5 shrink-0" />{wait}</p>;
  if (status === 'cancelled' && order?.cancelledBy === 'customer') return <p className="mt-3 font-semibold text-soft">{L('You cancelled this order.', 'आपने यह ऑर्डर रद्द किया।', 'آپ نے یہ آرڈر منسوخ کیا۔')}</p>;
  if (status === 'cancelled' && order?.cancelNote) return <p className="mt-3 rounded-[18px] bg-tint px-3 py-2.5"><b className="block font-semibold text-bad">{L('Cancelled by the shop', 'दुकान ने रद्द किया', 'دکان نے منسوخ کیا')}</b><span dir="auto">{order.cancelNote}</span></p>;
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

function Shop({ L, places, onPlaces, me, count, onLogin, settings, st, now, theme, setTheme, lang, setLang }) {
  const extras = settings.addOns.filter((a) => a.id !== 'none' && a.active !== false);
  const [tips, setTips] = useState(nudgesOn);
  const [placing, setPlacing] = useState(false);
  return (
    <div>
      <div className="relative mx-4 h-[190px] overflow-hidden rounded-[32px] bg-c2 p-5 text-letter">
        <h1 className="relative z-10 max-w-[7em] text-[26px]">{SHOP.name}</h1>
        <p className="mt-2 inline-block rounded-full bg-white/60 px-3 py-1 text-[14px] font-medium">{st.open ? openLine(L, st) : L('Closed now', 'अभी बंद है')}</p>
        <img src="./art/shop.webp" alt="" className="absolute -bottom-3 -end-6 w-[158px] min-[390px]:-end-4 min-[390px]:w-[176px]" />
      </div>
      <div className="space-y-3 px-4 py-1">
        <button type="button" onClick={onLogin} className="panel flex w-full items-center gap-3.5 p-3.5 text-start">
          <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-c1 text-[21px] font-semibold text-letter">{me ? me.name[0].toUpperCase() : <UserRound size={24} />}</span>
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{me ? me.name : L('Log in with your mobile', 'मोबाइल नंबर से लॉगिन करें')}</span>
            <span className="num text-[14px] text-soft">{me ? `${me.phone}, ${count} ${L(count === 1 ? 'order' : 'orders', 'ऑर्डर')}` : L('So you never type it again', 'ताकि बार-बार न लिखना पड़े')}</span></span>
          <span className="pe-1 font-semibold underline underline-offset-4">{me ? L('Edit', 'बदलें') : L('Log in', 'लॉगिन')}</span>
        </button>
        {settings.delivery.on && <PlacesRow L={L} places={places} onOpen={() => setPlacing(true)} />}
        {placing && <Location L={L} places={places} onSave={onPlaces} maxKm={settings.delivery.maxKm} onClose={() => setPlacing(false)} />}
        <ShareApp L={L} />
        <section className="panel p-4">
          <p dir="ltr" className="text-start">{SHOP.addressFull}</p>
          <div className="num mt-1.5 text-soft">{!st.open && <p className="font-semibold text-ink">{opensLine(L, st, now)}</p>}{hoursLines(L, settings.hours, now).map((t) => <p key={t}>{t}</p>)}</div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a className="btn-main" href={SHOP.mapsShareUrl} target="_blank" rel="noopener noreferrer"><MapPin size={18} />{L('Directions', 'रास्ता')}</a>
            <a className="btn-line" href={buildWhatsAppUrl(SHOP.phones[0].raw, '')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />WhatsApp</a>
            {SHOP.phones.map((p) => <a key={p.raw} className="btn-line num px-2" href={`tel:${p.tel}`}><Phone size={16} /><bdi dir="ltr">{p.display.replace('+91 ', '')}</bdi></a>)}
          </div>
        </section>
        <OtherServices L={L} look={settings.look} />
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
          {canNudge() && <Segmented label={L('Tips and reminders', 'टिप्स और रिमाइंडर', 'ٹپس اور ریمائنڈر')} value={tips} onChange={(v) => { setTips(v); setNudgesOn(v); }} options={[{ id: true, label: L('Reminders on', 'रिमाइंडर चालू', 'ریمائنڈر چالو') }, { id: false, label: L('Off', 'बंद', 'بند') }]} />}
          <InstallApp L={L} />
          <Account L={L} me={me} />
        </section>
      </div>
    </div>
  );
}
