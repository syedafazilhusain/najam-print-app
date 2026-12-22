import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Cloud,
  CloudOff,
  Copy,
  Download,
  FileImage,
  FileText,
  IndianRupee,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  UploadCloud,
  Wallet,
} from 'lucide-react';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';
import {
  createCloudOrder,
  deleteCloudOrder,
  fetchCloudOrders,
  getSignedDownloadUrl,
  isSupabaseConfigured,
  mapRowToOrder,
  subscribeToCloudOrders,
  updateCloudOrderStatus,
  uploadOrderFile,
} from '../lib/supabase';
import {
  COLOR_MODES,
  LAMINATION_OPTIONS,
  PAPER_SIZES,
  SHOP_COUNTER_PIN,
  buildOrderWhatsAppMessage,
  calculateItemPricing,
  detectPdfPages,
  formatBytes,
  formatINR,
  generatePickupCode,
  loadSavedOrders,
  parseWhatsAppOrderText,
  saveOrders,
} from '../utils/pdfUtils';

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

const STATUS_STYLES = {
  pending: {
    label: 'Pending Print',
    cls: 'border-gold-400/35 bg-gold-500/15 text-gold-200',
  },
  printed: {
    label: 'Ready · Printed',
    cls: 'border-tealbrand-400/40 bg-tealbrand-500/15 text-tealbrand-400',
  },
  delivered: {
    label: 'Paid & Delivered',
    cls: 'border-brandgreen-400/40 bg-brandgreen-500/15 text-brandgreen-300',
  },
};

