import React from 'react';

const USUAL = ['The file does not open', 'The pages are not clear', 'This paper is finished today', 'The printer is not working now', 'Too far for home delivery', 'The shop is about to close'];
/* Why an order is not taken. The customer reads it, so it can also be written by hand. */
export default function Reasons({ value, onChange, light }) {
  return (
    <div>
      <div className="flex flex-wrap gap-2">{USUAL.map((r) => <button key={r} type="button" aria-pressed={value === r} onClick={() => onChange(value === r ? '' : r)} className={`min-h-[42px] rounded-full px-3.5 text-[14px] font-medium ${value === r ? 'bg-letter text-white' : light ? 'bg-white/65' : 'bg-tint'}`}>{r}</button>)}</div>
      <input className="field mt-2.5" maxLength={200} dir="auto" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Or write the reason (optional)" aria-label="Reason" />
    </div>
  );
}
