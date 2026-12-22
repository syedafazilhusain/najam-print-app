import React from 'react';
import { motion } from 'framer-motion';
import {
  BadgeCheck,
  ExternalLink,
  Instagram,
  MapPin,
  Quote,
  Star,
} from 'lucide-react';
import { SHOP } from '../data/shopData';

export default function ShopShowcase() {
  return (
    <section id="about" className="relative py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left: Real Storefront Photograph */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-7 relative group overflow-hidden rounded-[2rem] border border-gold-400/25 bg-navy-900 shadow-card min-h-[320px] sm:min-h-[420px]"
          >
            <img
              src="/images/real-storefront.webp"
              alt="Real night storefront of Najam Cyber Cafe & Xerox beside Syed Mansion in Jameel Colony, Amravati"
              className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-950/20 to-navy-950/20" />

            {/* Top badges */}
            <div className="absolute top-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-navy-950/80 border border-gold-400/35 px-3.5 py-1.5 backdrop-blur-md">
                <img
                  src="/images/shop-logo.png"
                  alt="Najam Online Workshop logo"
                  className="h-5 w-7 rounded object-contain scale-[1.25]"
                />
                <span className="font-mono text-[11px] font-semibold tracking-wider text-gold-200 uppercase">
                  Najam Online Workshop
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-200 backdrop-blur-md">
                <BadgeCheck className="w-3.5 h-3.5" />
                Verified Storefront
              </span>
            </div>

            {/* Bottom caption */}
            <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold-300 mb-1">
                  Actual Shop Photo · Evening View
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-ivory-50">
                  Syed Mansion, Gali No. 04, Left Side
                </h3>
                <p className="inline-flex items-center gap-1.5 text-xs text-ivory-200/80 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-gold-400" />
                  {SHOP.plusCode}
                </p>
              </div>

              <a
                href={SHOP.mapsShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl bg-navy-950/80 border border-white/15 px-3.5 py-2 font-mono text-xs text-ivory-100 backdrop-blur-md transition hover:border-gold-400/50 hover:text-gold-200"
              >
                Directions <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </motion.div>

          {/* Right: Story, Ratings & Real Review */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="lg:col-span-5 flex flex-col gap-5"
          >
            {/* Brand narrative */}
            <div className="glass-panel rounded-[2rem] p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold-400 mb-2">
                  Trusted Locally
                </p>
                <h3 className="font-display text-2xl font-bold text-ivory-50 leading-snug">
                  One Neighborhood Desk. Every Print &amp; Digital Need.
                </h3>
                <p className="mt-3 text-sm text-ivory-200/70 leading-relaxed">
                  {SHOP.ownerDescription}
                </p>
              </div>

              {/* Rating strip */}
              <div className="mt-6 grid grid-cols-3 gap-2.5">
                <a
                  href={SHOP.mapsShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-2xl border border-gold-400/25 bg-gold-500/[0.08] p-3 text-center transition hover:border-gold-400/55"
                >
                  <div className="flex items-center justify-center gap-1 font-mono text-lg font-bold text-gold-300">
                    <Star className="w-3.5 h-3.5 fill-gold-400 text-gold-400" />
                    {SHOP.ratings.google}
                  </div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-ivory-200/65 mt-0.5">
                    Google
                  </div>
                </a>
                <a
                  href={SHOP.magicpinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-2xl border border-gold-400/25 bg-gold-500/[0.08] p-3 text-center transition hover:border-gold-400/55"
                >
                  <div className="flex items-center justify-center gap-1 font-mono text-lg font-bold text-gold-300">
                    <Star className="w-3.5 h-3.5 fill-gold-400 text-gold-400" />
                    {SHOP.ratings.magicpin}
                  </div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-ivory-200/65 mt-0.5">
                    15 Magicpin
                  </div>
                </a>
                <div className="rounded-2xl border border-gold-400/25 bg-gold-500/[0.08] p-3 text-center">
                  <div className="flex items-center justify-center gap-1 font-mono text-lg font-bold text-gold-300">
                    <Star className="w-3.5 h-3.5 fill-gold-400 text-gold-400" />
                    {SHOP.ratings.justdial}
                  </div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-ivory-200/65 mt-0.5">
                    Justdial
                  </div>
                </div>
              </div>
            </div>

            {/* Real Featured Google Review */}
            <div className="glass-gold rounded-[2rem] p-6">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, idx) => (
                    <Star
                      key={idx}
                      className="w-4 h-4 fill-gold-400 text-gold-400"
                    />
                  ))}
                </div>
                <Quote className="w-5 h-5 text-gold-400/50" />
              </div>

              <p className="font-serif italic text-2xl text-ivory-50 leading-snug">
                “{SHOP.featuredReview.quote}”
              </p>
              <p className="mt-2 text-xs text-ivory-200/70 font-medium">
                — {SHOP.featuredReview.author}{' '}
                <span className="text-gold-300/80">· {SHOP.featuredReview.source}</span>
              </p>

              <div className="mt-4 pt-3.5 border-t border-gold-400/20 flex items-center justify-between gap-3">
                <a
                  href={SHOP.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-mono text-gold-200 hover:text-gold-100 transition"
                >
                  <Instagram className="w-4 h-4 text-gold-400" />
                  {SHOP.instagramHandle}
                </a>
                <a
                  href={SHOP.magicpinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-ivory-200/65 hover:text-gold-200 transition"
                >
                  Magicpin Partner <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
