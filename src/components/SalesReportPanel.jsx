import React, { useMemo, useState } from 'react';
import { Calendar, Download, FileSpreadsheet, IndianRupee, Layers, PackageCheck } from 'lucide-react';
import { formatINR } from '../utils/pdfUtils';

const PERIOD_TABS = [
  { id: 'today', label: 'Today' },
  { id: 'daily', label: 'Day-wise' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'all', label: 'All' },
];

function getISTDateObj(iso) {
  const d = iso ? new Date(iso) : new Date();
  const istStr = d.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  return new Date(istStr);
}

function getDayKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDayLabel(d) {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getMonthKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getMonthLabel(d) {
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export default function SalesReportPanel({ orders }) {
  const [period, setPeriod] = useState('today');

  const todayKey = useMemo(() => getDayKey(getISTDateObj()), []);

  const enrichedOrders = useMemo(
    () =>
      orders.map((o) => {
        const d = getISTDateObj(o.createdAt);
        return {
          ...o,
          _date: d,
          _dayKey: getDayKey(d),
          _dayLabel: getDayLabel(d),
          _monthKey: getMonthKey(d),
          _monthLabel: getMonthLabel(d),
          _yearKey: String(d.getFullYear()),
          _amount: Number(o.totalAmount) || 0,
          _sheets: Number(o.totalSheets) || 0,
        };
      }),
    [orders]
  );

  const summaryOrders = useMemo(() => {
    if (period === 'today') return enrichedOrders.filter((o) => o._dayKey === todayKey);
    if (period === 'monthly') {
      const mk = getMonthKey(getISTDateObj());
      return enrichedOrders.filter((o) => o._monthKey === mk);
    }
    if (period === 'yearly') {
      const yk = String(getISTDateObj().getFullYear());
      return enrichedOrders.filter((o) => o._yearKey === yk);
    }
    return enrichedOrders;
  }, [enrichedOrders, period, todayKey]);

  const kpis = useMemo(() => {
    const totalOrders = summaryOrders.length;
    const paidOrders = summaryOrders.filter((o) => o.status === 'delivered');
    const pendingOrders = summaryOrders.filter((o) => o.status === 'pending').length;
    const readyOrders = summaryOrders.filter((o) => o.status === 'printed').length;
    const revenuePaid = paidOrders.reduce((s, o) => s + o._amount, 0);
    const totalBilled = summaryOrders.reduce((s, o) => s + o._amount, 0);
    const sheets = summaryOrders.reduce((s, o) => s + o._sheets, 0);
    return {
      totalOrders,
      paidCount: paidOrders.length,
      pendingOrders,
      readyOrders,
      revenuePaid,
      totalBilled,
      sheets,
    };
  }, [summaryOrders]);

  // Breakdown rows for day-wise / monthly / yearly
  const breakdown = useMemo(() => {
    if (period === 'today' || period === 'all') return [];
    const map = new Map();
    enrichedOrders.forEach((o) => {
      const key =
        period === 'daily' ? o._dayKey : period === 'monthly' ? o._monthKey : o._yearKey;
      const label =
        period === 'daily' ? o._dayLabel : period === 'monthly' ? o._monthLabel : o._yearKey;
      const cur = map.get(key) || {
        key,
        label,
        orders: 0,
        paidOrders: 0,
        billed: 0,
        collected: 0,
        sheets: 0,
      };
      cur.orders += 1;
      cur.billed += o._amount;
      cur.sheets += o._sheets;
      if (o.status === 'delivered') {
        cur.paidOrders += 1;
        cur.collected += o._amount;
      }
      map.set(key, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }, [enrichedOrders, period]);

  const maxBilled = Math.max(1, ...breakdown.map((b) => b.billed));

  const handleExportCSV = () => {
    const header = ['Pickup Code', 'Date', 'Customer', 'Phone', 'Status', 'Payment', 'Sheets', 'Amount (INR)', 'Files'];
    const rows = enrichedOrders.map((o) => [
      o.code,
      o._dayLabel,
      `"${(o.customerName || '').replace(/"/g, '""')}"`,
      o.customerPhone || '',
      o.status,
      o.paymentMode || 'COD',
      o._sheets,
      o._amount,
      `"${(o.items || []).map((i) => i.fileName).join('; ').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `najam-sales-report-${todayKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Period Switcher + Export CSV */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#06181E] p-1">
          {PERIOD_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPeriod(t.id)}
              className={`rounded-xl px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                period === t.id
                  ? 'bg-gold-400 text-navy-950 shadow'
                  : 'text-ivory-200/65 hover:text-ivory-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          disabled={orders.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-tealbrand-400/35 bg-tealbrand-500/15 px-3 py-2 font-mono text-[11px] font-bold text-tealbrand-400 hover:bg-tealbrand-500 hover:text-navy-950 transition disabled:opacity-40"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-brandgreen-400/35 bg-gradient-to-br from-brandgreen-500/20 to-[#071C22] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-brandgreen-300">
            Collected (Paid)
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-extrabold text-ivory-50 mt-1 flex items-center">
            <IndianRupee className="w-5 h-5 text-brandgreen-400" />
            {formatINR(kpis.revenuePaid)}
          </p>
          <p className="font-mono text-[10px] text-brandgreen-200/70 mt-0.5">
            {kpis.paidCount} paid order{kpis.paidCount !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-gold-400/30 bg-[#082027] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-gold-300">
            Total Billed
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-extrabold text-gold-300 mt-1 flex items-center">
            <IndianRupee className="w-5 h-5" />
            {formatINR(kpis.totalBilled)}
          </p>
          <p className="font-mono text-[10px] text-ivory-200/55 mt-0.5">
            {kpis.totalOrders} total order{kpis.totalOrders !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-tealbrand-400/25 bg-[#082027] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-tealbrand-400 flex items-center gap-1">
            <PackageCheck className="w-3 h-3" /> Active Queue
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-ivory-50 mt-1">
            {kpis.pendingOrders + kpis.readyOrders}
          </p>
          <p className="font-mono text-[10px] text-ivory-200/55 mt-0.5">
            {kpis.pendingOrders} pending · {kpis.readyOrders} ready
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#082027] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-ivory-200/60 flex items-center gap-1">
            <Layers className="w-3 h-3 text-gold-400" /> Sheets Printed
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-ivory-50 mt-1">
            {kpis.sheets}
          </p>
          <p className="font-mono text-[10px] text-ivory-200/55 mt-0.5">
            {period === 'today' ? 'Today' : period === 'all' ? 'Lifetime' : `This ${period}`}
          </p>
        </div>
      </div>

      {/* Day-wise / Monthly / Yearly Breakdown Chart & Table */}
      {breakdown.length > 0 && (
        <div className="rounded-3xl border border-white/[0.08] bg-[#082027] p-4 sm:p-5 space-y-3">
          <h4 className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-400 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            {period === 'daily'
              ? 'Day-wise Sales History'
              : period === 'monthly'
              ? 'Monthly Sales History'
              : 'Yearly Sales History'}
          </h4>

          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {breakdown.map((row) => (
              <div
                key={row.key}
                className="rounded-2xl border border-white/[0.06] bg-navy-950/60 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-ivory-50">{row.label}</p>
                    <p className="font-mono text-[10px] text-ivory-200/55">
                      {row.orders} order{row.orders !== 1 ? 's' : ''} · {row.paidOrders} paid ·{' '}
                      {row.sheets} sheet{row.sheets !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="text-sm font-extrabold text-brandgreen-300">
                      ₹{formatINR(row.collected)}
                    </p>
                    <p className="text-[10px] text-gold-300/80">
                      Billed ₹{formatINR(row.billed)}
                    </p>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-gold-400 to-brandgreen-400 transition-all duration-500"
                    style={{ width: `${Math.max(4, Math.round((row.billed / maxBilled) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
