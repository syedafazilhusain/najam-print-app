import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { adminChangePin, ownerChangePassword, saveSettings } from '../lib/supabase';
import { Labelled, Segmented } from '../ui';
import { goodUpi } from '../lib/upi';
import { PAPER_SIZES } from '../utils/pdfUtils';

// These have their own card, picture or rule in the customer app, so they can be hidden but not removed.
const BUILT_IN = PAPER_SIZES.map((s) => s.id);
const clean = (v) => Math.max(0, Number(v) || 0);

/* part: which page of the settings is open. It stays in place while another page is open, so nothing typed is lost. */
export default function ShopSettings({ admin, part, settings, onSaved, theme, setTheme }) {
  const [draft, setDraft] = useState(settings);
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState('');
  useEffect(() => { if (!dirty) setDraft(settings); }, [settings]);

  const set = (change) => { setDraft((d) => ({ ...d, ...change })); setDirty(true); setState(''); };
  const ship = (change) => set({ delivery: { ...draft.delivery, ...change } });
  const edit = (list, id, change) => set({ [list]: draft[list].map((x) => (x.id === id ? { ...x, ...change } : x)) });
  const drop = (list, id) => set({ [list]: draft[list].filter((x) => x.id !== id) });

  const save = async () => {
    if (draft.upi.trim() && !goodUpi(draft.upi.trim())) { setState('Not saved: the UPI ID should look like name@bank.'); return; }
    if (!draft.paperSizes.some((s) => s.active !== false)) { setState('Keep at least one paper size showing.'); return; }
    setState('saving');
    try {
      const saved = await saveSettings({
        ...draft,
        paperSizes: draft.paperSizes.map((s) => ({ ...s, label: s.label.trim() || 'Paper', bwRate: clean(s.bwRate), colorTextRate: clean(s.colorTextRate), colorPhotoRate: clean(s.colorPhotoRate) })),
        addOns: draft.addOns.map((a) => ({ ...a, price: clean(a.price) })),
        delivery: { on: draft.delivery.on, stepKm: clean(draft.delivery.stepKm) || 2, stepRate: clean(draft.delivery.stepRate), freeAbove: clean(draft.delivery.freeAbove), handling: clean(draft.delivery.handling), maxKm: clean(draft.delivery.maxKm) || 10, minOrder: clean(draft.delivery.minOrder) },
      }, admin);
      setDirty(false);
      onSaved(saved);
      setState('Saved. Customers see it now.');
    } catch (e) { setState(`Not saved: ${e.message}`); }
  };

  const money = (value, onChange, label) => (
    <span className="relative block"><span className="absolute left-3 top-3 text-soft">₹</span><input className="field num pl-7 font-semibold" type="number" min="0" step="0.5" inputMode="decimal" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} /></span>
  );
  const showHide = (list, x) => <button type="button" className="min-h-[44px] px-2 font-semibold underline underline-offset-4" onClick={() => edit(list, x.id, { active: x.active === false })}>{x.active === false ? 'Show' : 'Hide'}</button>;
  const bin = (list, x) => <button type="button" className="flex h-11 w-11 items-center justify-center text-soft" aria-label={`Remove ${x.label}`} onClick={() => drop(list, x.id)}><Trash2 size={18} /></button>;

  return (
    <div className="mx-auto mt-4 max-w-3xl space-y-4">
      {part === 'shop' && <section className="panel space-y-4 p-4">
        {settings.announcement && <Labelled label="Offer or notice" hint="shows on top of the customer app; leave empty to hide"><input className="field" maxLength={120} value={draft.announcement} onChange={(e) => set({ announcement: e.target.value })} placeholder="Example: Lamination ₹10 till Sunday" /></Labelled>}
        <Labelled label="Shop's UPI ID" hint="for the payment QR; check every letter"><input className="field font-semibold" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={80} value={draft.upi} onChange={(e) => set({ upi: e.target.value.replace(/\s/g, '') })} placeholder="name@bank" /></Labelled>
      </section>}
      {part === 'rates' && <section className="panel p-4">
        <div className="grid grid-cols-2 gap-3">
          <Labelled label="Bulk rate starts at" hint="A4 pages"><input className="field num font-semibold" type="number" min="1" value={draft.bulkThreshold} onChange={(e) => set({ bulkThreshold: e.target.value })} /></Labelled>
          <Labelled label="Bulk rate" hint="per page">{money(draft.bulkRate, (bulkRate) => set({ bulkRate }), 'Bulk rate')}</Labelled>
        </div>
      </section>}

      {part === 'delivery' && <section className="panel space-y-4 p-4">
        <Segmented label="Home delivery" value={draft.delivery.on} onChange={(on) => ship({ on })} options={[{ id: true, label: 'On' }, { id: false, label: 'Off' }]} />
        {draft.delivery.on && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Labelled label="Charge" hint={`every ${draft.delivery.stepKm || 2} km`}>{money(draft.delivery.stepRate, (stepRate) => ship({ stepRate }), 'Delivery charge')}</Labelled>
              <Labelled label="Free from" hint="0 = never">{money(draft.delivery.freeAbove, (freeAbove) => ship({ freeAbove }), 'Free delivery from')}</Labelled>
              <Labelled label="Handling fee">{money(draft.delivery.handling, (handling) => ship({ handling }), 'Handling fee')}</Labelled>
              <Labelled label="Smallest order" hint="0 = any">{money(draft.delivery.minOrder, (minOrder) => ship({ minOrder }), 'Smallest order for delivery')}</Labelled>
              <Labelled label="Farthest" hint="km"><input className="field num font-semibold" type="number" min="1" inputMode="decimal" value={draft.delivery.maxKm} onChange={(e) => ship({ maxKm: e.target.value })} /></Labelled>
              <Labelled label="Charge goes up every" hint="km"><input className="field num font-semibold" type="number" min="0.5" step="0.5" inputMode="decimal" value={draft.delivery.stepKm} onChange={(e) => ship({ stepKm: e.target.value })} /></Labelled>
            </div>
            <p className="num text-[15px] text-soft">{[1, 2, 3].map((n) => `Up to ${n * (clean(draft.delivery.stepKm) || 2)} km ₹${n * clean(draft.delivery.stepRate)}`).join(', ')}, and so on.</p>
          </>
        )}
      </section>}

      {part === 'rates' && <section className="panel p-4">
        {draft.paperSizes.map((s) => (
          <div key={s.id} className={`border-t border-line py-3 ${s.active === false ? 'opacity-55' : ''}`}>
            <div className="flex items-center gap-1"><input className="field flex-1 font-semibold" aria-label="Paper name" value={s.label} onChange={(e) => edit('paperSizes', s.id, { label: e.target.value })} />{showHide('paperSizes', s)}{!BUILT_IN.includes(s.id) && bin('paperSizes', s)}</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {s.flatPerCopy || s.colorForced
                ? <Labelled label={s.id === 'ID-card' ? 'Per card' : s.flatPerCopy ? 'Per set' : 'Per page'}>{money(s.bwRate, (v) => edit('paperSizes', s.id, { bwRate: v, colorTextRate: v, colorPhotoRate: v }), `${s.label} rate`)}</Labelled>
                : <Labelled label="Black & white">{money(s.bwRate, (bwRate) => edit('paperSizes', s.id, { bwRate }), `${s.label} black and white rate`)}</Labelled>}
              {s.oneColour && <Labelled label="Colour">{money(s.colorPhotoRate, (v) => edit('paperSizes', s.id, { colorTextRate: v, colorPhotoRate: v }), `${s.label} colour rate`)}</Labelled>}
              {!s.bwOnly && !s.flatPerCopy && !s.oneColour && !s.colorForced && <><Labelled label="Colour text">{money(s.colorTextRate, (colorTextRate) => edit('paperSizes', s.id, { colorTextRate }), `${s.label} colour text rate`)}</Labelled>
                <Labelled label="Colour photo">{money(s.colorPhotoRate, (colorPhotoRate) => edit('paperSizes', s.id, { colorPhotoRate }), `${s.label} colour photo rate`)}</Labelled></>}
            </div>
          </div>
        ))}
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          {[['Add paper size', false], ['Add black & white only size', true]].map(([name, bwOnly]) => (
            <button key={name} type="button" className="btn-line" onClick={() => set({ paperSizes: [...draft.paperSizes, { id: `size-${Date.now().toString(36)}`, label: 'New paper', dims: '', bwRate: 5, colorTextRate: 10, colorPhotoRate: 15, bwOnly, active: true }] })}><Plus size={18} />{name}</button>
          ))}
        </div>
      </section>}

      {part === 'extras' && <section className="panel p-4">
        {draft.addOns.filter((a) => a.id !== 'none').map((a) => (
          <div key={a.id} className={`grid grid-cols-[1fr_6rem] gap-2 border-t border-line py-3 sm:grid-cols-[1fr_6rem_9rem_auto] ${a.active === false ? 'opacity-55' : ''}`}>
            <input className="field font-semibold" aria-label="Extra name" value={a.label} onChange={(e) => edit('addOns', a.id, { label: e.target.value })} />
            {money(a.price, (price) => edit('addOns', a.id, { price }), `${a.label} price`)}
            <select className="field" aria-label="Charged" value={a.per} onChange={(e) => edit('addOns', a.id, { per: e.target.value })}><option value="sheet">per sheet</option><option value="copy">per copy</option></select>
            <span className="flex items-center justify-end">{showHide('addOns', a)}{bin('addOns', a)}</span>
          </div>
        ))}
        <button type="button" className="btn-line mt-1" onClick={() => set({ addOns: [...draft.addOns, { id: `addon-${Date.now().toString(36)}`, label: 'Spiral binding', price: 30, per: 'copy', active: true }] })}><Plus size={18} />Add extra</button>
      </section>}

      {(dirty || ['shop', 'rates', 'delivery', 'extras'].includes(part)) && <div className="sticky bottom-[88px] z-20 flex items-center gap-3 rounded-3xl border border-line bg-paper p-3 lg:bottom-3">
        <p role="status" className={`flex-1 text-[15px] ${/^(Not|Keep)/.test(state) ? 'text-bad' : 'text-soft'}`}>{state === 'saving' ? 'Saving' : state || (dirty ? 'Changes not saved yet' : 'Everything is saved')}</p>
        <button type="button" className="btn-main" disabled={!dirty || state === 'saving'} onClick={save}>{state === 'saving' && <Loader2 size={18} className="animate-spin" />}Save changes</button>
      </div>}

      {part === 'lock' && <section className="panel space-y-4 p-4">
        <h2 className="text-xl">This device</h2>
        <Segmented label="Theme" value={theme} onChange={setTheme} options={[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]} />
        {admin && <><Password /><AdminPin /></>}
      </section>}
    </div>
  );
}

