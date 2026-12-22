import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bell,
  BellOff,
  CheckCircle2,
  ClipboardPaste,
  Cloud,
  CloudOff,
  Delete,
  Download,
  Eye,
  Inbox,
  Loader2,
  Lock,
  Moon,
  PackageCheck,
  Phone,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Trash2,
} from 'lucide-react';
import BillModal from '../components/BillModal';
import SalesReportPanel from '../components/SalesReportPanel';
import FilePreviewEditorModal from '../components/FilePreviewEditorModal';
import ShopManagerPanel from '../components/ShopManagerPanel';
import {
  playChime,
  requestNotificationPermission,
  sendDeviceNotification,
  triggerVibration,
} from '../utils/notify';
import {
  DEFAULT_SHOP_SETTINGS,
  SHOP_COUNTER_PIN,
  formatINR,
  getCodeExpiryStatus,
  loadSavedOrders,
  parseWhatsAppOrderText,
  saveOrders,
} from '../utils/pdfUtils';
import {
  deleteCloudOrder,
  fetchCloudOrders,
  fetchShopSettings,
  getSignedDownloadUrl,
  isSupabaseConfigured,
  mapRowToOrder,
  subscribeToCloudOrders,
  subscribeToShopSettings,
  updateCloudOrderStatus,
} from '../lib/supabase';

// Pleasant short chime via Web Audio API when a new order arrives live
function playNewOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 0.32);
    });
  } catch {
    // ignore audio autoplay restrictions
  }
}

