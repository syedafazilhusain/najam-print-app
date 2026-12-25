import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText } from '../components/WordsSheet';
import { Labelled } from '../ui';
import { Screen, Previous, useDraft } from './shell';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const parts = (s) => s.split('-').map(Number);
/** Full years, months and days from one date to another. */
export function ageOn(born, on) {
  const [y, m, d] = parts(born); const [Y, M, D] = parts(on);
  let years = Y - y; let months = M - m; let days = D - d;
  if (days < 0) { months -= 1; const before = new Date(Date.UTC(Y, M - 1, 0)).getUTCDate(); days = D + Math.max(0, before - d); }
  if (months < 0) { months += 12; years -= 1; }
  return { years, months, days, all: Math.round((Date.UTC(Y, M - 1, D) - Date.UTC(y, m - 1, d)) / 86400000) };
}

export default function AgeTool({ L, onClose }) {
  const [{ born }, put, prev, bring] = useDraft('najam_age', { born: '' }); const setBorn = (x) => put({ born: x });
  const [on, setOn] = useState(today);
  const [copied, setCopied] = useState(false);
  const ok = born && on && born <= on;
  const a = ok ? ageOn(born, on) : null;
  const text = a && L(`${a.years} years, ${a.months} months, ${a.days} days`, `${a.years} साल, ${a.months} महीने, ${a.days} दिन`, `${a.years} سال، ${a.months} مہینے، ${a.days} دن`);
  return (
    <Screen L={L} title={L('Age for forms', 'फ़ॉर्म के लिए उम्र', 'فارم کے لیے عمر')} onClose={onClose}>
      <div className="space-y-4">
        <Previous L={L} prev={!born && prev} name={prev?.born?.split('-').reverse().join('/')} onClick={bring} />
        <Labelled label={L('Date of birth', 'जन्म तारीख', 'تاریخ پیدائش')}><input type="date" className="field num" max={today()} value={born} onChange={(e) => { setBorn(e.target.value); }} /></Labelled>
        <Labelled label={L('Age on this date', 'किस तारीख को उम्र', 'کس تاریخ کو عمر')} hint={L('the last date written in the form', 'फ़ॉर्म में लिखी तारीख', 'فارم میں لکھی تاریخ')}><input type="date" className="field num" value={on} onChange={(e) => setOn(e.target.value)} /></Labelled>
        {born && on && !ok && <p role="alert" className="text-bad">{L('The date of birth is after the other date.', 'जन्म तारीख दूसरी तारीख के बाद की है।', 'تاریخ پیدائش دوسری تاریخ کے بعد کی ہے۔')}</p>}
        {a && (
          <div className="rounded-[var(--r)] bg-c5 p-5 text-letter" role="status">
            <div className="grid grid-cols-3 gap-2 text-center">{[[a.years, L('years', 'साल', 'سال')], [a.months, L('months', 'महीने', 'مہینے')], [a.days, L('days', 'दिन', 'دن')]].map(([n, w]) => <div key={w}><b className="num block text-[44px] font-bold leading-none">{n}</b><span className="mt-1.5 block font-medium">{w}</span></div>)}</div>
            <p className="num mt-4 border-t border-letter/15 pt-3 text-center">{L(`${a.all} days in all`, `कुल ${a.all} दिन`, `کل ${a.all} دن`)}</p>
          </div>
        )}
        {a && <button type="button" className="btn-line w-full" onClick={() => copyText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); })}>{copied ? <Check size={19} /> : <Copy size={19} />}{copied ? L('Copied', 'कॉपी हो गया', 'کاپی ہو گیا') : L('Copy', 'कॉपी करें', 'کاپی کریں')}</button>}
      </div>
    </Screen>
  );
}
