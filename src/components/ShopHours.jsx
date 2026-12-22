import React, { useEffect, useState } from 'react';
import { DoorClosed, DoorOpen, Loader2, Plus, Trash2 } from 'lucide-react';
import { closesToday, clockAt, dateKey, nextDay, openLine, opensLine, shopState } from '../lib/hours';
import { saveHours } from '../lib/supabase';
import { Labelled, Modal, Segmented } from '../ui';

const en = (t) => t;
const DAYS = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']];

/* Open or close the shop right now. Always on top of the orders. */
export function ShopSwitch({ settings, onSaved }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState('');
  const [fail, setFail] = useState('');
  const now = Date.now();
  const st = shopState(settings);
  const h = settings.hours;
  const go = async (name, status, until = null) => {
    setBusy(name); setFail('');
    try { onSaved(await saveHours({ status, hours: { ...h, until: until && new Date(until).toISOString() } })); setAsking(false); }
    catch (e) { setFail(`Not changed: ${e.message}`); }
    setBusy('');
  };
  const min = (n) => now + n * 60000;
  const again = nextDay(h, now);
  const usual = shopState({ ...settings, forceStatus: 'auto' }, now);
  const tonight = closesToday(h, now);
  const choices = st.open
    ? [['For 30 minutes', `Opens by itself at ${clockAt(en, min(30))}`, 'closed', min(30)],
      ['For 1 hour', `Opens by itself at ${clockAt(en, min(60))}`, 'closed', min(60)],
      ...(again ? [['For today', opensLine(en, { opens: again }, now), 'closed', again]] : []),
      ['Till I open it', 'Stays closed until you press Open', 'closed', null]]
    : [...(usual.open ? [['Open now', openLine(en, usual), 'auto', null]] : [
      ...(tonight ? [['Open now', `Closes by itself at ${clockAt(en, tonight)}`, 'open', tonight]] : []),
      ['Open for 1 hour', `Closes by itself at ${clockAt(en, min(60))}`, 'open', min(60)],
      ['Open for 2 hours', `Closes by itself at ${clockAt(en, min(120))}`, 'open', min(120)],
      ...(st.hold ? [] : again && again !== st.opens ? [['Stay closed today', opensLine(en, { opens: again }, now), 'closed', again]] : [])])];
  if (st.hold && !(!st.open && usual.open)) choices.push(['Go back to the usual time', usual.open ? openLine(en, usual) : opensLine(en, usual, now), 'auto', null]);
  return (
    <>
      <div className={`flex w-full items-center gap-3 rounded-[22px] p-2 ps-4 ${st.open ? 'bg-paper' : 'bg-night text-white'}`}>
        {st.open ? <DoorOpen size={22} className="shrink-0 text-ok" /> : <DoorClosed size={22} className="shrink-0 text-sun" />}
        <p className="num min-w-0 flex-1 text-[15px] leading-snug"><b className="block font-semibold">{st.open ? 'Shop is open' : 'Shop is closed'}</b>{st.open ? (st.closes ? openLine(en, st) : 'till you close it') : st.opens ? opensLine(en, st, now) : 'till you open it'}</p>
        <button type="button" onClick={() => { setFail(''); setAsking(true); }} className={`btn min-h-[44px] shrink-0 px-5 ${st.open ? 'bg-letter text-white' : 'bg-sun text-letter'}`}>{st.open ? 'Close' : 'Open'}</button>
      </div>
      {asking && (
        <Modal title={st.open ? 'Close the shop' : 'Open the shop'} onClose={() => !busy && setAsking(false)}>
          <div className="space-y-2">
            {choices.map(([name, sub, status, until]) => (
              <button key={name} type="button" disabled={Boolean(busy)} onClick={() => go(name, status, until)} className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-[20px] bg-tint px-4 py-2 text-start disabled:opacity-60">
                <span className="num"><b className="block text-[17px] font-semibold">{name}</b><span className="text-[15px] text-soft">{sub}</span></span>{busy === name && <Loader2 size={20} className="animate-spin" />}
              </button>
            ))}
          </div>
          {fail && <p role="alert" className="mt-3 text-[15px] text-bad">{fail}</p>}
          <p className="mt-4 pb-2 text-[15px] text-soft">Customers see this at once. {h.orders ? 'They can still order. The orders wait, and this phone rings for them when you open.' : 'They cannot order while the shop is closed.'}</p>
        </Modal>
      )}
    </>
  );
}

const Time = ({ label, value, onChange }) => <input type="time" aria-label={label} value={value} required onChange={(e) => e.target.value && onChange(e.target.value)} className="field num min-w-0 px-3 font-semibold" />;

