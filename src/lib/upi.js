import { SHOP } from '../data/shopData';

export const goodUpi = (id) => /^[\w.-]{2,}@[a-zA-Z][a-zA-Z0-9]{1,}$/.test(id || '');

// Opens any UPI app with the shop, the amount and the order code already filled in.
export const upiLink = (id, order) => `upi://pay?pa=${encodeURIComponent(id)}&pn=${encodeURIComponent(SHOP.shortName)}&am=${Number(order.totalAmount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(order.code)}`;
