import { SHOP } from '../data/shopData';

export const [SHOP_LAT, SHOP_LNG] = SHOP.coordinates.split(',').map(Number);

// Only Amravati city for now: the limit keeps nearby towns such as Badnera out.
// Every value here can be changed in the shop's settings.
export const DELIVERY = { on: true, stepKm: 2, stepRate: 5, freeAbove: 300, handling: 2, maxKm: 8, minOrder: 0 };

// Straight-line distance from the shop.
export function kmFromShop(lat, lng) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat - SHOP_LAT) * r) / 2) ** 2 + Math.cos(SHOP_LAT * r) * Math.cos(lat * r) * Math.sin(((lng - SHOP_LNG) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

// Up to 2 km ₹5, up to 4 km ₹10, up to 6 km ₹15, and so on. Free from ₹300 of printing.
export function deliveryCharge(d, km, printTotal) {
  if (d.freeAbove > 0 && printTotal >= d.freeAbove) return 0;
  return Math.max(1, Math.ceil(Math.round(km * 100) / 100 / d.stepKm)) * d.stepRate;
}

export const mapsLink = (d) => `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}`;
