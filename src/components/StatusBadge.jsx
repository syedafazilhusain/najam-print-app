import React, { useEffect, useState } from 'react';
import { SHOP } from '../data/shopData';

function getISTStatus() {
  try {
    const now = new Date();
    const istString = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
    const istDate = new Date(istString);
    const totalMinutes = istDate.getHours() * 60 + istDate.getMinutes();
    const openMinutes = SHOP.hours.openHour * 60 + SHOP.hours.openMinute;
    const closeMinutes = SHOP.hours.closeHour * 60 + SHOP.hours.closeMinute;
    const isOpen = totalMinutes >= openMinutes && totalMinutes < closeMinutes;
    return {
      isOpen,
      label: isOpen ? 'Open Now · Until 11:30 PM' : 'Closed · Opens 10:00 AM',
      shortLabel: isOpen ? 'Open Now' : 'Closed',
    };
  } catch {
    return {
      isOpen: true,
      label: 'Open Daily · 10 AM – 11:30 PM',
      shortLabel: 'Open Daily',
    };
  }
}

export default function StatusBadge({ compact = false }) {
  const [status, setStatus] = useState(getISTStatus);

  useEffect(() => {
    const timer = setInterval(() => setStatus(getISTStatus()), 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-medium tracking-wide ${
        status.isOpen
          ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'
          : 'border-amber-400/25 bg-amber-500/10 text-amber-300'
      }`}
    >
      <span className="relative flex h-2 w-2">
        {status.isOpen && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        )}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${
            status.isOpen ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
        />
      </span>
      <span>{compact ? status.shortLabel : status.label}</span>
    </span>
  );
}
