import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDownRight,
  Calculator,
  MapPin,
  MessageCircle,
  Sparkles,
  Star,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import { HIGHLIGHTS, SHOP, buildWhatsAppUrl } from '../data/shopData';

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.05 },
  },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } },
};

export default function Hero() {
  const waUrl = buildWhatsAppUrl(
    SHOP.phones[0].raw,
    'Hello Najam Cyber Cafe, I want to print a document.'
  );

  return (
    <section
      id="top"
      className="relative min-h-[100svh] flex flex-col justify-between overflow-hidden pt-28 pb-24 sm:pt-32 sm:pb-12 lg:pt-36"
    >
      {/* Background editorial image with subtle cinematic vignette */}
      <div className="absolute inset-0 -z-20">
        <img
          src="/images/hero-studio.jpg"
          alt="Najam Cyber Cafe & Xerox luxury print studio ambiance"
          className="h-full w-full object-cover object-center scale-[1.03] opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#071B22]/90 via-[#071B22]/65 to-[#040B14]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B3338]/92 via-[#071B22]/52 to-[#040B14]/88" />
      </div>

      {/* Subtle architectural grid lines */}
      <div className="pointer-events-none absolute inset-0 -z-10 grid-lines opacity-40" />

      {/* Warm gold halo */}
      <div
        className="pointer-events-none absolute -top-32 left-1/2 -z-10 h-[460px] w-[760px] -translate-x-1/2 rounded-full opacity-25 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #E5A62E 0%, transparent 70%)' }}
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 my-auto">
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="max-w-4xl"
        >
          {/* Trust & Live Status Row */}
          <motion.div variants={item} className="flex flex-wrap items-center gap-3 mb-7">
            <StatusBadge />
            <a
              href={SHOP.mapsShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/25 bg-gold-500/10 px-3 py-1 font-mono text-[11px] font-medium text-gold-200 transition hover:border-gold-400/50 hover:bg-gold-500/20"
            >
              <Star className="w-3.5 h-3.5 fill-gold-400 text-gold-400" />
              <span>{SHOP.ratings.google} Google</span>
              <span className="text-gold-400/50">·</span>
              <span>Justdial {SHOP.ratings.justdial}</span>
            </a>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-ivory-200/80">
              <MapPin className="w-3 h-3 text-gold-400" />
              Jameel Colony, Amravati
            </span>
          </motion.div>

          {/* Editorial Title */}
          <motion.div variants={item}>
            <p className="font-serif italic text-2xl sm:text-3xl text-gold-300 tracking-wide mb-2">
              “{SHOP.tagline}”
            </p>
            <h1 className="font-display font-extrabold tracking-[-0.03em] text-ivory-50 text-[2.65rem] leading-[1.02] sm:text-6xl lg:text-[4.65rem]">
              Najam Cyber Cafe
              <span className="block text-gold-gradient mt-1">&amp; Xerox Studio</span>
            </h1>
          </motion.div>

          <motion.p
            variants={item}
            className="mt-6 max-w-2xl text-base sm:text-lg text-ivory-200/80 leading-relaxed font-normal"
          >
            Upload PDF or images, choose <strong className="text-ivory-50">A4 B&amp;W (₹2 · 50+ = ₹1.5)</strong>,{' '}
            <strong className="text-ivory-50">Color Text (₹5)</strong>,{' '}
            <strong className="text-ivory-50">Color Photo (₹10)</strong>,{' '}
            <strong className="text-ivory-50">A3 B&amp;W (₹5)</strong>,{' '}
            <strong className="text-ivory-50">Passport 4×6 (8 copies ₹50)</strong> &amp;{' '}
            <strong className="text-ivory-50">Lamination (₹15)</strong> — get your instant bill &amp;
            pickup code and pay easily at the shop counter (COD).
          </motion.p>

          {/* CTA Buttons */}
          <motion.div variants={item} className="mt-9 flex flex-wrap items-center gap-3.5">
            <a
              href="#order-studio"
              className="group inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-gold-400 via-gold-500 to-brandgreen-500 px-6 sm:px-7 py-3.5 sm:py-4 text-sm sm:text-base font-bold text-navy-950 shadow-gold-lg transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110"
            >
              <Sparkles className="w-5 h-5" />
              <span>Upload PDF / Image &amp; Get Code</span>
              <ArrowDownRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </a>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-2xl border border-brandgreen-400/35 bg-brandgreen-500/15 px-6 py-3.5 sm:py-4 text-sm sm:text-base font-semibold text-brandgreen-300 backdrop-blur-md transition-all hover:bg-brandgreen-500 hover:text-navy-950 hover:-translate-y-0.5"
            >
              <MessageCircle className="w-4.5 h-4.5" />
              <span>WhatsApp Print</span>
            </a>

            <a
              href="#calculator"
              className="inline-flex items-center gap-2 rounded-2xl border border-tealbrand-400/25 bg-navy-900/65 px-5 py-3.5 sm:py-4 text-sm sm:text-base font-medium text-ivory-200 transition hover:border-gold-400/50 hover:text-ivory-50"
            >
              <Calculator className="w-4 h-4 text-gold-400" />
              <span>Cost Calculator</span>
            </a>
          </motion.div>

          {/* Compact Location & Phone Micro-bar */}
          <motion.div
            variants={item}
            className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-ivory-200/70 font-mono"
          >
            <a
              href={`tel:${SHOP.phones[0].tel}`}
              className="hover:text-gold-300 transition-colors"
            >
              {SHOP.phones[0].display} <span className="text-ivory-200/40">(WhatsApp)</span>
            </a>
            <span className="hidden sm:inline text-white/15">|</span>
            <a
              href={`tel:${SHOP.phones[1].tel}`}
              className="hover:text-gold-300 transition-colors"
            >
              {SHOP.phones[1].display} <span className="text-ivory-200/40">(Shop Desk)</span>
            </a>
            <span className="hidden sm:inline text-white/15">|</span>
            <span>{SHOP.hours.displayGoogle}</span>
          </motion.div>
        </motion.div>

        {/* Bottom Highlight Pillars Strip */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mt-14 lg:mt-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
        >
          {HIGHLIGHTS.map((h, i) => (
            <div
              key={h.title}
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-navy-900/60 p-5 backdrop-blur-md transition-all duration-300 hover:border-gold-400/35 hover:bg-navy-800/70"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] tracking-[0.2em] text-gold-400/70 uppercase">
                  0{i + 1}
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-gold-400/40 group-hover:bg-gold-400 transition-colors" />
              </div>
              <h3 className="font-display font-bold text-lg text-ivory-50">{h.title}</h3>
              <p className="text-xs font-medium text-gold-300/90 mt-0.5">{h.subtitle}</p>
              <p className="mt-2 text-xs text-ivory-200/65 leading-relaxed">{h.detail}</p>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