export default function PrintOrderStudio({ standaloneMode }) {
  const fileInputRef = useRef(null);
  const [mode, setMode] = useState(() => {
    if (standaloneMode === 'counter') return 'counter';
    if (standaloneMode === 'customer') return 'customer';
    return window.location.hash === '#counter' ? 'counter' : 'customer';
  });
  const [dragOver, setDragOver] = useState(false);

  // Shop Owner PIN lock state
  const [counterUnlocked, setCounterUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Cloud sync state
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudLive, setCloudLive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [downloadingPath, setDownloadingPath] = useState(null);

  // Active customer draft
  const [files, setFiles] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedPhoneIdx, setSelectedPhoneIdx] = useState(0);
  const [pickupCode, setPickupCode] = useState(() => generatePickupCode());
  const [submittedOrder, setSubmittedOrder] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [detectingCount, setDetectingCount] = useState(false);

  // Persistent order queue (synced with Supabase when configured, fallback localStorage)
  const [orders, setOrders] = useState(loadSavedOrders);

  // Counter matcher state
  const [searchCode, setSearchCode] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [pasteFeedback, setPasteFeedback] = useState(null);

  useEffect(() => {
    saveOrders(orders);
  }, [orders]);

  // Fetch orders from Supabase & subscribe to Realtime updates
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;

    const loadCloud = async () => {
      setCloudLoading(true);
      const { data, error } = await fetchCloudOrders();
      if (!active) return;
      setCloudLoading(false);
      if (!error && Array.isArray(data)) {
        setCloudLive(true);
        setOrders(data);
      }
    };

    loadCloud();

    const unsubscribe = subscribeToCloudOrders((payload) => {
      setCloudLive(true);
      if (payload.eventType === 'INSERT' && payload.new) {
        const incoming = mapRowToOrder(payload.new);
        setOrders((prev) => {
          if (prev.some((o) => o.code === incoming.code)) return prev;
          return [incoming, ...prev];
        });
      } else if (payload.eventType === 'UPDATE' && payload.new) {
        const updated = mapRowToOrder(payload.new);
        setOrders((prev) => prev.map((o) => (o.code === updated.code ? updated : o)));
      } else if (payload.eventType === 'DELETE' && payload.old) {
        setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Listen for #counter hash so shop owner can bookmark / install /#counter directly!
  useEffect(() => {
    if (standaloneMode) return;
    const onHash = () => {
      if (window.location.hash === '#counter') {
        setMode('counter');
        document.getElementById('order-studio')?.scrollIntoView({ behavior: 'smooth' });
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [standaloneMode]);

  const handleFilesAdded = async (fileList) => {
    const incoming = Array.from(fileList || []).filter((file) => {
      const type = file.type || '';
      const name = file.name.toLowerCase();
      return (
        type === 'application/pdf' ||
        name.endsWith('.pdf') ||
        type.startsWith('image/') ||
        /\.(jpg|jpeg|png|webp)$/i.test(name)
      );
    });
    if (!incoming.length) return;

    setSubmittedOrder(null);
    setDetectingCount(true);

    const processed = await Promise.all(
      incoming.map(async (file) => {
        const isPdf =
          file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        let pageInfo = { count: 1, detected: true };
        if (isPdf) {
          pageInfo = await detectPdfPages(file);
        }
        const previewUrl = !isPdf ? await readFileAsDataUrl(file) : null;
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fileName: file.name,
          fileSize: file.size,
          fileType: isPdf ? 'pdf' : 'image',
          rawFile: file, // Kept in memory so we can upload directly to Supabase Storage!
          previewUrl,
          pages: pageInfo.count,
          pageAutoDetected: isPdf ? pageInfo.detected : true,
          paperSize: 'A4',
          colorMode: isPdf ? 'bw' : 'color-photo',
          sides: 'single',
          copies: 1,
          lamination: 'none',
        };
      })
    );

    setFiles((prev) => [...prev, ...processed]);
    setDetectingCount(false);
  };

  const updateFile = (id, patch) => {
    setSubmittedOrder(null);
    setFiles((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        if (patch.paperSize === 'A3') {
          next.colorMode = 'bw'; // Shop rule: A3 is B&W only!
        } else if (patch.paperSize === 'Passport-4x6') {
          next.colorMode = 'color-photo';
          next.sides = 'single';
          next.pages = 1;
        }
        return next;
      })
    );
  };

  const removeFile = (id) => {
    setSubmittedOrder(null);
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  // Sum all B&W A4 prints across the order so bulk 50+ offer applies automatically!
  const totalBwA4InOrder = useMemo(() => {
    return files.reduce((sum, f) => {
      if (f.paperSize === 'A4' && (f.colorMode === 'bw' || !f.colorMode)) {
        const p = Math.max(1, parseInt(f.pages, 10) || 1);
        const c = Math.max(1, parseInt(f.copies, 10) || 1);
        return sum + p * c;
      }
      return sum;
    }, 0);
  }, [files]);

  const computedItems = useMemo(
    () =>
      files.map((f) => ({
        ...f,
        calc: calculateItemPricing(f, totalBwA4InOrder),
      })),
    [files, totalBwA4InOrder]
  );

  const billTotals = useMemo(() => {
    let totalAmount = 0;
    let totalImpressions = 0;
    let totalSheets = 0;
    let totalSavings = 0;
    let hasQuoteItem = false;
    let hasUnverifiedSize = false;

    computedItems.forEach((item) => {
      totalAmount += item.calc.lineTotal;
      totalImpressions += item.calc.totalImpressions;
      totalSheets += item.calc.totalSheets;
      totalSavings += item.calc.bulkSavings || 0;
      if (item.calc.needsQuote) hasQuoteItem = true;
      const sz = PAPER_SIZES.find((s) => s.id === item.paperSize);
      if (sz && !sz.verified) hasUnverifiedSize = true;
    });

    return {
      totalAmount,
      totalImpressions,
      totalSheets,
      totalSavings,
      hasQuoteItem,
      hasUnverifiedSize,
      isBulk50: totalBwA4InOrder >= 50,
    };
  }, [computedItems, totalBwA4InOrder]);

  const activePhone = SHOP.phones[selectedPhoneIdx];

  const currentOrderObject = useMemo(() => {
    const now = new Date();
    const dateLabel = now.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      code: pickupCode,
      customerName: customerName.trim() || 'Walk-in Customer',
      customerPhone: customerPhone.trim(),
      notes: notes.trim(),
      paymentMode: 'COD',
      dateLabel,
      createdAt: now.toISOString(),
      status: 'pending',
      sentToPhone: activePhone.display,
      items: computedItems.map(({ previewUrl, ...rest }) => rest),
      ...billTotals,
    };
  }, [
    pickupCode,
    customerName,
    customerPhone,
    notes,
    activePhone.display,
    computedItems,
    billTotals,
  ]);

  const handleConfirmAndSend = async (sendWhatsApp = true) => {
    if (files.length === 0 || submitting) return;
    setSubmitError('');
    setSubmitting(true);

    try {
      let enrichedItems = computedItems.map(({ previewUrl, rawFile, ...rest }) => rest);

      // Upload actual PDF/image files to Supabase Storage when configured
      if (isSupabaseConfigured) {
        const uploaded = await Promise.all(
          computedItems.map(async (item) => {
            const { previewUrl, rawFile, ...rest } = item;
            if (!rawFile) return rest;
            const res = await uploadOrderFile(pickupCode, rawFile);
            if (res?.storagePath) {
              return { ...rest, storagePath: res.storagePath };
            }
            return rest;
          })
        );
        enrichedItems = uploaded;
      }

      let orderToSave = {
        ...currentOrderObject,
        items: enrichedItems,
        synced: false,
      };

      if (isSupabaseConfigured) {
        const { data: cloudRow, error } = await createCloudOrder(orderToSave);
        if (!error && cloudRow) {
          orderToSave = cloudRow;
        } else if (error) {
          setSubmitError(`Saved locally (Cloud sync warning: ${error})`);
        }
      }

      setOrders((prev) => {
        const exists = prev.some((o) => o.code === orderToSave.code);
        if (exists) {
          return prev.map((o) => (o.code === orderToSave.code ? orderToSave : o));
        }
        return [orderToSave, ...prev];
      });
      setSubmittedOrder(orderToSave);

      if (sendWhatsApp) {
        const message = buildOrderWhatsAppMessage(orderToSave);
        const waUrl = buildWhatsAppUrl(activePhone.raw, message);
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadCloudFile = async (storagePath, fileName) => {
    if (!storagePath) return;
    setDownloadingPath(storagePath);
    try {
      const signedUrl = await getSignedDownloadUrl(storagePath, fileName);
      if (signedUrl) {
        window.open(signedUrl, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setDownloadingPath(null);
    }
  };

  const handleCopyCode = async (codeToCopy) => {
    try {
      await navigator.clipboard.writeText(codeToCopy);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyFullBill = async () => {
    try {
      const msg = buildOrderWhatsAppMessage(submittedOrder || currentOrderObject);
      await navigator.clipboard.writeText(msg);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleStartNewOrder = () => {
    setFiles([]);
    setNotes('');
    setSubmittedOrder(null);
    setPickupCode(generatePickupCode());
  };

  const handleUnlockCounter = (e) => {
    e.preventDefault();
    if (pinInput.trim() === SHOP_COUNTER_PIN) {
      setCounterUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('Incorrect PIN. Default owner PIN is 1234 (changeable in pdfUtils.js).');
    }
  };

  const handleUpdateOrderStatus = async (code, status) => {
    setOrders((prev) => prev.map((o) => (o.code === code ? { ...o, status } : o)));
    if (isSupabaseConfigured) {
      await updateCloudOrderStatus(code, status);
    }
  };

  const handleDeleteOrder = async (code) => {
    const target = orders.find((o) => o.code === code);
    setOrders((prev) => prev.filter((o) => o.code !== code));
    if (isSupabaseConfigured) {
      await deleteCloudOrder(code, target?.items || []);
    }
  };

  const handleImportWhatsAppText = () => {
    const parsed = parseWhatsAppOrderText(pasteText);
    if (!parsed) {
      setPasteFeedback({
        ok: false,
        text: 'Could not find a PICKUP CODE or TOTAL in that text. Paste the full WhatsApp bill message.',
      });
      return;
    }

    const exists = orders.find((o) => o.code === parsed.code);
    if (exists) {
      setSearchCode(parsed.code);
      setPasteFeedback({
        ok: true,
        text: `Matched existing order ${parsed.code} (${exists.customerName} · ₹${formatINR(exists.totalAmount)}).`,
      });
    } else {
      const importedOrder = {
        code: parsed.code,
        customerName: parsed.customerName,
        customerPhone: parsed.customerPhone,
        paymentMode: 'COD',
        notes: 'Imported from WhatsApp message',
        dateLabel: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAt: new Date().toISOString(),
        status: 'pending',
        sentToPhone: SHOP.phones[0].display,
        totalAmount: parsed.totalAmount,
        totalImpressions: 0,
        totalSheets: 0,
        importedRaw: parsed.rawText,
        items: [],
      };
      setOrders((prev) => [importedOrder, ...prev]);
      setSearchCode(parsed.code);
      setPasteFeedback({
        ok: true,
        text: `Imported & verified ${parsed.code} — ₹${formatINR(parsed.totalAmount)} (${parsed.customerName}).`,
      });
    }
    setPasteText('');
  };

  const counterStats = useMemo(() => {
    const pending = orders.filter((o) => o.status === 'pending').length;
    const printed = orders.filter((o) => o.status === 'printed').length;
    const deliveredRevenue = orders
      .filter((o) => o.status === 'delivered')
      .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    return { total: orders.length, pending, printed, deliveredRevenue };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchCode.trim().toUpperCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.code.toUpperCase().includes(q) ||
        (o.customerName || '').toUpperCase().includes(q) ||
        (o.customerPhone || '').includes(q)
    );
  }, [orders, searchCode]);

  const exactMatch = useMemo(() => {
    const q = searchCode.trim().toUpperCase();
    if (!q || q.length < 4) return null;
    return orders.find((o) => o.code.toUpperCase() === q) || null;
  }, [orders, searchCode]);

  return (
    <section id="order-studio" className="relative py-20 sm:py-28">
      <div
        className="pointer-events-none absolute left-1/4 top-20 -z-10 h-[420px] w-[520px] rounded-full opacity-20 blur-[140px]"
        style={{ background: 'radial-gradient(circle, #14B8A6 0%, transparent 70%)' }}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Heading + Dual Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.24em] text-brandgreen-400 mb-3">
              <Wallet className="w-3.5 h-3.5" />
              Pay at Counter (COD) · Instant Code
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-ivory-50 leading-[1.08]">
              Upload, Choose Print &amp;{' '}
              <span className="text-gold-gradient">Get Pickup Code</span>
            </h2>
            <p className="mt-3 max-w-2xl text-base text-ivory-200/75">
              Upload PDF or images · <strong className="text-ivory-50">A4 B&amp;W ₹2</strong>{' '}
              <span className="text-brandgreen-300 font-semibold">(50+ = ₹1.5 Offer!)</span> ·{' '}
              <strong className="text-ivory-50">Color Text ₹5</strong> ·{' '}
              <strong className="text-ivory-50">Color Photo ₹10</strong> ·{' '}
              <strong className="text-ivory-50">A3 B&amp;W ₹5</strong> ·{' '}
              <strong className="text-ivory-50">Passport 4×6 ₹50 (8 copies)</strong> ·{' '}
              <strong className="text-ivory-50">Lamination ₹15</strong>.
            </p>
          </div>

          {!standaloneMode && (
            <div className="inline-flex rounded-2xl border border-tealbrand-400/25 bg-navy-950/75 p-1.5 backdrop-blur-md self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setMode('customer')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all ${
                  mode === 'customer'
                    ? 'bg-gold-400 text-navy-950 shadow-gold'
                    : 'text-ivory-200/75 hover:text-ivory-50'
                }`}
              >
                <UploadCloud className="w-4 h-4" />
                Customer App
              </button>
              <button
                type="button"
                onClick={() => setMode('counter')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all ${
                  mode === 'counter'
                    ? 'bg-brandgreen-500 text-navy-950 shadow-lg'
                    : 'text-ivory-200/75 hover:text-ivory-50'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                Shop Counter
                {orders.length > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      mode === 'counter'
                        ? 'bg-navy-950/20 text-navy-950'
                        : 'bg-brandgreen-500/20 text-brandgreen-300'
                    }`}
                  >
                    {orders.length}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>

        {/* 4-Step Flow */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
          {[
            { num: '01', label: 'Upload PDF / Image', sub: 'Auto-counts PDF pages' },
            { num: '02', label: 'Pick Size & Color', sub: 'Text ₹5 · Photo ₹10 · A3 B&W ₹5' },
            { num: '03', label: 'Bill & Pickup Code', sub: '50+ B&W auto ₹1.5 offer!' },
            { num: '04', label: 'Pay at Counter (COD)', sub: 'Match code & collect print' },
          ].map((step) => (
            <div
              key={step.num}
              className="rounded-2xl border border-tealbrand-400/15 bg-navy-900/50 px-4 py-3 flex items-center gap-3"
            >
              <span className="font-mono text-xs font-bold text-gold-400 bg-gold-500/10 border border-gold-400/25 rounded-lg px-2 py-1">
                {step.num}
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-ivory-50 truncate">
                  {step.label}
                </div>
                <div className="text-[11px] text-ivory-200/55 truncate">{step.sub}</div>
              </div>
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {mode === 'customer' ? (
            <motion.div
              key="customer-mode"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
            >
              {/* LEFT: Upload Dropzone + Per-File Config */}
              <div className="lg:col-span-7 space-y-5">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    handleFilesAdded(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`group cursor-pointer rounded-3xl border-2 border-dashed p-8 sm:p-10 text-center transition-all duration-300 ${
                    dragOver
                      ? 'border-gold-400 bg-gold-500/10 scale-[1.01]'
                      : 'border-tealbrand-400/35 bg-navy-900/55 hover:border-gold-400/60 hover:bg-navy-800/65'
                  }`}
                >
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
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-gold-400/30 bg-gradient-to-br from-gold-500/20 to-brandgreen-500/15 text-gold-300 transition-transform duration-300 group-hover:scale-110">
                    <UploadCloud className="w-8 h-8" />
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-ivory-50">
                    Drop PDF or Images Here — or Tap to Select
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-ivory-200/65">
                    Supports multiple files:{' '}
                    <span className="font-mono text-tealbrand-400">PDF · JPG · PNG · WEBP</span>
                  </p>
                  {detectingCount && (
                    <p className="mt-3 font-mono text-xs text-gold-300 animate-pulse">
                      Reading file &amp; detecting PDF pages…
                    </p>
                  )}
                </div>

                {/* Live Bulk Offer Progress Bar */}
                {totalBwA4InOrder > 0 && (
                  <div
                    className={`rounded-2xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
                      totalBwA4InOrder >= 50
                        ? 'border-brandgreen-400/45 bg-brandgreen-500/12 text-brandgreen-200'
                        : 'border-gold-400/25 bg-gold-500/[0.06] text-gold-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      {totalBwA4InOrder >= 50 ? (
                        <span>
                          <strong>50+ Bulk Offer Unlocked!</strong> All A4 B&amp;W pages are now{' '}
                          <strong>₹1.5/page</strong> (saved ₹{formatINR(billTotals.totalSavings)}).
                        </span>
                      ) : (
                        <span>
                          Add <strong>{50 - totalBwA4InOrder}</strong> more A4 B&amp;W page(s) to
                          unlock automatic <strong>₹1.5/page</strong> bulk offer!
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-bold shrink-0">{totalBwA4InOrder}/50</span>
                  </div>
                )}

                {/* Uploaded File Cards */}
                {computedItems.length > 0 && (
                  <div className="space-y-4">
                    {computedItems.map((item, idx) => {
                      const sizeObj =
                        PAPER_SIZES.find((s) => s.id === item.paperSize) || PAPER_SIZES[0];
                      return (
                        <div
                          key={item.id}
                          className="glass-panel rounded-3xl p-5 sm:p-6 shadow-card"
                        >
                          <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
                            <div className="flex items-center gap-3.5 min-w-0">
                              {item.previewUrl ? (
                                <img
                                  src={item.previewUrl}
                                  alt={item.fileName}
                                  className="h-14 w-14 shrink-0 rounded-xl object-cover border border-tealbrand-400/30 bg-navy-950"
                                />
                              ) : (
                                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-gold-400/30 bg-gold-500/10 text-gold-300">
                                  {item.fileType === 'pdf' ? (
                                    <FileText className="w-7 h-7" />
                                  ) : (
                                    <FileImage className="w-7 h-7" />
                                  )}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[10px] uppercase tracking-wider text-gold-300 bg-gold-500/10 px-2 py-0.5 rounded-full">
                                    File {idx + 1}
                                  </span>
                                  <span className="font-mono text-[11px] text-ivory-200/50">
                                    {formatBytes(item.fileSize)}
                                  </span>
                                  {item.calc.bulkOfferApplied && (
                                    <span className="font-mono text-[10px] font-bold text-brandgreen-300 bg-brandgreen-500/15 border border-brandgreen-400/30 px-2 py-0.5 rounded-full">
                                      ₹1.5 Offer Applied
                                    </span>
                                  )}
                                </div>
                                <p className="font-semibold text-sm sm:text-base text-ivory-50 truncate mt-1">
                                  {item.fileName}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-lg font-bold text-gold-300 tabular-nums">
                                ₹{formatINR(item.calc.lineTotal)}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeFile(item.id)}
                                title="Remove file"
                                aria-label={`Remove ${item.fileName}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-navy-950/60 text-ivory-200/65 hover:border-rose-400/50 hover:text-rose-300 transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Paper Size Picker */}
                          <div className="mt-4">
                            <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-ivory-200/60 mb-2">
                              Paper Size
                            </label>
                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                              {PAPER_SIZES.map((sz) => {
                                const active = item.paperSize === sz.id;
                                const previewRate = sz.bwOnly
                                  ? sz.bwRate
                                  : sz.flatPerCopy
                                  ? sz.bwRate
                                  : item.colorMode === 'color-photo'
                                  ? sz.colorPhotoRate
                                  : item.colorMode === 'color-text'
                                  ? sz.colorTextRate
                                  : sz.bwRate;
                                return (
                                  <button
                                    key={sz.id}
                                    type="button"
                                    onClick={() => updateFile(item.id, { paperSize: sz.id })}
                                    className={`rounded-xl border px-2 py-2 text-center transition-all ${
                                      active
                                        ? 'border-gold-400 bg-gold-500/20 text-gold-200 shadow-sm'
                                        : 'border-white/10 bg-navy-950/50 text-ivory-200/70 hover:border-tealbrand-400/40'
                                    }`}
                                  >
                                    <div className="text-xs font-bold leading-tight">{sz.label}</div>
                                    <div className="font-mono text-[10px] opacity-85 mt-0.5">
                                      ₹{previewRate}
                                      {sz.bwOnly ? ' B&W' : sz.flatPerCopy ? '/8pc' : ''}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                            {sizeObj.bwOnly && (
                              <p className="mt-1.5 text-[11px] font-mono text-gold-300">
                                ℹ️ A3 prints are Black &amp; White only at ₹5/page.
                              </p>
                            )}
                            {sizeObj.flatPerCopy && (
                              <p className="mt-1.5 text-[11px] font-mono text-brandgreen-300">
                                ✓ Passport 4×6 Sheet: 8 glossy passport copies per sheet for ₹50!
                              </p>
                            )}
                          </div>

                          {/* Color Mode (3 distinct options matching new rate chart!) */}
                          <div className="mt-4">
                            <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-ivory-200/60 mb-2">
                              Print Type / Color
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {COLOR_MODES.map((cm) => {
                                const disabled =
                                  (sizeObj.bwOnly && cm.id !== 'bw') ||
                                  (sizeObj.colorForced && cm.id !== sizeObj.colorForced);
                                const active = item.calc.effectiveMode === cm.id;
                                const modePrice =
                                  cm.id === 'color-photo'
                                    ? sizeObj.colorPhotoRate
                                    : cm.id === 'color-text'
                                    ? sizeObj.colorTextRate
                                    : sizeObj.id === 'A4' && totalBwA4InOrder >= 50
                                    ? 1.5
                                    : sizeObj.bwRate;
                                return (
                                  <button
                                    key={cm.id}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => updateFile(item.id, { colorMode: cm.id })}
                                    className={`rounded-xl border px-3 py-2.5 text-left transition-all disabled:opacity-30 disabled:cursor-not-allowed ${
                                      active
                                        ? cm.id === 'bw'
                                          ? 'border-ivory-50 bg-ivory-50 text-navy-950'
                                          : cm.id === 'color-text'
                                          ? 'border-tealbrand-400 bg-tealbrand-500/25 text-ivory-50'
                                          : 'border-brandgreen-400 bg-gradient-to-r from-gold-400 to-brandgreen-400 text-navy-950'
                                        : 'border-white/10 bg-navy-950/50 text-ivory-200/75 hover:border-white/30'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between text-xs font-bold">
                                      <span>{cm.label}</span>
                                      <span className="font-mono">₹{modePrice}</span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Sides, Pages, Copies & Finishing */}
                          <div className="mt-4 grid grid-cols-2 sm:grid-cols-12 gap-3 items-end">
                            {!sizeObj.flatPerCopy && (
                              <div className="sm:col-span-3">
                                <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-ivory-200/60 mb-1.5">
                                  Sides
                                </label>
                                <div className="grid grid-cols-2 gap-1">
                                  <button
                                    type="button"
                                    onClick={() => updateFile(item.id, { sides: 'single' })}
                                    className={`h-9 rounded-lg border text-[11px] font-semibold transition ${
                                      item.sides === 'single'
                                        ? 'border-tealbrand-400 bg-tealbrand-500/20 text-tealbrand-400'
                                        : 'border-white/10 bg-navy-950 text-ivory-200/65'
                                    }`}
                                  >
                                    1-Side
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateFile(item.id, { sides: 'double' })}
                                    className={`h-9 rounded-lg border text-[11px] font-semibold transition ${
                                      item.sides === 'double'
                                        ? 'border-tealbrand-400 bg-tealbrand-500/20 text-tealbrand-400'
                                        : 'border-white/10 bg-navy-950 text-ivory-200/65'
                                    }`}
                                  >
                                    2-Side
                                  </button>
                                </div>
                              </div>
                            )}

                            {!sizeObj.flatPerCopy && (
                              <div className="sm:col-span-3">
                                <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-ivory-200/60 mb-1.5">
                                  Pages
                                </label>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateFile(item.id, { pages: Math.max(1, item.pages - 1) })
                                    }
                                    className="h-9 w-8 flex items-center justify-center rounded-lg border border-white/10 bg-navy-950 text-ivory-100"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <input
                                    type="number"
                                    min="1"
                                    max="2000"
                                    value={item.pages}
                                    onChange={(e) =>
                                      updateFile(item.id, {
                                        pages: Math.max(1, parseInt(e.target.value, 10) || 1),
                                      })
                                    }
                                    className="h-9 w-full min-w-[38px] rounded-lg border border-white/10 bg-navy-950 text-center font-mono text-sm font-bold text-ivory-50 focus:border-gold-400 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => updateFile(item.id, { pages: item.pages + 1 })}
                                    className="h-9 w-8 flex items-center justify-center rounded-lg border border-gold-400/35 bg-gold-500/15 text-gold-300"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className={sizeObj.flatPerCopy ? 'col-span-2 sm:col-span-5' : 'sm:col-span-3'}>
                              <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-ivory-200/60 mb-1.5">
                                {sizeObj.flatPerCopy ? '4×6 Sheets (×8 copies)' : 'Copies'}
                              </label>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateFile(item.id, { copies: Math.max(1, item.copies - 1) })
                                  }
                                  className="h-9 w-8 flex items-center justify-center rounded-lg border border-white/10 bg-navy-950 text-ivory-100"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min="1"
                                  max="500"
                                  value={item.copies}
                                  onChange={(e) =>
                                    updateFile(item.id, {
                                      copies: Math.max(1, parseInt(e.target.value, 10) || 1),
                                    })
                                  }
                                  className="h-9 w-full min-w-[38px] rounded-lg border border-white/10 bg-navy-950 text-center font-mono text-sm font-bold text-ivory-50 focus:border-gold-400 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateFile(item.id, { copies: item.copies + 1 })}
                                  className="h-9 w-8 flex items-center justify-center rounded-lg border border-gold-400/35 bg-gold-500/15 text-gold-300"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className={sizeObj.flatPerCopy ? 'col-span-2 sm:col-span-7' : 'sm:col-span-3'}>
                              <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-ivory-200/60 mb-1.5">
                                Lamination
                              </label>
                              <select
                                value={item.lamination}
                                onChange={(e) =>
                                  updateFile(item.id, { lamination: e.target.value })
                                }
                                className="h-9 w-full rounded-lg border border-white/10 bg-navy-950 px-2.5 text-xs text-ivory-50 focus:border-gold-400 focus:outline-none"
                              >
                                {LAMINATION_OPTIONS.map((opt) => (
                                  <option key={opt.id} value={opt.id} className="bg-navy-950">
                                    {opt.label}
                                    {opt.per === 'sheet' ? ` (+₹${opt.price})` : ''}
                                    {opt.per === 'copy' ? ` (+₹${opt.price})` : ''}
                                    {opt.per === 'quote' ? ' (Quote)' : ''}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="mt-3 pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ivory-200/65">
                            <span>
                              {item.calc.flatPerCopy
                                ? `${item.calc.copies} sheet(s) = ${item.calc.copies * 8} passport photos`
                                : `${item.calc.pages}p × ${item.calc.copies} = ${item.calc.totalImpressions} print${item.calc.totalImpressions > 1 ? 's' : ''} (${item.calc.totalSheets} sheet${item.calc.totalSheets > 1 ? 's' : ''})`}
                            </span>
                            <span>
                              @ ₹{formatINR(item.calc.unitRate)}
                              {item.calc.lamCost > 0 ? ` + Lam ₹${formatINR(item.calc.lamCost)}` : ''}
                              {item.calc.bulkSavings > 0
                                ? ` · Saved ₹${formatINR(item.calc.bulkSavings)}`
                                : ''}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Customer Info */}
                <div className="glass-panel rounded-3xl p-5 sm:p-6">
                  <h3 className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold-400 mb-4">
                    Customer Details (For Pickup Verification)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] text-ivory-200/65 mb-1">
                        Your Name
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Sameer / Priya"
                        className="w-full rounded-xl border border-white/10 bg-navy-950/75 px-3.5 py-2.5 text-sm text-ivory-50 placeholder:text-ivory-200/30 focus:border-gold-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ivory-200/65 mb-1">
                        Mobile Number (Optional)
                      </label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="e.g. 98765 43210"
                        className="w-full rounded-xl border border-white/10 bg-navy-950/75 px-3.5 py-2.5 text-sm text-ivory-50 placeholder:text-ivory-200/30 focus:border-gold-400 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-ivory-200/65 mb-1">
                        Extra Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g. Print pages 1-5 only, urgent pickup at 5 PM"
                        className="w-full rounded-xl border border-white/10 bg-navy-950/75 px-3.5 py-2.5 text-sm text-ivory-50 placeholder:text-ivory-200/30 focus:border-gold-400 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT: Sticky Official Bill & Pickup Code */}
              <div className="lg:col-span-5 lg:sticky lg:top-24">
                <div className="glass-gold rounded-3xl p-6 sm:p-7 shadow-gold-lg">
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-gold-400/20">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-11 w-[108px] shrink-0 overflow-hidden rounded-xl border border-tealbrand-400/35 bg-[#061D23]">
                        <img
                          src="/images/shop-logo.png"
                          alt="Najam Online Workshop"
                          className="h-full w-full object-cover object-center scale-[1.28]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-sm text-ivory-50 truncate">
                          Print Order Bill
                        </p>
                        <p className="font-mono text-[10px] text-brandgreen-300 uppercase tracking-wider">
                          COD · Pay at Counter
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPickupCode(generatePickupCode())}
                      title="Generate new pickup code"
                      className="rounded-xl border border-white/10 bg-navy-950/60 p-2 text-ivory-200/70 hover:border-gold-400/40 hover:text-gold-300 transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Unique Pickup Code */}
                  <div className="mt-4 rounded-2xl border border-dashed border-brandgreen-400/50 bg-gradient-to-r from-[#071B22] via-navy-950 to-[#09242B] p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-brandgreen-300">
                        Your Unique Pickup Code
                      </p>
                      <div className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.08em] text-gold-gradient mt-0.5">
                        {submittedOrder ? submittedOrder.code : pickupCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyCode(submittedOrder ? submittedOrder.code : pickupCode)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-brandgreen-400/35 bg-brandgreen-500/15 px-3 py-2 font-mono text-[11px] font-semibold text-brandgreen-300 hover:bg-brandgreen-500 hover:text-navy-950 transition"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCode ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  {/* Items */}
                  <div className="my-5 max-h-56 overflow-y-auto pr-1 space-y-2.5">
                    {computedItems.length === 0 ? (
                      <div className="py-6 text-center rounded-2xl border border-white/[0.06] bg-navy-950/40 px-4">
                        <p className="text-sm font-medium text-ivory-200/70">No files added yet</p>
                        <p className="text-xs text-ivory-200/45 mt-1">
                          Upload a PDF or image to calculate your live bill &amp; pickup code.
                        </p>
                      </div>
                    ) : (
                      computedItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-white/[0.07] bg-navy-950/55 px-3.5 py-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-semibold text-ivory-50 truncate">
                              {item.fileName}
                            </span>
                            <span className="font-mono text-sm font-bold text-gold-300 tabular-nums shrink-0">
                              ₹{formatINR(item.calc.lineTotal)}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-ivory-200/60">
                            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-ivory-100">
                              {item.paperSize}
                            </span>
                            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-ivory-100">
                              {item.calc.modeLabel}
                            </span>
                            {item.calc.bulkOfferApplied && (
                              <span className="rounded bg-brandgreen-500/20 px-1.5 py-0.5 text-brandgreen-300 font-semibold">
                                ₹1.5 Offer
                              </span>
                            )}
                            {item.lamination !== 'none' && (
                              <span className="text-tealbrand-400">+ {item.calc.lamLabel}</span>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {billTotals.totalSavings > 0 && (
                    <div className="mb-3 flex items-center justify-between rounded-xl border border-brandgreen-400/35 bg-brandgreen-500/12 px-3.5 py-2.5 text-xs text-brandgreen-200">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Sparkles className="w-3.5 h-3.5 text-brandgreen-300" />
                        50+ B&amp;W Bulk Offer Applied
                      </span>
                      <span className="font-mono font-bold text-brandgreen-300">
                        -₹{formatINR(billTotals.totalSavings)}
                      </span>
                    </div>
                  )}

                  {billTotals.hasUnverifiedSize && (
                    <p className="mb-3 flex items-start gap-1.5 text-[11px] text-gold-200/80">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-gold-400" />
                      Legal/A5 rates are estimated; confirm final price at counter.
                    </p>
                  )}

                  {/* Grand Total */}
                  <div className="rounded-2xl border border-tealbrand-400/25 bg-navy-950/80 p-4 flex items-baseline justify-between mb-4">
                    <div>
                      <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-ivory-200/60">
                        Pay at Counter ({billTotals.totalSheets} sheet{billTotals.totalSheets !== 1 ? 's' : ''})
                      </span>
                      <span className="text-[10px] text-brandgreen-300">
                        Cash or UPI at shop pickup
                      </span>
                    </div>
                    <span className="font-mono text-3xl sm:text-4xl font-bold text-logo-amber tabular-nums">
                      ₹{formatINR(billTotals.totalAmount)}
                    </span>
                  </div>

                  {/* Send To Number */}
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    {SHOP.phones.map((phone, idx) => (
                      <button
                        key={phone.raw}
                        type="button"
                        onClick={() => setSelectedPhoneIdx(idx)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          selectedPhoneIdx === idx
                            ? 'border-gold-400/60 bg-gold-500/15 text-gold-200'
                            : 'border-white/10 bg-navy-950/50 text-ivory-200/70 hover:border-white/25'
                        }`}
                      >
                        <div className="font-mono text-[11px] font-semibold">{phone.display}</div>
                        <div className="text-[10px] opacity-70 truncate">{phone.label}</div>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleConfirmAndSend(false)}
                    disabled={files.length === 0 || submitting}
                    className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-gold-400 to-brandgreen-500 px-5 py-4 text-sm sm:text-base font-bold text-navy-950 shadow-gold transition-all hover:brightness-110 hover:-translate-y-0.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 mb-2.5"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Uploading File &amp; Syncing Order…</span>
                      </>
                    ) : (
                      <>
                        <Cloud className="w-5 h-5" />
                        <span>Place Order &amp; Send to Shop Desk</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConfirmAndSend(true)}
                    disabled={files.length === 0 || submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#25D366]/45 bg-[#25D366]/15 px-5 py-3 text-xs sm:text-sm font-bold text-[#6df29c] transition-all hover:bg-[#25D366] hover:text-navy-950 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Also Send Bill on WhatsApp</span>
                  </button>

                  {submitError && (
                    <p className="mt-2 text-center text-[11px] text-amber-300">{submitError}</p>
                  )}

                  <p className="mt-2.5 text-center text-[11px] text-ivory-200/65 flex items-center justify-center gap-1.5">
                    {isSupabaseConfigured ? (
                      <>
                        <Cloud className="w-3.5 h-3.5 text-brandgreen-300 shrink-0" />
                        <span>
                          Files upload straight to shop counter · Pay Cash/UPI on pickup!
                        </span>
                      </>
                    ) : (
                      <span>
                        No online payment required — attach your file in WhatsApp &amp; pay at counter!
                      </span>
                    )}
                  </p>

                  {submittedOrder && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-4 rounded-2xl border border-brandgreen-400/45 bg-brandgreen-500/12 p-4 text-xs text-brandgreen-100"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-brandgreen-300 mb-1.5">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          Order Saved! Code: {submittedOrder.code}
                        </span>
                        {submittedOrder.synced && (
                          <span className="rounded-full bg-brandgreen-500/20 border border-brandgreen-400/40 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider">
                            Live Synced
                          </span>
                        )}
                      </div>
                      <p className="text-ivory-100/80 leading-relaxed">
                        Show code <strong className="text-gold-300">{submittedOrder.code}</strong> at
                        Syed Mansion counter to collect &amp; pay{' '}
                        <strong>₹{formatINR(submittedOrder.totalAmount)}</strong> (COD).
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleCopyFullBill}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-navy-950/60 px-2.5 py-1.5 font-mono text-[11px] text-ivory-100 hover:border-gold-400/40"
                        >
                          <Copy className="w-3 h-3" /> Copy Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-navy-950/60 px-2.5 py-1.5 font-mono text-[11px] text-ivory-100 hover:border-gold-400/40"
                        >
                          <Printer className="w-3 h-3" /> Print Receipt
                        </button>
                        <button
                          type="button"
                          onClick={handleStartNewOrder}
                          className="inline-flex items-center gap-1 rounded-lg border border-gold-400/35 bg-gold-500/15 px-2.5 py-1.5 font-mono text-[11px] text-gold-200 hover:bg-gold-500/25"
                        >
                          New Order
                        </button>
                      </div>
                    </motion.div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : !counterUnlocked ? (
            /* SHOP OWNER PIN LOCK SCREEN */
            <motion.div
              key="counter-lock"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="mx-auto max-w-md glass-gold rounded-3xl p-8 text-center shadow-gold-lg"
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-400/35 bg-gold-500/15 text-gold-300">
                <Lock className="w-7 h-7" />
              </div>
              <h3 className="font-display text-2xl font-bold text-ivory-50">
                Shop Counter Desk
              </h3>
              <p className="mt-2 text-xs text-ivory-200/70">
                Owner-only panel to match pickup codes, track printed orders, and log Cash/UPI
                collections. Bookmark <span className="font-mono text-gold-300">/#counter</span> on
                your shop phone to install it separately!
              </p>

              <form onSubmit={handleUnlockCounter} className="mt-6 space-y-3">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter Owner PIN (default: 1234)"
                  className="w-full rounded-2xl border border-gold-400/35 bg-navy-950/85 px-4 py-3.5 text-center font-mono text-lg tracking-[0.3em] text-ivory-50 placeholder:text-xs placeholder:tracking-normal placeholder:text-ivory-200/35 focus:border-gold-400 focus:outline-none"
                />
                {pinError && <p className="text-xs text-rose-300">{pinError}</p>}
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-gold-400 to-brandgreen-500 py-3.5 text-sm font-bold text-navy-950 shadow-gold hover:brightness-110 transition"
                >
                  <Unlock className="w-4 h-4" />
                  Unlock Shop Desk
                </button>
              </form>
            </motion.div>
          ) : (
            /* UNLOCKED SHOP OWNER COUNTER DASHBOARD */
            <motion.div
              key="counter-mode"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              {/* Owner KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="glass-panel rounded-2xl p-4">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ivory-200/55">
                    Total Orders
                  </p>
                  <p className="font-mono text-2xl sm:text-3xl font-bold text-ivory-50 mt-1">
                    {counterStats.total}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4 border-gold-400/25">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-gold-300">
                    Pending Print
                  </p>
                  <p className="font-mono text-2xl sm:text-3xl font-bold text-gold-300 mt-1">
                    {counterStats.pending}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4 border-tealbrand-400/25">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-tealbrand-400">
                    Ready for Pickup
                  </p>
                  <p className="font-mono text-2xl sm:text-3xl font-bold text-tealbrand-400 mt-1">
                    {counterStats.printed}
                  </p>
                </div>
                <div className="glass-gold rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-brandgreen-300">
                      Collected (COD)
                    </p>
                    <p className="font-mono text-2xl sm:text-3xl font-bold text-brandgreen-300 mt-1 flex items-center">
                      <IndianRupee className="w-5 h-5" />
                      {formatINR(counterStats.deliveredRevenue)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCounterUnlocked(false)}
                    title="Lock Shop Desk"
                    className="rounded-xl border border-white/15 bg-navy-950/60 p-2 text-ivory-200/70 hover:text-gold-300 transition"
                  >
                    <Lock className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                {/* Left: Match Code & WhatsApp Import */}
                <div className="lg:col-span-5 space-y-5">
                  <div className="glass-gold rounded-3xl p-6 shadow-gold">
                    <div className="flex items-center gap-2 text-brandgreen-300 font-mono text-[11px] uppercase tracking-[0.2em] mb-2">
                      <ShieldCheck className="w-4 h-4" />
                      Code Verification
                    </div>
                    <h3 className="font-display text-2xl font-bold text-ivory-50">
                      Match Customer Code
                    </h3>
                    <div className="relative mt-4">
                      <Search className="w-4 h-4 text-gold-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchCode}
                        onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
                        placeholder="Enter Code or Name (e.g. NJM-4829K)"
                        className="w-full rounded-2xl border border-gold-400/35 bg-navy-950/85 pl-11 pr-4 py-3.5 font-mono text-sm font-bold tracking-wider text-ivory-50 placeholder:text-ivory-200/30 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal focus:border-gold-400 focus:outline-none"
                      />
                    </div>

                    {exactMatch && (
                      <div className="mt-4 rounded-2xl border border-brandgreen-400/50 bg-brandgreen-500/15 p-4 flex items-center justify-between">
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-widest text-brandgreen-300">
                            ✓ Exact Match Verified
                          </div>
                          <div className="font-display font-bold text-lg text-ivory-50">
                            {exactMatch.customerName}
                          </div>
                          <div className="font-mono text-xs text-gold-300">
                            {exactMatch.code} · Collect ₹{formatINR(exactMatch.totalAmount)} (COD)
                          </div>
                        </div>
                        <CheckCircle2 className="w-8 h-8 text-brandgreen-400 shrink-0" />
                      </div>
                    )}
                  </div>

                  <div className="glass-panel rounded-3xl p-6">
                    <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-tealbrand-400 mb-2">
                      <ClipboardPaste className="w-4 h-4" />
                      Quick-Import from WhatsApp
                    </div>
                    <p className="text-xs text-ivory-200/65 mb-3">
                      Paste the customer’s WhatsApp bill message below to verify &amp; log their
                      code right into your shop queue.
                    </p>
                    <textarea
                      rows={4}
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                      placeholder="Paste WhatsApp message containing PICKUP CODE: NJM-XXXX..."
                      className="w-full rounded-2xl border border-white/10 bg-navy-950/75 p-3.5 text-xs text-ivory-50 placeholder:text-ivory-200/30 focus:border-tealbrand-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleImportWhatsAppText}
                      className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-tealbrand-600 px-4 py-2.5 text-xs font-bold text-ivory-50 hover:bg-tealbrand-500 transition"
                    >
                      <ClipboardPaste className="w-4 h-4" />
                      Parse &amp; Verify Code
                    </button>
                    {pasteFeedback && (
                      <p
                        className={`mt-2.5 text-xs ${
                          pasteFeedback.ok ? 'text-brandgreen-300' : 'text-rose-300'
                        }`}
                      >
                        {pasteFeedback.text}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Orders Queue */}
                <div className="lg:col-span-7 glass-panel rounded-3xl p-6 sm:p-7">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-4 mb-4">
                    <div>
                      <h3 className="font-display text-xl font-bold text-ivory-50 flex items-center gap-2">
                        <span>Live Print Queue</span>
                        {cloudLive ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-brandgreen-400/40 bg-brandgreen-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-brandgreen-300">
                            <Cloud className="w-3 h-3" /> Realtime
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-gold-400/30 bg-gold-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-gold-300">
                            <CloudOff className="w-3 h-3" /> Local
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-ivory-200/55 mt-0.5">
                        {cloudLoading
                          ? 'Syncing live orders from Supabase…'
                          : 'Match code, download customer PDF/image, print & collect cash/UPI (COD)'}
                      </p>
                    </div>
                    <span className="rounded-full border border-tealbrand-400/30 bg-tealbrand-500/15 px-3 py-1 font-mono text-xs font-semibold text-tealbrand-400">
                      {filteredOrders.length} shown
                    </span>
                  </div>

                  {filteredOrders.length === 0 ? (
                    <div className="py-12 text-center">
                      <KeyRound className="w-10 h-10 text-ivory-200/25 mx-auto mb-3" />
                      <p className="text-sm font-medium text-ivory-200/70">
                        {searchCode
                          ? `No saved order matches "${searchCode}". Paste their WhatsApp bill on the left.`
                          : 'No orders yet. Create an order or paste a customer WhatsApp bill.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3.5 max-h-[540px] overflow-y-auto pr-1">
                      {filteredOrders.map((ord) => {
                        const st = STATUS_STYLES[ord.status] || STATUS_STYLES.pending;
                        const isHighlighted = exactMatch?.code === ord.code;
                        return (
                          <div
                            key={ord.code}
                            className={`rounded-2xl border p-4 sm:p-5 transition-all ${
                              isHighlighted
                                ? 'border-brandgreen-400 bg-brandgreen-500/10 shadow-lg'
                                : 'border-white/[0.08] bg-navy-950/60'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-lg font-extrabold text-gold-300 tracking-wider">
                                    {ord.code}
                                  </span>
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${st.cls}`}
                                  >
                                    {st.label}
                                  </span>
                                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-ivory-200/75">
                                    COD
                                  </span>
                                </div>
                                <p className="text-sm font-semibold text-ivory-50 mt-1">
                                  {ord.customerName}
                                  {ord.customerPhone ? (
                                    <span className="font-mono text-xs font-normal text-ivory-200/60 ml-2">
                                      {ord.customerPhone}
                                    </span>
                                  ) : null}
                                </p>
                                <p className="font-mono text-[10px] text-ivory-200/45 mt-0.5">
                                  {ord.dateLabel}
                                </p>
                              </div>

                              <div className="text-right">
                                <div className="font-mono text-2xl font-bold text-logo-amber tabular-nums">
                                  ₹{formatINR(ord.totalAmount)}
                                </div>
                              </div>
                            </div>

                            {ord.items?.length > 0 && (
                              <div className="mt-3 pt-3 border-t border-white/[0.06] space-y-2">
                                {ord.items.map((it) => (
                                  <div
                                    key={it.id}
                                    className="flex flex-wrap items-center justify-between gap-2 text-xs text-ivory-200/80"
                                  >
                                    <span className="truncate pr-2 flex-1 min-w-[180px]">
                                      • {it.fileName}{' '}
                                      <span className="font-mono text-[10px] text-tealbrand-400">
                                        ({it.paperSize} · {it.calc?.modeLabel || it.colorMode} ·{' '}
                                        {it.calc?.flatPerCopy
                                          ? `${it.copies}×8pc`
                                          : `${it.pages}p×${it.copies}`}
                                        )
                                      </span>
                                    </span>
                                    <div className="flex items-center gap-2 shrink-0">
                                      {it.storagePath && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDownloadCloudFile(it.storagePath, it.fileName)
                                          }
                                          disabled={downloadingPath === it.storagePath}
                                          className="inline-flex items-center gap-1 rounded-lg border border-tealbrand-400/35 bg-tealbrand-500/15 px-2 py-1 font-mono text-[10px] font-semibold text-tealbrand-400 hover:bg-tealbrand-500 hover:text-navy-950 transition disabled:opacity-50"
                                        >
                                          {downloadingPath === it.storagePath ? (
                                            <Loader2 className="w-3 h-3 animate-spin" />
                                          ) : (
                                            <Download className="w-3 h-3" />
                                          )}
                                          Download
                                        </button>
                                      )}
                                      <span className="font-mono text-gold-200">
                                        ₹{formatINR(it.calc?.lineTotal ?? 0)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            {ord.importedRaw && (
                              <pre className="mt-3 rounded-xl bg-navy-950/90 border border-white/[0.06] p-3 font-mono text-[10px] text-ivory-200/70 whitespace-pre-wrap max-h-36 overflow-y-auto">
                                {ord.importedRaw}
                              </pre>
                            )}

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              {['pending', 'printed', 'delivered'].map((key) => (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => handleUpdateOrderStatus(ord.code, key)}
                                  className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                                    ord.status === key
                                      ? 'border-gold-400 bg-gold-500/20 text-gold-200'
                                      : 'border-white/10 bg-white/[0.03] text-ivory-200/60 hover:border-white/25'
                                  }`}
                                >
                                  {key === 'pending'
                                    ? 'Pending'
                                    : key === 'printed'
                                    ? 'Mark Printed'
                                    : 'Paid & Delivered'}
                                </button>
                              ))}

                              <button
                                type="button"
                                onClick={() => handleDeleteOrder(ord.code)}
                                title="Delete order"
                                className="ml-auto rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-ivory-200/50 hover:border-rose-400/50 hover:text-rose-300 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