function AdminPin() {
  const [value, setValue] = useState(''); const [msg, setMsg] = useState('');
  const submit = async (e) => { e.preventDefault(); if (value.length !== 6) { setMsg('The admin PIN has 6 digits.'); return; } try { await adminChangePin(value); setValue(''); setMsg('Admin PIN changed.'); } catch (x) { setMsg(`Not changed: ${x.message}`); } };
  return (
    <form onSubmit={submit}>
      <Labelled label="New admin PIN" hint="6 digits"><span className="flex gap-2"><input className="field num" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={value} onChange={(e) => { setValue(e.target.value.replace(/\D/g, '')); setMsg(''); }} /><button type="submit" className="btn-line shrink-0">Change</button></span></Labelled>
      {msg && <p role="status" className="mt-1.5 text-[15px]">{msg}</p>}
    </form>
  );
}
function Password() {
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (value.length < 10) { setMsg('Use at least 10 characters.'); return; }
    const { error } = await ownerChangePassword(value);
    setMsg(error ? `Not changed: ${error.message}` : 'Password changed.');
    if (!error) setValue('');
  };
  return (
    <form onSubmit={submit}>
      <Labelled label="New login password"><span className="flex gap-2"><input className="field" type="password" autoComplete="new-password" value={value} onChange={(e) => { setValue(e.target.value); setMsg(''); }} /><button type="submit" className="btn-line shrink-0" disabled={!value}>Change</button></span></Labelled>
      {msg && <p role="status" className="mt-1.5 text-[15px]">{msg}</p>}
    </form>
  );
}
