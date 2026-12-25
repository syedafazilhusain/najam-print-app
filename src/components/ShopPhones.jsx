import React, { useEffect, useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { fetchDevices, removeDevice } from '../lib/supabase';
import { formatDateTime } from '../utils/pdfUtils';

/* Every phone or computer that is logged in to the shop. */
export default function ShopPhones() {
  const [list, setList] = useState(null);
  const [sure, setSure] = useState(null);
  const [msg, setMsg] = useState('');
  const load = () => fetchDevices().then(setList).catch((e) => setMsg(`List did not load: ${e.message}`));
  useEffect(() => { load(); }, []);
  const remove = async (d) => {
    setSure(null);
    try { await removeDevice(d.id); setMsg(`${d.name} is removed. If you do not know that phone, change the login password below too.`); await load(); } catch (e) { setMsg(`Not removed: ${e.message}`); }
  };
  return (
    <section className="panel p-4">
      <h2 className="text-xl">Phones with the shop app</h2>
      <p className="mt-1 text-[15px] text-soft">Remove any phone you do not know. It is logged out at once.</p>
      {msg && <p role="status" className="mt-3 rounded-2xl bg-c4/50 px-3 py-2 text-[15px]">{msg}</p>}
      <ul className="mt-2 divide-y divide-line">
        {(list || []).map((d) => {
          const Icon = d.app === 'app' || d.app === 'admin' ? Smartphone : Monitor;
          return (
            <li key={d.id} className="py-3">
              <div className="flex items-center gap-3">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-letter ${d.mine ? 'bg-c5' : 'bg-c2'}`}><Icon size={21} /></span>
                <div className="min-w-0 flex-1"><p className="truncate font-semibold">{d.name}</p>
                  <p className="text-[14px] text-soft">{d.app === 'admin' && 'Admin app. '}{d.mine ? 'This device' : `Last open ${formatDateTime(d.lastSeen)}`}</p>
                  <p className="text-[14px] text-soft">Logged in {formatDateTime(d.firstSeen)}</p></div>
                {!d.mine && sure !== d.id && <button type="button" className="btn min-h-[44px] px-3 text-bad" onClick={() => setSure(d.id)}>Remove</button>}
              </div>
              {sure === d.id && <div className="mt-3 flex gap-2"><button type="button" className="btn flex-1 bg-bad text-paper" onClick={() => remove(d)}>Yes, remove it</button><button type="button" className="btn-line flex-1" onClick={() => setSure(null)}>Keep it</button></div>}
            </li>
          );
        })}
        {list === null && !msg && <li className="py-3 text-soft">Loading</li>}
      </ul>
    </section>
  );
}
