import { SHOP } from '../data/shopData';

export const goodUpi = (id) => /^[\w.-]{2,}@[a-zA-Z][a-zA-Z0-9]{1,}$/.test(id || '');

const details = (id, order) => `pa=${encodeURIComponent(id)}&pn=${encodeURIComponent(SHOP.shortName)}&am=${Number(order.totalAmount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(order.code)}`;

// Opens any UPI app with the shop, the amount and the order code already filled in.
export const upiLink = (id, order) => `upi://pay?${details(id, order)}`;

// The same payment, straight in one app.
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);
export const UPI_APPS = [
  { id: 'gpay', name: 'Google Pay', link: (id, o) => `${iPhone ? 'gpay' : 'tez'}://upi/pay?${details(id, o)}` },
  { id: 'phonepe', name: 'PhonePe', link: (id, o) => `phonepe://pay?${details(id, o)}` },
  { id: 'paytm', name: 'Paytm', link: (id, o) => `paytmmp://pay?${details(id, o)}` },
];

export const canPay = (o) => ['accepted', 'printed', 'out'].includes(o.status) && o.totalAmount > 0;
