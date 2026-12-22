import React, { useEffect, useState } from 'react';
import { Menu, MessageCircle, X } from 'lucide-react';
import BrandLogo from './BrandLogo';
import StatusBadge from './StatusBadge';
import InstallAppButton from './InstallAppButton';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';

const NAV_LINKS = [
  { href: '#order-studio', label: 'Upload & Bill' },
  { href: '#rates', label: 'Rates' },
  { href: '#calculator', label: 'Calculator' },
  { href: '#csc-services', label: 'CSC' },
  { href: '#visit', label: 'Visit' },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const primaryWa = buildWhatsAppUrl(
    SHOP.phones[0].raw,
    'Hello Najam Cyber Cafe, I want to print a document.'
  );

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled ? 'py-3' : 'py-5'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className={`flex items-center justify-between rounded-2xl px-4 sm:px-5 py-2.5 transition-all duration-500 ${
            scrolled
              ? 'glass-panel shadow-[0_16px_48px_rgba(0,0,0,0.45)] border-white/10'
              : 'bg-navy-950/35 backdrop-blur-md border border-white/[0.06]'
          }`}
        >
          <a href="#top" className="focus:outline-none">
            <BrandLogo className="w-9 h-9 sm:w-10 sm:h-10" showWordmark />
          </a>

          <nav className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-ivory-200/80 transition-colors hover:bg-white/[0.06] hover:text-gold-300"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <StatusBadge compact />
            <InstallAppButton compact />
            <a
              href={primaryWa}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2 rounded-xl bg-gold-500 px-4 py-2 text-sm font-semibold text-navy-950 shadow-gold transition-all hover:bg-gold-400 hover:-translate-y-0.5"
            >
              <MessageCircle className="w-4 h-4 transition-transform group-hover:scale-110" />
              <span>WhatsApp Print</span>
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 p-2 text-ivory-50 transition hover:border-gold-400/40"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu dropdown */}
        {mobileOpen && (
          <div className="md:hidden mt-2 rounded-2xl glass-panel border-white/10 p-4 shadow-2xl">
            <div className="mb-3 pb-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
              <StatusBadge />
              <InstallAppButton compact />
            </div>
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-ivory-100 hover:bg-white/[0.06] hover:text-gold-300"
                >
                  {link.label}
                </a>
              ))}
            </div>
            <a
              href={primaryWa}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 py-3 text-sm font-semibold text-navy-950 shadow-gold"
            >
              <MessageCircle className="w-4 h-4" />
              Send Documents on WhatsApp
            </a>
          </div>
        )}
      </div>
    </header>
  );
}
