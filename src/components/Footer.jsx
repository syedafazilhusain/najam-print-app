import React from 'react';
import BrandLogo from './BrandLogo';
import { SHOP } from '../data/shopData';

export default function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-navy-950/90 pt-12 pb-24 md:pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 pb-8 border-b border-white/[0.06]">
          <div>
            <BrandLogo className="w-10 h-10" showWordmark />
            <p className="mt-3 font-serif italic text-lg text-gold-300">“{SHOP.tagline}”</p>
            <p className="mt-1 text-xs text-ivory-200/55 max-w-md">{SHOP.addressFull}</p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ivory-200/70">
            <a href="#order-studio" className="hover:text-gold-300 transition-colors">
              Upload &amp; Bill
            </a>
            <a href="#rates" className="hover:text-gold-300 transition-colors">
              Rates
            </a>
            <a href="#calculator" className="hover:text-gold-300 transition-colors">
              Estimator
            </a>
            <a href="#csc-services" className="hover:text-gold-300 transition-colors">
              CSC Services
            </a>
            <a href="#about" className="hover:text-gold-300 transition-colors">
              About
            </a>
            <a href="#visit" className="hover:text-gold-300 transition-colors">
              Visit &amp; Contact
            </a>
            <a href="#counter" className="hover:text-brandgreen-300 transition-colors">
              Shop Counter Login
            </a>
            <a
              href={SHOP.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-gold-300 transition-colors"
            >
              Instagram
            </a>
            <a
              href={SHOP.mapsShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-gold-300 transition-colors"
            >
              Google Maps
            </a>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ivory-200/50">
          <p>
            © {new Date().getFullYear()} {SHOP.name}, {SHOP.city}. {SHOP.disclaimers.footer}
          </p>
          <p className="font-mono text-[11px]">
            {SHOP.disclaimers.rates}
          </p>
        </div>
      </div>
    </footer>
  );
}
