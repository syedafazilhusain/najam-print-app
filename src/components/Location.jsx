import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Building2, Check, ChevronRight, House, Loader2, LocateFixed, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useBack } from '../lib/back';
import { findPhone } from '../lib/area';
import { SHOP_LAT, SHOP_LNG, kmFromShop } from '../lib/delivery';
import { barNow, barStyle, isApp } from '../lib/native';
import { KINDS, join, loadNames, nameOf, parseSpot, searchNames, searchOnline, shortMapsLink } from '../lib/places';
import { Labelled } from '../ui';

const LocationMap = lazy(() => import('./LocationMap'));
export const kindName = (L, k) => ({ office: L('Office', 'ऑफ़िस'), other: L('Other', 'दूसरा', 'دوسرا'), here: L('Current location', 'अभी की लोकेशन', 'ابھی کی لوکیشن') }[k] || L('Home', 'घर'));
export const KindIcon = ({ kind, size = 20 }) => { const I = { office: Building2, other: MapPin, here: LocateFixed }[kind] || House; return <I size={size} />; };
const kmWords = (L, p) => { const km = kmFromShop(p.lat, p.lng); return L(`${km.toFixed(1)} km from the shop`, `दुकान से ${km.toFixed(1)} km`, `دکان سے \u2066${km.toFixed(1)} km\u2069`); };

/* Choosing where we are and where a print should go, the way food apps do it:
   search, current location or a saved address; then the pin on the map; then house number and landmark.
   need: only a full address will do (home delivery), so the current location goes on to the map. */
