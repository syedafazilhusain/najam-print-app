import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calculator,
  Check,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { CALCULATOR_ITEMS, SHOP, buildWhatsAppUrl } from '../data/shopData';

export default function CostCalculator({ quantities, setQuantities }) {
  const [customerName, setCustomerName] = useState('');
  const [note, setNote] = useState('');
  const [selectedPhoneIdx, setSelectedPhoneIdx] = useState(0);
  const [includeResume, setIncludeResume] = useState(false);

  const adjust = (id, delta) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta);
      return { ...prev, [id]: next };
    });
  };

  const setExact = (id, value) => {
    const num = Math.max(0, Math.min(9999, parseInt(value || '0', 10) || 0));
    setQuantities((prev) => ({ ...prev, [id]: num }));
  };

  const resetAll = () => {
    setQuantities({});
    setIncludeResume(false);
    setNote('');
  };

  const summary = useMemo(() => {
    const lines = [];
    let total = 0;
    let totalPages = 0;

    CALCULATOR_ITEMS.forEach((item) => {
      const qty = quantities[item.id] || 0;
      if (qty > 0) {
        const appliedPrice =
          item.bulkPrice50 && qty >= 50 ? item.bulkPrice50 : item.price;
        const lineTotal = qty * appliedPrice;
        total += lineTotal;
        if (item.group === 'Print & Copy') totalPages += qty;
        lines.push({
          ...item,
          qty,
          appliedPrice,
          bulkApplied: Boolean(item.bulkPrice50 && qty >= 50),
          lineTotal,
        });
      }
    });

    return { lines, total, totalPages, isBulk: totalPages >= 50 };
  }, [quantities]);

  const activePhone = SHOP.phones[selectedPhoneIdx];

  const whatsappMessage = useMemo(() => {
    const header = `Hello Najam Cyber Cafe & Xerox!`;
    const who = customerName.trim() ? `\nName: ${customerName.trim()}` : '';
    if (summary.lines.length === 0 && !includeResume) {
      return `${header}${who}\nI would like to print a document. Please share details.`;
    }
    const itemsText = summary.lines
      .map(
        (l) =>
          `- ${l.name}: ${l.qty} ${l.unit}${l.qty > 1 ? 's' : ''} x Rs.${l.appliedPrice}${
            l.bulkApplied ? ' [50+ OFFER]' : ''
          } = Rs.${l.lineTotal}`
      )
      .join('\n');
    const resumeLine = includeResume ? `\n- Resume / Biodata Making: Quote requested` : '';
    const bulkLine = summary.isBulk ? `\n(Bulk 50+ order - confirm best rate!)` : '';
    const noteLine = note.trim() ? `\nNotes: ${note.trim()}` : '';
    return `${header}${who}\nPayment: Pay at Shop Counter (COD)\n\nOrder Estimate:\n${itemsText}${resumeLine}\n\nEstimated Total: Rs.${summary.total}${bulkLine}${noteLine}\n\nI will attach my document(s) next.`;
  }, [customerName, includeResume, note, summary]);

  const waUrl = buildWhatsAppUrl(activePhone.raw, whatsappMessage);

  const grouped = {
    'Print & Copy': CALCULATOR_ITEMS.filter((i) => i.group === 'Print & Copy'),
    'Lamination & Photos': CALCULATOR_ITEMS.filter((i) => i.group === 'Lamination & Photos'),
  };

  return (
    <section id="calculator" className="relative py-20 sm:py-28">
      {/* Soft radial glow */}
      <div
        className="pointer-events-none absolute right-0 top-1/3 -z-10 h-[500px] w-[500px] rounded-full opacity-15 blur-[130px]"
        style={{ background: 'radial-gradient(circle, #E5A62E 0%, transparent 70%)' }}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.24em] text-gold-400 mb-3">
              <Calculator className="w-3.5 h-3.5" />
              Interactive Utility
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-ivory-50 leading-[1.08]">
              Instant Print Cost Estimator
            </h2>
            <p className="mt-3 max-w-2xl text-base text-ivory-200/70">
              Calculate your exact Xerox, printing, lamination &amp; photo total before you visit —
              then dispatch a ready-formatted WhatsApp order straight to our counter.
            </p>
          </div>

          <button
            type="button"
            onClick={resetAll}
            className="self-start md:self-auto inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 font-mono text-xs text-ivory-200/80 transition hover:border-gold-400/40 hover:text-gold-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Estimator
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Itemized Controls */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-7 glass-panel rounded-3xl p-5 sm:p-8 shadow-card space-y-8"
          >
            {Object.entries(grouped).map(([groupName, items]) => (
              <div key={groupName}>
                <h3 className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold-400 pb-3 mb-2 border-b border-white/[0.08]">
                  {groupName}
                </h3>
                <div className="space-y-2.5">
                  {items.map((item) => {
                    const qty = quantities[item.id] || 0;
                    const active = qty > 0;
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-all ${
                          active
                            ? 'border-gold-400/45 bg-gold-500/[0.08]'
                            : 'border-white/[0.06] bg-navy-950/45 hover:border-white/15'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-sm sm:text-[15px] text-ivory-50 truncate">
                            {item.name}
                          </div>
                          <div className="font-mono text-xs text-ivory-200/55">
                            ₹{item.price} / {item.unit}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => adjust(item.id, -1)}
                            disabled={qty === 0}
                            aria-label={`Decrease ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-navy-900 text-ivory-100 transition hover:border-gold-400/50 disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <input
                            type="number"
                            min="0"
                            max="9999"
                            value={qty}
                            onChange={(e) => setExact(item.id, e.target.value)}
                            aria-label={`Quantity for ${item.name}`}
                            className="h-8 w-14 rounded-lg border border-white/10 bg-navy-950 text-center font-mono text-sm font-semibold text-ivory-50 focus:border-gold-400 focus:outline-none tabular-nums"
                          />

                          <button
                            type="button"
                            onClick={() => adjust(item.id, 1)}
                            aria-label={`Increase ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold-400/35 bg-gold-500/15 text-gold-300 transition hover:bg-gold-500 hover:text-navy-950"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => adjust(item.id, 10)}
                            title="Add 10"
                            className="hidden sm:inline-flex h-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] px-2 font-mono text-[11px] text-ivory-200/75 hover:border-gold-400/40 hover:text-gold-300 transition"
                          >
                            +10
                          </button>
                        </div>

                        <div className="w-20 text-right font-mono text-sm font-bold tabular-nums text-gold-300">
                          ₹
                          {item.bulkPrice50 && qty >= 50
                            ? qty * item.bulkPrice50
                            : qty * item.price}
                          {item.bulkPrice50 && qty >= 50 && (
                            <span className="block text-[9px] text-brandgreen-300 font-semibold">
                              @ ₹1.5 offer
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Optional Resume Toggle */}
            <button
              type="button"
              onClick={() => setIncludeResume((v) => !v)}
              className={`w-full flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-all ${
                includeResume
                  ? 'border-emerald-400/45 bg-emerald-500/10'
                  : 'border-white/[0.08] bg-navy-950/40 hover:border-white/20'
              }`}
            >
              <div>
                <div className="font-semibold text-sm text-ivory-50">
                  Add Resume / Biodata Making Request
                </div>
                <div className="text-xs text-ivory-200/60">
                  We’ll confirm layout &amp; final rate on WhatsApp
                </div>
              </div>
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                  includeResume
                    ? 'border-emerald-400 bg-emerald-400 text-navy-950'
                    : 'border-white/20 text-transparent'
                }`}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
            </button>
          </motion.div>

          {/* Right: Live Quote Receipt + WhatsApp Dispatch */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.55, delay: 0.08 }}
            className="lg:col-span-5 lg:sticky lg:top-24 glass-gold rounded-3xl p-6 sm:p-8 shadow-gold"
          >
            <div className="flex items-center justify-between border-b border-gold-400/20 pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-gold-300">
                  Live Estimate
                </p>
                <h3 className="font-display text-xl font-bold text-ivory-50 mt-0.5">
                  Order Summary
                </h3>
              </div>
              <span className="rounded-full border border-gold-400/30 bg-gold-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-gold-200">
                {summary.lines.length + (includeResume ? 1 : 0)} items
              </span>
            </div>

            <div className="my-5 max-h-52 overflow-y-auto pr-1 space-y-2">
              {summary.lines.length === 0 && !includeResume ? (
                <p className="py-6 text-center text-sm text-ivory-200/55">
                  Tap <span className="text-gold-300 font-semibold">+</span> beside any service
                  to build your instant quote.
                </p>
              ) : (
                <>
                  {summary.lines.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between text-sm text-ivory-100"
                    >
                      <span className="truncate pr-3">
                        {l.name}{' '}
                        <span className="font-mono text-xs text-ivory-200/55">× {l.qty}</span>
                      </span>
                      <span className="font-mono font-semibold text-gold-200 tabular-nums">
                        ₹{l.lineTotal}
                      </span>
                    </div>
                  ))}
                  {includeResume && (
                    <div className="flex items-center justify-between text-sm text-emerald-300">
                      <span>Resume / Biodata Making</span>
                      <span className="font-mono text-xs">Quote</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {summary.isBulk && (
              <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
                <div>
                  <strong className="font-semibold">Bulk Order Detected ({summary.totalPages}+ pages)!</strong>{' '}
                  Bulk work rates are negotiable — ask on WhatsApp for a discounted rate.
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-navy-950/75 border border-white/[0.08] p-4 flex items-baseline justify-between mb-5">
              <span className="font-mono text-xs uppercase tracking-widest text-ivory-200/65">
                Estimated Total
              </span>
              <span className="font-mono text-3xl sm:text-4xl font-bold text-gold-gradient tabular-nums">
                ₹{summary.total}
              </span>
            </div>

            {/* Optional details for WhatsApp message */}
            <div className="space-y-3 mb-5">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-ivory-200/60 mb-1.5">
                  Your Name (Optional)
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Ayesha / Rohan"
                  className="w-full rounded-xl border border-white/10 bg-navy-950/70 px-3.5 py-2.5 text-sm text-ivory-50 placeholder:text-ivory-200/30 focus:border-gold-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-ivory-200/60 mb-1.5">
                  Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Both sides, 2 copies, urgent"
                  className="w-full rounded-xl border border-white/10 bg-navy-950/70 px-3.5 py-2.5 text-sm text-ivory-50 placeholder:text-ivory-200/30 focus:border-gold-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-ivory-200/60 mb-1.5">
                  Send Order To
                </label>
                <div className="grid grid-cols-2 gap-2">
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
              </div>
            </div>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#25D366] px-5 py-4 text-sm sm:text-base font-bold text-navy-950 shadow-[0_12px_32px_rgba(37,211,102,0.3)] transition-all hover:bg-[#1ebe5a] hover:-translate-y-0.5"
            >
              <MessageCircle className="w-5 h-5" />
              <span>Send Order on WhatsApp</span>
            </a>

            <p className="mt-3 text-center text-[11px] text-ivory-200/55">
              Final total confirmed at counter · {SHOP.disclaimers.rates.replace('* ', '')}
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
