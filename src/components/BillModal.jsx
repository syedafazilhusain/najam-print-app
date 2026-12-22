import React from 'react';
import { CheckCircle2, MessageCircle, Printer, X } from 'lucide-react';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';
import { buildOrderWhatsAppMessage, formatINR, getCodeExpiryStatus } from '../utils/pdfUtils';

export default function BillModal({ order, onClose }) {
  if (!order) return null;

  const isPaid = order.status === 'delivered';
  const waUrl = buildWhatsAppUrl(
    order.customerPhone
      ? order.customerPhone.replace(/\D/g, '').length === 10
        ? `91${order.customerPhone.replace(/\D/g, '')}`
        : order.customerPhone.replace(/\D/g, '')
      : SHOP.phones[0].raw,
    buildOrderWhatsAppMessage(order)
  );

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-6 print:static print:p-0 print:block">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm print:hidden"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Bill receipt for ${order.code}`}
        className="bill-print-area relative z-10 w-full max-w-md max-h-[90svh] overflow-y-auto rounded-3xl bg-white text-slate-900 shadow-2xl print:max-w-none print:max-h-none print:shadow-none print:rounded-none"
      >
        {/* Top Close bar (hidden on print) */}
        <div className="flex items-center justify-between px-5 py-3 bg-slate-100 border-b border-slate-200 print:hidden">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-600">
            Official Bill / Cash Memo
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bill"
            className="h-8 w-8 rounded-full bg-white border border-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Receipt Body */}
        <div className="p-6 space-y-5">
          {/* Shop Header */}
          <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl overflow-hidden bg-[#071B22] shrink-0">
                <img
                  src="./images/shop-logo.png"
                  alt="Najam Online Workshop"
                  className="h-full w-full object-cover scale-[1.2]"
                />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-base text-slate-900 leading-tight">
                  Najam Cyber Cafe &amp; Xerox
                </h2>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Syed Mansion, Gali No. 04, Jameel Colony, Amravati 444601
                </p>
                <p className="text-[11px] font-mono text-slate-600">
                  +91 93075 74957 · +91 99708 16142
                </p>
              </div>
            </div>
          </div>

          {/* Code & Status Row */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-widest text-slate-500">
                Bill / Pickup Code
              </p>
              <p className="font-mono text-xl font-extrabold text-slate-900 tracking-wider">
                {order.code}
              </p>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                  getCodeExpiryStatus(order).expired
                    ? 'bg-rose-100 text-rose-700 border border-rose-300'
                    : isPaid
                    ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                    : order.status === 'printed'
                    ? 'bg-teal-100 text-teal-800 border border-teal-300'
                    : 'bg-amber-100 text-amber-800 border border-amber-300'
                }`}
              >
                {isPaid && <CheckCircle2 className="w-3 h-3" />}
                {getCodeExpiryStatus(order).expired
                  ? 'EXPIRED'
                  : isPaid
                  ? 'PAID · USED'
                  : order.status === 'printed'
                  ? 'READY'
                  : 'PENDING'}
              </span>
              <p className="text-[10px] font-mono text-slate-500 mt-1">{order.dateLabel}</p>
            </div>
          </div>

          {/* Customer Info */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-[10px] font-mono uppercase text-slate-400">Customer</p>
              <p className="font-bold text-slate-900">{order.customerName || 'Walk-in Customer'}</p>
              {order.customerPhone && (
                <p className="font-mono text-slate-600">{order.customerPhone}</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[10px] font-mono uppercase text-slate-400">Payment Mode</p>
              <p className="font-bold text-slate-900">
                {order.paymentMode === 'COD' ? 'Cash / UPI (COD)' : order.paymentMode}
              </p>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="border-t border-b border-slate-200 py-3 space-y-2.5">
            <div className="grid grid-cols-12 text-[10px] font-mono uppercase tracking-wider text-slate-400 pb-1">
              <span className="col-span-6">Item &amp; Specs</span>
              <span className="col-span-3 text-center">Qty</span>
              <span className="col-span-3 text-right">Amount</span>
            </div>

            {(order.items || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                Imported summary bill — see order notes.
              </p>
            ) : (
              (order.items || []).map((it, idx) => {
                const calc = it.calc || {};
                const qtyText = calc.flatPerCopy
                  ? `${it.copies}×8pc`
                  : `${calc.pages || it.pages || 1}p×${calc.copies || it.copies || 1}`;
                return (
                  <div key={it.id || idx} className="grid grid-cols-12 gap-2 text-xs items-start">
                    <div className="col-span-6 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{it.fileName}</p>
                      <p className="text-[10px] text-slate-500 font-mono">
                        {it.paperSize} · {calc.modeLabel || it.colorMode} ·{' '}
                        {it.sides === 'double' ? '2-Side' : '1-Side'}
                        {it.lamination && it.lamination !== 'none'
                          ? ` + ${calc.lamLabel || 'Lam'}`
                          : ''}
                      </p>
                    </div>
                    <span className="col-span-3 text-center font-mono text-slate-700 pt-0.5">
                      {qtyText}
                    </span>
                    <span className="col-span-3 text-right font-mono font-bold text-slate-900 pt-0.5">
                      ₹{formatINR(calc.lineTotal ?? 0)}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Totals */}
          <div className="space-y-1.5">
            {Number(order.totalSavings) > 0 && (
              <div className="flex justify-between text-xs text-emerald-700 font-semibold">
                <span>50+ B&amp;W Bulk Offer Discount</span>
                <span className="font-mono">-₹{formatINR(order.totalSavings)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline text-lg font-extrabold text-slate-900 pt-1">
              <span>Grand Total</span>
              <span className="font-mono text-2xl">₹{formatINR(order.totalAmount)}</span>
            </div>
          </div>

          {order.notes && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
              <strong>Note:</strong> {order.notes}
            </div>
          )}

          <p className="text-center text-[10px] text-slate-400 pt-2 border-t border-dashed border-slate-200">
            Thank you for choosing Najam Cyber Cafe &amp; Xerox · “According to you”
          </p>

          {/* Action Buttons (hidden on print) */}
          <div className="grid grid-cols-2 gap-2.5 pt-1 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-white py-3 text-xs font-bold hover:bg-slate-800 transition"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] text-slate-950 py-3 text-xs font-extrabold hover:bg-[#1ebe5a] transition"
            >
              <MessageCircle className="w-4 h-4" />
              Send on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
