import React, { useEffect, useRef, useState } from 'react';
import L_ from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Loader2, LocateFixed, MapPin } from 'lucide-react';
import { SHOP_LAT, SHOP_LNG } from '../lib/delivery';

/* The pin stays in the middle and the map moves under it. */
export default function MapPicker({ L, value, onChange }) {
  const box = useRef(null);
  const map = useRef(null);
  const tell = useRef(onChange);
  tell.current = onChange;
  const [state, setState] = useState(''); // '' | finding | failed

  useEffect(() => {
    const m = L_.map(box.current, { zoomControl: true, attributionControl: true }).setView(value ? [value.lat, value.lng] : [SHOP_LAT, SHOP_LNG], value ? 17 : 14);
    m.attributionControl.setPrefix(false);
    L_.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
    L_.circleMarker([SHOP_LAT, SHOP_LNG], { radius: 9, color: '#15132B', weight: 3, fillColor: '#FFC266', fillOpacity: 1 }).addTo(m).bindTooltip('Najam', { permanent: true, direction: 'right', offset: [10, 0] });
    m.on('moveend', () => { const c = m.getCenter(); tell.current({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }); });
    map.current = m;
    const fit = setTimeout(() => m.invalidateSize({ pan: false }), 300); // after the sheet has slid up
    return () => { clearTimeout(fit); m.off(); m.remove(); };
  }, []);

  const find = () => {
    if (!navigator.geolocation) { setState('failed'); return; }
    setState('finding');
    navigator.geolocation.getCurrentPosition(
      (p) => { setState(''); map.current?.setView([p.coords.latitude, p.coords.longitude], 17, { animate: false }); },
      () => setState('failed'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };

  return (
    <div>
      <button type="button" onClick={find} disabled={state === 'finding'} className="btn-line mb-2.5 w-full">
        {state === 'finding' ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}{L('Use my location', 'मेरी लोकेशन लें')}
      </button>
      <div dir="ltr" className="relative z-0 h-[230px] overflow-hidden rounded-[24px] border border-line">
        <div ref={box} role="application" aria-label={L('Map. Move it until the pin is on your house.', 'मैप। इसे खिसकाएँ ताकि पिन आपके घर पर आ जाए।')} className="h-full w-full" />
        <MapPin size={42} strokeWidth={2.2} fill="#6244EC" color="#fff" className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-[92%] drop-shadow-lg" />
      </div>
      <p className={`mt-1.5 text-[14px] ${state === 'failed' ? 'text-bad' : 'text-soft'}`} role={state === 'failed' ? 'alert' : undefined}>{state === 'failed'
        ? L('Your location was not found. Move the map until the pin is on your house.', 'लोकेशन नहीं मिली। मैप खिसकाकर पिन अपने घर पर लाएँ।')
        : L('Move the map until the pin is on your house.', 'मैप खिसकाकर पिन अपने घर पर लाएँ।')}</p>
    </div>
  );
}
