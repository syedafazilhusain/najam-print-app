import React, { useEffect, useRef } from 'react';
import L_ from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SHOP_LAT, SHOP_LNG } from '../lib/delivery';

/* A map that fills its place. The pin stands in the middle, the map moves under it.
   to: { lat, lng, n } moves the map there (n makes the same place count again). */
export default function LocationMap({ start, to, onMove, onMoving, label }) {
  const box = useRef(null); const map = useRef(null); const pin = useRef(null);
  const tell = useRef({}); tell.current = { onMove, onMoving };
  useEffect(() => {
    const m = L_.map(box.current, { zoomControl: false, attributionControl: true }).setView([start.lat, start.lng], start.zoom || 17);
    m.attributionControl.setPrefix(false);
    L_.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
    L_.circleMarker([SHOP_LAT, SHOP_LNG], { radius: 9, color: '#15132B', weight: 3, fillColor: '#FFC266', fillOpacity: 1 }).addTo(m).bindTooltip('Najam', { permanent: true, direction: 'right', offset: [10, 0] });
    m.on('movestart', () => { pin.current?.classList.add('-translate-y-2'); tell.current.onMoving?.(); });
    m.on('moveend', () => { pin.current?.classList.remove('-translate-y-2'); const c = m.getCenter(); tell.current.onMove({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }); });
    map.current = m;
    const fit = setTimeout(() => m.invalidateSize({ pan: false }), 250);
    return () => { clearTimeout(fit); m.off(); m.remove(); };
  }, []);
  useEffect(() => { if (to) map.current?.setView([to.lat, to.lng], 17, { animate: false }); }, [to]);
  return (
    <div dir="ltr" className="absolute inset-0 z-0">
      <div ref={box} role="application" aria-label={label} className="h-full w-full" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full">
        <svg ref={pin} width="46" height="58" viewBox="0 0 46 58" className="transition-transform duration-150"><path d="M23 56C23 56 43 35 43 22A20 20 0 1 0 3 22C3 35 23 56 23 56Z" fill="#5B3DF5" stroke="#fff" strokeWidth="3" /><circle cx="23" cy="22" r="8" fill="#fff" /></svg>
      </div>
      <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-[499] h-2 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/25" />
    </div>
  );
}
