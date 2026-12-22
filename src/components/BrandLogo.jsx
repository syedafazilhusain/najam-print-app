import React from 'react';

export default function BrandLogo({ className = 'h-10', showWordmark = false, size = 'md' }) {
  const sizes = {
    sm: 'h-9 w-auto',
    md: 'h-10 sm:h-11 w-auto',
    lg: 'h-14 sm:h-16 w-auto',
    xl: 'h-24 sm:h-28 w-auto',
  };

  if (!showWordmark) {
    return (
      <div
        className={`inline-flex items-center overflow-hidden rounded-xl border border-tealbrand-400/25 bg-gradient-to-br from-[#0B3338] to-[#040B14] shadow-teal ${className}`}
      >
        <img
          src="./images/shop-logo.png"
          alt="Najam Online Workshop — Najam Cyber Cafe & Xerox logo"
          className="h-full w-full object-contain scale-[1.08]"
        />
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`relative overflow-hidden rounded-xl border border-tealbrand-400/30 bg-[#061D23] shadow-sm ${
          size === 'lg' ? 'h-12 w-32 sm:h-14 sm:w-36' : 'h-10 w-[108px] sm:h-11 sm:w-[126px]'
        }`}
      >
        <img
          src="./images/shop-logo.png"
          alt="Najam Online Workshop logo"
          className="h-full w-full object-cover object-center scale-[1.28]"
        />
      </div>
      <div className="leading-none hidden md:block">
        <div className="font-display font-bold tracking-[0.04em] text-ivory-50 text-sm">
          NAJAM <span className="text-gold-400">CYBER</span>{' '}
          <span className="text-brandgreen-400 text-xs font-semibold">&amp; XEROX</span>
        </div>
        <div className="font-mono text-[10px] tracking-[0.18em] text-ivory-200/60 uppercase mt-1">
          Amravati · Est. Local Trust
        </div>
      </div>
    </div>
  );
}