export default function CounterMobileApp() {
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [tab, setTab] = useState('new'); // 'new' | 'ready' | 'done' | 'stats'
  const [soundOn, setSoundOn] = useState(true);
  const soundRef = useRef(true);
  soundRef.current = soundOn;

  const [orders, setOrders] = useState(loadSavedOrders);
  const [cloudLive, setCloudLive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState('');
  const [downloadingPath, setDownloadingPath] = useState(null);
  const [billOrder, setBillOrder] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const [toast, setToast] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SHOP_SETTINGS);
  const [theme, setTheme] = useState(() => localStorage.getItem('najam_app_theme') || 'light');

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    try {
      localStorage.setItem('najam_app_theme', next);
    } catch {
      // ignore
    }
  };

  // Search & WhatsApp paste inside Stats tab
  const [searchCode, setSearchCode] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [pasteMsg, setPasteMsg] = useState('');

  useEffect(() => {
    saveOrders(orders);
  }, [orders]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;

    setLoading(true);
    fetchCloudOrders().then(({ data, error }) => {
      if (!active) return;
      setLoading(false);
      if (!error && Array.isArray(data)) {
        setCloudLive(true);
        setOrders(data);
      }
    });

    const unsub = subscribeToCloudOrders((payload) => {
      setCloudLive(true);
      if (payload.eventType === 'INSERT' && payload.new) {
        const incoming = mapRowToOrder(payload.new);
        setOrders((prev) => {
          if (prev.some((o) => o.code === incoming.code)) return prev;
          if (soundRef.current) {
            playChime('new');
            triggerVibration();
          }
          sendDeviceNotification(
            `New Print Order! ${incoming.code}`,
            `${incoming.customerName} · Rs. ${formatINR(incoming.totalAmount)} (COD)`,
            `new-${incoming.code}`
          );
          setToast(`🆕 New Order ${incoming.code} — ${incoming.customerName} (₹${formatINR(incoming.totalAmount)})`);
          setTimeout(() => setToast(null), 6500);
          return [incoming, ...prev];
        });
      } else if (payload.eventType === 'UPDATE' && payload.new) {
        const updated = mapRowToOrder(payload.new);
        setOrders((prev) => prev.map((o) => (o.code === updated.code ? updated : o)));
      } else if (payload.eventType === 'DELETE' && payload.old) {
        setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
      }
    });

    fetchShopSettings().then(({ data }) => {
      if (active && data) setSettings((prev) => ({ ...prev, ...data }));
    });
    const unsubSettings = subscribeToShopSettings((updated) => {
      if (updated) setSettings((prev) => ({ ...prev, ...updated }));
    });

    return () => {
      active = false;
      unsub();
      unsubSettings();
    };
  }, []);

  const activeOwnerPin = settings.ownerPin || SHOP_COUNTER_PIN;

  const handleDigit = (d) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setPinError(false);
    if (next.length === 4) {
      if (next === activeOwnerPin || (activeOwnerPin === '1234' && next === '1234')) {
        requestNotificationPermission();
        setTimeout(() => {
          setUnlocked(true);
          setPin('');
        }, 120);
      } else {
        setPinError(true);
        setTimeout(() => setPin(''), 450);
      }
    }
  };

  const handleRefresh = async () => {
    if (!isSupabaseConfigured || refreshing) return;
    setRefreshing(true);
    setRefreshMsg('');
    const { data, error } = await fetchCloudOrders();
    setRefreshing(false);
    if (!error && Array.isArray(data)) {
      setCloudLive(true);
      setOrders(data);
      setRefreshMsg('Updated!');
      setTimeout(() => setRefreshMsg(''), 1800);
    }
  };

  const handleStatusChange = async (code, status) => {
    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) => (o.code === code ? { ...o, status, updatedAt: nowIso } : o))
    );
    if (isSupabaseConfigured) await updateCloudOrderStatus(code, status);
  };

  const handleDelete = async (code) => {
    const target = orders.find((o) => o.code === code);
    setOrders((prev) => prev.filter((o) => o.code !== code));
    if (isSupabaseConfigured) await deleteCloudOrder(code, target?.items || []);
  };

  const handleDownload = async (storagePath, fileName) => {
    setDownloadingPath(storagePath);
    try {
      const url = await getSignedDownloadUrl(storagePath, fileName);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloadingPath(null);
    }
  };

  const handleImportPaste = () => {
    const parsed = parseWhatsAppOrderText(pasteText);
    if (!parsed) {
      setPasteMsg('No PICKUP CODE found in text.');
      return;
    }
    setSearchCode(parsed.code);
    setOrders((prev) => {
      if (prev.some((o) => o.code === parsed.code)) return prev;
      return [
        {
          code: parsed.code,
          customerName: parsed.customerName,
          customerPhone: parsed.customerPhone,
          paymentMode: 'COD',
          status: 'pending',
          totalAmount: parsed.totalAmount,
          items: [],
          importedRaw: parsed.rawText,
          dateLabel: 'Imported from WhatsApp',
        },
        ...prev,
      ];
    });
    setPasteMsg(`Matched / imported ${parsed.code}!`);
    setPasteText('');
  };

  const pendingOrders = useMemo(() => orders.filter((o) => o.status === 'pending'), [orders]);
  const readyOrders = useMemo(() => orders.filter((o) => o.status === 'printed'), [orders]);
  const doneOrders = useMemo(() => orders.filter((o) => o.status === 'delivered'), [orders]);
  const collectedTotal = useMemo(
    () => doneOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0),
    [doneOrders]
  );

  const exactMatch = useMemo(() => {
    const q = searchCode.trim().toUpperCase();
    if (q.length < 4) return null;
    return orders.find((o) => o.code.toUpperCase() === q) || null;
  }, [orders, searchCode]);

  // ─── NATIVE MOBILE PIN LOCK SCREEN ───
  if (!unlocked) {
    return (
      <div className={`${theme === 'light' ? 'genz-app' : 'bg-[#040D13]'} min-h-[100svh] text-ivory-50 flex flex-col items-center justify-center px-6 safe-pt safe-pb mx-auto max-w-md sm:border-x sm:border-slate-200/80`}>
        <div className="logo-dark-pill h-14 w-36 overflow-hidden rounded-2xl border border-tealbrand-400/30 bg-[#061D23] mb-6 shadow-teal">
          <img
            src="./images/shop-logo.png"
            alt="Najam Counter"
            className="h-full w-full object-cover object-center scale-[1.28]"
          />
        </div>

        <span className="rounded-full border border-brandgreen-400/35 bg-brandgreen-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-brandgreen-300 mb-3">
          Shop Partner App
        </span>
        <h1 className="font-display text-2xl font-extrabold text-ivory-50">Enter Owner PIN</h1>
        <p className="text-xs text-ivory-200/55 mt-1">Default PIN: 1234</p>

        {/* PIN Dots */}
        <div className="flex items-center gap-4 my-7">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-4 w-4 rounded-full border-2 transition-all ${
                pinError
                  ? 'border-rose-400 bg-rose-400 animate-bounce'
                  : i < pin.length
                  ? 'border-gold-400 bg-gold-400 scale-110'
                  : 'border-white/25'
              }`}
            />
          ))}
        </div>

        {/* Tactile Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3 w-full max-w-[260px]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-16 rounded-2xl border border-white/10 bg-[#082027] font-mono text-2xl font-bold text-ivory-50 active:scale-95 active:bg-gold-400 active:text-navy-950 transition"
            >
              {d}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-16 rounded-2xl border border-white/10 bg-[#082027] font-mono text-2xl font-bold text-ivory-50 active:scale-95 active:bg-gold-400 active:text-navy-950 transition"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setPin((p) => p.slice(0, -1))}
            aria-label="Backspace"
            className="h-16 rounded-2xl border border-white/10 bg-[#071A20] text-ivory-200/75 flex items-center justify-center active:scale-95 transition"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        {pinError && (
          <p className="mt-5 text-xs font-semibold text-rose-300">Wrong PIN — try 1234</p>
        )}
      </div>
    );
  }

  const renderOrderCard = (ord) => (
    <div
      key={ord.code}
      className={`rounded-3xl border p-4 space-y-3.5 ${
        ord.status === 'pending'
          ? 'border-gold-400/40 bg-gradient-to-b from-[#0E3138] to-[#071C22]'
          : ord.status === 'printed'
          ? 'border-brandgreen-400/45 bg-gradient-to-b from-brandgreen-500/15 to-[#071C22]'
          : 'border-white/[0.08] bg-[#071A20]'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            {ord.status === 'pending' && (
              <span className="rounded-md bg-gold-400 px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-navy-950 animate-pulse">
                NEW
              </span>
            )}
            <span className="font-mono text-xl font-extrabold text-gold-300 tracking-wider">
              {ord.code}
            </span>
          </div>
          <p className="font-display font-bold text-sm text-ivory-50 mt-0.5">{ord.customerName}</p>
          <p className="font-mono text-[10px] text-ivory-200/50">{ord.dateLabel}</p>
        </div>

        <div className="text-right">
          <div className="font-mono text-2xl font-extrabold text-ivory-50">
            ₹{formatINR(ord.totalAmount)}
          </div>
          <span className="font-mono text-[9px] uppercase text-brandgreen-300 font-bold">
            COD
          </span>
        </div>
      </div>

      {/* Items + Direct Cloud Download */}
      <div className="space-y-2 border-t border-white/[0.08] pt-3">
        {(ord.items || []).map((it) => (
          <div
            key={it.id}
            className="flex items-center justify-between gap-2 rounded-xl bg-navy-950/65 border border-white/[0.06] px-3 py-2"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold text-ivory-50 truncate">{it.fileName}</p>
              <p className="font-mono text-[10px] text-tealbrand-400">
                {it.paperSize} · {it.calc?.modeLabel || it.colorMode} ·{' '}
                {it.calc?.flatPerCopy ? `${it.copies}×8pc` : `${it.pages}p×${it.copies}`}
                {it.lamination !== 'none' ? ` + ${it.calc?.lamLabel}` : ''}
              </p>
            </div>
            {it.storagePath && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewFile(it)}
                  className="rounded-lg bg-gold-500/15 border border-gold-400/35 px-2.5 py-1.5 font-mono text-[10px] font-bold text-gold-200 inline-flex items-center gap-1 active:scale-95"
                >
                  <Eye className="w-3 h-3" />
                  Edit / Print
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(it.storagePath, it.fileName)}
                  disabled={downloadingPath === it.storagePath}
                  aria-label={`Download ${it.fileName}`}
                  className="rounded-lg bg-tealbrand-500/20 border border-tealbrand-400/40 px-2 py-1.5 font-mono text-[10px] font-bold text-tealbrand-400 inline-flex items-center gap-1 active:scale-95"
                >
                  {downloadingPath === it.storagePath ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Download className="w-3 h-3" />
                  )}
                </button>
              </div>
            )}
          </div>
        ))}
        {ord.notes && (
          <div className="flex flex-wrap gap-1.5">
            {ord.notes.includes('[Pickup:') ? (
              <>
                <span className="inline-flex items-center gap-1 rounded-lg border border-gold-400/40 bg-gold-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-gold-200">
                  {ord.notes.match(/\[Pickup:[^\]]+\]/)?.[0]?.replace(/^\[|\]$/g, '')}
                </span>
                {ord.notes.replace(/\[Pickup:[^\]]+\]\s*·?\s*/, '').trim() && (
                  <p className="text-[11px] text-ivory-200/80 bg-white/[0.05] rounded-lg px-2.5 py-1">
                    {ord.notes.replace(/\[Pickup:[^\]]+\]\s*·?\s*/, '').trim()}
                  </p>
                )}
              </>
            ) : (
              <p className="text-[11px] text-gold-200/85 bg-gold-500/10 rounded-lg px-2.5 py-1.5">
                Note: {ord.notes}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Big Partner Action Buttons */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => setBillOrder(ord)}
          title="View / Print Bill"
          aria-label={`View bill for ${ord.code}`}
          className="h-11 px-3 shrink-0 rounded-xl border border-gold-400/35 bg-gold-500/15 flex items-center justify-center gap-1 text-xs font-bold text-gold-200"
        >
          <Receipt className="w-4 h-4" />
          <span>Bill</span>
        </button>

        {ord.customerPhone && (
          <a
            href={`tel:${ord.customerPhone}`}
            aria-label={`Call ${ord.customerName}`}
            className="h-11 w-11 shrink-0 rounded-xl border border-white/10 bg-navy-950/80 flex items-center justify-center text-gold-300"
          >
            <Phone className="w-4 h-4" />
          </a>
        )}

        {ord.status === 'pending' && (
          <button
            type="button"
            onClick={() => handleStatusChange(ord.code, 'printed')}
            className="flex-1 h-11 rounded-xl bg-gradient-to-r from-tealbrand-500 to-brandgreen-500 font-display text-sm font-extrabold text-navy-950 active:scale-[0.98] transition inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            Mark Printed &amp; Ready
          </button>
        )}

        {ord.status === 'printed' && (
          <button
            type="button"
            onClick={() => handleStatusChange(ord.code, 'delivered')}
            className="flex-1 h-11 rounded-xl bg-brandgreen-500 font-display text-sm font-extrabold text-navy-950 active:scale-[0.98] transition inline-flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            Collect ₹{formatINR(ord.totalAmount)} · Done
          </button>
        )}

        {ord.status === 'delivered' && (() => {
          const exp = getCodeExpiryStatus(ord);
          return (
            <span
              className={`flex-1 h-10 rounded-xl border font-mono text-[11px] font-bold flex items-center justify-center gap-1.5 px-2 text-center ${
                exp.expired
                  ? 'bg-rose-500/15 border-rose-400/40 text-rose-700'
                  : 'bg-brandgreen-500/15 border-brandgreen-400/35 text-brandgreen-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {exp.expired ? 'Code Expired (24h Done)' : `Paid · ${exp.short}`}
            </span>
          );
        })()}

        {ord.status !== 'delivered' && (
          <button
            type="button"
            onClick={() => handleDelete(ord.code)}
            aria-label={`Delete ${ord.code}`}
            title="Delete uncompleted order"
            className="h-11 w-11 shrink-0 rounded-xl border border-white/10 bg-navy-950/80 flex items-center justify-center text-ivory-200/50 hover:text-rose-300"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className={`${theme === 'light' ? 'genz-app' : 'bg-[#040D13]'} min-h-[100svh] text-ivory-50 flex flex-col mx-auto max-w-md sm:max-w-lg lg:max-w-6xl sm:border-x sm:border-slate-200/80`}>
      {/* Partner Sticky Header (Safe-area fixed for Android status bar + PC desktop tabs!) */}
      <header className="sticky top-0 z-40 border-b border-tealbrand-400/15 bg-[#061A20]/96 backdrop-blur-lg px-4 lg:px-6 pb-3 safe-pt flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="logo-dark-pill h-9 w-[92px] overflow-hidden rounded-xl border border-tealbrand-400/30 bg-[#05181D] shrink-0">
            <img
              src="./images/shop-logo.png"
              alt="Najam Counter"
              className="h-full w-full object-cover object-center scale-[1.28]"
            />
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold border ${
              cloudLive
                ? 'bg-brandgreen-500/15 border-brandgreen-400/35 text-brandgreen-300'
                : 'bg-gold-500/15 border-gold-400/35 text-gold-300'
            }`}
          >
            {cloudLive ? <Cloud className="w-3 h-3" /> : <CloudOff className="w-3 h-3" />}
            {refreshMsg || (cloudLive ? 'LIVE' : 'LOCAL')}
          </span>
        </div>

        {/* Desktop PC Navigation Tabs */}
        <div className="hidden lg:flex items-center gap-1 rounded-xl border border-white/10 bg-navy-950/70 p-1">
          {[
            { id: 'new', label: `New (${pendingOrders.length})` },
            { id: 'ready', label: `Ready (${readyOrders.length})` },
            { id: 'done', label: `Done (${doneOrders.length})` },
            { id: 'stats', label: 'Reports' },
            { id: 'manage', label: 'Manage' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-gold-400 text-navy-950'
                  : 'text-ivory-200/70 hover:text-ivory-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh live orders"
            aria-label="Refresh orders"
            className="h-9 px-2.5 rounded-xl border border-tealbrand-400/35 bg-tealbrand-500/15 text-tealbrand-400 flex items-center gap-1 text-[11px] font-bold active:scale-95 transition"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            aria-label="Toggle light or dark theme"
            className="h-9 w-9 rounded-xl border border-white/10 bg-navy-950/70 text-gold-300 flex items-center justify-center"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            title="Toggle new order chime"
            className={`h-9 w-9 rounded-xl border flex items-center justify-center ${
              soundOn
                ? 'border-brandgreen-400/35 bg-brandgreen-500/15 text-brandgreen-300'
                : 'border-white/10 bg-navy-950/70 text-ivory-200/45'
            }`}
          >
            {soundOn ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setUnlocked(false)}
            title="Lock Shop Desk"
            className="h-9 w-9 rounded-xl border border-white/10 bg-navy-950/70 text-ivory-200/75 flex items-center justify-center"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Floating In-App New Order Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
            onClick={() => {
              setTab('new');
              setToast(null);
            }}
            className="fixed top-16 inset-x-0 mx-auto w-[calc(100%-24px)] max-w-md z-[80] cursor-pointer rounded-2xl border border-gold-400/60 bg-[#0D2E35]/95 backdrop-blur-lg px-4 py-3 text-xs font-bold text-gold-200 shadow-2xl flex items-center gap-2.5"
          >
            <Bell className="w-4 h-4 text-gold-400 shrink-0 animate-bounce" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 px-4 lg:px-6 pt-4 pb-24 lg:pb-10 space-y-4">
        <AnimatePresence mode="wait">
          {tab === 'new' && (
            <motion.div
              key="new"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3.5"
            >
              <h2 className="font-display text-lg font-bold text-ivory-50">
                Incoming Print Orders ({pendingOrders.length})
              </h2>
              {loading && (
                <p className="text-xs font-mono text-tealbrand-400">Syncing orders…</p>
              )}
              {pendingOrders.length === 0 ? (
                <div className="py-16 text-center rounded-3xl border border-white/[0.06] bg-[#071A20]">
                  <Inbox className="w-10 h-10 text-ivory-200/20 mx-auto mb-2" />
                  <p className="text-sm font-bold text-ivory-200/70">No Pending Orders</p>
                  <p className="text-xs text-ivory-200/45 mt-1">
                    New customer prints will appear here live!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {pendingOrders.map(renderOrderCard)}
                </div>
              )}
            </motion.div>
          )}

          {tab === 'ready' && (
            <motion.div
              key="ready"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3.5"
            >
              <h2 className="font-display text-lg font-bold text-ivory-50">
                Ready for Pickup ({readyOrders.length})
              </h2>
              {readyOrders.length === 0 ? (
                <div className="py-16 text-center rounded-3xl border border-white/[0.06] bg-[#071A20]">
                  <PackageCheck className="w-10 h-10 text-ivory-200/20 mx-auto mb-2" />
                  <p className="text-sm font-bold text-ivory-200/70">All Clear</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {readyOrders.map(renderOrderCard)}
                </div>
              )}
            </motion.div>
          )}

          {tab === 'done' && (
            <motion.div
              key="done"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3.5"
            >
              <h2 className="font-display text-lg font-bold text-ivory-50">
                Completed Orders ({doneOrders.length})
              </h2>
              {doneOrders.length === 0 ? (
                <div className="py-16 text-center rounded-3xl border border-white/[0.06] bg-[#071A20]">
                  <CheckCircle2 className="w-10 h-10 text-ivory-200/20 mx-auto mb-2" />
                  <p className="text-sm font-bold text-ivory-200/70">No Completed Orders Yet</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {doneOrders.map(renderOrderCard)}
                </div>
              )}
            </motion.div>
          )}

          {tab === 'stats' && (
            <motion.div
              key="stats"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-5"
            >
              {/* Complete Today / Day-wise / Monthly / Yearly Sales Reports + Export CSV */}
              <SalesReportPanel orders={orders} />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Exact Pickup Code Matcher */}
                <div className="rounded-2xl border border-gold-400/30 bg-[#082027] p-4 space-y-3">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-gold-400">
                    Match Pickup Code
                  </p>
                  <div className="relative">
                    <Search className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchCode}
                      onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
                      placeholder="NJM-XXXX"
                      className="w-full rounded-xl border border-white/10 bg-navy-950/80 pl-10 pr-3 py-3 font-mono text-sm font-bold tracking-wider text-ivory-50 focus:border-gold-400 focus:outline-none"
                    />
                  </div>
                  {exactMatch && (() => {
                    const exp = getCodeExpiryStatus(exactMatch);
                    return (
                      <div className="space-y-2.5">
                        {exp.used && (
                          <div
                            className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                              exp.expired
                                ? 'border-rose-400/50 bg-rose-50 text-rose-700'
                                : 'border-amber-400/50 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {exp.expired
                              ? '⛔ REJECT: This code already completed & EXPIRED (24h passed). Do NOT give print again!'
                              : `⚠️ ALREADY HANDED OVER: Do NOT give print again! (${exp.label})`}
                          </div>
                        )}
                        {renderOrderCard(exactMatch)}
                      </div>
                    );
                  })()}
                </div>

                {/* Quick Paste Importer */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#082027] p-4 space-y-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-tealbrand-400 flex items-center gap-1.5">
                    <ClipboardPaste className="w-3.5 h-3.5" /> Paste WhatsApp Bill
                  </p>
                  <textarea
                    rows={3}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste WhatsApp bill with PICKUP CODE..."
                    className="w-full rounded-xl border border-white/10 bg-navy-950/80 p-3 text-xs text-ivory-50 focus:outline-none focus:border-tealbrand-400"
                  />
                  <button
                    type="button"
                    onClick={handleImportPaste}
                    className="w-full rounded-xl bg-tealbrand-600 py-2.5 text-xs font-bold text-ivory-50"
                  >
                    Match Code
                  </button>
                  {pasteMsg && <p className="text-xs text-brandgreen-300">{pasteMsg}</p>}
                </div>
              </div>
            </motion.div>
          )}
          {tab === 'manage' && (
            <motion.div
              key="manage"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {/* Appearance Toggle Card */}
              <div className="rounded-3xl border border-white/10 bg-[#082027] p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-display font-bold text-sm text-ivory-50">App Theme</p>
                  <p className="text-xs text-ivory-200/60">Switch between Fresh Light &amp; Dark mode</p>
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-2 rounded-xl border border-gold-400/35 bg-gold-500/15 px-4 py-2 text-xs font-bold text-gold-300"
                >
                  {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                  {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
                </button>
              </div>

              <ShopManagerPanel
                settings={settings}
                onSaved={(updated) => setSettings(updated)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Printable Invoice / Bill Modal */}
      {billOrder && <BillModal order={billOrder} onClose={() => setBillOrder(null)} />}

      {/* Owner File Preview, Crop/Rotate/B&W Editor & Direct Print Modal */}
      {previewFile && (
        <FilePreviewEditorModal
          file={previewFile}
          ownerMode
          onClose={() => setPreviewFile(null)}
        />
      )}

      {/* Mobile Partner 4-Tab Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 mx-auto w-full max-w-md sm:max-w-lg z-40 border-t border-tealbrand-400/15 bg-[#06181E]/96 backdrop-blur-xl px-2 pt-2 safe-pb">
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'new', label: 'New', icon: Inbox, badge: pendingOrders.length, hot: true },
            { id: 'ready', label: 'Ready', icon: PackageCheck, badge: readyOrders.length },
            { id: 'done', label: 'Done', icon: CheckCircle2 },
            { id: 'stats', label: 'Stats', icon: BarChart3 },
            { id: 'manage', label: 'Manage', icon: Settings },
          ].map((nav) => {
            const Icon = nav.icon;
            const active = tab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setTab(nav.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  active ? 'text-gold-300' : 'text-ivory-200/50'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {nav.badge > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 rounded-full px-1 font-mono text-[9px] font-extrabold flex items-center justify-center text-navy-950 ${
                        nav.hot ? 'bg-gold-400 animate-pulse' : 'bg-brandgreen-400'
                      }`}
                    >
                      {nav.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-bold mt-1">{nav.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
