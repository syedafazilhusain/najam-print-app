import React, { useEffect, useMemo, useState } from 'react';
import { Download, MessageCircle, Phone, ReceiptText, Search } from 'lucide-react';
import { buildWhatsAppUrl } from '../data/shopData';
import { saveBlob } from '../lib/native';
import { answerRestore, fetchCustomers } from '../lib/supabase';
import { Modal } from '../ui';
import { formatDateTime, formatINR } from '../utils/pdfUtils';
import { describeItem } from './BillModal';

const STATUS = { pending: 'New', accepted: 'Printing', printed: 'Ready', out: 'On the way', delivered: 'Collected', cancelled: 'Cancelled' };
const COLOURS = ['bg-c1', 'bg-c2', 'bg-c3', 'bg-c4', 'bg-c5', 'bg-c6'];

// One person = one mobile number, even if they use two phones or changed their name.
export function groupCustomers(people, orders) {
  const map = new Map();
  const byUser = new Map(people.map((p) => [p.userId, p]));
  const at = (phone, name, since) => {
    const c = map.get(phone) || { phone, name, since, orders: [] };
    if (since < c.since) c.since = since;
    map.set(phone, c);
    return c;
  };
  people.forEach((p) => at(p.phone, p.name, p.createdAt)); // newest first, so the latest name wins
  orders.forEach((o) => {
    const phone = o.customerPhone.replace(/\D/g, '').slice(-10) || byUser.get(o.userId)?.phone;
    if (phone?.length === 10) at(phone, o.customerName, o.createdAt).orders.push(o);
  });
  return [...map.values()].map((c) => {
    const paid = c.orders.filter((o) => o.status === 'delivered');
    return { ...c, spent: paid.reduce((s, o) => s + o.totalAmount, 0), last: c.orders[0]?.createdAt || c.since };
  }).sort((a, b) => (a.last < b.last ? 1 : -1));
}

