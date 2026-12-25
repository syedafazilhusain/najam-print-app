import React, { useEffect, useMemo, useState } from 'react';
import { Download, MapPin, MessageCircle, Phone, ReceiptText, Search, Smartphone, Trash2 } from 'lucide-react';
import { buildWhatsAppUrl } from '../data/shopData';
import { saveBlob } from '../lib/native';
import { answerRestore, fetchCustomers, fetchInterest, fetchPhones, removeInterest } from '../lib/supabase';
import { Modal, Segmented } from '../ui';
import { formatDateTime, formatINR } from '../utils/pdfUtils';
import { describeItem } from './BillModal';

const STATUS = { pending: 'New', accepted: 'Printing', printed: 'Ready', out: 'On the way', delivered: 'Collected', cancelled: 'Cancelled' };
const COLOURS = ['bg-c1', 'bg-c2', 'bg-c3', 'bg-c4', 'bg-c5', 'bg-c6'];

// One person = one mobile number, even if they use two phones or changed their name.
export function groupCustomers(people, orders) {
  const map = new Map();
  const byUser = new Map(people.map((p) => [p.userId, p]));
  const at = (phone, name, since) => {
    const c = map.get(phone) || { phone, name, since, orders: [], ids: new Set() };
    if (since < c.since) c.since = since;
    map.set(phone, c);
    return c;
  };
  people.forEach((p) => at(p.phone, p.name, p.createdAt).ids.add(p.userId)); // newest first, so the latest name wins
  orders.forEach((o) => {
    const phone = o.customerPhone.replace(/\D/g, '').slice(-10) || byUser.get(o.userId)?.phone;
    if (phone?.length === 10) at(phone, o.customerName, o.createdAt).orders.push(o);
  });
  return [...map.values()].map((c) => {
    const paid = c.orders.filter((o) => o.status === 'delivered');
    return { ...c, spent: paid.reduce((s, o) => s + o.totalAmount, 0), last: c.orders[0]?.createdAt || c.since };
  }).sort((a, b) => (a.last < b.last ? 1 : -1));
}

const KIND = { app: 'Android app', home: 'Home screen app', web: 'Website' };
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const names = (list) => [...new Set(list.map((d) => d.device))].join(', ');

const Two = ({ a, b }) => (
  <div className="num grid grid-cols-2 gap-3 text-letter">
    <div className="rounded-[28px] bg-c3 p-5"><p className="text-[15px] font-medium">{a[0]}</p><p className="mt-5 text-4xl font-semibold leading-none">{a[1]}</p></div>
    <div className="rounded-[28px] bg-c2 p-5"><p className="text-[15px] font-medium">{b[0]}</p><p className="mt-5 text-4xl font-semibold leading-none">{b[1]}</p></div>
  </div>
);