/* The usual week and the holidays. */
export default function ShopHours({ settings, onSaved }) {
  const [draft, setDraft] = useState(settings.hours);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (!dirty) setDraft(settings.hours); }, [settings.hours]);
  const set = (change) => { setDraft((d) => ({ ...d, ...change })); setDirty(true); setMsg(''); };
  const day = (d, v) => { const days = { ...draft.days }; if (v) days[d] = v; else delete days[d]; set({ days }); };
  const off = (i, change) => set({ off: draft.off.map((o, n) => (n === i ? { ...o, ...change } : o)) });
  const today = dateKey(Date.now());
  const same = draft.open === draft.close || Object.values(draft.days).some((v) => Array.isArray(v) && v[0] === v[1]);

  const save = async () => {
    if (same) { setMsg('Not saved: opening and closing time cannot be the same.'); return; }
    setMsg('saving');
    try {
      // Old holidays are dropped here. "until" belongs to the Open and Close button, so its live value is kept.
      const clean = { ...draft, until: settings.hours.until, off: draft.off.filter((o) => o.to >= today).map((o) => ({ ...o, note: o.note.trim() })) };
      const s = await saveHours({ status: settings.forceStatus, hours: clean });
      setDirty(false);
      onSaved(s);
      setMsg('Saved. Customers see it now.');
    } catch (e) { setMsg(`Not saved: ${e.message}`); }
  };

  return (
    <section className="panel space-y-4 p-4">
      <h2 className="text-xl">Shop timing</h2>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Opens"><Time label="Opens" value={draft.open} onChange={(open) => set({ open })} /></Labelled>
        <Labelled label="Closes"><Time label="Closes" value={draft.close} onChange={(close) => set({ close })} /></Labelled>
      </div>
      <div>
        <p className="text-[15px] font-semibold">Every week</p>
        {DAYS.map(([d, name]) => {
          const v = draft.days[d];
          return (
            <div key={d} className="border-b border-line py-2 last:border-0">
              <div className="flex items-center justify-between gap-3">
                <span className={v === 'closed' ? 'text-soft' : ''}>{name}</span>
                <select aria-label={name} className="field w-[168px] font-semibold" value={v === 'closed' ? 'closed' : v ? 'other' : 'usual'} onChange={(e) => day(d, { closed: 'closed', other: [draft.open, draft.close] }[e.target.value])}>
                  <option value="usual">Usual time</option><option value="other">Other time</option><option value="closed">Closed</option>
                </select>
              </div>
              {Array.isArray(v) && <div className="mt-2 grid grid-cols-2 gap-3"><Time label={`${name} opens`} value={v[0]} onChange={(x) => day(d, [x, v[1]])} /><Time label={`${name} closes`} value={v[1]} onChange={(x) => day(d, [v[0], x])} /></div>}
            </div>
          );
        })}
      </div>
      <div>
        <p className="text-[15px] font-semibold">Holidays</p>
        {draft.off.map((o, i) => (
          <div key={i} className="grid grid-cols-2 gap-3 border-b border-line py-3">
            <Labelled label="From"><input type="date" className="field num min-w-0 px-3 font-semibold" min={today} value={o.from} onChange={(e) => { const from = e.target.value; if (from) off(i, { from, to: o.to < from ? from : o.to }); }} /></Labelled>
            <Labelled label="Till"><input type="date" className="field num min-w-0 px-3 font-semibold" min={o.from} value={o.to} onChange={(e) => { const to = e.target.value; if (to) off(i, { to: to < o.from ? o.from : to }); }} /></Labelled>
            <div className="col-span-2 flex gap-2"><input className="field" aria-label="Reason" maxLength={60} value={o.note} onChange={(e) => off(i, { note: e.target.value })} placeholder="Reason customers see, like Eid" />
              <button type="button" onClick={() => set({ off: draft.off.filter((_, n) => n !== i) })} aria-label="Remove this holiday" className="flex h-12 w-11 shrink-0 items-center justify-center text-soft"><Trash2 size={18} /></button></div>
          </div>
        ))}
        {draft.off.length < 20 && <button type="button" onClick={() => { const t = dateKey(Date.now() + 86400000); set({ off: [...draft.off, { from: t, to: t, note: '' }] }); }} className="btn-line mt-3"><Plus size={18} />Add a holiday</button>}
      </div>
      <div>
        <p className="mb-1.5 text-[15px] font-semibold">Orders while closed</p>
        <Segmented label="Orders while closed" value={Boolean(draft.orders)} onChange={(orders) => set({ orders })} options={[{ id: false, label: 'Do not take', sub: 'order after opening' }, { id: true, label: 'Take and hold', sub: 'rings at opening' }]} />
      </div>
      {(dirty || msg) && (
        <div className="flex items-center gap-3">
          <p role="status" className={`flex-1 text-[15px] ${/^Not/.test(msg) ? 'text-bad' : 'text-soft'}`}>{msg === 'saving' ? 'Saving' : msg || 'Changes not saved yet'}</p>
          {dirty && <button type="button" className="btn-main" disabled={msg === 'saving'} onClick={save}>{msg === 'saving' && <Loader2 size={18} className="animate-spin" />}Save timing</button>}
        </div>
      )}
    </section>
  );
}
