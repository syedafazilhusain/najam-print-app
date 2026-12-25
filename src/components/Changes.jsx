import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, IndianRupee, Megaphone, Palette, ReceiptText, RefreshCw, RotateCcw, Smartphone, Store } from 'lucide-react';
import { fetchChanges, subscribeChanges, undoChange } from '../lib/supabase';
import { UIS } from '../lib/look';
import { Segmented } from '../ui';
import { formatINR } from '../utils/pdfUtils';

const STATUS = { pending: 'New', accepted: 'Approved', printed: 'Ready', out: 'On the way', delivered: 'Collected', cancelled: 'Cancelled' };
const PAY = { claimed: 'customer says paid', paid: 'paid', missing: 'money did not come' };
const money = (v) => (v == null ? 'none' : `₹${formatINR(v)}`);
const words = (v) => (v == null || v === '' ? 'empty' : typeof v === 'boolean' ? (v ? 'on' : 'off') : String(v));
const RATES = { bwRate: 'black & white', colorTextRate: 'colour text', colorPhotoRate: 'colour photo', price: 'price', label: 'name', active: 'shown', per: 'charged per' };

// A list of papers or extras, compared one by one.
function listDiff(a = [], b = []) {
  const out = [];
  (b || []).forEach((n) => { const o = (a || []).find((x) => x.id === n.id); if (!o) { out.push(`Added: ${n.label}`); return; } Object.keys(RATES).forEach((k) => { const was = k === 'active' ? o[k] !== false : o[k]; const is = k === 'active' ? n[k] !== false : n[k]; if (was !== is && (was != null || is != null)) out.push(`${n.label}, ${RATES[k]}: ${/Rate|price/.test(k) ? `${money(was)} to ${money(is)}` : `${words(was)} to ${words(is)}`}`); }); });
  (a || []).filter((o) => !(b || []).some((n) => n.id === o.id)).forEach((o) => out.push(`Removed: ${o.label}`));
  return out;
}
const NAMES = { stepRate: 'charge', freeAbove: 'free from', handling: 'handling fee', minOrder: 'smallest order', maxKm: 'farthest km', stepKm: 'charge goes up every km', on: 'on or off', open: 'opens', close: 'closes', orders: 'orders while closed', days: 'single days', off: 'holidays' };
const flat = (a = {}, b = {}) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].filter((k) => JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k])).map((k) => { const x = a?.[k]; const y = b?.[k]; return `${NAMES[k] || k}: ${typeof (y ?? x) === 'object' ? 'changed' : `${words(x)} to ${words(y)}`}`; });

/* What happened, in words: [heading, lines, icon, does it matter]. */
export function tell(l) {
  const { old: a, new: b } = l;
  if (l.kind === 'phone') return [l.act === 'insert' ? 'A phone logged in' : 'A phone was removed', [l.name], Smartphone, true];
  if (l.kind === 'offer') return [{ insert: 'New offer sent', delete: 'Offer deleted', update: 'Offer changed' }[l.act], [l.name, ...(l.act === 'update' && a.ends_at !== b.ends_at ? ['It ends at another time'] : [])], Megaphone, true];
  if (l.kind === 'order') {
    const out = [];
    if ('status' in b) out.push(`${STATUS[a.status] || a.status} to ${STATUS[b.status] || b.status}`);
    if ('total_amount' in b) out.push(`Price ${money(a.total_amount)} to ${money(b.total_amount)}`);
    if ('pay_state' in b) out.push(`Payment: ${PAY[b.pay_state] || 'not marked'}`);
    if (b.cancel_note) out.push(`Reason: ${b.cancel_note}`);
    return [`Order ${l.name}`, out.length ? out : ['Note on the price'], ReceiptText, b.status === 'cancelled' || 'total_amount' in b || b.pay_state === 'missing' || a.status === 'delivered'];
  }
  const out = [];
  if ('paper_sizes' in b) out.push(...listDiff(a.paper_sizes, b.paper_sizes)); if ('add_ons' in b) out.push(...listDiff(a.add_ons, b.add_ons));
  if ('bulk_rate' in b) out.push(`Bulk rate: ${money(a.bulk_rate)} to ${money(b.bulk_rate)}`); if ('bulk_threshold' in b) out.push(`Bulk rate starts at: ${a.bulk_threshold} to ${b.bulk_threshold} pages`);
  if ('delivery' in b) out.push(...flat(a.delivery, b.delivery).map((t) => `Home delivery, ${t}`)); if ('hours' in b) out.push(...flat(a.hours, b.hours).map((t) => `Timing, ${t}`));
  if ('force_status' in b) out.push(`Shop: ${{ open: 'opened by hand', closed: 'closed by hand', auto: 'by the timing' }[b.force_status] || b.force_status}`);
  if ('upi' in b) out.push(`UPI ID: ${words(a.upi)} to ${words(b.upi)}`); if ('announcement' in b) out.push(`Notice: ${words(b.announcement)}`);
  if ('look' in b) out.push(a.look?.ui !== b.look?.ui ? `Look: ${UIS[a.look?.ui] || UIS.bold} to ${UIS[b.look?.ui] || UIS.bold}` : 'App design changed');
  const rates = 'paper_sizes' in b || 'add_ons' in b || 'bulk_rate' in b || 'bulk_threshold' in b;
  return [rates ? 'Rates changed' : 'look' in b ? 'Design changed' : 'upi' in b ? 'UPI ID changed' : 'Shop settings changed', out.length ? out : ['Small change'], rates ? IndianRupee : 'look' in b ? Palette : Store, !('force_status' in b) || Object.keys(b).length > 1];
}