const cell = (x) => `"${String(x ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
const saveCsv = (rows, file) => saveBlob(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }), file);

/* Phones that opened the app and never logged in. All we know of them is the phone itself. */
function Guests({ phones }) {
  const week = Date.now() - 7 * 86400000;
  return (
    <>
      <Two a={['Not logged in', phones.length]} b={['Used this week', phones.filter((p) => new Date(p.lastSeen) >= week).length]} />
      <ul className="panel divide-y divide-line">
        {phones.map((p) => (
          <li key={p.id} className="flex items-center gap-3.5 p-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tint"><Smartphone size={21} /></span>
            <span className="min-w-0"><span className="block break-words font-semibold">{p.device}</span>
              <span className="block text-[14px] text-soft">{KIND[p.app]}{p.area && `, ${p.area === 'other' ? 'another city' : 'Amravati'}`}</span>
              <span className="num block text-[14px] text-soft">First opened {day(p.firstSeen)}, last {day(p.lastSeen)}</span></span>
          </li>
        ))}
        {!phones.length && <li className="p-5 text-soft">Phones that open the app without logging in show up here.</li>}
      </ul>
      <p className="px-1 text-[14px] text-soft">Their name and number are not known until they log in. If someone installs the app again, it counts as a new phone.</p>
    </>
  );
}

/* Survey answers from other cities, the city with the most answers first. */
function Cities({ answers, phones, onRemoved }) {
  const [open, setOpen] = useState(null);
  const [sure, setSure] = useState(null);
  const [problem, setProblem] = useState('');
  const cities = useMemo(() => {
    const map = new Map();
    answers.forEach((a) => { const k = a.city.trim().toLowerCase().replace(/\s+/g, ' '); const c = map.get(k) || { key: k, name: a.city, list: [] }; c.list.push(a); map.set(k, c); });
    return [...map.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  }, [answers]);
  const most = cities[0]?.list.length || 1;
  const phoneOf = (id) => phones.find((p) => p.id === id);
  const remove = (id) => removeInterest(id).then(() => { setSure(null); onRemoved(id); }).catch((e) => setProblem(`Not removed: ${e.message}`));
  return (
    <>
      <Two a={['Survey answers', answers.length]} b={['Cities', cities.length]} />
      {problem && <p role="alert" className="text-bad">{problem}</p>}
      <ul className="panel divide-y divide-line">
        {cities.map((c) => (
          <li key={c.key}>
            <button type="button" aria-expanded={open === c.key} onClick={() => setOpen(open === c.key ? null : c.key)} className="w-full p-4 text-left">
              <span className="flex items-baseline justify-between gap-3"><span className="min-w-0 truncate font-semibold" dir="auto">{c.name}</span><span className="num shrink-0 font-semibold">{c.list.length}</span></span>
              <span className="mt-2 block h-2.5 rounded-full bg-tint"><span className="block h-full rounded-full bg-violet" style={{ width: `${(c.list.length / most) * 100}%` }} /></span>
            </button>
            {open === c.key && (
              <ul className="divide-y divide-line border-t border-line px-4">
                {c.list.map((a) => (
                  <li key={a.id} className="py-3 text-[15px]">
                    <p className="font-semibold" dir="auto">{a.name}</p><p className="break-words" dir="auto">{a.address}</p>
                    <p className="num text-[14px] text-soft">{day(a.createdAt)}{phoneOf(a.id) && `, ${phoneOf(a.id).device}`}</p>
                    <div className="flex gap-5">
                      {a.lat != null && <a className="flex min-h-[44px] items-center gap-1.5 font-semibold underline underline-offset-4" href={`https://www.google.com/maps/search/?api=1&query=${a.lat},${a.lng}`} target="_blank" rel="noopener noreferrer"><MapPin size={17} />Map</a>}
                      <button type="button" onClick={() => (sure === a.id ? remove(a.id) : setSure(a.id))} className={`flex min-h-[44px] items-center gap-1.5 ${sure === a.id ? 'font-semibold text-bad' : 'text-soft'}`}><Trash2 size={17} />{sure === a.id ? 'Tap again to remove' : 'Remove'}</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
        {!cities.length && <li className="p-5 text-soft">When someone from another city fills in the survey, it shows up here.</li>}
      </ul>
      <button type="button" className="btn-line w-full" disabled={!answers.length} onClick={() => saveCsv([['City', 'Name', 'Address', 'Map', 'Phone model', 'Date'], ...cities.flatMap((c) => c.list.map((a) => [c.name, a.name, a.address, a.lat != null ? `${a.lat}, ${a.lng}` : '', phoneOf(a.id)?.device, day(a.createdAt)]))], 'najam-survey.csv')}><Download size={18} />Download survey for Excel</button>
    </>
  );
}

