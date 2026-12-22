import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Layers, Printer, Sparkles } from 'lucide-react';
import { FINISHING_RATES, PRINT_RATES, SHOP } from '../data/shopData';

function RateCard({ icon: Icon, eyebrow, title, rows, onQuickAdd }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-card hover:border-gold-400/30 transition-colors duration-300"
    >
      <div>
        <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold-400 mb-1.5">
              {eyebrow}
            </p>
            <h3 className="font-display text-2xl font-bold text-ivory-50">{title}</h3>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-gold-400/25 bg-gold-500/10 text-gold-300">
            <Icon className="w-5 h-5" />
          </div>
        </div>

        <ul className="divide-y divide-white/[0.06] mt-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="group flex items-center justify-between gap-4 py-4 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm sm:text-base text-ivory-50 group-hover:text-gold-200 transition-colors">
                    {row.title}
                  </span>
                  {row.badge && (
                    <span className="rounded-full border border-gold-400/25 bg-gold-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-gold-300">
                      {row.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-ivory-200/60 mt-0.5">{row.subtitle}</p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  {row.price !== null ? (
                    <div className="font-mono font-bold text-lg sm:text-xl text-gold-300 tabular-nums">
                      ₹{row.price}
                      {row.unit && (
                        <span className="text-[11px] font-normal text-ivory-200/55 ml-1">
                          {row.unit}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex items-center rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-medium text-emerald-300">
                      {row.priceLabel}
                    </span>
                  )}
                </div>

                {row.price !== null && (
                  <button
                    type="button"
                    onClick={() => onQuickAdd(row.id)}
                    title={`Add ${row.title} to calculator`}
                    className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-ivory-200/70 transition hover:border-gold-400/50 hover:bg-gold-500/15 hover:text-gold-300"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}

export default function PricingSection({ onQuickAdd }) {
  return (
    <section id="rates" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section header + editorial photography split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12 sm:mb-16">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.24em] text-gold-400 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              Transparent Rate Card
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-ivory-50 leading-[1.08]">
              Printing &amp; Xerox Rates
            </h2>
            <p className="mt-4 max-w-xl text-base text-ivory-200/70 leading-relaxed">
              Every single rate matches our official counter sheet — sharp laser clarity,
              thick glossy laminations, and studio-cut passport photos without inflated prices.
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-gold-400/20 shadow-card aspect-[16/10] sm:aspect-[16/9] lg:aspect-[16/10]">
              <img
                src="/images/print-lamination.jpg"
                alt="High-precision color brochure printing and laminated ID card finishing"
                className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/15 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-300">
                    Studio Quality
                  </p>
                  <p className="font-display font-semibold text-sm sm:text-base text-ivory-50">
                    Laser Prints · Glossy Lamination · Crisp Cuts
                  </p>
                </div>
                <span className="rounded-full bg-navy-950/80 border border-gold-400/30 px-2.5 py-1 font-mono text-[11px] font-semibold text-gold-300">
                  ₹1+
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Two Rate Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          <RateCard
            icon={Printer}
            eyebrow="Category 01"
            title="Xerox & Prints"
            rows={PRINT_RATES}
            onQuickAdd={onQuickAdd}
          />
          <RateCard
            icon={Layers}
            eyebrow="Category 02"
            title="Lamination & Photos"
            rows={FINISHING_RATES}
            onQuickAdd={onQuickAdd}
          />
        </div>

        {/* Official Disclaimer Strip */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-gold-400/20 bg-gold-500/[0.06] px-5 py-4 text-sm">
          <p className="text-ivory-200/85 font-medium text-center sm:text-left">
            {SHOP.disclaimers.rates}
          </p>
          <a
            href="#calculator"
            className="shrink-0 inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-gold-300 hover:text-gold-200 transition-colors"
          >
            Open Cost Estimator <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
