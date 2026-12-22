import React, { useEffect, useRef, useState } from 'react';
import L_ from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Loader2, LocateFixed, MapPin, Search } from 'lucide-react';
import { SHOP_LAT, SHOP_LNG, kmFromShop } from '../lib/delivery';
import { join, loadNames, parseSpot, searchNames, searchOnline, shortMapsLink } from '../lib/places';

/* The pin stays in the middle and the map moves under it. */
export default function MapPicker({ L, value, onChange }) {
  const box = useRef(null);
  const map = useRef(null);
  const tell = useRef(onChange);
  tell.current = onChange;
  const run = useRef(0);
  const [state, setState] = useState(''); // '' | finding | failed
  const [q, setQ] = useState('');
  const [found, setFound] = useState(null); // null = not searched
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    loadNames();
    const m = L_.map(box.current, { zoomControl: true, attributionControl: true }).setView(value ? [value.lat, value.lng] : [SHOP_LAT, SHOP_LNG], value ? 17 : 14);
    m.attributionControl.setPrefix(false);
    L_.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
    L_.circleMarker([SHOP_LAT, SHOP_LNG], { radius: 9, color: '#15132B', weight: 3, fillColor: '#FFC266', fillOpacity: 1 }).addTo(m).bindTooltip('Najam', { permanent: true, direction: 'right', offset: [10, 0] });
    m.on('moveend', () => { const c = m.getCenter(); tell.current({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }); });
    map.current = m;
    const fit = setTimeout(() => m.invalidateSize({ pan: false }), 300); // after the sheet has slid up
    return () => { run.current = -1; clearTimeout(fit); m.off(); m.remove(); };
  }, []);

  const go = (p) => {
    setState(''); setFound(null); setNote('');
    map.current?.setView([p.lat, p.lng], 17, { animate: false });
    tell.current({ lat: p.lat, lng: p.lng });
    box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const find = () => {
    if (!navigator.geolocation) { setState('failed'); return; }
    setState('finding');
    navigator.geolocation.getCurrentPosition(
      (p) => go({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }),
      () => setState('failed'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };
  const type = (v) => { run.current += 1; setBusy(false); setQ(v); setNote(''); const near = v.trim().length > 1 && !parseSpot(v) ? searchNames(v) : []; setFound(near.length ? near : null); };
  const search = async () => {
    const text = q.trim();
    if (!text) return;
    document.activeElement?.blur();
    const spot = parseSpot(text);
    if (spot) { go(spot); return; }
    if (shortMapsLink(text)) { setFound(null); setNote(L('This short link hides the place. Copy the two numbers (latitude, longitude) from Google Maps instead.', 'इस छोटे लिंक में जगह छिपी है। Google Maps से दोनों नंबर (latitude, longitude) कॉपी करके डालें।')); return; }
    const id = (run.current += 1);
    const near = searchNames(text);
    setBusy(true); setNote('');
    try {
      const all = join(near, await searchOnline(text));
      if (id !== run.current) return;
      setFound(all.length ? all : null);
      if (!all.length) setNote(L('Not found. Try a nearby chowk, school or masjid, then move the map to your house.', 'नहीं मिला। पास का चौक, स्कूल या मस्जिद लिखें, फिर मैप खिसकाकर अपने घर पर लाएँ।'));
    } catch {
      if (id !== run.current) return;
      setFound(near.length ? near : null);
      if (!near.length) setNote(L('Search did not work. Check the internet, or move the map yourself.', 'सर्च नहीं हुआ। इंटरनेट देखें, या मैप खुद खिसकाएँ।'));
    }
    setBusy(false);
  };

  return (
    <div>
      <div className="relative mb-2.5">
        <input type="search" className="field !pe-16" dir="auto" enterKeyHint="search" autoComplete="off" maxLength={300} value={q} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } }}
          aria-label={L('Search a place', 'जगह खोजें')} placeholder={L('Area, chowk or 20.94, 77.74', 'इलाका, चौक या 20.94, 77.74')} />
        <button type="button" onClick={search} disabled={busy} aria-label={L('Search', 'खोजें')} className="absolute end-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-2xl bg-act text-onact">{busy ? <Loader2 size={19} className="animate-spin" /> : <Search size={19} />}</button>
      </div>
      {note && <p role="alert" className="mb-2.5 text-[14px] text-bad">{note}</p>}
      {found && (
        <ul className="mb-2.5 overflow-hidden rounded-[22px] border border-line bg-paper" aria-label={L('Places found', 'मिली हुई जगहें')}>
          {found.map((p) => (
            <li key={`${p.name}${p.lat}${p.lng}`} className="border-b border-line last:border-0">
              <button type="button" onClick={() => go(p)} className="flex min-h-[52px] w-full items-center gap-3 px-3.5 py-2 text-start">
                <MapPin size={19} className="shrink-0 text-soft" />
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold" dir="auto">{p.name}</span>{p.about && <span className="block truncate text-[14px] text-soft" dir="auto">{p.about}</span>}</span>
                <bdi dir="ltr" className="num shrink-0 text-[14px] text-soft">{kmFromShop(p.lat, p.lng).toFixed(1)} km</bdi>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={find} disabled={state === 'finding'} className="btn-line mb-2.5 w-full">
        {state === 'finding' ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}{L('Use my location', 'मेरी लोकेशन लें')}
      </button>
      <div dir="ltr" className="relative z-0 h-[230px] overflow-hidden rounded-[24px] border border-line">
        <div ref={box} role="application" aria-label={L('Map. Move it until the pin is on your house.', 'मैप। इसे खिसकाएँ ताकि पिन आपके घर पर आ जाए।')} className="h-full w-full" />
        <MapPin size={42} strokeWidth={2.2} fill="#6244EC" color="#fff" className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-[92%] drop-shadow-lg" />
      </div>
      <p className={`mt-1.5 text-[14px] ${state === 'failed' ? 'text-bad' : 'text-soft'}`} role={state === 'failed' ? 'alert' : undefined}>{state === 'failed'
        ? L('Your location was not found. Move the map until the pin is on your house.', 'लोकेशन नहीं मिली। मैप खिसकाकर पिन अपने घर पर लाएँ।')
        : L('Move the map until the pin is on your house.', 'मैप खिसकाकर पिन अपने घर पर लाएँ।')}{value && <> <bdi dir="ltr" className="num inline-block font-medium text-ink">{value.lat.toFixed(6)}, {value.lng.toFixed(6)}</bdi></>}</p>
    </div>
  );
}