const dayName = (d) => { const t = new Date(d); const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : t.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }); };
const clock = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/* The admin's first screen: everything the shop phones changed, newest first, and a way back. */
export default function Changes({ say, onUndone }) {
  const [list, setList] = useState(null); const [show, setShow] = useState('main'); const [open, setOpen] = useState(0); const [ask, setAsk] = useState(null); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [many, setMany] = useState(100);
  const load = () => fetchChanges(many).then((l) => { setList(l); setError(''); }).catch((e) => setError(`Changes did not load: ${e.message}`));
  useEffect(() => { load(); const off = subscribeChanges(load); const wake = () => document.visibilityState === 'visible' && load(); document.addEventListener('visibilitychange', wake); return () => { off(); document.removeEventListener('visibilitychange', wake); }; }, [many]);
  const shown = useMemo(() => (list || []).map((l) => ({ l, t: tell(l) })).filter(({ l, t }) => (show === 'main' ? t[3] : show === 'orders' ? l.kind === 'order' : true)), [list, show]);
  const undo = async (l, force) => {
    setBusy(true);
    try {
      const r = await undoChange(l.id, force);
      if (r === 'newer') { setAsk({ id: l.id, newer: true }); setBusy(false); return; }
      say(r === 'gone' ? 'That is not there any more, so nothing was changed.' : 'The old values are back.'); setAsk(null); onUndone?.(); await load();
    } catch (e) { say(`Not changed: ${e.message}`); }
    setBusy(false);
  };
  let last = '';
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center"><h1 className="flex-1 text-[24px]">Changes</h1><button type="button" onClick={load} aria-label="Refresh" className="flex h-11 w-11 items-center justify-center rounded-full bg-tint"><RefreshCw size={20} /></button></div>
      <Segmented label="What to show" value={show} onChange={setShow} options={[{ id: 'main', label: 'Important' }, { id: 'orders', label: 'Orders' }, { id: 'all', label: 'All' }]} />
      {error && <p role="alert" className="panel p-4 text-bad">{error}</p>}
      {list && !shown.length && !error && <p className="py-8 text-center text-soft">Nothing yet. When a shop phone changes a rate, the timing, an offer or an order, it shows up here with the old values.</p>}
      {!list && !error && <p className="py-8 text-center text-soft">Loading</p>}
      {shown.map(({ l, t: [head, lines, Icon] }) => {
        const day = dayName(l.at); const top = day !== last; last = day; const on = open === l.id; const rest = lines.length > 2;
        return (
          <React.Fragment key={l.id}>
            {top && <h2 className="pt-3 text-[17px]">{day}</h2>}
            <article className="panel p-4">
              <div className="flex items-start gap-3">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-letter ${{ order: 'bg-c2', offer: 'bg-c3', phone: 'bg-c6' }[l.kind] || 'bg-c1'}`}><Icon size={20} /></span>
                <div className="min-w-0 flex-1"><b className="block font-semibold leading-tight">{head}</b>
                  <ul className="num mt-1 space-y-0.5 text-[15px] leading-snug">{(on ? lines : lines.slice(0, 2)).map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul>
                  {rest && <button type="button" onClick={() => setOpen(on ? 0 : l.id)} className="flex min-h-[40px] items-center gap-1 text-[14px] font-semibold text-violet">{on ? 'Show less' : `${lines.length - 2} more`}<ChevronDown size={16} className={on ? 'rotate-180' : ''} /></button>}
                  <p className="mt-1 text-[14px] text-soft">{l.byAdmin ? 'You' : l.who}, {clock(l.at)}</p></div>
              </div>
              {l.undoneAt ? <p className="mt-2 text-[15px] font-semibold text-ok">Put back {dayName(l.undoneAt).toLowerCase()}, {clock(l.undoneAt)}</p>
                : l.kind !== 'phone' && (ask?.id === l.id ? (
                  <div className="mt-3 rounded-[20px] bg-tint p-3"><p className="font-semibold">{ask.newer ? 'This was changed again later. Put these old values back anyway?' : l.act === 'insert' ? 'Remove this offer? Phones that already showed it cannot forget it.' : 'Put the old values back? Customers see it at once.'}</p>
                    <div className="mt-2.5 flex gap-2"><button type="button" disabled={busy} className="btn-main flex-1" onClick={() => undo(l, Boolean(ask.newer))}>Yes, put back</button><button type="button" className="btn-line flex-1" onClick={() => setAsk(null)}>No</button></div></div>
                ) : <button type="button" className="btn-line mt-3 min-h-[46px] w-full" onClick={() => setAsk({ id: l.id })}><RotateCcw size={18} />Put it back as it was</button>)}
            </article>
          </React.Fragment>
        );
      })}
      {list?.length >= many && <button type="button" className="btn-line w-full" onClick={() => setMany(many + 200)}>Show older changes</button>}
    </div>
  );
}
