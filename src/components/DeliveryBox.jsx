import React from 'react';
import { Bike, MapPin } from 'lucide-react';
import { kmFromShop, mapsLink } from '../lib/delivery';
import { formatINR } from '../utils/pdfUtils';

/* Where to take the order. The distance is worked out again here from the pin. */
export default function DeliveryBox({ d }) {
  return (
    <div className="rounded-[20px] bg-c5 p-3 text-letter">
      <p className="num flex items-center gap-2 font-semibold"><Bike size={20} />Home delivery{d.lat ? `, ${kmFromShop(d.lat, d.lng).toFixed(1)} km` : ''}</p>
      {d.address && <p className="mt-1.5 break-words" dir="auto">{d.address}</p>}
      <p className="num mt-1 text-[14px]">{d.charge ? `Delivery ₹${formatINR(d.charge)}` : 'Free delivery'}{d.handling > 0 && `, handling ₹${formatINR(d.handling)}`}, in the total</p>
      {d.lat && <a className="btn mt-2 min-h-[46px] w-full bg-white/65" href={mapsLink(d)} target="_blank" rel="noopener noreferrer"><MapPin size={18} />Open the way in Maps</a>}
    </div>
  );
}
