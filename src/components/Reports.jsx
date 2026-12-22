import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { saveBlob } from '../lib/native';
import { formatINR } from '../utils/pdfUtils';
import { Segmented } from '../ui';

const two = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const monthKey = (d) => dayKey(d).slice(0, 7);

// Money is counted on the day it was taken at the counter, not the day the order came in.
export default function Reports({ orders }) {
  const [span, setSpan] = useState('days');
  const paid = useMemo(() => orders.filter((o) => o.status === 'delivered').map((o) => ({ ...o, on: new Date(o.deliveredAt || o.createdAt) })), [orders]);
  const sum = (l) => l.reduce((s, o) => s + o.totalAmount, 0);
  const now = new Date();
  const today = paid.filter((o) => dayKey(o.on) === dayKey(now));
  const month = paid.filter((o) => monthKey(o.on) === monthKey(now));

  const bars = useMemo(() => {
    const byDay = span === 'days';
    return Array.from({ length: byDay ? 14 : 12 }, (_, i) => {
      const d = byDay ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13 + i) : new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
      const key = byDay ? dayKey : monthKey;
      const list = paid.filter((o) => key(o.on) === key(d));
      return { key: key(d), label: d.toLocaleDateString('en-IN', byDay ? { weekday: 'short', day: 'numeric', month: 'short' } : { month: 'long', year: 'numeric' }), n: list.length, total: sum(list) };
    }).reverse();
  }, [paid, span]);
  const top = Math.max(1, ...bars.map((b) => b.total));

  const csv = () => {
    // A leading = + - @ would run as a formula in Excel, so it is made plain text.
    const cell = (x) => `"${String(x ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
    const rows = [['Code', 'Ordered', 'Collected', 'Customer', 'Phone', 'Status', 'Sheets', 'Amount', 'Files'],
      ...orders.map((o) => [o.code, new Date(o.createdAt).toLocaleString('en-IN'), o.deliveredAt ? new Date(o.deliveredAt).toLocaleString('en-IN') : '', o.customerName, o.customerPhone, o.status, o.totalSheets, o.totalAmount, o.items.map((i) => i.fileName).join('; ')])];
    saveBlob(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }), `najam-orders-${dayKey(now)}.csv`);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="num grid grid-cols-2 gap-3">
        {[['Today', today, 'bg-c6'], ['This month', month, 'bg-c1']].map(([name, l, bg]) => (
          <div key={name} className={`rounded-[28px] p-5 text-letter ${bg}`}><p className="text-[15px] font-medium">{name}</p><p className="mt-5 text-[28px] font-semibold leading-none tracking-tight sm:text-4xl">₹{formatINR(sum(l))}</p><p className="mt-2 text-[14px]">{l.length} {l.length === 1 ? 'order' : 'orders'} collected</p></div>
        ))}
      </div>
      <section className="panel p-4">
        <Segmented label="Report period" value={span} onChange={setSpan} options={[{ id: 'days', label: 'Last 14 days' }, { id: 'months', label: 'Last 12 months' }]} />
        <ul className="num mt-4 space-y-2.5">
          {bars.map((b) => (
            <li key={b.key} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 text-[15px]">
              <span className="text-soft">{b.label}</span>
              <span className="h-5 overflow-hidden rounded-full bg-tint"><span className="block h-full rounded-full bg-violet" style={{ width: `${(b.total / top) * 100}%` }} /></span>
              <span className="min-w-[4.5rem] text-right"><b>₹{formatINR(b.total)}</b></span>
            </li>
          ))}
        </ul>
      </section>
      <button type="button" className="btn-line w-full" onClick={csv} disabled={!orders.length}><Download size={18} />Download all orders for Excel</button>
    </div>
  );
}
