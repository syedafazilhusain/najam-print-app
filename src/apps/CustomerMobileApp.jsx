import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  Copy,
  Eye,
  FileImage,
  FileText,
  Home,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  Minus,
  Moon,
  Package,
  Phone,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Trash2,
  UploadCloud,
  Wallet,
  X,
} from 'lucide-react';
import BillModal from '../components/BillModal';
import FilePreviewEditorModal from '../components/FilePreviewEditorModal';
import {
  formatTime12h,
  getPickupDateOptions,
  playChime,
  requestNotificationPermission,
  sendDeviceNotification,
  triggerVibration,
} from '../utils/notify';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';
import {
  COLOR_MODES,
  DEFAULT_SHOP_SETTINGS,
  LAMINATION_OPTIONS,
  PAPER_SIZES,
  buildOrderWhatsAppMessage,
  calculateItemPricing,
  detectPdfPages,
  formatBytes,
  formatINR,
  generatePickupCode,
  getCodeExpiryStatus,
  loadMyOrderCodes,
  loadSavedOrders,
  readFileAsDataUrl,
  removeMyOrderCode,
  saveMyOrderCode,
  saveOrders,
} from '../utils/pdfUtils';
import {
  createCloudOrder,
  fetchCloudOrders,
  fetchShopSettings,
  isSupabaseConfigured,
  mapRowToOrder,
  subscribeToCloudOrders,
  subscribeToShopSettings,
  uploadOrderFile,
} from '../lib/supabase';

const QUICK_TILES = [
  {
    id: 'a4-bw',
    title: 'A4 B&W Print',
    price: '₹2 / pg',
    badge: '50+ = ₹1.5',
    badgeCls: 'bg-brandgreen-500/20 text-brandgreen-300 border-brandgreen-400/35',
    icon: FileText,
    iconBg: 'from-slate-200/15 to-tealbrand-500/15 text-ivory-50',
    preset: { paperSize: 'A4', colorMode: 'bw', lamination: 'none' },
  },
  {
    id: 'a4-color-text',
    title: 'Color Text',
    price: '₹5 / pg',
    badge: 'Popular',
    badgeCls: 'bg-tealbrand-500/20 text-tealbrand-400 border-tealbrand-400/35',
    icon: Printer,
    iconBg: 'from-tealbrand-500/25 to-gold-500/15 text-tealbrand-400',
    preset: { paperSize: 'A4', colorMode: 'color-text', lamination: 'none' },
  },
  {
    id: 'a4-color-photo',
    title: 'Color Photo',
    price: '₹10 / pg',
    badge: 'HD Print',
    badgeCls: 'bg-gold-500/20 text-gold-300 border-gold-400/35',
    icon: ImageIcon,
    iconBg: 'from-gold-500/25 to-brandgreen-500/20 text-gold-300',
    preset: { paperSize: 'A4', colorMode: 'color-photo', lamination: 'none' },
  },
  {
    id: 'a3-bw',
    title: 'A3 B&W Only',
    price: '₹5 / pg',
    badge: 'Large Sheet',
    badgeCls: 'bg-slate-200 text-slate-700 border-slate-300',
    icon: Layers,
    iconBg: 'from-white/10 to-tealbrand-500/10 text-ivory-100',
    preset: { paperSize: 'A3', colorMode: 'bw', lamination: 'none' },
  },
  {
    id: 'passport',
    title: 'Passport 4×6',
    price: '₹50',
    badge: '8 Copies',
    badgeCls: 'bg-brandgreen-500/20 text-brandgreen-300 border-brandgreen-400/35',
    icon: FileImage,
    iconBg: 'from-brandgreen-500/25 to-tealbrand-500/20 text-brandgreen-300',
    preset: { paperSize: 'Passport-4x6', colorMode: 'color-photo', lamination: 'none' },
  },
  {
    id: 'lamination',
    title: 'Lamination',
    price: '₹15',
    badge: 'A4 Sheet',
    badgeCls: 'bg-gold-500/20 text-gold-300 border-gold-400/35',
    icon: Sparkles,
    iconBg: 'from-gold-500/25 to-tealbrand-500/15 text-gold-300',
    preset: { paperSize: 'A4', colorMode: 'color-text', lamination: 'a4-lam' },
  },
];

function isShopOpenNow() {
  try {
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const mins = now.getHours() * 60 + now.getMinutes();
    return mins >= 600 && mins < 1410; // 10:00 AM - 11:30 PM
  } catch {
    return true;
  }
}

