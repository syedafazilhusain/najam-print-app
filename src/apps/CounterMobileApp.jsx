import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { History as HistoryIcon, Wrench, ArrowLeft, BadgeCheck, BarChart3, Bell, BellOff, Bike, Check, ChevronRight, Clock3, Download, Layers, LockKeyhole, Megaphone, Printer, Smartphone, Inbox, Eye, Loader2, LogOut, Palette, Phone, QrCode, ReceiptText, RefreshCw, Search, Settings, UsersRound, X } from 'lucide-react';
import BillModal, { describeItem } from '../components/BillModal';
import FilePreviewEditorModal from '../components/FilePreviewEditorModal';
import LockGate, { clearLock, lockHasBio, setLockBio } from '../components/Lock';
import Offers from '../components/Offers';
import ShopPhones from '../components/ShopPhones';
import Reasons from '../components/Reasons';
import Incoming from '../components/Incoming';
import Customers from '../components/Customers';
import AdminGate from '../components/AdminGate';
import Changes from '../components/Changes';
import ShopTools from '../components/ShopTools';
import Reports from '../components/Reports';
import { PriceModal, UpiModal } from '../components/CounterMoney';
import { goodUpi } from '../lib/upi';
import { priceByRates, priceLooksWrong } from '../lib/priceCheck';
import DeliveryBox from '../components/DeliveryBox';
import { VoicePlayer } from '../components/Voice';
import { Back } from '../lib/back';
import ShareApp from '../components/ShareApp';
import ShopSettings from '../components/ShopSettings';
import { useTheme } from '../lib/prefs';
import { bioReady, isApp } from '../lib/native';
import { alertState, canWatch, clearAlert, fixAlerts, startAlerts, stopAlerts, testAlert } from '../lib/alerts';
import { mergeSettings } from '../lib/shop';
import { opensLine, shopState } from '../lib/hours';
import ShopHours, { ShopSwitch } from '../components/ShopHours';
import { changePrice, fetchOffers, fetchOrders, fetchRestoreAsks, fetchSettings, getSignedDownloadUrl, hasSession, isOwner, ownerLogin, ownerLogout, removeOrderFiles, subscribeAsks, subscribeOrders, subscribeSettings, updateOrderStatus, withoutAddress, setPayState } from '../lib/supabase';
import { Dock, Labelled, Segmented, Toast, TopBar, roundBtn } from '../ui';
import { requestNotificationPermission, sendDeviceNotification } from '../utils/notify';
import { formatDateTime, formatINR, getCodeExpiryStatus } from '../utils/pdfUtils';

const AppDesign = lazy(() => import('../components/AppDesign'));
const DAY = 86400000;

/* The shop's app. admin: the same desk for the person who looks after everything, without alerts for orders. */
export default function CounterMobileApp({ admin = false }) {
  const [theme, setTheme] = useTheme();
  const [auth, setAuth] = useState('checking'); // checking | out | in | offline

  const check = async () => {
    setAuth('checking');
    try {
      if (!(await hasSession('owner'))) { setAuth('out'); return; }
      if (await isOwner(admin ? 'admin' : '')) setAuth('in'); else { clearLock(); await stopAlerts('owner'); await ownerLogout(); setAuth('out'); } // removed from the shop's list
    } catch { setAuth('offline'); }
  };
  useEffect(() => { check(); }, []);

  const logout = async () => { clearLock(); await stopAlerts('owner'); await ownerLogout().catch(() => {}); setAuth('out'); };

  if (auth === 'in' && admin) return <AdminGate onLogout={logout}><Desk admin theme={theme} setTheme={setTheme} onLogout={logout} /></AdminGate>;
  if (auth === 'in') return <LockGate onGiveUp={logout}>{(newPin) => <Desk theme={theme} setTheme={setTheme} onLogout={logout} newPin={newPin} />}</LockGate>;
  return (
    <div className="min-h-[100dvh] bg-page">
      <div className="safe-t mx-auto max-w-md p-5">
        {auth === 'checking' && <p className="flex items-center gap-2 text-soft"><Loader2 className="animate-spin" size={20} /> {admin ? 'Opening' : 'Opening the counter'}</p>}
        {auth === 'offline' && <><p className="mb-4">Could not reach the server. Check the internet and try again.</p><button type="button" className="btn-main" onClick={check}>Try again</button></>}
        {auth === 'out' && <Login admin={admin} onIn={check} />}
      </div>
    </div>
  );
}

