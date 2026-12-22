import { calculateItemPricing } from '../utils/pdfUtils';
import { withSale } from './shop';
import { deliveryCharge, kmFromShop } from './delivery';

// What the order should cost at the rates of the moment it was placed. The amount comes from the customer's phone, so the shop checks it.
export function priceByRates(order, saved, offers) {
  const settings = withSale(saved, offers, order.createdAt);
  const bulk = order.items.reduce((s, i) => s + (i.paperSize === 'A4' && i.colorMode === 'bw' ? i.pages * i.copies : 0), 0);
  const print = order.items.reduce((s, i) => s + calculateItemPricing(i, bulk, settings).lineTotal, 0);
  const d = order.delivery;
  return print + (d?.lat ? deliveryCharge(settings.delivery, kmFromShop(d.lat, d.lng), print) + settings.delivery.handling : 0);
}
export const priceLooksWrong = (order, settings, offers) => ['pending', 'accepted'].includes(order.status) && order.priceWas == null && Math.abs(priceByRates(order, settings, offers) - order.totalAmount) > 0.5;
