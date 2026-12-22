import { SHOP } from '../data/shopData';
import { DEFAULT_SHOP_SETTINGS } from '../utils/pdfUtils';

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
  ...s,
  paperSizes: s?.paperSizes?.length ? s.paperSizes : DEFAULT_SHOP_SETTINGS.paperSizes,
  addOns: s?.addOns?.length ? s.addOns : DEFAULT_SHOP_SETTINGS.addOns,
});

// One line per thing you can buy, straight from the live rates.
export function rateRows(settings, L = (en) => en) {
  const rows = [];
  settings.paperSizes.filter((s) => s.active !== false).forEach((s) => {
    const add = (mode, name, rate, unit) => rows.push({ key: `${s.id}-${mode}`, name, rate, unit, preset: { paperSize: s.id, colorMode: mode } });
    const page = L('per page', 'प्रति पेज');
    if (s.id === 'Passport-4x6') add('color-photo', L('8 passport photos', '8 पासपोर्ट फ़ोटो'), s.bwRate, L('per set', 'प्रति सेट'));
    else if (s.flatPerCopy) add('color-photo', s.label, s.bwRate, L('per sheet', 'प्रति शीट'));
    else {
      add('bw', L(`${s.label} black & white`, `${s.label} ब्लैक एंड व्हाइट`), s.bwRate, page);
      if (!s.bwOnly) {
        add('color-text', L(`${s.label} colour, text`, `${s.label} कलर, टेक्स्ट`), s.colorTextRate, page);
        add('color-photo', L(`${s.label} colour, photo`, `${s.label} कलर, फ़ोटो`), s.colorPhotoRate, page);
      }
    }
  });
  return rows;
}
