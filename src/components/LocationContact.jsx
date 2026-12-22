import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  Star,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';

export default function LocationContact() {
  const [copied, setCopied] = useState(false);

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(SHOP.addressFull);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored gracefully
    }
  };

  return (
    <section id="visit" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-gold rounded-[2rem] p-6 sm:p-10 lg:p-12 shadow-gold-lg overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left: Details & Actions */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6 }}
              className="lg:col-span-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <StatusBadge />
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-gold-500/10 px-3 py-1 font-mono text-[11px] text-gold-200">
                    <Star className="w-3.5 h-3.5 fill-gold-400 text-gold-400" />
                    5.0 Rated in Amravati
                  </span>
                </div>

                <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-ivory-50 leading-[1.08]">
                  Visit Our Shop
                </h2>

                {/* Address block */}
                <div className="mt-7 rounded-2xl border border-white/[0.08] bg-navy-950/65 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <MapPin className="w-5 h-5 text-gold-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-300 mb-1">
                          Address
                        </p>
                        <p className="text-sm sm:text-base font-semibold text-ivory-50 leading-relaxed">
                          {SHOP.addressLine1},
                          <br />
                          {SHOP.addressLine2},
                          <br />
                          {SHOP.city}, {SHOP.state} – {SHOP.pincode}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyAddress}
                      title="Copy full address"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 font-mono text-[11px] text-ivory-200 hover:border-gold-400/40 hover:text-gold-300 transition"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-300">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Dual Verified Phone Numbers */}
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {SHOP.phones.map((phone) => (
                    <div
                      key={phone.raw}
                      className="rounded-2xl border border-white/[0.08] bg-navy-950/65 p-4 flex flex-col justify-between"
                    >
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-300">
                          {phone.label}
                        </p>
                        <a
                          href={`tel:${phone.tel}`}
                          className="mt-1 block font-mono text-lg font-bold text-ivory-50 hover:text-gold-300 transition-colors"
                        >
                          {phone.display}
                        </a>
                        <p className="text-[11px] text-ivory-200/55 mt-0.5">{phone.note}</p>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <a
                          href={`tel:${phone.tel}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-ivory-100 hover:border-gold-400/40 hover:text-gold-200 transition"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          Call
                        </a>
                        <a
                          href={buildWhatsAppUrl(
                            phone.raw,
                            'Hello Najam Cyber Cafe, I want to print a document.'
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366]/15 border border-[#25D366]/35 px-3 py-2 text-xs font-semibold text-[#5ef091] hover:bg-[#25D366] hover:text-navy-950 transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Chat
                        </a>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Timings */}
                <div className="mt-4 rounded-2xl border border-white/[0.08] bg-navy-950/65 p-4 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-gold-400 shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold text-ivory-50">{SHOP.hours.displayGoogle}</p>
                    <p className="text-xs text-ivory-200/60 mt-0.5">
                      {SHOP.hours.note} · Website lists 10:30 AM – 11:30 PM
                    </p>
                  </div>
                </div>
              </div>

              {/* Primary Bottom Buttons */}
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={buildWhatsAppUrl(
                    SHOP.phones[0].raw,
                    'Hello Najam Cyber Cafe, I want to print a document.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-[210px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-6 py-4 text-sm sm:text-base font-bold text-navy-950 shadow-[0_12px_32px_rgba(37,211,102,0.28)] transition hover:bg-[#1ebe5a] hover:-translate-y-0.5"
                >
                  <MessageCircle className="w-5 h-5" />
                  Send Documents on WhatsApp
                </a>
                <a
                  href={SHOP.mapsShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-gold-400/40 bg-gold-500/15 px-6 py-4 text-sm sm:text-base font-semibold text-gold-200 transition hover:bg-gold-500 hover:text-navy-950"
                >
                  <span>Open in Google Maps</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </motion.div>

            {/* Right: Interactive Embedded Map */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.08 }}
              className="lg:col-span-6 flex flex-col"
            >
              <div className="relative flex-1 min-h-[340px] lg:min-h-full overflow-hidden rounded-3xl border border-gold-400/25 bg-navy-900 shadow-card">
                <iframe
                  title="Najam Cyber Cafe & Xerox location in Jameel Colony, Amravati"
                  src={SHOP.mapsEmbedUrl}
                  loading="lazy"
                  className="h-full w-full min-h-[340px] border-0 bg-[#e8eef3]"
                />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 rounded-2xl bg-navy-950/92 border border-gold-400/35 px-4 py-3 shadow-2xl">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm text-ivory-50 truncate">
                      {SHOP.name}
                    </p>
                    <p className="text-[11px] text-ivory-200/75 truncate">
                      Syed Mansion · Gali No. 04 · {SHOP.plusCode}
                    </p>
                  </div>
                  <a
                    href={SHOP.mapsShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 rounded-full bg-gold-500 px-3 py-1.5 font-mono text-[10px] font-bold text-navy-950 transition hover:bg-gold-400"
                  >
                    Directions <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