function Login({ admin, onIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const problem = await ownerLogin(email, password);
    setBusy(false);
    if (problem) setError(problem); else { if (!admin) requestNotificationPermission(); onIn(); }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex h-[232px] items-center justify-center rounded-[34px] bg-board"><img src="./art/lock.webp" alt="" className="pop h-[196px]" /></div>
      <div className="pb-1 pt-2 text-center"><h1 className="text-[28px]">{admin ? 'Najam Admin' : 'Shop counter'}</h1>
        <p className="mt-1 text-soft">{admin ? 'The same email and password as the shop. After this comes your admin PIN.' : 'Log in once. This device stays logged in.'}</p></div>
      <Labelled label="Email"><input className="field" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Labelled>
      <Labelled label="Password" error={error}><input className="field" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Labelled>
      <button type="submit" disabled={busy} className="btn-main min-h-[58px] w-full text-[17px]">{busy && <Loader2 size={20} className="animate-spin" />}Log in</button>
      {!isApp() && <a href={`./app/${admin ? 'NajamAdmin' : 'NajamCounter'}.apk`} download className="btn-line w-full"><Download size={18} />{admin ? 'Android app for the admin' : 'Android app for the shop'}</a>}
      <a href="./?mode=customer#app" className="block py-2 text-center text-soft underline underline-offset-4">Customer? Send a file here</a>
    </form>
  );
}

const COLUMNS = [
  { id: 'pending', name: 'New', bg: 'bg-c1', art: 'printer', empty: 'Abhi shanti hai, chai pi lo! New orders show up here by themselves, with a sound.' },
  { id: 'accepted', name: 'To print', bg: 'bg-c3', art: 'bw', empty: 'Approved orders wait here till you print them.' },
  { id: 'printed', name: 'Ready', bg: 'bg-c2', art: 'color', empty: 'Nothing waiting for pickup or delivery.' },
  { id: 'delivered', name: 'Done today', bg: 'bg-c5', art: 'done', empty: 'No pickups yet today.' },
];