export default function CustomerMobileApp() {
  const fileInputRef = useRef(null);
  const [tab, setTab] = useState('home'); // 'home' | 'print' | 'orders' | 'shop'
  const [pendingPreset, setPendingPreset] = useState(null);
  const [files, setFiles] = useState([]);
  const [detecting, setDetecting] = useState(false);

  // Checkout bottom sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleDayIdx, setScheduleDayIdx] = useState(0); // 0=Today, 1=Tomorrow, 2=Day After (max 2 days!)
  const [scheduleTime, setScheduleTime] = useState('17:00');
  const [pickupCode, setPickupCode] = useState(() => generatePickupCode());
  const [toast, setToast] = useState(null);
  const [notifPerm, setNotifPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const dateOptions = useMemo(() => getPickupDateOptions(), []);
  const myCodesRef = useRef([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [copiedCode, setCopiedCode] = useState(null);
  const [billOrder, setBillOrder] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // Detect soft keyboard focus so sticky bottom bar never clips over keyboard
  useEffect(() => {
    const onFocusIn = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') setKeyboardOpen(true);
    };
    const onFocusOut = () => {
      setTimeout(() => {
        const tag = document.activeElement?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') setKeyboardOpen(false);
      }, 120);
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Live orders belonging to this customer device
  const [myCodes, setMyCodes] = useState(loadMyOrderCodes);
  myCodesRef.current = myCodes;
  const [allOrders, setAllOrders] = useState(loadSavedOrders);
  const [liveSettings, setLiveSettings] = useState(DEFAULT_SHOP_SETTINGS);
  const [theme, setTheme] = useState(() => localStorage.getItem('najam_app_theme') || 'light');
  const [refreshing, setRefreshing] = useState(false);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    try {
      localStorage.setItem('najam_app_theme', next);
    } catch {
      // ignore
    }
  };

  // Active live services & add-ons controlled remotely from Owner App!
  const activeSizes = useMemo(() => {
    const list = liveSettings?.paperSizes?.length > 0 ? liveSettings.paperSizes : PAPER_SIZES;
    return list.filter((s) => s.active !== false);
  }, [liveSettings]);

  const activeAddOns = useMemo(() => {
    const list = liveSettings?.addOns?.length > 0 ? liveSettings.addOns : LAMINATION_OPTIONS;
    return list.filter((a) => a.active !== false);
  }, [liveSettings]);

  const bulkMin = Number(liveSettings?.bulkThreshold) || 50;
  const bulkPrice =
    liveSettings?.bulkRate !== undefined && liveSettings?.bulkRate !== null
      ? Number(liveSettings.bulkRate)
      : 1.5;

  const effectiveIsOpen =
    liveSettings?.forceStatus === 'open'
      ? true
      : liveSettings?.forceStatus === 'closed'
      ? false
      : isOpen;
  const [refreshMsg, setRefreshMsg] = useState('');
  const [isOpen, setIsOpen] = useState(isShopOpenNow);

  const handleRefreshOrders = async () => {
    if (!isSupabaseConfigured || refreshing) return;
    setRefreshing(true);
    setRefreshMsg('');
    const { data, error } = await fetchCloudOrders();
    setRefreshing(false);
    if (!error && Array.isArray(data)) {
      setAllOrders(data);
      setRefreshMsg('Updated!');
      setTimeout(() => setRefreshMsg(''), 1800);
    }
  };

  useEffect(() => {
    const t = setInterval(() => setIsOpen(isShopOpenNow()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    saveOrders(allOrders);
  }, [allOrders]);

  // Real-time Supabase sync so customer sees LIVE status ("Ready for Pickup!")
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;

    fetchCloudOrders().then(({ data, error }) => {
      if (!active || error || !Array.isArray(data)) return;
      setAllOrders(data);
    });

    fetchShopSettings().then(({ data }) => {
      if (active && data) setLiveSettings((prev) => ({ ...prev, ...data }));
    });
    const unsubSettings = subscribeToShopSettings((updated) => {
      if (!updated) return;
      setLiveSettings((prev) => {
        const newOffer = (updated.announcement || '').trim();
        const oldOffer = (prev.announcement || '').trim();
        const newPromo = (updated.promoBadge || '').trim();
        const oldPromo = (prev.promoBadge || '').trim();

        // Broadcast live notification to Customer App whenever owner posts a new offer / announcement!
        if (newOffer && newOffer !== oldOffer) {
          playChime('ready');
          triggerVibration();
          sendDeviceNotification('New Offer — Najam Print!', newOffer, `offer-${Date.now()}`);
          setToast(`🎉 New Offer: ${newOffer}`);
          setTimeout(() => setToast(null), 7000);
        } else if (newPromo && newPromo !== oldPromo && prev.updatedAt) {
          playChime('ready');
          triggerVibration();
          sendDeviceNotification('Special Offer Updated!', newPromo, `promo-${Date.now()}`);
          setToast(`✨ ${newPromo}`);
          setTimeout(() => setToast(null), 6000);
        }
        return { ...prev, ...updated };
      });
    });

    const unsub = subscribeToCloudOrders((payload) => {
      if (payload.eventType === 'INSERT' && payload.new) {
        const incoming = mapRowToOrder(payload.new);
        setAllOrders((prev) =>
          prev.some((o) => o.code === incoming.code) ? prev : [incoming, ...prev]
        );
      } else if (payload.eventType === 'UPDATE' && payload.new) {
        const updated = mapRowToOrder(payload.new);
        setAllOrders((prev) => {
          const old = prev.find((o) => o.code === updated.code);
          // Notify customer INSTANTLY when shop owner marks their order "printed" (Ready!)
          if (
            myCodesRef.current.includes(updated.code) &&
            old?.status !== 'printed' &&
            updated.status === 'printed'
          ) {
            playChime('ready');
            triggerVibration();
            sendDeviceNotification(
              `Print Ready! Code ${updated.code}`,
              `Show code at Syed Mansion counter & pay Rs. ${formatINR(updated.totalAmount)}.`,
              `ready-${updated.code}`
            );
            setToast(`🎉 Print Ready! Code ${updated.code} — come collect & pay ₹${formatINR(updated.totalAmount)}`);
            setTimeout(() => setToast(null), 6500);
          }
          return prev.map((o) => (o.code === updated.code ? updated : o));
        });
      } else if (payload.eventType === 'DELETE' && payload.old) {
        setAllOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
      }
    });

    return () => {
      active = false;
      unsub();
      unsubSettings();
    };
  }, []);

  const myOrders = useMemo(() => {
    if (myCodes.length === 0) return [];
    const set = new Set(myCodes);
    return allOrders.filter((o) => set.has(o.code));
  }, [allOrders, myCodes]);

  const activeOrder = myOrders.find((o) => o.status === 'pending' || o.status === 'printed');
  const readyCount = myOrders.filter((o) => o.status === 'printed').length;

  const triggerUploadWithPreset = (preset = null) => {
    setPendingPreset(preset);
    setTab('print');
    setTimeout(() => fileInputRef.current?.click(), 120);
  };

  const handleFilesAdded = async (fileList) => {
    const incoming = Array.from(fileList || []).filter((f) => {
      const t = f.type || '';
      const n = f.name.toLowerCase();
      return (
        t === 'application/pdf' ||
        n.endsWith('.pdf') ||
        t.startsWith('image/') ||
        /\.(jpg|jpeg|png|webp)$/i.test(n)
      );
    });
    if (!incoming.length) return;

    setDetecting(true);
    const preset = pendingPreset;

    const processed = await Promise.all(
      incoming.map(async (file) => {
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const pageInfo = isPdf ? await detectPdfPages(file) : { count: 1, detected: true };
        const previewUrl = !isPdf ? await readFileAsDataUrl(file) : null;

        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fileName: file.name,
          fileSize: file.size,
          fileType: isPdf ? 'pdf' : 'image',
          rawFile: file,
          previewUrl,
          pages: preset?.paperSize === 'Passport-4x6' ? 1 : pageInfo.count,
          paperSize: preset?.paperSize || 'A4',
          colorMode: preset?.colorMode || (isPdf ? 'bw' : 'color-photo'),
          sides: 'single',
          copies: 1,
          lamination: preset?.lamination || 'none',
        };
      })
    );

    setFiles((prev) => [...prev, ...processed]);
    setPendingPreset(null);
    setDetecting(false);
    setTab('print');
  };

  const updateFile = (id, patch) => {
    setFiles((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        if (patch.paperSize === 'A3') next.colorMode = 'bw';
        else if (patch.paperSize === 'Passport-4x6') {
          next.colorMode = 'color-photo';
          next.sides = 'single';
          next.pages = 1;
        }
        return next;
      })
    );
  };

  const removeFile = (id) => setFiles((prev) => prev.filter((f) => f.id !== id));

  const totalBwA4 = useMemo(
    () =>
      files.reduce((sum, f) => {
        if (f.paperSize === 'A4' && (f.colorMode === 'bw' || !f.colorMode)) {
          return sum + Math.max(1, parseInt(f.pages, 10) || 1) * Math.max(1, parseInt(f.copies, 10) || 1);
        }
        return sum;
      }, 0),
    [files]
  );

  const computedItems = useMemo(
    () => files.map((f) => ({ ...f, calc: calculateItemPricing(f, totalBwA4, liveSettings) })),
    [files, totalBwA4, liveSettings]
  );

  const totals = useMemo(() => {
    let totalAmount = 0;
    let totalSavings = 0;
    let totalImpressions = 0;
    let totalSheets = 0;
    computedItems.forEach((it) => {
      totalAmount += it.calc.lineTotal;
      totalSavings += it.calc.bulkSavings || 0;
      totalImpressions += it.calc.totalImpressions;
      totalSheets += it.calc.totalSheets;
    });
    return { totalAmount, totalSavings, totalImpressions, totalSheets };
  }, [computedItems]);

  const handlePlaceOrder = async () => {
    if (files.length === 0 || submitting) return;
    setSubmitError('');
    setSubmitting(true);

    try {
      const code = pickupCode;
      let enrichedItems = computedItems.map(({ previewUrl, rawFile, ...rest }) => rest);

      if (isSupabaseConfigured) {
        enrichedItems = await Promise.all(
          computedItems.map(async (item) => {
            const { previewUrl, rawFile, ...rest } = item;
            if (!rawFile) return rest;
            const res = await uploadOrderFile(code, rawFile);
            return res?.storagePath ? { ...rest, storagePath: res.storagePath } : rest;
          })
        );
      }

      const now = new Date();
      const chosenDay = dateOptions[scheduleDayIdx] || dateOptions[0];
      const scheduleTag = scheduleEnabled
        ? `[Pickup: ${chosenDay.fullLabel} at ${formatTime12h(scheduleTime)}]`
        : '';
      const combinedNotes = [scheduleTag, notes.trim()].filter(Boolean).join(' · ');

      let order = {
        code,
        customerName: customerName.trim() || 'Customer',
        customerPhone: customerPhone.trim(),
        notes: combinedNotes,
        paymentMode: 'COD',
        status: 'pending',
        sentToPhone: SHOP.phones[0].display,
        items: enrichedItems,
        dateLabel: now.toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAt: now.toISOString(),
        ...totals,
      };

      if (isSupabaseConfigured) {
        const { data, error } = await createCloudOrder(order);
        if (error) {
          setSubmitError(`Could not sync to cloud: ${error}. Please check internet & retry.`);
          setSubmitting(false);
          return;
        }
        if (data) order = data;
      }

      saveMyOrderCode(order.code);
      setMyCodes((prev) => (prev.includes(order.code) ? prev : [order.code, ...prev]));
      setAllOrders((prev) =>
        prev.some((o) => o.code === order.code) ? prev : [order, ...prev]
      );

      // Ask notification permission politely so customer gets notified when print is Ready!
      requestNotificationPermission().then((p) => setNotifPerm(p));

      // Reset cart cleanly, jump to Live Tracker & auto-open Official Bill receipt!
      setFiles([]);
      setNotes('');
      setScheduleEnabled(false);
      setScheduleDayIdx(0);
      setPickupCode(generatePickupCode());
      setSheetOpen(false);
      setTab('orders');
      setBillOrder(order);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(text);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // ignore
    }
  };

  // Clears completed order ONLY from customer's own app history (owner records stay permanent!)
  const handleRemoveCompletedOrder = (code) => {
    removeMyOrderCode(code);
    setMyCodes((prev) => prev.filter((c) => c !== code));
  };

  const remainingFor50 = Math.max(0, bulkMin - totalBwA4);
  const progressPct = Math.min(100, (totalBwA4 / bulkMin) * 100);

  return (
    <div className={`${theme === 'light' ? 'genz-app' : 'bg-[#050E14]'} min-h-[100svh] text-ivory-50 flex flex-col mx-auto max-w-md sm:max-w-lg sm:shadow-[0_0_60px_rgba(7,43,49,0.12)] sm:border-x sm:border-slate-200/80 relative`}>
      {/* Hidden shared file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          handleFilesAdded(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Native Sticky App Bar (with safe-area-inset-top for Android status bar!) */}
      <header className="sticky top-0 z-40 bg-gradient-to-b from-[#0A2D33]/98 to-[#071D23]/95 backdrop-blur-lg border-b border-tealbrand-400/15 px-4 pb-3 safe-pt">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="logo-dark-pill h-9 w-[96px] shrink-0 overflow-hidden rounded-xl border border-tealbrand-400/30 bg-[#05181D]">
              <img
                src="./images/shop-logo.png"
                alt="Najam Online Workshop"
                className="h-full w-full object-cover object-center scale-[1.28]"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-xs font-bold text-ivory-50 truncate">
                <MapPin className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                <span className="truncate">Jameel Colony</span>
              </div>
              <p className="text-[10px] text-ivory-200/60 truncate">Syed Mansion · Amravati</p>
            </div>
          </div>

          <span
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold border ${
              effectiveIsOpen
                ? 'bg-brandgreen-500/15 border-brandgreen-400/35 text-brandgreen-300'
                : 'bg-rose-500/15 border-rose-400/35 text-rose-600'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${effectiveIsOpen ? 'bg-brandgreen-400 animate-pulse' : 'bg-rose-500'}`} />
            {effectiveIsOpen ? 'OPEN' : 'CLOSED'}
          </span>
        </div>
      </header>

      {/* Live In-App Ready Notification Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
            onClick={() => {
              setTab('orders');
              setToast(null);
            }}
            className="fixed top-16 inset-x-0 mx-auto w-[calc(100%-24px)] max-w-[424px] z-[80] cursor-pointer rounded-2xl border border-brandgreen-400/60 bg-[#082B24]/95 backdrop-blur-lg px-4 py-3 text-xs font-bold text-brandgreen-200 shadow-2xl flex items-center gap-2.5"
          >
            <Bell className="w-4 h-4 text-brandgreen-300 shrink-0 animate-bounce" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scrollable Screen Body */}
      <main className="flex-1 px-4 pt-4 pb-28 space-y-5 overflow-y-auto">
        <AnimatePresence mode="wait">
          {/* ─── TAB 1: HOME (Instamart / Blinkit Style) ─── */}
          {tab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {/* Active Live Order Banner (Swiggy/Zomato Style!) */}
              {activeOrder && (
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className={`w-full rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left border transition active:scale-[0.98] ${
                    activeOrder.status === 'printed'
                      ? 'bg-gradient-to-r from-brandgreen-500/25 to-tealbrand-600/25 border-brandgreen-400/50'
                      : 'bg-gradient-to-r from-gold-500/20 to-[#0B3338] border-gold-400/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                        activeOrder.status === 'printed'
                          ? 'bg-brandgreen-500 text-navy-950'
                          : 'bg-gold-400 text-navy-950'
                      }`}
                    >
                      <Package className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-gold-200">
                        {activeOrder.status === 'printed'
                          ? '🎉 Print Ready to Collect!'
                          : '⏳ Order Sent to Shop'}
                      </p>
                      <p className="text-sm font-bold text-ivory-50 truncate">
                        Code {activeOrder.code} · ₹{formatINR(activeOrder.totalAmount)}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-ivory-200 shrink-0" />
                </button>
              )}

              {/* Live Owner Announcement Banner */}
              {liveSettings.announcement && (
                <div className="rounded-2xl border border-gold-400/40 bg-gold-500/15 px-3.5 py-2.5 text-xs font-bold text-gold-300 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span>{liveSettings.announcement}</span>
                </div>
              )}

              {/* Express Print Hero Banner (Vibrant Gen-Z Teal-Emerald Card!) */}
              <div className="genz-hero-card relative overflow-hidden rounded-3xl p-5 shadow-gold">
                <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gold-400/20 blur-2xl" />
                <div className="relative">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brandgreen-500/20 border border-brandgreen-400/35 px-2.5 py-0.5 font-mono text-[10px] font-bold text-brandgreen-300">
                    <Sparkles className="w-3 h-3" />
                    {liveSettings.promoBadge || `${bulkMin}+ A4 B&W = ₹${bulkPrice} / PAGE`}
                  </span>
                  <h1 className="font-display text-2xl font-extrabold text-ivory-50 leading-tight mt-2.5">
                    Upload. Print.
                    <br />
                    <span className="text-gold-gradient">Pick Up with Code.</span>
                  </h1>
                  <p className="text-xs text-ivory-200/75 mt-1.5 max-w-[240px]">
                    Send PDF or photos straight to Najam Cyber Cafe — no queue, pay Cash/UPI at pickup.
                  </p>
                  <button
                    type="button"
                    onClick={() => triggerUploadWithPreset(null)}
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-gold-400 to-brandgreen-500 px-5 py-3 text-sm font-extrabold text-navy-950 shadow-lg active:scale-95 transition"
                  >
                    <UploadCloud className="w-4 h-4" />
                    Upload PDF / Photo
                  </button>
                </div>
              </div>

              {/* 2×3 Quick Service Tiles (Blinkit / Instamart Grid) */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-base font-bold text-ivory-50">
                    Choose Print Service
                  </h2>
                  <span className="font-mono text-[10px] text-tealbrand-400 uppercase tracking-wider">
                    Tap to Upload
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {QUICK_TILES.map((tile) => {
                    const Icon = tile.icon;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => triggerUploadWithPreset(tile.preset)}
                        className="group relative rounded-2xl border border-white/[0.08] bg-[#081F26]/90 p-3.5 text-left transition-all active:scale-[0.97] hover:border-gold-400/40"
                      >
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide ${tile.badgeCls}`}
                        >
                          {tile.badge}
                        </span>
                        <div
                          className={`mt-2.5 h-10 w-10 rounded-xl bg-gradient-to-br ${tile.iconBg} border border-white/10 flex items-center justify-center`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <h3 className="font-display font-bold text-sm text-ivory-50 mt-2.5 leading-snug">
                          {tile.title}
                        </h3>
                        <div className="flex items-center justify-between mt-1">
                          <span className="font-mono text-sm font-bold text-gold-300">
                            {tile.price}
                          </span>
                          <span className="h-6 w-6 rounded-lg bg-gold-500/15 border border-gold-400/30 text-gold-300 flex items-center justify-center">
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* COD Trust Strip */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { icon: UploadCloud, label: 'Direct Upload' },
                  { icon: Wallet, label: 'COD / UPI' },
                  { icon: CheckCircle2, label: 'Live Status' },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-white/[0.07] bg-[#071A20] py-3 px-2 text-center"
                    >
                      <Icon className="w-4 h-4 text-brandgreen-400 mx-auto mb-1" />
                      <p className="text-[10px] font-semibold text-ivory-200/80">{item.label}</p>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* ─── TAB 2: PRINT (Upload & Configure Cart) ─── */}
          {tab === 'print' && (
            <motion.div
              key="print"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Compact Upload Action Card */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-tealbrand-400/40 bg-[#082128]/80 px-4 py-5 flex items-center justify-center gap-3 active:scale-[0.98] transition hover:border-gold-400/60"
              >
                <div className="h-11 w-11 rounded-xl bg-gold-500/15 border border-gold-400/35 text-gold-300 flex items-center justify-center shrink-0">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <p className="font-display font-bold text-sm text-ivory-50">
                    {files.length === 0 ? 'Select PDF or Photos' : 'Add More Files'}
                  </p>
                  <p className="text-[11px] text-ivory-200/60">
                    {detecting ? 'Detecting PDF pages…' : 'PDF, JPG, PNG, WEBP · Auto page count'}
                  </p>
                </div>
              </button>

              {/* Blinkit-style Free/Offer Progress Bar */}
              {totalBwA4 > 0 && (
                <div
                  className={`rounded-2xl border p-3.5 ${
                    remainingFor50 === 0
                      ? 'bg-brandgreen-500/12 border-brandgreen-400/40'
                      : 'bg-[#081D24] border-gold-400/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold mb-2">
                    <span className={remainingFor50 === 0 ? 'text-brandgreen-300' : 'text-gold-200'}>
                      {remainingFor50 === 0
                        ? `🎉 ₹1.5 Bulk Offer Unlocked! Saved ₹${formatINR(totals.totalSavings)}`
                        : `Add ${remainingFor50} more A4 B&W pg for ₹1.5/pg!`}
                    </span>
                    <span className="font-mono text-[11px] text-ivory-200/70">
                      {totalBwA4}/50
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-navy-950 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        remainingFor50 === 0
                          ? 'bg-brandgreen-400'
                          : 'bg-gradient-to-r from-gold-400 to-brandgreen-400'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* File Cards */}
              {computedItems.length === 0 ? (
                <div className="py-10 text-center rounded-3xl border border-white/[0.06] bg-[#071A20]">
                  <ShoppingBag className="w-10 h-10 text-ivory-200/25 mx-auto mb-2.5" />
                  <p className="font-display font-bold text-sm text-ivory-100">
                    Your Print Cart is Empty
                  </p>
                  <p className="text-xs text-ivory-200/55 mt-1">
                    Tap above to add a PDF or photo and customize print options.
                  </p>
                </div>
              ) : (
                computedItems.map((item, idx) => {
                  const sizeObj = activeSizes.find((s) => s.id === item.paperSize) || activeSizes[0] || PAPER_SIZES[0];
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-white/[0.09] bg-[#082027] p-4 space-y-3.5"
                    >
                      {/* Top row (tap thumbnail/file to preview full-screen!) */}
                      <div className="flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewFile({
                              ...item,
                              previewUrl:
                                item.previewUrl ||
                                (item.rawFile && item.fileType === 'pdf'
                                  ? URL.createObjectURL(item.rawFile)
                                  : null),
                            })
                          }
                          className="flex items-center gap-3 min-w-0 text-left group"
                        >
                          {item.previewUrl ? (
                            <img
                              src={item.previewUrl}
                              alt={item.fileName}
                              className="h-12 w-12 rounded-xl object-cover border border-white/15 shrink-0 group-hover:border-gold-400"
                            />
                          ) : (
                            <div className="h-12 w-12 rounded-xl bg-gold-500/15 border border-gold-400/30 text-gold-300 flex items-center justify-center shrink-0">
                              <FileText className="w-6 h-6" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-ivory-50 truncate group-hover:text-gold-200">
                              {item.fileName}
                            </p>
                            <p className="font-mono text-[10px] text-ivory-200/55 flex items-center gap-1 flex-wrap">
                              <Eye className="w-3 h-3 text-tealbrand-400 inline" />
                              <span>Tap to preview · {formatBytes(item.fileSize)}</span>
                              {item.calc.bulkOfferApplied && (
                                <span className="text-brandgreen-300 font-bold">
                                  · ₹1.5 Offer
                                </span>
                              )}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-base font-extrabold text-gold-300">
                            ₹{formatINR(item.calc.lineTotal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFile(item.id)}
                            aria-label={`Remove ${item.fileName}`}
                            className="h-7 w-7 rounded-lg bg-navy-950/70 border border-white/10 text-ivory-200/60 flex items-center justify-center active:scale-90"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Size Pills (Live from Owner App!) */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {activeSizes.map((sz) => {
                          const active = item.paperSize === sz.id;
                          return (
                            <button
                              key={sz.id}
                              type="button"
                              onClick={() => updateFile(item.id, { paperSize: sz.id })}
                              className={`rounded-xl border py-2 px-1 text-center transition ${
                                active
                                  ? 'border-gold-400 bg-gold-500/20 text-gold-200 font-bold'
                                  : 'border-white/10 bg-navy-950/50 text-ivory-200/70'
                              }`}
                            >
                              <div className="text-[11px] font-bold leading-none">{sz.label}</div>
                              <div className="font-mono text-[9px] opacity-75 mt-1">
                                {sz.bwOnly
                                  ? `B&W ₹${sz.bwRate}`
                                  : sz.flatPerCopy
                                  ? `₹${sz.bwRate}/sheet`
                                  : `₹${sz.bwRate}/${sz.colorTextRate}/${sz.colorPhotoRate}`}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Color Mode Pills */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {COLOR_MODES.map((cm) => {
                          const disabled =
                            (sizeObj.bwOnly && cm.id !== 'bw') ||
                            (sizeObj.colorForced && cm.id !== sizeObj.colorForced);
                          const active = item.calc.effectiveMode === cm.id;
                          return (
                            <button
                              key={cm.id}
                              type="button"
                              disabled={disabled}
                              onClick={() => updateFile(item.id, { colorMode: cm.id })}
                              className={`rounded-xl border py-2 px-1 text-[11px] font-bold transition disabled:opacity-25 ${
                                active
                                  ? cm.id === 'bw'
                                    ? 'border-ivory-50 bg-ivory-50 text-navy-950'
                                    : cm.id === 'color-text'
                                    ? 'border-tealbrand-400 bg-tealbrand-500/25 text-ivory-50'
                                    : 'border-brandgreen-400 bg-gradient-to-r from-gold-400 to-brandgreen-400 text-navy-950'
                                  : 'border-white/10 bg-navy-950/50 text-ivory-200/70'
                              }`}
                            >
                              {cm.short}
                            </button>
                          );
                        })}
                      </div>

                      {/* Steppers Row */}
                      <div className="grid grid-cols-2 gap-2.5">
                        {!sizeObj.flatPerCopy && (
                          <div>
                            <span className="block font-mono text-[9px] uppercase text-ivory-200/55 mb-1">
                              Pages
                            </span>
                            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-navy-950/70 p-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updateFile(item.id, {
                                    pages: Math.max(1, (parseInt(item.pages, 10) || 1) - 1),
                                  })
                                }
                                className="h-7 w-7 rounded-lg bg-white/[0.06] flex items-center justify-center"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                value={item.pages}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                  const raw = e.target.value.replace(/\D/g, '').slice(0, 4);
                                  updateFile(item.id, { pages: raw === '' ? '' : parseInt(raw, 10) });
                                }}
                                onBlur={() => {
                                  const num = parseInt(item.pages, 10);
                                  if (!num || num < 1) updateFile(item.id, { pages: 1 });
                                }}
                                aria-label="Number of pages"
                                className="w-12 text-center bg-transparent font-mono text-sm font-bold text-ivory-50 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateFile(item.id, {
                                    pages: (parseInt(item.pages, 10) || 0) + 1,
                                  })
                                }
                                className="h-7 w-7 rounded-lg bg-gold-500/20 text-gold-300 flex items-center justify-center"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}

                        <div className={sizeObj.flatPerCopy ? 'col-span-2' : ''}>
                          <span className="block font-mono text-[9px] uppercase text-ivory-200/55 mb-1">
                            {sizeObj.flatPerCopy ? '4×6 Sheets (×8 Passport Copies)' : 'Copies'}
                          </span>
                          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-navy-950/70 p-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateFile(item.id, {
                                  copies: Math.max(1, (parseInt(item.copies, 10) || 1) - 1),
                                })
                              }
                              className="h-7 w-7 rounded-lg bg-white/[0.06] flex items-center justify-center"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              value={item.copies}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => {
                                const raw = e.target.value.replace(/\D/g, '').slice(0, 3);
                                updateFile(item.id, { copies: raw === '' ? '' : parseInt(raw, 10) });
                              }}
                              onBlur={() => {
                                const num = parseInt(item.copies, 10);
                                if (!num || num < 1) updateFile(item.id, { copies: 1 });
                              }}
                              aria-label="Number of copies"
                              className="w-12 text-center bg-transparent font-mono text-sm font-bold text-ivory-50 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateFile(item.id, {
                                  copies: (parseInt(item.copies, 10) || 0) + 1,
                                })
                              }
                              className="h-7 w-7 rounded-lg bg-gold-500/20 text-gold-300 flex items-center justify-center"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Sides & Lamination compact row */}
                      <div className="flex items-center gap-2">
                        {!sizeObj.flatPerCopy && (
                          <button
                            type="button"
                            onClick={() =>
                              updateFile(item.id, {
                                sides: item.sides === 'single' ? 'double' : 'single',
                              })
                            }
                            className={`rounded-xl border px-3 py-2 text-[11px] font-bold shrink-0 ${
                              item.sides === 'double'
                                ? 'border-tealbrand-400 bg-tealbrand-500/20 text-tealbrand-400'
                                : 'border-white/10 bg-navy-950/60 text-ivory-200/75'
                            }`}
                          >
                            {item.sides === 'double' ? '2-Sided' : '1-Sided'}
                          </button>
                        )}
                        <select
                          value={item.lamination}
                          onChange={(e) => updateFile(item.id, { lamination: e.target.value })}
                          className="flex-1 rounded-xl border border-white/10 bg-navy-950/70 px-3 py-2 text-[11px] text-ivory-50 focus:outline-none focus:border-gold-400"
                        >
                          {activeAddOns.map((opt) => (
                            <option key={opt.id} value={opt.id} className="bg-navy-950">
                              {opt.label}
                              {opt.price > 0 ? ` (+₹${opt.price})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })
              )}
            </motion.div>
          )}

          {/* ─── TAB 3: LIVE ORDER TRACKER (Zomato / Swiggy Style!) ─── */}
          {tab === 'orders' && (
            <motion.div
              key="orders"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-ivory-50">My Orders</h2>
                <div className="flex items-center gap-1.5">
                  {notifPerm === 'default' && (
                    <button
                      type="button"
                      onClick={() => requestNotificationPermission().then((p) => setNotifPerm(p))}
                      className="inline-flex items-center gap-1 rounded-full bg-gold-500/15 border border-gold-400/35 px-2.5 py-0.5 font-mono text-[10px] font-bold text-gold-300"
                    >
                      <Bell className="w-3 h-3" /> Alerts
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleRefreshOrders}
                    disabled={refreshing}
                    title="Refresh order status"
                    aria-label="Refresh order status"
                    className="inline-flex items-center gap-1 rounded-full bg-tealbrand-500/15 border border-tealbrand-400/35 px-2.5 py-1 font-mono text-[10px] font-bold text-tealbrand-400 active:scale-95 transition"
                  >
                    <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                    <span>{refreshMsg || 'Refresh'}</span>
                  </button>
                  <span className="inline-flex items-center gap-1 rounded-full bg-brandgreen-500/15 border border-brandgreen-400/30 px-2.5 py-1 font-mono text-[10px] font-semibold text-brandgreen-300">
                    <Cloud className="w-3 h-3" /> Live
                  </span>
                </div>
              </div>

              {myOrders.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-3xl border border-white/[0.06] bg-[#071A20]">
                  <Package className="w-10 h-10 text-ivory-200/25 mx-auto mb-3" />
                  <p className="font-display font-bold text-sm text-ivory-100">
                    No Print Orders Yet
                  </p>
                  <p className="text-xs text-ivory-200/55 mt-1">
                    Once you place an order, track it live here &amp; show your Pickup Code at the shop!
                  </p>
                  <button
                    type="button"
                    onClick={() => triggerUploadWithPreset(null)}
                    className="mt-4 rounded-xl bg-gold-400 px-5 py-2.5 text-xs font-extrabold text-navy-950"
                  >
                    Upload First File
                  </button>
                </div>
              ) : (
                myOrders.map((ord) => {
                  const stepIdx =
                    ord.status === 'delivered' ? 2 : ord.status === 'printed' ? 1 : 0;
                  return (
                    <div
                      key={ord.code}
                      className={`rounded-3xl border p-4 space-y-4 ${
                        ord.status === 'printed'
                          ? 'border-brandgreen-400/50 bg-gradient-to-b from-brandgreen-500/15 to-[#071B22]'
                          : 'border-white/[0.1] bg-[#082027]'
                      }`}
                    >
                      {/* Code Ticket */}
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-dashed border-white/15">
                        <div>
                          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brandgreen-300">
                            {ord.status === 'delivered'
                              ? getCodeExpiryStatus(ord).label
                              : 'Pickup Code'}
                          </p>
                          <div
                            className={`font-mono text-2xl font-extrabold tracking-wider ${
                              getCodeExpiryStatus(ord).expired
                                ? 'line-through text-slate-400'
                                : 'text-gold-gradient'
                            }`}
                          >
                            {ord.code}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(ord.code)}
                          className="rounded-xl border border-brandgreen-400/35 bg-brandgreen-500/15 px-3 py-2 font-mono text-[11px] font-bold text-brandgreen-300 inline-flex items-center gap-1"
                        >
                          {copiedCode === ord.code ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedCode === ord.code ? 'Copied' : 'Copy'}
                        </button>
                      </div>

                      {/* Zomato-style 3-Step Live Stepper */}
                      <div className="grid grid-cols-3 gap-2 text-center">
                        {[
                          { label: 'Order Sent', done: stepIdx >= 0 },
                          { label: 'Ready to Pick', done: stepIdx >= 1 },
                          { label: 'Paid & Done', done: stepIdx >= 2 },
                        ].map((s, i) => (
                          <div key={s.label} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-all ${
                                s.done
                                  ? i === 1 && ord.status === 'printed'
                                    ? 'bg-brandgreen-400 animate-pulse'
                                    : 'bg-brandgreen-400'
                                  : 'bg-white/10'
                              }`}
                            />
                            <p
                              className={`text-[10px] font-bold ${
                                s.done ? 'text-brandgreen-300' : 'text-ivory-200/40'
                              }`}
                            >
                              {s.label}
                            </p>
                          </div>
                        ))}
                      </div>

                      {ord.status === 'printed' && (
                        <div className="rounded-xl bg-brandgreen-500/20 border border-brandgreen-400/40 px-3 py-2 text-xs font-semibold text-brandgreen-200 text-center">
                          Your print is ready! Show {ord.code} at counter &amp; pay ₹{formatINR(ord.totalAmount)}.
                        </div>
                      )}

                      {/* Items & Total */}
                      <div className="space-y-1 text-xs text-ivory-200/75">
                        {(ord.items || []).map((it) => (
                          <div key={it.id} className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewFile(it)}
                              className="truncate text-left inline-flex items-center gap-1 hover:text-gold-200"
                            >
                              {it.storagePath && <Eye className="w-3 h-3 text-tealbrand-400 shrink-0" />}
                              <span className="truncate">
                                {it.fileName} ({it.paperSize} · {it.calc?.modeLabel || it.colorMode})
                              </span>
                            </button>
                            <span className="font-mono text-gold-200 shrink-0">
                              ₹{formatINR(it.calc?.lineTotal ?? 0)}
                            </span>
                          </div>
                        ))}
                        <div className="pt-2 border-t border-white/[0.08] flex justify-between font-bold text-sm text-ivory-50">
                          <span>Pay at Counter (COD)</span>
                          <span className="font-mono text-gold-300">
                            ₹{formatINR(ord.totalAmount)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setBillOrder(ord)}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-gold-400/35 bg-gold-500/15 py-2.5 text-xs font-bold text-gold-200"
                        >
                          <Receipt className="w-3.5 h-3.5" /> Bill
                        </button>
                        <a
                          href={`tel:${SHOP.phones[0].tel}`}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-navy-950/70 py-2.5 text-xs font-semibold text-ivory-100"
                        >
                          <Phone className="w-3.5 h-3.5 text-gold-400" /> Call
                        </a>
                        <a
                          href={buildWhatsAppUrl(
                            SHOP.phones[0].raw,
                            buildOrderWhatsAppMessage(ord)
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#25D366]/15 border border-[#25D366]/40 py-2.5 text-xs font-bold text-[#6df29c]"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Share
                        </a>
                        {ord.status === 'delivered' && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCompletedOrder(ord.code)}
                            title="Remove from my history"
                            aria-label={`Remove completed order ${ord.code} from my app`}
                            className="h-9 w-9 shrink-0 rounded-xl border border-rose-400/30 bg-rose-500/10 text-rose-300 flex items-center justify-center active:scale-95"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </motion.div>
          )}

          {/* ─── TAB 4: SHOP & RATES ─── */}
          {tab === 'shop' && (
            <motion.div
              key="shop"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="relative overflow-hidden rounded-3xl border border-gold-400/25 h-44">
                <img
                  src="./images/real-storefront.webp"
                  alt="Najam Cyber Cafe & Xerox storefront"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050E14]/90 via-[#050E14]/25 to-transparent" />
                <div className="photo-scrim-text absolute bottom-3 left-4 right-4">
                  <p className="font-display font-bold text-base text-ivory-50">
                    Najam Cyber Cafe &amp; Xerox
                  </p>
                  <p className="text-[11px] text-gold-300">Syed Mansion, Gali No. 04 · Amravati</p>
                </div>
              </div>

              {/* Appearance Toggle (Light / Dark Mode!) */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#082027] p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-display font-bold text-sm text-ivory-50">App Theme</p>
                  <p className="text-[11px] text-ivory-200/60">
                    {theme === 'light' ? 'Bright Gen-Z Mode' : 'Midnight Dark Mode'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gold-400/35 bg-gold-500/15 px-3.5 py-2 text-xs font-bold text-gold-300"
                >
                  {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                  {theme === 'light' ? 'Dark' : 'Light'}
                </button>
              </div>

              {/* Verified Live Rate Chart (Synced from Owner App!) */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#082027] p-4 space-y-2.5">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-400">
                  Live Print Rates
                </h3>
                {activeSizes.map((sz) => (
                  <div
                    key={sz.id}
                    className="flex justify-between text-xs py-1.5 border-b border-white/[0.05]"
                  >
                    <span className="text-ivory-200/85">
                      {sz.label} {sz.bwOnly ? '(B&W Only)' : sz.flatPerCopy ? '(8 copies)' : ''}
                    </span>
                    <span className="font-mono font-bold text-gold-300">
                      {sz.bwOnly || sz.flatPerCopy
                        ? `₹${sz.bwRate}`
                        : `B&W ₹${sz.bwRate} · C ₹${sz.colorTextRate}/${sz.colorPhotoRate}`}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between text-xs py-1.5 border-b border-white/[0.05]">
                  <span className="text-ivory-200/85">{bulkMin}+ A4 B&amp;W Offer</span>
                  <span className="font-mono font-bold text-brandgreen-300">₹{bulkPrice} / pg</span>
                </div>
                {activeAddOns
                  .filter((a) => a.id !== 'none')
                  .map((a) => (
                    <div
                      key={a.id}
                      className="flex justify-between text-xs py-1.5 border-b border-white/[0.05] last:border-0"
                    >
                      <span className="text-ivory-200/85">{a.label}</span>
                      <span className="font-mono font-bold text-gold-300">₹{a.price}</span>
                    </div>
                  ))}
              </div>

              {/* Shop Hours & Contact */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#082027] p-4 space-y-3">
                <div className="flex items-center gap-2.5 text-xs text-ivory-100">
                  <Clock className="w-4 h-4 text-gold-400 shrink-0" />
                  <span>Mon – Sun · 10:00 AM – 11:30 PM</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${SHOP.phones[0].tel}`}
                    className="rounded-xl border border-white/10 bg-navy-950/70 py-2.5 text-center font-mono text-xs font-bold text-ivory-50"
                  >
                    Call {SHOP.phones[0].display.replace('+91 ', '')}
                  </a>
                  <a
                    href={SHOP.mapsShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-gold-400 py-2.5 text-center text-xs font-extrabold text-navy-950"
                  >
                    Google Maps
                  </a>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Sticky Instamart-Style Cart Checkout Bar (flexbox-centered so Framer Motion transform NEVER shifts it!) */}
      <AnimatePresence>
        {tab === 'print' && files.length > 0 && !sheetOpen && !keyboardOpen && (
          <div className="fixed bottom-[82px] inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
            <motion.button
              type="button"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setSheetOpen(true)}
              className="pointer-events-auto w-full max-w-[424px] rounded-2xl bg-gradient-to-r from-brandgreen-500 to-tealbrand-500 px-4 py-3.5 text-navy-950 shadow-[0_12px_36px_rgba(34,197,94,0.42)] flex items-center justify-between active:scale-[0.98] transition"
            >
              <div className="text-left">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider opacity-85">
                  {files.length} file{files.length > 1 ? 's' : ''} · {totals.totalSheets} sheet
                  {totals.totalSheets > 1 ? 's' : ''}
                </p>
                <p className="font-mono text-lg font-extrabold leading-none">
                  ₹{formatINR(totals.totalAmount)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold">
                View Bill <ArrowRight className="w-4 h-4" />
              </span>
            </motion.button>
          </div>
        )}
      </AnimatePresence>

      {/* Slide-Up Checkout Sheet */}
      <AnimatePresence>
        {sheetOpen && (
          <div className="fixed inset-0 z-[70] flex items-end justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSheetOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Bill Summary and Checkout"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="relative z-10 w-full max-w-md rounded-t-3xl border-t border-gold-400/35 bg-[#071D24] p-5 pb-7 max-h-[88svh] overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-brandgreen-300">
                    Pickup Code: {pickupCode}
                  </p>
                  <h3 className="font-display text-xl font-bold text-ivory-50">Bill Summary</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close bill summary"
                  className="h-9 w-9 rounded-xl border border-white/10 bg-navy-950/70 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Itemized List */}
              <div className="rounded-2xl border border-white/[0.08] bg-navy-950/60 p-3.5 space-y-2">
                {computedItems.map((it) => (
                  <div key={it.id} className="flex justify-between gap-2 text-xs">
                    <span className="text-ivory-100 truncate">
                      {it.fileName}{' '}
                      <span className="text-ivory-200/50 font-mono">
                        ({it.paperSize} · {it.calc.modeLabel})
                      </span>
                    </span>
                    <span className="font-mono font-bold text-gold-300 shrink-0">
                      ₹{formatINR(it.calc.lineTotal)}
                    </span>
                  </div>
                ))}
                {totals.totalSavings > 0 && (
                  <div className="flex justify-between text-xs text-brandgreen-300 font-semibold pt-2 border-t border-white/[0.06]">
                    <span>50+ Bulk Offer Discount</span>
                    <span className="font-mono">-₹{formatINR(totals.totalSavings)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-ivory-50 pt-2 border-t border-white/10">
                  <span>To Pay at Shop</span>
                  <span className="font-mono text-gold-300">₹{formatINR(totals.totalAmount)}</span>
                </div>
              </div>

              {/* Customer Details */}
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your Name (e.g. Rohan / Ayesha)"
                  className="w-full rounded-xl border border-white/10 bg-navy-950/80 px-3.5 py-3 text-sm text-ivory-50 placeholder:text-ivory-200/35 focus:border-gold-400 focus:outline-none"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Mobile Number (Optional)"
                  className="w-full rounded-xl border border-white/10 bg-navy-950/80 px-3.5 py-3 text-sm text-ivory-50 placeholder:text-ivory-200/35 focus:border-gold-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Special note (Optional, e.g. Print page 1–5)"
                  className="w-full rounded-xl border border-white/10 bg-navy-950/80 px-3.5 py-3 text-sm text-ivory-50 placeholder:text-ivory-200/35 focus:border-gold-400 focus:outline-none"
                />

                {/* Optional Pickup Scheduler (STRICTLY capped to max 2 days!) */}
                <div className="rounded-2xl border border-tealbrand-400/25 bg-[#061A20] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ivory-50 inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-gold-400" />
                      Pickup Schedule <span className="text-[10px] text-ivory-200/50 font-normal">(Optional)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setScheduleEnabled((v) => !v)}
                      className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold border transition ${
                        scheduleEnabled
                          ? 'bg-gold-400 border-gold-400 text-navy-950'
                          : 'bg-navy-950 border-white/15 text-ivory-200/75'
                      }`}
                    >
                      {scheduleEnabled ? 'Scheduled' : 'ASAP · Set Time'}
                    </button>
                  </div>

                  {scheduleEnabled && (
                    <div className="space-y-2.5 pt-1">
                      <div className="grid grid-cols-3 gap-1.5">
                        {dateOptions.map((opt) => (
                          <button
                            key={opt.offset}
                            type="button"
                            onClick={() => setScheduleDayIdx(opt.offset)}
                            className={`rounded-xl border py-2 px-1 text-center transition ${
                              scheduleDayIdx === opt.offset
                                ? 'border-gold-400 bg-gold-500/20 text-gold-200'
                                : 'border-white/10 bg-navy-950/60 text-ivory-200/70'
                            }`}
                          >
                            <div className="text-[11px] font-bold leading-none">{opt.label}</div>
                            <div className="font-mono text-[9px] opacity-80 mt-1">
                              {opt.shortDate}
                            </div>
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          min="10:00"
                          max="23:30"
                          value={scheduleTime}
                          onChange={(e) => setScheduleTime(e.target.value)}
                          aria-label="Pickup time"
                          className="flex-1 rounded-xl border border-white/15 bg-navy-950/85 px-3 py-2 font-mono text-xs font-bold text-ivory-50 focus:border-gold-400 focus:outline-none"
                        />
                        <div className="flex gap-1">
                          {['11:00', '17:00', '20:00'].map((slot) => (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => setScheduleTime(slot)}
                              className={`rounded-lg border px-2 py-2 font-mono text-[10px] font-bold ${
                                scheduleTime === slot
                                  ? 'border-tealbrand-400 bg-tealbrand-500/20 text-tealbrand-400'
                                  : 'border-white/10 bg-navy-950 text-ivory-200/65'
                              }`}
                            >
                              {formatTime12h(slot).replace(':00 ', '')}
                            </button>
                          ))}
                        </div>
                      </div>
                      <p className="text-[10px] font-mono text-ivory-200/50">
                        Shop Hours: 10:00 AM – 11:30 PM · Max 2 days advance booking.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* COD Badge */}
              <div className="rounded-xl border border-brandgreen-400/30 bg-brandgreen-500/10 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-brandgreen-200">
                <Wallet className="w-4 h-4 shrink-0 text-brandgreen-300" />
                <span>
                  <strong>Cash / UPI at Counter (COD)</strong> — pay when collecting your print.
                </span>
              </div>

              {submitError && <p className="text-xs text-rose-300">{submitError}</p>}

              <button
                type="button"
                disabled={submitting}
                onClick={handlePlaceOrder}
                className="w-full rounded-2xl bg-gradient-to-r from-gold-400 to-brandgreen-500 py-4 text-base font-extrabold text-navy-950 shadow-gold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Sending to Shop…
                  </>
                ) : (
                  <>
                    <span>Place Order · ₹{formatINR(totals.totalAmount)}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Official Printable Bill Modal */}
      {billOrder && <BillModal order={billOrder} onClose={() => setBillOrder(null)} />}

      {/* Customer Full-Screen Image / PDF Preview Modal */}
      {previewFile && (
        <FilePreviewEditorModal
          file={previewFile}
          ownerMode={false}
          onClose={() => setPreviewFile(null)}
        />
      )}

      {/* Native 4-Tab Bottom Navigation Bar (hidden while keyboard open!) */}
      {!keyboardOpen && (
      <nav className="fixed bottom-0 inset-x-0 mx-auto w-full max-w-md sm:max-w-lg z-40 border-t border-tealbrand-400/15 bg-[#06181E]/96 backdrop-blur-xl px-2 pt-2 safe-pb">
        <div className="grid grid-cols-4 gap-1">
          {[
            { id: 'home', label: 'Home', icon: Home },
            { id: 'print', label: 'Print', icon: Printer, badge: files.length },
            { id: 'orders', label: 'Orders', icon: Package, badge: readyCount, pulse: readyCount > 0 },
            { id: 'shop', label: 'Shop', icon: Store },
          ].map((nav) => {
            const Icon = nav.icon;
            const active = tab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setTab(nav.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  active ? 'text-gold-300' : 'text-ivory-200/50 hover:text-ivory-200'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {nav.badge > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 rounded-full px-1 font-mono text-[9px] font-extrabold flex items-center justify-center text-navy-950 ${
                        nav.pulse ? 'bg-brandgreen-400 animate-pulse' : 'bg-gold-400'
                      }`}
                    >
                      {nav.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-bold mt-1">{nav.label}</span>
                {active && (
                  <span className="h-1 w-4 rounded-full bg-gold-400 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
      )}
    </div>
  );
}
