import React from 'react';
import { MessageCircle, Phone, UploadCloud } from 'lucide-react';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';

export default function FloatingActions() {
  const waUrl = buildWhatsAppUrl(
    SHOP.phones[0].raw,
    'Hello Najam Cyber Cafe, I want to print a document.'
  );

  return (
    <>
      {/* Desktop Floating WhatsApp Button (compact so it never crowds cards) */}
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        title="Send documents on WhatsApp"
        className="hidden md:inline-flex fixed bottom-5 right-5 z-50 group items-center gap-0 hover:gap-2.5 rounded-full bg-[#25D366] p-3.5 hover:pr-5 text-sm font-bold text-navy-950 shadow-[0_12px_32px_rgba(37,211,102,0.4)] transition-all duration-300 hover:bg-[#1ebe5a]"
      >
        <MessageCircle className="w-6 h-6 shrink-0" />
        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 group-hover:max-w-[140px] group-hover:opacity-100">
          WhatsApp
        </span>
      </a>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-50 px-3 pb-3 pt-2 bg-gradient-to-t from-navy-950 via-navy-950/95 to-transparent">
        <div className="grid grid-cols-3 gap-2 rounded-2xl glass-panel border-gold-400/25 p-1.5 shadow-2xl">
          <a
            href={`tel:${SHOP.phones[1].tel}`}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.06] py-3 text-xs font-semibold text-ivory-50 active:scale-95 transition"
          >
            <Phone className="w-4 h-4 text-gold-400" />
            Call
          </a>
          <a
            href="#order-studio"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-gold-500/15 border border-gold-400/35 py-3 text-xs font-semibold text-gold-200 active:scale-95 transition"
          >
            <UploadCloud className="w-4 h-4 text-gold-300" />
            Upload
          </a>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-3 text-xs font-bold text-navy-950 active:scale-95 transition"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </a>
        </div>
      </div>
    </>
  );
}