function Desk({ admin, theme, setTheme, onLogout, newPin }) {
  const [orders, setOrders] = useState([]);
  const [settings, setSettings] = useState(() => mergeSettings(null));
  const [timed, setTimed] = useState(false); // the shop's timing has arrived
  const openNow = useRef(true); // while closed, new orders wait without a sound
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const home = admin ? 'changes' : 'orders';
  const TABS = admin ? ADMIN_TABS : SHOP_TABS; const PAGES = ALL_PAGES.filter(([id]) => (admin ? id !== 'earn' : !['shop', 'phones'].includes(id)));
  const [tab, setTab] = useState(home);
  const [col, setCol] = useState('pending');
  const [q, setQ] = useState('');
  const [sound, setSound] = useState(true);
  const [toast, setToast] = useState('');
  const [undo, setUndo] = useState(null);
  const [bill, setBill] = useState(null);
  const [offers, setOffers] = useState([]);
  const [upi, setUpi] = useState(null);
  const [price, setPrice] = useState(null);
  const [preview, setPreview] = useState(null);
  const [design, setDesign] = useState(false);
  const [page, setPage] = useState(''); // of the settings
  const [, tick] = useState(0);
  const seen = useRef(null); // order ids already announced; null until the first load
  const claims = useRef(new Set()); // payments already announced
  const [later, setLater] = useState([]); // orders put off with "Decide later"
  const [asks, setAsks] = useState([]); // customers who want their old orders on a new phone
  const [bio, setBio] = useState(lockHasBio);
  const [alerts, setAlerts] = useState(() => (admin ? null : alertState()));

  const say = (m, ms = 6000) => { setToast(m); setTimeout(() => setToast((t) => (t === m ? '' : t)), ms); };
  const put = (row) => setOrders((l) => (l.some((o) => o.id === row.id) ? l.map((o) => (o.id === row.id ? row : o)) : [row, ...l]));

  const load = async () => {
    setLoading(true);
    fetchRestoreAsks().then(setAsks).catch(() => {});
    fetchOffers('owner', true).then(setOffers).catch(() => {});
    try {
      const list = await fetchOrders('owner');
      const fresh = seen.current ? list.filter((o) => o.status === 'pending' && !seen.current.has(o.id)) : [];
      seen.current ||= new Set();
      list.forEach((o) => { seen.current.add(o.id); if (o.payState === 'claimed') claims.current.add(`${o.id} claimed`); });
      if (fresh.length && openNow.current && !admin) say(`New order ${fresh[0].code} from ${fresh[0].customerName}`);
      setOrders(list);
      // Customers' documents are not kept: cleared a day after pickup or for cancelled orders.
      const old = list.filter((o) => o.items.some((i) => i.storagePath) && (
        (o.status === 'delivered' && Date.now() - new Date(o.deliveredAt) > DAY) ||
        (o.status === 'cancelled' && Date.now() - new Date(o.createdAt) > DAY)));
      for (const o of old.slice(0, 40)) if (await removeOrderFiles(o)) put({ ...o, notes: '', delivery: o.delivery && withoutAddress(o.delivery), items: o.items.map(({ storagePath, ...r }) => ({ ...r, fileDeleted: true })) });
    } catch (e) { say(`Orders did not load: ${e.message}. Press refresh.`); }
    setLoading(false);
  };

  useEffect(() => {
    load();
    fetchSettings('owner').then((s) => s && setSettings(mergeSettings(s))).catch(() => {}).finally(() => setTimed(true));
    const offSettings = subscribeSettings('owner', (s) => setSettings(mergeSettings(s)));
    const off = subscribeOrders('owner', (row, type) => {
      put(row);
      const claim = `${row.id} ${row.payState}`;
      if (row.payState !== 'claimed') claims.current.delete(`${row.id} claimed`);
      else if (!claims.current.has(claim)) {
        claims.current.add(claim);
        if (admin) return;
        say(`${row.customerName} says ₹${formatINR(row.totalAmount)} is paid for ${row.code}. Check your UPI app.`);
        sendDeviceNotification(`₹${formatINR(row.totalAmount)} paid for ${row.code}?`, 'Check your UPI app, then confirm it.', `pay-${row.code}`);
      }
      if (type === 'INSERT' && !seen.current?.has(row.id)) {
        seen.current?.add(row.id);
        if (!openNow.current || admin) return;
        if (!canWatch()) sendDeviceNotification(`New order ${row.code}`, `${row.customerName}, ₹${formatINR(row.totalAmount)}`, row.code);
        say(`New order ${row.code} from ${row.customerName}`);
      }
    }, setLive);
    const wake = () => { if (document.visibilityState === 'visible') { isOwner(admin ? 'admin' : '').then((ok) => { if (!ok) onLogout(); }).catch(() => {}); load(); if (!admin) setAlerts(alertState()); } };
    document.addEventListener('visibilitychange', wake);
    if (!admin) startAlerts('owner').then(() => setAlerts(alertState())).catch((e) => say(`Alerts did not start: ${e.message}`));
    const offAsks = subscribeAsks(() => fetchRestoreAsks().then(setAsks).catch(() => {}));
    const timer = setInterval(() => tick((n) => n + 1), 30000);
    return () => { off(); offAsks(); offSettings(); document.removeEventListener('visibilitychange', wake); clearInterval(timer); };
  }, []);

  // If the live link drops, look for new orders every 30 seconds instead.
  useEffect(() => {
    if (live) return undefined;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [live]);

  const money = async (order, state) => {
    put({ ...order, payState: state });
    try { put(await setPayState(order.id, state)); say(state === 'paid' ? `${order.code} is paid` : `${order.code}: the customer will see that the money did not come`); }
    catch { put(order); say(`${order.code} was not changed. Check the internet and try again.`); }
  };

  const move = async (order, status, why) => {
    put({ ...order, status, cancelNote: status === 'cancelled' ? why || '' : '', deliveredAt: status === 'delivered' ? new Date().toISOString() : null });
    setUndo(null);
    clearAlert(order.id);
    try {
      put(await updateOrderStatus(order.id, status, why));
      setUndo({ order, status });
      setTimeout(() => setUndo((u) => (u?.order.id === order.id ? null : u)), 8000);
    } catch {
      put(order);
      say(`${order.code} was not changed. Check the internet and try again.`);
    }
  };

  const download = async (it) => {
    const url = await getSignedDownloadUrl('owner', it.storagePath, it.fileName);
    if (url) window.location.assign(url); else say('File did not open. Try again.');
  };

  const lists = useMemo(() => {
    const today = new Date().toDateString();
    return {
      pending: orders.filter((o) => o.status === 'pending').reverse(), // oldest first
      accepted: orders.filter((o) => o.status === 'accepted').reverse(),
      printed: orders.filter((o) => o.status === 'printed' || o.status === 'out').reverse(),
      delivered: orders.filter((o) => o.status === 'delivered' && new Date(o.deliveredAt).toDateString() === today),
    };
  }, [orders]);
  useEffect(() => { document.title = `${lists.pending.length ? `(${lists.pending.length}) ` : ''}${admin ? 'Najam Admin' : 'Najam counter'}`; }, [lists.pending.length]);

  const st = shopState(settings);
  openNow.current = st.open;
  const asking = timed && st.open ? lists.pending.filter((o) => !later.includes(o.id)) : [];
  // Orders that waited for the opening: one notification in a browser. The app has its own alerts.
  const wasOpen = useRef(null);
  useEffect(() => {
    if (!timed) return;
    if (!admin && wasOpen.current === false && st.open && lists.pending.length && !canWatch()) sendDeviceNotification(`${lists.pending.length} ${lists.pending.length === 1 ? 'order' : 'orders'} waiting`, 'They came while the shop was closed.', 'opening');
    wasOpen.current = st.open;
  }, [timed, st.open]);
  const query = q.trim().toLowerCase();
  const found = query ? orders.filter((o) => `${o.code} ${o.customerName} ${o.customerPhone}`.toLowerCase().includes(query)).slice(0, 30) : null;
  const card = (o) => <Ticket key={o.id} order={o} warn={Boolean(found)} move={move} settings={settings} offers={offers} onUpi={setUpi} onPrice={setPrice} onMoney={money} onBill={setBill} onPreview={setPreview} onDownload={download} />;
  const icon = 'flex h-11 w-11 items-center justify-center rounded-full bg-tint';

  return (
    <div className="min-h-[100dvh] bg-page pb-32 lg:pb-6">
      <Toast toast={toast} />
      {tab !== home && <Back go={() => { if (tab === 'settings' && page) setPage(''); else setTab(home); }} />}
      <header className="safe-t sticky top-0 z-30 bg-page">
        <TopBar counter over={st.open ? 'Shop is open' : 'Shop is closed'} name={admin ? 'Najam Admin' : 'Najam counter'}>
          <nav className="mr-2 hidden gap-1 rounded-full bg-letter p-1.5 lg:flex">{TABS.map(([id, name, Icon]) => <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className={`flex min-h-[44px] items-center gap-2 rounded-full px-5 text-[15px] font-medium ${tab === id ? 'bg-white text-letter' : 'text-white/80'}`}><Icon size={18} />{name}{id === 'customers' && asks.length > 0 && <span className="num rounded-full bg-c1 px-2 text-[13px] font-semibold text-letter">{asks.length}</span>}</button>)}</nav>
          {!admin && <button type="button" className={roundBtn} onClick={() => setSound(!sound)} aria-label={sound ? 'Turn order sound off' : 'Turn order sound on'}>{sound ? <Bell size={20} /> : <BellOff size={20} />}</button>}
          <button type="button" className={roundBtn} onClick={load} aria-label="Refresh orders"><RefreshCw size={20} className={loading ? 'animate-spin' : ''} /></button>
        </TopBar>
        <div className="flex flex-wrap items-center gap-3 px-3 pb-2.5 lg:px-5">
          <label className="relative min-w-[200px] flex-1 lg:max-w-md">
            <Search size={20} className="pointer-events-none absolute left-3.5 top-3.5 text-soft" />
            <input className="field num pl-11 pr-11 font-semibold" value={q} onChange={(e) => { setQ(e.target.value); setTab('orders'); }} placeholder="Pickup code, name or phone" aria-label="Find an order" />
            {q && <button type="button" onClick={() => setQ('')} aria-label="Clear" className="absolute right-0.5 top-0.5 flex h-11 w-11 items-center justify-center"><X size={18} /></button>}
          </label>
          {!live && !loading && <p className="w-full text-[15px] font-semibold text-bad">Live link is off. Checking for new orders every 30 seconds.</p>}
        </div>
      </header>

      {alerts && (!alerts.on || !alerts.notify || !alerts.battery) && (
        <div className="mx-4 mb-2 flex items-center gap-3 rounded-[22px] bg-bad p-3 pl-4 text-paper lg:mx-5">
          <p className="flex-1 text-[15px] font-semibold leading-snug">{!alerts.notify ? 'Notifications are off. New orders will not ring.' : !alerts.battery ? 'Phone may stop order alerts to save battery.' : 'Order alerts are not running.'}</p>
          <button type="button" className="btn min-h-[44px] bg-paper px-4 text-ink" onClick={() => { if (alerts.notify && alerts.battery) startAlerts('owner').then(() => setAlerts(alertState())).catch((e) => say(`Alerts did not start: ${e.message}`)); else fixAlerts(); }}>Turn on</button>
        </div>
      )}
      <main className="px-4 py-2 lg:p-5">
        {tab === 'orders' && !found && <div className="mb-3 lg:max-w-md"><ShopSwitch settings={settings} onSaved={(s) => setSettings(mergeSettings(s))} />
          {!admin && !st.open && lists.pending.length > 0 && <p className="num mt-2 px-1 text-[15px] text-soft">{lists.pending.length} new {lists.pending.length === 1 ? 'order is' : 'orders are'} waiting. {st.opens ? `This phone rings for them when the shop opens. ${opensLine((t) => t, st)}.` : 'This phone rings for them when you open.'}</p>}</div>}
        {tab === 'orders' && (found ? (
          <section>
            <h1 className="mb-3 text-2xl">{found.length ? `${found.length} found` : `No order matches "${q}"`}</h1>
            <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">{found.map(card)}</div>
          </section>
        ) : (
          <>
            <div role="tablist" className="mb-4 grid grid-cols-4 gap-2 lg:hidden">
              {COLUMNS.map((c) => (
                <button key={c.id} type="button" role="tab" aria-selected={col === c.id} onClick={() => setCol(c.id)} className={`num h-[92px] rounded-[22px] p-3 text-left text-letter transition ${c.bg} ${col === c.id ? 'ring-[3px] ring-ink ring-offset-2 ring-offset-page' : 'opacity-75'}`}>
                  <span className="block whitespace-nowrap text-[13px] font-medium">{c.name === 'Done today' ? 'Done' : c.name}</span><span className="text-[30px] font-semibold leading-tight">{lists[c.id].length}</span>
                </button>
              ))}
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-4">
              {COLUMNS.map((c) => (
                <section key={c.id} className={`${col === c.id ? '' : 'hidden'} lg:block`}>
                  <h2 className={`num relative mb-3 hidden h-[104px] flex-col justify-between overflow-hidden rounded-[28px] p-4 text-letter lg:flex ${c.bg}`}><span className="text-[16px] font-medium">{c.name}</span><span className="text-[34px] leading-none">{lists[c.id].length}</span><img src={`./art/${c.art}.webp`} alt="" className="absolute -bottom-3 -right-1 h-[108px]" /></h2>
                  <div className="space-y-3">{lists[c.id].length ? lists[c.id].map(card) : <p className="px-1 py-6 text-soft">{loading ? 'Loading orders' : c.empty}</p>}</div>
                </section>
              ))}
            </div>
          </>
        ))}
        {tab === 'customers' && <Customers admin={admin} orders={orders} onBill={setBill} asks={asks} onAnswered={(id) => setAsks((l) => l.filter((a) => a.userId !== id))} />}
        {tab === 'changes' && <Changes say={say} onUndone={() => { load(); fetchSettings('owner').then((s) => s && setSettings(mergeSettings(s))).catch(() => {}); }} />}
        {tab === 'tools' && <ShopTools settings={settings} say={say} />}
        {tab === 'reports' && <Reports orders={orders} />}
        {tab === 'settings' && (
          <>
            {page ? (
              <button type="button" onClick={() => setPage('')} className="mx-auto mb-3 flex min-h-[48px] w-full max-w-3xl items-center gap-2 text-left text-[21px] font-semibold"><ArrowLeft size={24} />{PAGES.find((x) => x[0] === page)[1]}</button>
            ) : (
              <div className="mx-auto max-w-3xl space-y-4">
                <ShopSwitch settings={settings} onSaved={(s) => setSettings(mergeSettings(s))} />
                {admin && <button type="button" onClick={() => setDesign(true)} className="flex w-full items-center gap-4 rounded-[26px] bg-c6 p-4 text-left text-letter">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white"><Palette size={25} /></span>
                  <span className="min-w-0 flex-1"><b className="block text-[19px] font-semibold">App design</b><span className="block text-[15px]">Choose from 8 looks. Videos, forms, words and colours too</span></span><ChevronRight size={22} className="shrink-0" />
                </button>}
                <ul className="panel divide-y divide-line overflow-hidden">{PAGES.map(([id, name, about, Icon, bg]) => (
                  <li key={id}><button type="button" onClick={() => { setPage(id); window.scrollTo(0, 0); }} className="flex min-h-[72px] w-full items-center gap-3.5 px-4 py-2.5 text-left">
                    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-letter ${bg}`}><Icon size={21} /></span>
                    <span className="min-w-0 flex-1 leading-tight"><b className="block font-semibold">{name}</b><span className="mt-0.5 block text-[14px] text-soft">{about(settings, st)}</span></span><ChevronRight size={20} className="shrink-0 text-soft" /></button></li>))}</ul>
                <ShareApp apps={admin ? ['customer', 'counter', 'admin'] : ['customer', 'counter']} />
                {!admin && canWatch() && <button type="button" className="btn-line w-full" onClick={testAlert}><Bell size={18} />Ring a test alert</button>}
              </div>
            )}
            <div className="mx-auto max-w-3xl space-y-4">
              {page === 'time' && <><ShopSwitch settings={settings} onSaved={(s) => setSettings(mergeSettings(s))} /><ShopHours settings={settings} onSaved={(s) => setSettings(mergeSettings(s))} /></>}
              {page === 'offers' && <Offers onChange={setOffers} />}
              {page === 'phones' && <ShopPhones />}
              {page === 'earn' && <Reports orders={orders} />}
              {page === 'tools' && <ShopTools settings={settings} say={say} />}
              {page === 'lock' && !admin && <section className="panel space-y-3 p-4"><h2 className="text-xl">App lock</h2>
                <button type="button" className="btn-line w-full" onClick={newPin}>Change the 4-digit PIN</button>
                {bioReady() && <Segmented label="Fingerprint" value={bio} onChange={(v) => { setBio(v); setLockBio(v); }} options={[{ id: true, label: 'Fingerprint on' }, { id: false, label: 'PIN only' }]} />}
              </section>}
            </div>
            <ShopSettings admin={admin} part={page} settings={settings} onSaved={(s) => setSettings(mergeSettings(s))} theme={theme} setTheme={setTheme} />
            {(!page || page === 'lock') && <button type="button" className="btn-line mx-auto mt-4 flex w-full max-w-3xl" onClick={onLogout}><LogOut size={18} />Log out of this device</button>}
          </>
        )}
      </main>

      {undo && tab === 'orders' && (
        <div className="rise fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-md items-center justify-between rounded-full bg-letter py-1 pl-5 pr-1 text-white ring-1 ring-white/20 lg:bottom-6">
          <span><b className="num">{undo.order.code}</b> {{ accepted: 'is approved', printed: 'is ready', out: 'is out for delivery', delivered: 'is paid and done', cancelled: 'is rejected', pending: 'is back in New' }[undo.status]}</span>
          <button type="button" className="btn text-mango" onClick={() => { move({ ...undo.order, status: undo.status }, undo.order.status); }}>Undo</button>
        </div>
      )}
      <div className="safe-b pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg bg-gradient-to-t from-page from-55% to-transparent pt-3 lg:hidden">
        <Dock className="pointer-events-auto" active={tab} onChange={(id) => { setTab(id); setPage(''); setQ(''); }} tabs={TABS.map(([id, name, Icon]) => [id, Icon, name, id === 'orders' && !admin ? lists.pending.length : id === 'customers' ? asks.length : 0])} />
      </div>
      {!admin && asking.length > 0 && <Incoming order={asking[0]} count={asking.length} should={priceLooksWrong(asking[0], settings, offers) ? priceByRates(asking[0], settings, offers) : null} sound={sound} {...split(asking[0].notes)} decide={move} later={() => setLater((l) => [...l, ...asking.map((o) => o.id)])} />}
      {bill && <BillModal order={bill} toCustomer onClose={() => setBill(null)} />}
      {upi && <UpiModal order={upi} upi={settings.upi} onClose={() => setUpi(null)} onPaid={() => { move(upi, 'delivered'); setUpi(null); }} />}
      {price && <PriceModal order={price} suggested={priceLooksWrong(price, settings, offers) ? priceByRates(price, settings, offers) : null} onClose={() => setPrice(null)} onSave={async (n, note) => { put(await changePrice(price, n, note)); setPrice(null); }} />}
      {design && <Suspense fallback={null}><AppDesign settings={settings} offers={offers} onSaved={(s) => setSettings(mergeSettings(s))} onClose={() => setDesign(false)} /></Suspense>}
      {preview && <FilePreviewEditorModal file={preview} ownerMode onClose={() => setPreview(null)} />}
    </div>
  );
}
const on = (l) => l.filter((x) => x.active !== false).length;
/* Settings, each on a page of its own: id, name, what stands there now, picture, colour. */
const ALL_PAGES = [
  ['time', 'Shop timing', (s, st) => (st.open ? 'Open now' : 'Closed now'), Clock3, 'bg-c4'],
  ['rates', 'Print rates', (s) => `${on(s.paperSizes)} papers, bulk rate from ${s.bulkThreshold} pages`, Printer, 'bg-c1'],
  ['extras', 'Lamination and extras', (s) => `${Math.max(0, on(s.addOns.filter((a) => a.id !== 'none')))} showing`, Layers, 'bg-c3'],
  ['delivery', 'Home delivery', (s) => (s.delivery.on ? `On, up to ${s.delivery.maxKm} km` : 'Off'), Bike, 'bg-c5'],
  ['shop', 'UPI payment', (s) => s.upi || 'No UPI ID yet', QrCode, 'bg-c2'],
  ['offers', 'Offers', () => 'Send an offer to every customer', Megaphone, 'bg-c4'],
  ['phones', 'Phones with the shop app', () => 'See them, remove one you do not know', Smartphone, 'bg-c6'],
  ['earn', 'Earnings', () => 'Today, this month and every day', BarChart3, 'bg-c1'],
  ['lock', 'PIN and theme', () => 'Safety and light or dark', LockKeyhole, 'bg-c5'],
];
const SHOP_TABS = [['orders', 'Orders', Inbox], ['tools', 'Tools', Wrench], ['customers', 'Customers', UsersRound], ['settings', 'Settings', Settings]];
const ADMIN_TABS = [['changes', 'Changes', HistoryIcon], ['orders', 'Orders', Inbox], ['customers', 'Customers', UsersRound], ['reports', 'Reports', BarChart3], ['settings', 'Settings', Settings]];

// The pickup time travels inside the note as [Pickup: ...].
const split = (notes) => ({ pickup: notes.match(/\[Pickup: ([^\]]+)\]/)?.[1], note: notes.replace(/\[Pickup:[^\]]+\]/, '').replace(/^\s*·\s*/, '').trim() });

function ago(iso) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  return m < 1440 ? `${Math.floor(m / 60)} hr ago` : formatDateTime(iso);
}

function Ticket({ order: o, settings, offers, onUpi, onPrice, onMoney, warn, move, onBill, onPreview, onDownload }) {
  const [sure, setSure] = useState(false);
  const [why, setWhy] = useState('');
  const { pickup, note } = split(o.notes);
  const used = getCodeExpiryStatus(o).used;
  return (
    <article className="panel overflow-hidden">
      <div className="flex items-start justify-between gap-3 px-4 pt-3.5">
        <div className="min-w-0">
          <p className="num text-[21px] font-semibold tracking-tight leading-none">{o.code}</p>
          <p className="mt-1.5 truncate font-semibold">{o.customerName}</p>
          <p className="num text-[15px] text-soft">{ago(o.createdAt)}</p>
        </div>
        <p className="num text-[27px] font-semibold tracking-tight leading-none">₹{formatINR(o.totalAmount)}</p>
      </div>
      {used && !warn && <p className="num mt-2 px-4 font-semibold text-ok">{o.delivery ? 'Paid and delivered' : 'Paid and collected'}, {formatDateTime(o.deliveredAt)}</p>}
      {used && warn && <p className="mx-3 mt-3 rounded-2xl bg-bad px-3 py-2 font-semibold text-paper">Already {o.delivery ? 'delivered' : 'collected'} {formatDateTime(o.deliveredAt)}. Do not give again.</p>}
      {o.status === 'cancelled' && <p className="mt-3 px-4 font-semibold text-bad">{o.cancelledBy === 'customer' ? 'Cancelled by the customer' : 'Cancelled'}{o.cancelNote && <span className="block font-normal text-ink" dir="auto">{o.cancelNote}</span>}</p>}
      {o.payState === 'claimed' && !used && (
        <div className="mx-3 mt-3 rounded-[22px] bg-c4 p-3 text-letter">
          <p className="num font-semibold">{o.status === 'cancelled' ? 'This order is cancelled, but the customer' : 'Customer'} says ₹{formatINR(o.totalAmount)} is paid by UPI.</p>
          <p className="num mt-0.5 text-[15px]">{o.payRef ? <>UPI number <b>{o.payRef}</b>. </> : ''}Look in your own UPI app or bank, not at a screenshot.</p>
          <div className="mt-2.5 flex gap-2"><button type="button" className="btn min-w-0 flex-1 bg-letter px-2 text-[15px] text-white" onClick={() => onMoney(o, 'paid')}><Check size={18} />Money received</button><button type="button" className="btn min-w-0 flex-1 border border-letter/30 px-2 text-[15px]" onClick={() => onMoney(o, 'missing')}>Not received</button></div>
        </div>
      )}
      {o.payState === 'paid' && !used && <p className="num mx-3 mt-3 flex items-center gap-2 rounded-2xl bg-c5 px-3 py-2 font-semibold text-letter"><BadgeCheck size={20} className="shrink-0" />{o.status === 'cancelled' ? `₹${formatINR(o.totalAmount)} came by UPI. Send it back to the customer.` : `Paid by UPI. Do not take ₹${formatINR(o.totalAmount)} again.`}</p>}
      {pickup && !used && <p className="num mx-3 mt-3 rounded-2xl bg-tint px-3 py-2 font-semibold">{o.delivery ? 'Deliver' : 'Coming'} {pickup}</p>}
      {o.delivery && !used && o.status !== 'cancelled' && <div className="mx-3 mt-2"><DeliveryBox d={o.delivery} /></div>}
      {note && <p className="mx-3 mt-2 break-words rounded-2xl bg-c4/50 px-3 py-2" dir="auto">{note}</p>}
      {o.voicePath && <div className="mx-3 mt-2"><VoicePlayer path={o.voicePath} label="Voice note from the customer" getUrl={() => getSignedDownloadUrl('owner', o.voicePath)} /></div>}
      {priceLooksWrong(o, settings, offers) && <p className="num mx-3 mt-2 rounded-2xl bg-c1 px-3 py-2 font-semibold text-letter">By your rates this should be ₹{formatINR(priceByRates(o, settings, offers))}.</p>}
      {o.priceWas != null && <p className="num mx-3 mt-2 px-1 text-[15px] text-soft">Price changed from ₹{formatINR(o.priceWas)}{o.priceNote && `: ${o.priceNote}`}</p>}
      {['pending', 'accepted', 'printed', 'out'].includes(o.status) && !['claimed', 'paid'].includes(o.payState) && <button type="button" className="mx-3 mt-1 min-h-[44px] px-1 text-[15px] font-semibold underline underline-offset-4" onClick={() => onPrice(o)}>Change price</button>}
      <ul className="mt-1 border-t border-line">
        {o.items.map((it) => (
          <li key={it.id} className="flex items-center gap-1 border-b border-line py-2 pl-4 pr-2">
            <div className="min-w-0 flex-1"><p className="truncate text-[15px] text-soft">{it.fileName}{it.locked ? ' (has password)' : ''}</p><p className="font-semibold">{describeItem(it)}</p></div>
            {it.storagePath ? (
              <>
                <button type="button" onClick={() => onPreview(it)} className="btn min-h-[44px] bg-tint px-3"><Eye size={18} />Open</button>
                <button type="button" onClick={() => onDownload(it)} aria-label={`Download ${it.fileName}`} className="flex h-11 w-11 items-center justify-center"><Download size={19} /></button>
              </>
            ) : <span className="pr-2 text-[15px] text-soft">{it.fileDeleted ? 'File cleared' : 'No file'}</span>}
          </li>
        ))}
      </ul>
      {sure ? (
        <div className="p-3"><p className="mb-2 font-semibold">Cancel {o.code}? The customer sees it with your reason.{o.payState === 'paid' && ` Send back ₹${formatINR(o.totalAmount)} by UPI.`}</p>
          <Reasons value={why} onChange={setWhy} />
          <div className="mt-3 flex gap-2"><button type="button" className="btn flex-1 bg-bad text-paper" onClick={() => { setSure(false); move(o, 'cancelled', why); }}>Cancel order</button><button type="button" className="btn-line flex-1" onClick={() => setSure(false)}>Keep it</button></div></div>
      ) : (
        <div className="flex gap-1.5 p-3">
          {o.status === 'pending' && <button type="button" className="btn-main min-w-0 flex-1 px-2 text-[16px]" onClick={() => move(o, 'accepted')}><Check size={19} />Approve</button>}
          {o.status === 'accepted' && <button type="button" className="btn-main min-w-0 flex-1 px-2 text-[16px]" onClick={() => move(o, 'printed')}>Printed</button>}
          {o.status === 'cancelled' && o.cancelledBy !== 'customer' && Date.now() - new Date(o.createdAt) < DAY && <button type="button" className="btn-line flex-1" onClick={() => move(o, 'accepted')}>Bring back</button>}
          {o.status === 'printed' && o.delivery && <button type="button" className="btn-main min-w-0 flex-1 px-2 text-[16px]" onClick={() => move(o, 'out')}><Bike size={19} />Send out</button>}
          {(o.status === 'out' || (o.status === 'printed' && !o.delivery)) && <button type="button" className="btn num flex-1 bg-c5 text-[17px] text-letter" onClick={() => move(o, 'delivered')}>{o.payState === 'paid' ? (o.delivery ? 'Delivered' : 'Given') : <>Take ₹{formatINR(o.totalAmount)}</>}</button>}
          {goodUpi(settings.upi) && o.payState !== 'paid' && ['printed', 'out'].includes(o.status) && <button type="button" className="btn-line px-3.5" onClick={() => onUpi(o)} aria-label={`UPI QR for ${o.code}`}><QrCode size={18} /></button>}
          {o.customerPhone && <a className="btn-line px-3.5" href={`tel:${o.customerPhone}`} aria-label={`Call ${o.customerName}`}><Phone size={18} /></a>}
          <button type="button" className={`btn-line px-3.5 ${used || o.status === 'cancelled' ? 'flex-1' : ''}`} onClick={() => onBill(o)} aria-label="Bill"><ReceiptText size={18} />{(used || o.status === 'cancelled') && 'Bill'}</button>
          {['pending', 'accepted', 'printed', 'out'].includes(o.status) && <button type="button" className="btn-line px-3.5" onClick={() => setSure(true)} aria-label={`Cancel ${o.code}`}><X size={18} /></button>}
        </div>
      )}
    </article>
  );
}