export default function Customers({ admin, orders, onBill, asks, onAnswered }) {
  const [people, setPeople] = useState([]);
  const [problem, setProblem] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [view, setView] = useState('people');
  const [phones, setPhones] = useState([]);
  const [answers, setAnswers] = useState([]);
  useEffect(() => {
    const load = () => { Promise.all([fetchPhones(), fetchInterest()]).then(([p, a]) => { setPhones(p); setAnswers(a); }).catch((e) => setProblem(`App phones did not load: ${e.message}`)); };
    load();
    const wake = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', wake);
    return () => document.removeEventListener('visibilitychange', wake);
  }, [view]);
  useEffect(() => { fetchCustomers().then((p) => { setPeople(p); setProblem(''); }).catch((e) => setProblem(`Customers did not load: ${e.message}`)); }, [orders.length]);

  const all = useMemo(() => groupCustomers(people, orders), [people, orders]);
  const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const fresh = all.filter((c) => new Date(c.since) >= month).length;
  const text = q.trim().toLowerCase();
  const list = text ? all.filter((c) => c.name.toLowerCase().includes(text) || c.phone.includes(text.replace(/\s/g, ''))) : all;
  const person = open && all.find((c) => c.phone === open);

  const devicesOf = useMemo(() => {
    const byUser = new Map();
    phones.forEach((p) => { if (p.userId) byUser.set(p.userId, [...(byUser.get(p.userId) || []), p]); });
    return (c) => [...c.ids].flatMap((id) => byUser.get(id) || []);
  }, [phones]);
  const guests = useMemo(() => { const known = new Set(people.map((p) => p.userId)); return phones.filter((p) => !known.has(p.userId)); }, [phones, people]);
  const csv = () => saveCsv([['Name', 'Mobile', 'Phone model', 'Orders', 'Paid', 'First seen', 'Last seen'], ...all.map((c) => [c.name, c.phone, names(devicesOf(c)), c.orders.length, c.spent, new Date(c.since).toLocaleDateString('en-IN'), new Date(c.last).toLocaleDateString('en-IN')])], 'najam-customers.csv');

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
      {admin && <Segmented label="Show" value={view} onChange={setView} options={[{ id: 'people', label: 'Logged in' }, { id: 'guests', label: 'Not logged in' }, { id: 'cities', label: 'Other cities' }]} />}
      {problem && <p role="alert" className="text-bad">{problem}</p>}
      {view === 'guests' && <Guests phones={guests} />}
      {view === 'cities' && <Cities answers={answers} phones={phones} onRemoved={(id) => setAnswers((l) => l.filter((a) => a.id !== id))} />}
      {view === 'people' && <>
      <Two a={['All customers', all.length]} b={['New this month', fresh]} />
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
                <span className="num block text-[14px] text-soft">{c.orders.length} {c.orders.length === 1 ? 'order' : 'orders'}, ₹{formatINR(c.spent)} paid</span>
                {devicesOf(c).length > 0 && <span className="flex items-center gap-1 text-[14px] text-soft"><Smartphone size={14} className="shrink-0" /><span className="truncate">{names(devicesOf(c))}</span></span>}</span>
            </button>
            <a href={`tel:+91${c.phone}`} aria-label={`Call ${c.name}`} className="flex h-12 w-12 items-center justify-center"><Phone size={19} /></a>
          </li>
        ))}
        {!list.length && <li className="p-5 text-soft">{text ? `No customer matches "${q}".` : 'Customers show up here once they log in or order.'}</li>}
      </ul>
      <button type="button" className="btn-line w-full" onClick={csv} disabled={!all.length}><Download size={18} />Download customer list for Excel</button>
      </>}

      {person && (
        <Modal title={person.name} onClose={() => setOpen(null)} footer={
          <div className="flex gap-3"><a className="btn-main flex-1" href={`tel:+91${person.phone}`}><Phone size={18} />Call</a><a className="btn-line flex-1" href={buildWhatsAppUrl(`91${person.phone}`, '')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />WhatsApp</a></div>}>
          <p className="num text-lg font-semibold">{person.phone}</p>
          <p className="num text-soft">Customer since {new Date(person.since).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. ₹{formatINR(person.spent)} paid in total.</p>
          <h3 className="mb-1 mt-5 text-lg">Phones used</h3>
          {devicesOf(person).map((d) => <p key={d.id} className="py-1.5"><span className="font-medium">{d.device}</span><span className="num block text-[14px] text-soft">{KIND[d.app]}, last opened {day(d.lastSeen)}</span></p>)}
          {!devicesOf(person).length && <p className="text-soft">Shows up when they next open the app.</p>}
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