export default function Customers({ orders, onBill, asks, onAnswered }) {
  const [people, setPeople] = useState([]);
  const [problem, setProblem] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  useEffect(() => { fetchCustomers().then((p) => { setPeople(p); setProblem(''); }).catch((e) => setProblem(`Customers did not load: ${e.message}`)); }, [orders.length]);

  const all = useMemo(() => groupCustomers(people, orders), [people, orders]);
  const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const fresh = all.filter((c) => new Date(c.since) >= month).length;
  const text = q.trim().toLowerCase();
  const list = text ? all.filter((c) => c.name.toLowerCase().includes(text) || c.phone.includes(text.replace(/\s/g, ''))) : all;
  const person = open && all.find((c) => c.phone === open);

  const csv = () => {
    const cell = (x) => `"${String(x ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
    const rows = [['Name', 'Mobile', 'Orders', 'Paid', 'First seen', 'Last seen'], ...all.map((c) => [c.name, c.phone, c.orders.length, c.spent, new Date(c.since).toLocaleDateString('en-IN'), new Date(c.last).toLocaleDateString('en-IN')])];
    saveBlob(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }), 'najam-customers.csv');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {asks.map((a) => {
        const known = all.find((c) => c.phone === a.phone);
        const names = [...new Set((known?.orders || []).filter((o) => o.userId !== a.userId).map((o) => o.customerName))].slice(0, 3).join(', ');
        const answer = (allow) => answerRestore(a.userId, allow).then(() => { setProblem(''); onAnswered(a.userId); }).catch((e) => setProblem(`Not saved: ${e.message}`));
        return (
          <section key={a.userId} aria-label={`${a.name} wants old orders back`} className="rounded-[28px] bg-c1 p-4 text-letter">
            <h2 className="text-[19px]">Old orders on a new phone?</h2>
            <p className="mt-1.5 text-[15px]"><b className="font-semibold" dir="auto">{a.name}</b> logged in with <b className="num font-semibold">{a.phone}</b>.{names && <> Old orders on this number are by <b className="font-semibold" dir="auto">{names}</b>.</>}</p>
            <p className="mt-1.5 text-[15px]">Call the number first. If they say yes, allow it.</p>
            <a className="btn num mt-3 w-full bg-white/65" href={`tel:+91${a.phone}`}><Phone size={18} />Call {a.phone}</a>
            <div className="mt-2 grid grid-cols-[1fr_1.6fr] gap-2"><button type="button" className="btn bg-white text-[#BE1E34]" onClick={() => answer(false)}>No</button><button type="button" className="btn bg-letter text-white" onClick={() => answer(true)}>Allow</button></div>
          </section>
        );
      })}
      <div className="num grid grid-cols-2 gap-3 text-letter">
        <div className="relative overflow-hidden rounded-[28px] bg-c3 p-5"><p className="text-[15px] font-medium">All customers</p><p className="mt-5 text-4xl font-semibold leading-none">{all.length}</p></div>
        <div className="rounded-[28px] bg-c2 p-5"><p className="text-[15px] font-medium">New this month</p><p className="mt-5 text-4xl font-semibold leading-none">{fresh}</p></div>
      </div>
      {problem && <p role="alert" className="text-bad">{problem}</p>}
      <label className="relative block">
        <Search size={20} className="pointer-events-none absolute left-4 top-3.5 text-soft" />
        <input className="field num pl-12 font-semibold" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Customer name or mobile" aria-label="Find a customer" />
      </label>
      <ul className="panel divide-y divide-line">
        {list.map((c, i) => (
          <li key={c.phone} className="flex items-center gap-1 pr-2">
            <button type="button" onClick={() => setOpen(c.phone)} className="flex min-w-0 flex-1 items-center gap-3.5 p-3.5 text-left">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-semibold text-letter ${COLOURS[Number(c.phone.slice(-1)) % 6]}`}>{c.name[0]?.toUpperCase()}</span>
              <span className="min-w-0"><span className="block truncate font-semibold">{c.name}</span><span className="num block text-[15px]">{c.phone}</span>
                <span className="num block text-[14px] text-soft">{c.orders.length} {c.orders.length === 1 ? 'order' : 'orders'}, ₹{formatINR(c.spent)} paid</span></span>
            </button>
            <a href={`tel:+91${c.phone}`} aria-label={`Call ${c.name}`} className="flex h-12 w-12 items-center justify-center"><Phone size={19} /></a>
          </li>
        ))}
        {!list.length && <li className="p-5 text-soft">{text ? `No customer matches "${q}".` : 'Customers show up here once they log in or order.'}</li>}
      </ul>
      <button type="button" className="btn-line w-full" onClick={csv} disabled={!all.length}><Download size={18} />Download customer list for Excel</button>

      {person && (
        <Modal title={person.name} onClose={() => setOpen(null)} footer={
          <div className="flex gap-3"><a className="btn-main flex-1" href={`tel:+91${person.phone}`}><Phone size={18} />Call</a><a className="btn-line flex-1" href={buildWhatsAppUrl(`91${person.phone}`, '')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />WhatsApp</a></div>}>
          <p className="num text-lg font-semibold">{person.phone}</p>
          <p className="num text-soft">Customer since {new Date(person.since).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. ₹{formatINR(person.spent)} paid in total.</p>
          <h3 className="mb-1 mt-5 text-lg">Order history ({person.orders.length})</h3>
          {!person.orders.length && <p className="py-3 text-soft">No orders yet.</p>}
          <ul className="divide-y divide-line">
            {person.orders.map((o) => (
              <li key={o.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1"><p className="num font-semibold">{o.code} <span className={`font-medium ${o.status === 'cancelled' ? 'text-bad' : 'text-soft'}`}>{STATUS[o.status]}</span></p>
                  <p className="text-[14px] text-soft">{formatDateTime(o.createdAt)}</p>{o.items.map((it) => <p key={it.id} className="text-[14px]">{describeItem(it)}</p>)}</div>
                <p className="num font-semibold">₹{formatINR(o.totalAmount)}</p>
                <button type="button" aria-label={`Bill ${o.code}`} className="-mt-2 flex h-11 w-11 items-center justify-center" onClick={() => { setOpen(null); onBill(o); }}><ReceiptText size={19} /></button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </div>
  );
}
