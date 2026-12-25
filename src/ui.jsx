import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, X } from 'lucide-react';
import { useBack } from './lib/back';

export function Logo({ size = 44, counter = false }) {
  return <img src={`./icons/${counter ? 'counter' : 'customer'}-192.png`} width={size} height={size} alt="" className="shrink-0" />;
}

/* Small grey line over a strong name, round buttons on the right. */
export function TopBar({ over, name, counter, children }) {
  return (
    <div className="flex min-h-[68px] items-center gap-3 bg-page px-4 py-2 text-ink">
      <Logo counter={counter} />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-[14px] text-soft">{over}</p>
        <p className="truncate text-[18px] font-semibold tracking-tight">{name}</p>
      </div>
      {children}
    </div>
  );
}

export const roundBtn = 'flex h-12 min-w-[48px] shrink-0 items-center justify-center rounded-full bg-paper px-3 font-semibold text-ink shadow-soft';

/* Floating dark dock */
export function Dock({ tabs, active, onChange, className = '', light = false, flat = false }) {
  if (flat) return (
    <nav className={`-mb-[max(10px,var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))] flex border-t border-line bg-paper pb-[max(4px,var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))] text-soft ${className}`}>
      {tabs.map(([id, Icon, name, badge]) => (
        <button key={id} type="button" aria-current={active === id ? 'page' : undefined} onClick={() => onChange(id)}
          className={`relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-[13px] leading-tight ${active === id ? 'font-semibold text-violet' : 'font-medium'}`}>
          {active === id && <span aria-hidden="true" className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-violet" />}
          <Icon size={24} strokeWidth={active === id ? 2.4 : 2} />{name}
          {badge > 0 && <span className="num absolute left-[calc(50%+6px)] top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sun px-1 text-[12px] font-semibold text-letter">{badge}</span>}
        </button>
      ))}
    </nav>
  );
  if (light) return (
    <nav className={`mx-4 mb-3 flex gap-1 rounded-[28px] bg-paper p-1.5 text-soft shadow-dock ring-1 ring-line ${className}`}>
      {tabs.map(([id, Icon, name, badge]) => (
        <button key={id} type="button" aria-current={active === id ? 'page' : undefined} onClick={() => onChange(id)}
          className={`relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[23px] text-[13px] leading-tight transition-colors ${active === id ? 'bg-tint font-semibold text-violet' : 'font-medium'}`}>
          <Icon size={23} strokeWidth={active === id ? 2.4 : 2} />{name}
          {badge > 0 && <span className="num absolute left-[calc(50%+6px)] top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sun px-1 text-[12px] font-semibold text-letter">{badge}</span>}
        </button>
      ))}
    </nav>
  );
  const many = tabs.length > 3; // icon above the name when four have to fit
  return (
    <nav className={`mx-4 mb-3 flex gap-1 rounded-full bg-letter p-1.5 text-white shadow-nav ring-1 ring-white/10 ${className}`}>
      {tabs.map(([id, Icon, name, badge]) => (
        <button key={id} type="button" aria-current={active === id ? 'page' : undefined} onClick={() => onChange(id)}
          className={`relative flex min-h-[52px] flex-1 items-center justify-center rounded-full font-medium transition-colors ${many ? 'flex-col gap-0.5 text-[12px]' : 'gap-2 text-[15px]'} ${active === id ? 'bg-white text-letter' : 'text-white/80'}`}>
          <Icon size={20} strokeWidth={2} />{name}
          {badge > 0 && <span className={`num absolute ${many ? 'left-[calc(50%+4px)] top-0.5' : 'left-[calc(50%-26px)] top-1'} flex h-5 min-w-[20px] items-center justify-center rounded-full bg-c1 px-1 text-[12px] font-semibold text-letter`}>{badge}</span>}
        </button>
      ))}
    </nav>
  );
}

export const LOOK = {
  bw: ['bg-c1', 'bw'], 'color-text': ['bg-c2', 'color'], 'color-photo': ['bg-c3', 'photo'], a3: ['bg-c4', 'a3'], passport: ['bg-c5', 'passport'],
  'ID-card': ['bg-c4', 'idcard'], 'Sticker-A4': ['bg-c2', 'sticker'], 'Glossy-A4': ['bg-c6', 'glossy'], 'Bond-A4': ['bg-c5', 'bond'], A5: ['bg-c1', 'a5'],
};
export const lookOf = (size, mode) => LOOK[size] || LOOK[size === 'Passport-4x6' ? 'passport' : size === 'A3' ? 'a3' : mode] || LOOK.bw;

export function Segmented({ value, onChange, options, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-[20px] bg-tint p-1">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
          className={`min-h-[44px] flex-1 rounded-2xl px-1.5 text-[14px] font-semibold leading-tight transition ${
            value === o.id ? 'bg-act text-onact shadow-soft' : 'text-ink'}`}>
          {o.label}
          {o.sub && <span className={`num block text-[13px] font-medium ${value === o.id ? 'opacity-85' : 'text-soft'}`}>{o.sub}</span>}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, label, max = 999 }) {
  const n = parseInt(value, 10) || 0;
  const step = 'flex h-11 w-11 shrink-0 items-center justify-center text-ink disabled:opacity-30';
  return (
    <div dir="ltr" className="flex items-center rounded-2xl border border-line bg-paper">
      <button type="button" className={step} disabled={n <= 1} onClick={() => onChange(n - 1)} aria-label={`${label}: less`}><Minus size={18} /></button>
      <input inputMode="numeric" aria-label={label} value={value} onFocus={(e) => e.target.select()}
        onChange={(e) => { const d = e.target.value.replace(/\D/g, ''); onChange(d === '' ? '' : Math.min(max, +d)); }}
        onBlur={() => n < 1 && onChange(1)}
        className="num w-full min-w-0 bg-transparent text-center text-lg font-bold outline-none" />
      <button type="button" className={step} disabled={n >= max} onClick={() => onChange(n + 1)} aria-label={`${label}: more`}><Plus size={18} /></button>
    </div>
  );
}

/* A live picture of what will come out of the printer. */
export function SheetPreview({ item, size = 104 }) {
  const passport = item.paperSize === 'Passport-4x6';
  const mono = item.calc?.effectiveMode === 'bw';
  const a3 = item.paperSize === 'A3';
  const card = item.paperSize === 'ID-card';
  const w = card ? size * 1.35 : a3 ? size : size * (item.paperSize === 'A5' ? 0.66 : 0.84);
  const h = card ? w * 0.63 : passport ? w * 0.68 : w * 1.41;
  const behind = Math.min(3, (parseInt(item.copies, 10) || 1) - 1);
  const pic = item.thumb && { filter: mono ? 'grayscale(1) contrast(1.1)' : 'none' };
  return (
    <div className="relative shrink-0" style={{ width: Math.max(size, w) + 10, height: h + 12 }} aria-hidden="true">
      {Array.from({ length: behind }, (_, i) => (
        <div key={i} className="absolute rounded-md border border-letter/10 bg-white transition-all" style={{ width: w, height: h, left: (behind - i) * 4, top: (behind - i) * 4 }} />
      ))}
      <div className={`absolute left-0 top-0 overflow-hidden rounded-md bg-white shadow-[0_14px_24px_-10px_rgb(21_19_43/.45)] transition-all ${item.lamination !== 'none' ? 'ring-4 ring-board/40' : ''}`}
        style={{ width: w, height: h }}>
        {passport ? (
          <div className="grid h-full grid-cols-4 grid-rows-2 gap-[3px] p-[4px]">
            {Array.from({ length: 8 }, (_, i) => (item.thumb
              ? <img key={i} src={item.thumb} alt="" className="h-full w-full object-cover" />
              : <div key={i} className="bg-tint" />))}
          </div>
        ) : item.thumb ? (
          <img src={item.thumb} alt="" className="h-full w-full object-contain" style={pic} />
        ) : (
          <div className="space-y-[7px] p-3 pt-4">
            {[90, 70, 95, 85, 60, 92, 75].map((x, i) => <div key={i} className="h-[4px]" style={{ width: `${x}%`, background: mono ? '#9aa3b5' : 'rgb(var(--board))' }} />)}
          </div>
        )}
        {item.sides === 'double' && !passport && !card && (
          <div className="absolute bottom-0 right-0 h-6 w-6 bg-gradient-to-tl from-letter/25 from-50% to-[#d9d4ec] to-50%" />
        )}
      </div>
    </div>
  );
}

// Drawn straight into <body>: inside the sticky header it would sit under the bottom bar.
export function Modal({ title, label, onClose, children, footer, ...page }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useBack(onClose);
  useEffect(() => {
    const back = document.activeElement;
    ref.current?.focus();
    const key = (e) => e.key === 'Escape' && close.current();
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; back?.focus?.(); };
  }, []);
  return createPortal(
    <div {...page} className="sheet fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="no-print absolute inset-0 bg-[#15132B]/60" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label || title}
        className="rise relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-paper outline-none sm:rounded-[28px]">
        <div className="no-print flex items-center justify-between border-b border-line py-2 pe-2 ps-5">
          <h2 className="text-xl">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center"><X size={22} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}{!footer && <div className="safe-b" />}</div>
        {footer && <div className="no-print safe-b border-t border-line px-5 pt-3">{footer}</div>}
      </div>
    </div>, document.body);
}

// group: several buttons inside, so a tap on the words must not press the first one.
export function Labelled({ label, hint, error, group, children }) {
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className="block">
      <span className="mb-1.5 block text-[15px] font-semibold">{label}{hint && <span className="font-normal text-soft"> ({hint})</span>}</span>
      {children}
      {error && <span role="alert" className="mt-1 block text-[15px] text-bad">{error}</span>}
    </Tag>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div role="status" className="rise fixed inset-x-3 top-[76px] z-[60] mx-auto max-w-md rounded-2xl bg-letter px-4 py-3 text-center font-semibold text-white ring-1 ring-white/20">{toast}</div>
  );
}
