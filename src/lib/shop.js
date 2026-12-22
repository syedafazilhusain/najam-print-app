import { SHOP } from '../data/shopData';
import { DEFAULT_SHOP_SETTINGS } from '../utils/pdfUtils';
import { DELIVERY } from './delivery';

export function shopIsOpen(settings) {
  if (settings?.forceStatus === 'open') return true;
  if (settings?.forceStatus === 'closed') return false;
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const m = now.getHours() * 60 + now.getMinutes();
  const h = SHOP.hours;
  return m >= h.openHour * 60 + h.openMinute && m < h.closeHour * 60 + h.closeMinute;
}

export const mergeSettings = (s) => ({
  ...DEFAULT_SHOP_SETTINGS,
  delivery: DELIVERY,
  upi: '',
  ...s,
  paperSizes: s?.paperSizes?.length ? s.paperSizes : DEFAULT_SHOP_SETTINGS.paperSizes,
  addOns: s?.addOns?.length ? s.addOns : DEFAULT_SHOP_SETTINGS.addOns,
});

// The special rate that runs at a given moment, or null.
export function saleAt(offers, at = Date.now()) {
  const t = new Date(at).getTime();
  return offers.filter((o) => o.bwRate != null && new Date(o.startsAt) <= t && t < new Date(o.endsAt)).sort((a, b) => a.bwRate - b.bwRate)[0] || null;
}

// Rates with a running offer applied. The saved rates never change, so nothing has to be put back afterwards.
export function withSale(settings, offers, at) {
  const sale = saleAt(offers, at);
  if (!sale) return settings;
  return {
    ...settings,
    sale,
    bulkRate: Math.min(settings.bulkRate, sale.bwRate),
    paperSizes: settings.paperSizes.map((s) => (s.id === 'A4' && sale.bwRate < s.bwRate ? { ...s, bwRate: sale.bwRate, bwWas: s.bwRate } : s)),
  };
}

// Names the shop has not changed are shown in the customer's language.
const NAMES = {
  'ID card with lamination': ['आईडी कार्ड, लैमिनेशन के साथ', 'آئی ڈی کارڈ، لیمینیشن کے ساتھ'],
  'Sticker sheet A4': ['स्टिकर शीट A4', 'اسٹیکر شیٹ A4'],
  'Glossy photo paper A4': ['ग्लॉसी फ़ोटो पेपर A4', 'گلوسی فوٹو پیپر A4'],
  'Bond paper A4': ['बॉन्ड पेपर A4', 'بانڈ پیپر A4'],
  'Passport 4×6': ['पासपोर्ट 4×6', 'پاسپورٹ 4×6'],
};
export const sizeName = (s, L) => L(s.label, ...(NAMES[s.label] || [s.label, s.label]));

// One card per thing you can buy, straight from the live rates. A paper with one
// colour price is a single card with both prices on it (rate2, unit2).
export function rateRows(settings, L = (en) => en) {
  const rows = [];
  settings.paperSizes.filter((s) => s.active !== false).forEach((s) => {
    const add = (mode, name, rate, unit, more) => rows.push({ key: `${s.id}-${mode}`, name, rate, unit, ...more, preset: { paperSize: s.id, colorMode: mode } });
    const page = L('per page', 'प्रति पेज');
    if (s.id === 'Passport-4x6') add('color-photo', L('8 passport photos', '8 पासपोर्ट फ़ोटो'), s.bwRate, L('per set', 'प्रति सेट'));
    else if (s.id === 'ID-card') add('color-photo', sizeName(s, L), s.bwRate, L('per card', 'प्रति कार्ड'), { hint: L('Aadhaar, Voter ID and more', 'आधार, वोटर आईडी वगैरह') });
    else if (s.flatPerCopy) add('color-photo', sizeName(s, L), s.bwRate, L('per sheet', 'प्रति शीट'));
    else if (s.colorForced) add('color-photo', sizeName(s, L), s.colorPhotoRate, L('per sheet', 'प्रति शीट'));
    else if (s.oneColour) add('', s.id === 'A5' ? L('A5 page', 'A5 पेज') : sizeName(s, L), s.bwRate, L('B & W', 'ब्लैक-व्हाइट'), { rate2: s.colorPhotoRate, unit2: L('colour', 'कलर') });
    else {
      add('bw', L(`${s.label} black & white`, `${s.label} ब्लैक एंड व्हाइट`, `${s.label} بلیک اینڈ وائٹ`), s.bwRate, page, { was: s.bwWas });
      if (!s.bwOnly) {
        add('color-text', L(`${s.label} colour, text`, `${s.label} कलर, टेक्स्ट`, `${s.label} کلر، ٹیکسٹ`), s.colorTextRate, page);
        add('color-photo', L(`${s.label} colour, photo`, `${s.label} कलर, फ़ोटो`, `${s.label} کلر، فوٹو`), s.colorPhotoRate, page);
      }
    }
  });
  return rows;
}