export default function Location({ L, places, onSave, maxKm, need, order, onClose }) {
  const [step, setStep] = useState('list'); // list | map | details
  const [q, setQ] = useState(''); const [found, setFound] = useState(null);
  const [busy, setBusy] = useState(''); // gps | search
  const [note, setNote] = useState('');
  const [spot, setSpot] = useState(null); // { lat, lng, name, about } under the pin
  const [to, setTo] = useState(null);
  const [edit, setEdit] = useState(''); // the saved address that is being changed
  const [house, setHouse] = useState(''); const [near, setNear] = useState('');
  const [as, setAs] = useState('home');
  const [errs, setErrs] = useState({});
  const [sure, setSure] = useState('');
  const run = useRef(0); const naming = useRef(0); const alive = useRef(true);
  const back = () => { setNote(''); if (step === 'details') setStep('map'); else if (step === 'map') { setStep('list'); setEdit(''); } else onClose(); };
  useBack(back);
  useEffect(() => { const icons = barNow(); barStyle(document.documentElement.classList.contains('dark')); return () => barStyle(icons); }, []); // its top is white
  useEffect(() => { alive.current = true; const over = document.body.style.overflow; document.body.style.overflow = 'hidden'; loadNames(); return () => { alive.current = false; document.body.style.overflow = over; clearTimeout(naming.current); }; }, []);

  const trouble = (e) => (e.message === 'denied'
    ? (isApp() ? L('Location is off for this app. Open phone Settings, Apps, Najam Print, Permissions, Location and choose Allow.', 'इस ऐप को लोकेशन की इजाज़त नहीं है। फ़ोन की Settings, Apps, Najam Print, Permissions, Location में Allow चुनें।', 'اس ایپ کو لوکیشن کی اجازت نہیں ہے۔ فون کی Settings، Apps، Najam Print، Permissions، Location میں Allow چنیں۔')
      : L('Location is off for this site. Allow it in the browser settings, or search your area above.', 'इस साइट को लोकेशन की इजाज़त नहीं है। ब्राउज़र की सेटिंग में Allow करें, या ऊपर अपना इलाका खोजें।', 'اس سائٹ کو لوکیشن کی اجازت نہیں ہے۔ براؤزر کی سیٹنگ میں Allow کریں، یا اوپر اپنا علاقہ تلاش کریں۔'))
    : L('Your location was not found. Turn on GPS and try again, or search your area above.', 'लोकेशन नहीं मिली। GPS चालू करके फिर कोशिश करें, या ऊपर अपना इलाका खोजें।', 'لوکیشن نہیں ملی۔ GPS چالو کر کے پھر کوشش کریں، یا اوپر اپنا علاقہ تلاش کریں۔'));

  const toMap = (p) => { setSpot({ name: '', about: '', ...p }); setTo(null); setNote(''); setFound(null); setStep('map'); if (!p.name) call(p); };
  const call = (p) => { clearTimeout(naming.current); const id = (run.current += 1); setSpot({ ...p, name: '', about: '' }); naming.current = setTimeout(() => nameOf(p).then((n) => { if (alive.current && id === run.current) setSpot({ ...p, ...n }); }), 600); };
  const gps = async (onMap = step === 'map') => {
    if (busy) return;
    setBusy('gps'); setNote('');
    try {
      const p = await findPhone();
      if (!alive.current) return;
      const here = { lat: p.lat, lng: p.lng };
      if (onMap) { setTo({ ...here }); call(here); } else if (need) toMap(here); else {
        const n = await nameOf(here);
        if (!alive.current) return;
        onSave({ ...places, here: { ...here, ...n, at: Date.now() }, main: 'here' }); onClose();
      }
    } catch (e) { if (alive.current) setNote(trouble(e)); }
    if (alive.current) setBusy('');
  };
  const type = (v) => { run.current += 1; setQ(v); setNote(''); setBusy(''); const l = v.trim().length > 1 && !parseSpot(v) ? searchNames(v) : []; setFound(l.length ? l : null); };
  const search = async () => {
    const text = q.trim(); if (text.length < 2) return;
    document.activeElement?.blur();
    const point = parseSpot(text);
    if (point) { toMap(point); return; }
    if (shortMapsLink(text)) { setFound(null); setNote(L('This short link hides the place. Copy the two numbers (latitude, longitude) from Google Maps instead.', 'इस छोटे लिंक में जगह छिपी है। Google Maps से दोनों नंबर (latitude, longitude) कॉपी करें।', 'اس چھوٹے لنک میں جگہ چھپی ہے۔ Google Maps سے دونوں نمبر (latitude, longitude) کاپی کریں۔')); return; }
    const id = (run.current += 1); const close = searchNames(text);
    setBusy('search'); setNote('');
    try {
      const all = join(close, await searchOnline(text));
      if (id !== run.current) return;
      setFound(all.length ? all : null);
      if (!all.length) setNote(L('Not found. Try a nearby chowk, school or masjid, then move the map to your house.', 'नहीं मिला। पास का चौक, स्कूल या मस्जिद लिखें, फिर मैप खिसकाकर अपने घर पर लाएँ।'));
    } catch { if (id === run.current && !close.length) setNote(L('Search did not work. Check the internet, or move the map yourself.', 'सर्च नहीं हुआ। इंटरनेट देखें, या मैप खुद खिसकाएँ।')); }
    if (id === run.current) setBusy('');
  };
  const start = () => { setEdit(''); setHouse(''); setNear(''); setAs(KINDS.find((k) => !places[k]) || 'other'); const h = places.here; toMap(h && Date.now() - h.at < 3600000 ? h : { lat: SHOP_LAT, lng: SHOP_LNG }); if (!h || Date.now() - h.at > 3600000) setTimeout(() => gps(true), 50); };
  const change = (k) => { const p = places[k]; setEdit(k); setAs(k); setHouse(''); setNear(p.address); toMap({ lat: p.lat, lng: p.lng }); };
  const pick = (k) => { if (k === 'here' && need) { toMap(places.here); return; } onSave({ ...places, main: k }); onClose(); };
  const drop = (k) => { const { [k]: _, ...next } = places; if (next.main === k) next.main = KINDS.find((x) => next[x]) || (next.here ? 'here' : 'home'); onSave(next); setSure(''); };
  const far = spot && kmFromShop(spot.lat, spot.lng) > maxKm;
  const keep = () => {
    const parts = [house, near].map((x) => x.trim()).filter(Boolean);
    let address = parts.join(', ');
    if (spot.name && !address.toLowerCase().includes(spot.name.toLowerCase())) address = `${address}, ${spot.name}`;
    const e = {};
    if (!edit && house.trim().length < 1) e.house = L('Write your house or flat number.', 'घर या फ़्लैट नंबर लिखें।', 'گھر یا فلیٹ نمبر لکھیں۔');
    if (near.trim().length < 4) e.near = L('Write the street and something people know nearby.', 'गली और पास की कोई पहचान लिखें।', 'گلی اور پاس کی کوئی پہچان لکھیں۔');
    setErrs(e);
    if (Object.keys(e).length) return;
    const next = { ...places, [as]: { lat: spot.lat, lng: spot.lng, address: address.slice(0, 250) }, main: as };
    if (edit && edit !== as) delete next[edit];
    onSave(next); onClose();
  };

  const saved = KINDS.filter((k) => places[k]);
  const line = 'flex min-h-[64px] w-full items-center gap-3.5 px-4 py-3 text-start';
  const Note = note && <p role="alert" className="mx-4 rounded-[18px] bg-c1 px-4 py-3 text-[15px] font-medium text-letter">{note}</p>;
  const title = step === 'list' ? (need ? L('Where should we bring it?', 'कहाँ लाना है?') : L('Choose your location', 'अपनी लोकेशन चुनें', 'اپنی لوکیشن چنیں')) : step === 'map' ? L('Put the pin on your door', 'पिन अपने दरवाज़े पर लाएँ', 'پن اپنے دروازے پر لائیں') : L('Full address', 'पूरा पता');
  const box = (
    <div className="relative">
      <Search size={20} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-violet" />
      <input type="search" className="field !min-h-[54px] !pe-14 !ps-12 font-medium" enterKeyHint="search" autoComplete="off" maxLength={300} value={q} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } }}
        aria-label={L('Search area, street or landmark', 'इलाका, गली या पहचान खोजें', 'علاقہ، گلی یا پہچان تلاش کریں')} placeholder={L('Search area, street or landmark', 'इलाका, गली या पहचान खोजें', 'علاقہ، گلی یا پہچان تلاش کریں')} />
      {busy === 'search' ? <Loader2 size={20} className="absolute end-4 top-1/2 -mt-2.5 animate-spin" /> : q && <button type="button" onClick={() => type('')} aria-label={L('Clear', 'हटाएँ')} className="absolute end-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center"><X size={19} /></button>}
    </div>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[52] flex flex-col bg-page text-ink">
      <header className="safe-t bg-paper shadow-soft"><div className="mx-auto flex min-h-[58px] max-w-lg items-center gap-1 pe-4 ps-1.5">
        <button type="button" onClick={back} aria-label={L('Go back', 'वापस')} className="flex h-12 w-12 items-center justify-center"><ArrowLeft size={24} className="rtl:rotate-180" /></button>
        <h2 className="min-w-0 flex-1 truncate text-[19px]">{title}</h2></div></header>

      {step === 'list' && (
        <div className="min-h-0 flex-1 overflow-y-auto"><div className="safe-b mx-auto max-w-lg space-y-4 py-4">
          {order && <p className="px-4 text-[15px] text-soft">{L('We take orders only in Amravati. Choose your area or a saved address.', 'ऑर्डर सिर्फ़ अमरावती में लेते हैं। अपना इलाका या सेव किया पता चुनें।', 'آرڈر صرف امراوتی میں لیتے ہیں۔ اپنا علاقہ یا محفوظ پتہ چنیں۔', 'आम्ही फक्त अमरावतीत ऑर्डर घेतो. तुमचा भाग किंवा सेव्ह केलेला पत्ता निवडा.')}</p>}
          <div className="px-4">{box}</div>
          {Note}
          {q.trim().length > 1 ? (
            <ul className="mx-4 overflow-hidden rounded-[22px] bg-paper shadow-soft">
              {(found || []).map((p) => <li key={`${p.name}${p.lat}${p.lng}`} className="border-b border-line last:border-0"><button type="button" onClick={() => { setHouse(''); setNear(''); setAs(KINDS.find((k) => !places[k]) || 'other'); setEdit(''); toMap(p); }} className={line}><MapPin size={20} className="shrink-0 text-soft" /><span className="min-w-0 flex-1"><b className="block truncate font-semibold" dir="auto">{p.name}</b>{p.about && <span className="block truncate text-[14px] text-soft" dir="auto">{p.about}</span>}</span><bdi dir="ltr" className="num shrink-0 text-[14px] text-soft">{kmFromShop(p.lat, p.lng).toFixed(1)} km</bdi></button></li>)}
              <li><button type="button" onClick={search} disabled={busy === 'search'} className={`${line} font-semibold text-violet`}><Search size={20} className="shrink-0" />{L(`Search "${q.trim()}" on the map`, `"${q.trim()}" मैप पर खोजें`, `"${q.trim()}" نقشے پر تلاش کریں`)}</button></li>
            </ul>
          ) : <>
            <div className="mx-4 divide-y divide-line overflow-hidden rounded-[22px] bg-paper shadow-soft">
              <button type="button" onClick={() => gps()} disabled={Boolean(busy)} className={line}><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint text-violet">{busy === 'gps' ? <Loader2 size={20} className="animate-spin" /> : <LocateFixed size={20} />}</span>
                <span className="min-w-0 flex-1"><b className="block font-semibold text-violet">{busy === 'gps' ? L('Finding you', 'लोकेशन देख रहे हैं', 'لوکیشن دیکھ رہے ہیں') : L('Use my current location', 'मेरी अभी की लोकेशन लें', 'میری ابھی کی لوکیشن لیں')}</b><span className="block truncate text-[14px] text-soft" dir="auto">{places.here?.name ? [places.here.name, places.here.about].filter(Boolean).join(', ') : L('With the GPS of your phone', 'फ़ोन के GPS से', 'فون کے GPS سے')}</span></span>
                {places.main === 'here' && !need ? <Check size={21} className="shrink-0 text-ok" /> : <ChevronRight size={20} className="shrink-0 text-soft rtl:rotate-180" />}</button>
              <button type="button" onClick={start} className={line}><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint text-violet"><Plus size={21} /></span><b className="min-w-0 flex-1 font-semibold text-violet">{L('Add a new address', 'नया पता जोड़ें', 'نیا پتہ جوڑیں')}</b><ChevronRight size={20} className="shrink-0 text-soft rtl:rotate-180" /></button>
            </div>
            {saved.length > 0 && <div className="px-4"><h3 className="mb-2 text-[17px]">{L('Saved addresses', 'सेव किए पते', 'محفوظ پتے')}</h3>
              <ul className="divide-y divide-line overflow-hidden rounded-[22px] bg-paper shadow-soft">{saved.map((k) => (
                <li key={k}>
                  <button type="button" onClick={() => pick(k)} aria-pressed={places.main === k} className={`${line} pb-1`}><span className={`flex h-10 w-10 shrink-0 items-center justify-center self-start rounded-full ${places.main === k ? 'bg-act text-onact' : 'bg-tint'}`}><KindIcon kind={k} /></span>
                    <span className="min-w-0 flex-1"><b className="flex items-center gap-2 font-semibold">{kindName(L, k)}{places.main === k && <span className="rounded-full bg-c5 px-2 py-0.5 text-[12px] font-semibold text-letter">{L('Chosen', 'चुना हुआ', 'چنا ہوا')}</span>}</b><span className="block break-words text-[15px] text-soft" dir="auto">{places[k].address}</span><span className="num block text-[13px] text-soft">{kmWords(L, places[k])}</span></span></button>
                  {sure === k ? <p className="flex items-center gap-2 pb-2 pe-4 ps-[70px] text-[15px]"><span className="flex-1">{L('Delete it?', 'हटाएँ?', 'ہٹائیں؟')}</span><button type="button" className="min-h-[44px] px-3 font-semibold text-bad" onClick={() => drop(k)}>{L('Yes', 'हाँ', 'ہاں')}</button><button type="button" className="min-h-[44px] px-3 font-semibold" onClick={() => setSure('')}>{L('No', 'नहीं', 'نہیں')}</button></p>
                    : <p className="flex gap-1 pb-1.5 ps-[62px]"><button type="button" onClick={() => change(k)} className="flex min-h-[44px] items-center gap-1.5 px-2 text-[14px] font-semibold text-violet"><Pencil size={16} />{L('Edit', 'बदलें')}</button><button type="button" onClick={() => setSure(k)} className="flex min-h-[44px] items-center gap-1.5 px-2 text-[14px] font-semibold text-bad"><Trash2 size={16} />{L('Delete', 'हटाएँ', 'ہٹائیں')}</button></p>}
                </li>))}</ul></div>}
          </>}
        </div></div>
      )}

      {step === 'map' && spot && <>
        <div className="relative min-h-0 flex-1">
          <Suspense fallback={<div className="absolute inset-0 bg-tint" />}><LocationMap start={{ ...spot, zoom: 17 }} to={to} label={L('Map. Move it until the pin is on your house.', 'मैप। इसे खिसकाएँ ताकि पिन आपके घर पर आ जाए।')} onMoving={() => { run.current += 1; }} onMove={(p) => { if (Math.abs(p.lat - spot.lat) > 0.00002 || Math.abs(p.lng - spot.lng) > 0.00002 || !spot.name) call(p); }} /></Suspense>
          <button type="button" onClick={() => gps()} disabled={Boolean(busy)} className="btn absolute bottom-6 left-1/2 z-10 min-h-[46px] -translate-x-1/2 whitespace-nowrap bg-paper px-4 text-[15px] text-violet shadow-soft">{busy === 'gps' ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}{L('Use my current location', 'मेरी अभी की लोकेशन लें', 'میری ابھی کی لوکیشن لیں')}</button>
        </div>
        <div className="safe-b relative z-10 -mt-4 rounded-t-[26px] bg-paper shadow-dock"><div className="mx-auto max-w-lg space-y-3 px-4 pb-1 pt-4">
          {note && <p role="alert" className="text-[15px] font-medium text-bad">{note}</p>}
          <div className="flex min-h-[52px] items-start gap-3"><MapPin size={24} className="mt-0.5 shrink-0 text-violet" /><span className="min-w-0 flex-1"><b className="block truncate text-[18px] font-semibold" dir="auto">{spot.name || L('Looking up this place', 'जगह देख रहे हैं', 'جگہ دیکھ رہے ہیں')}</b><span className="num block truncate text-[14px] text-soft" dir="auto">{[spot.about, kmWords(L, spot)].filter(Boolean).join(', ')}</span></span></div>
          {far && <p className="rounded-[16px] bg-c1 px-3.5 py-2.5 text-[15px] font-medium text-letter">{L(`We deliver up to ${maxKm} km. You can still collect from the shop.`, `हम ${maxKm} km तक ही लाते हैं। आप दुकान से ले सकते हैं।`, `ہم ${maxKm} km تک ہی لاتے ہیں۔ آپ دکان سے لے سکتے ہیں۔`)}</p>}
          <button type="button" className="btn-main min-h-[56px] w-full text-[17px]" onClick={() => { clearTimeout(naming.current); setStep('details'); }}>{L('Confirm this place', 'यही जगह है', 'یہی جگہ ہے')}</button>
          {!need && !edit && <button type="button" className="btn min-h-[44px] w-full text-violet" onClick={() => { onSave({ ...places, here: { lat: spot.lat, lng: spot.lng, name: spot.name || L('My place', 'मेरी जगह', 'میری جگہ'), about: spot.about, at: Date.now() }, main: 'here' }); onClose(); }}>{L('Only set the area, without an address', 'सिर्फ़ इलाका रखें, पता नहीं', 'صرف علاقہ رکھیں، پتہ نہیں')}</button>}
        </div></div>
      </>}

      {step === 'details' && spot && <>
        <div className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto max-w-lg space-y-4 p-4">
          <button type="button" onClick={() => setStep('map')} className="flex w-full items-center gap-3 rounded-[20px] bg-tint p-3.5 text-start"><MapPin size={22} className="shrink-0 text-violet" /><span className="min-w-0 flex-1"><b className="block truncate font-semibold" dir="auto">{spot.name || L('Place on the map', 'मैप पर जगह', 'نقشے پر جگہ')}</b><span className="block truncate text-[14px] text-soft" dir="auto">{spot.about}</span></span><span className="shrink-0 font-semibold text-violet">{L('Change', 'बदलें')}</span></button>
          {!edit && <Labelled label={L('House or flat number', 'घर या फ़्लैट नंबर', 'گھر یا فلیٹ نمبر')} error={errs.house}><input className="field" autoFocus maxLength={60} dir="auto" value={house} onChange={(e) => { setHouse(e.target.value); setErrs((x) => ({ ...x, house: '' })); }} placeholder={L('House 4, first floor', 'घर 4, पहली मंज़िल', 'گھر 4، پہلی منزل')} /></Labelled>}
          <Labelled label={edit ? L('Full address', 'पूरा पता') : L('Street and landmark', 'गली और पास की पहचान', 'گلی اور پاس کی پہچان')} error={errs.near}><textarea className="field" rows={edit ? 3 : 2} maxLength={180} dir="auto" value={near} onChange={(e) => { setNear(e.target.value); setErrs((x) => ({ ...x, near: '' })); }} placeholder={L('Gali 2, near the water tank', 'गली 2, पानी की टंकी के पास', 'گلی 2، پانی کی ٹنکی کے پاس')} /></Labelled>
          <Labelled group label={L('Save as', 'किस नाम से सेव करें', 'کس نام سے محفوظ کریں')}><div role="radiogroup" className="flex gap-2">{KINDS.map((k) => <button key={k} type="button" role="radio" aria-checked={as === k} onClick={() => setAs(k)} className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full px-2 font-semibold ${as === k ? 'bg-act text-onact' : 'bg-tint'}`}><KindIcon kind={k} size={18} />{kindName(L, k)}</button>)}</div>
            {places[as] && as !== edit && <p className="mt-2 text-[14px] text-soft">{L(`This replaces the address saved as ${kindName(L, as)}.`, `${kindName(L, as)} के नाम से सेव पुराना पता बदल जाएगा।`, `${kindName(L, as)} کے نام سے محفوظ پرانا پتہ بدل جائے گا۔`)}</p>}</Labelled>
        </div></div>
        <div className="safe-b border-t border-line bg-paper"><div className="mx-auto max-w-lg px-4 pt-3"><button type="button" className="btn-main min-h-[56px] w-full text-[17px]" onClick={keep}>{L('Save address', 'पता सेव करें')}</button></div></div>
      </>}
    </div>, document.body);
}

/* The Shop tab's row. */
export function PlacesRow({ L, places, onOpen }) {
  const saved = KINDS.filter((k) => places[k]);
  return (
    <button type="button" onClick={onOpen} className="panel flex w-full items-center gap-3.5 p-3.5 text-start">
      <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-c5 text-letter"><MapPin size={23} /></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">{L('My addresses', 'मेरे पते')}</span><span className="block truncate text-[14px] text-soft" dir="auto">{saved.length ? saved.map((k) => kindName(L, k)).join(', ') : L('For home delivery', 'होम डिलीवरी के लिए')}</span></span>
      <ChevronRight size={20} className="shrink-0 text-soft rtl:rotate-180" />
    </button>
  );
}
export const TooFar = ({ L, km }) => <p role="alert" className="num rounded-[20px] bg-c1 px-4 py-3 text-[15px] font-semibold text-letter">{L(`This is ${km.toFixed(1)} km from the shop, so we cannot deliver here.`, `यह दुकान से ${km.toFixed(1)} km दूर है, यहाँ डिलीवरी नहीं होगी।`, `یہ دکان سے ${km.toFixed(1)} km دور ہے، یہاں ڈیلیوری نہیں ہوگی۔`)}</p>;
