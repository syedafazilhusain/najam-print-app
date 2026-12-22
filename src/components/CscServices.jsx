import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  GraduationCap,
  HeartPulse,
  Landmark,
  MessageCircle,
  ShieldCheck,
  Sprout,
  X,
  Zap,
} from 'lucide-react';
import { CSC_CATEGORIES, CSC_SERVICES, SHOP, buildWhatsAppUrl } from '../data/shopData';

const ICON_MAP = {
  CreditCard,
  BookOpen,
  FileCheck2,
  HeartPulse,
  Sprout,
  GraduationCap,
  Landmark,
  Zap,
};

export default function CscServices() {
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedService, setSelectedService] = useState(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setSelectedService(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered =
    activeCategory === 'all'
      ? CSC_SERVICES
      : CSC_SERVICES.filter((s) => s.category === activeCategory);

  return (
    <section id="csc-services" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top split showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center mb-12">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.24em] text-gold-400 mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              Citizen Digital Concierge
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-ivory-50 leading-[1.08]">
              CSC &amp; Digital Services
            </h2>
            <p className="mt-4 max-w-xl text-base text-ivory-200/70 leading-relaxed">
              From Aadhaar &amp; PAN to MahaDBT scholarships and instant AEPS banking — click any
              service below to see the typical document checklist before visiting.
            </p>

            {/* Filter Pills */}
            <div className="mt-7 flex flex-wrap gap-2">
              {CSC_CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-gold-500 text-navy-950 font-semibold shadow-gold'
                        : 'border border-white/10 bg-navy-900/60 text-ivory-200/80 hover:border-gold-400/40 hover:text-gold-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-gold-400/20 shadow-card aspect-[16/10]">
              <img
                src="/images/digital-desk.jpg"
                alt="CSC digital citizen services workstation at Najam Cyber Cafe"
                className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/15 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-300">
                    Online Assistance
                  </p>
                  <p className="font-display font-semibold text-sm sm:text-base text-ivory-50">
                    Guided Filing &amp; Instant Receipts
                  </p>
                </div>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-300">
                  8 Desks
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Service Cards Grid */}
        <motion.div
          layout
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5"
        >
          <AnimatePresence mode="popLayout">
            {filtered.map((service) => {
              const Icon = ICON_MAP[service.icon] || FileCheck2;
              return (
                <motion.button
                  layout
                  key={service.id}
                  type="button"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.25 }}
                  onClick={() => setSelectedService(service)}
                  className="group glass-panel rounded-3xl p-6 text-left flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/45 hover:shadow-gold focus:outline-none focus:ring-2 focus:ring-gold-400/50"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-gold-400/25 bg-gold-500/10 text-gold-300 transition-transform duration-300 group-hover:scale-105 group-hover:bg-gold-500 group-hover:text-navy-950">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-mono text-[10px] tracking-[0.18em] text-ivory-200/45">
                        {service.code}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-ivory-50 leading-snug group-hover:text-gold-200 transition-colors">
                      {service.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-[13px] text-ivory-200/65 leading-relaxed">
                      {service.shortDesc}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono">
                    <span className="text-ivory-200/55">{service.turnaround}</span>
                    <span className="inline-flex items-center gap-1 text-gold-300 font-semibold group-hover:gap-1.5 transition-all">
                      Checklist <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </motion.div>

        <p className="mt-8 text-center text-sm text-ivory-200/65">
          {SHOP.disclaimers.csc} ·{' '}
          <span className="text-gold-300/90">{SHOP.disclaimers.footer}</span>
        </p>
      </div>

      {/* Document Checklist Modal */}
      <AnimatePresence>
        {selectedService && (
          <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedService(null)}
              className="absolute inset-0 bg-navy-950/80 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="csc-modal-title"
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-lg rounded-t-3xl sm:rounded-3xl glass-gold p-6 sm:p-8 shadow-2xl border border-gold-400/35"
            >
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                aria-label="Close checklist modal"
                className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-navy-950/60 text-ivory-200 hover:border-gold-400/40 hover:text-gold-300"
              >
                <X className="w-4 h-4" />
              </button>

              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold-300">
                {selectedService.code} · {selectedService.turnaround}
              </p>
              <h3 id="csc-modal-title" className="font-display text-2xl font-bold text-ivory-50 mt-1.5 pr-10">
                {selectedService.title}
              </h3>
              <p className="mt-2 text-sm text-ivory-200/75 leading-relaxed">
                {selectedService.shortDesc}
              </p>

              <div className="mt-6 rounded-2xl bg-navy-950/70 border border-white/[0.08] p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-400 mb-3">
                  Typical Documents to Bring
                </p>
                <ul className="space-y-2.5">
                  {selectedService.docs.map((doc) => (
                    <li key={doc} className="flex items-start gap-2.5 text-sm text-ivory-100">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-3 text-[11px] text-ivory-200/55">
                Exact document requirements vary by scheme and applicant category.{' '}
                {SHOP.disclaimers.footer}
              </p>

              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <a
                  href={buildWhatsAppUrl(
                    SHOP.phones[0].raw,
                    `Hello Najam Cyber Cafe, I want to enquire about "${selectedService.title}". Please tell me exact required documents & charges.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3.5 text-sm font-bold text-navy-950 hover:bg-[#1ebe5a] transition"
                >
                  <MessageCircle className="w-4.5 h-4.5" />
                  Enquire on WhatsApp
                </a>
                <a
                  href={`tel:${SHOP.phones[1].tel}`}
                  className="inline-flex items-center justify-center rounded-2xl border border-gold-400/35 bg-navy-900/80 px-5 py-3.5 text-sm font-semibold text-gold-200 hover:bg-navy-800 transition"
                >
                  Call Desk
                </a>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
