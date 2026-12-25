// Shared pricing, PDF page detection, pickup codes & local persistence.
// STRICTLY contains ONLY verified rates confirmed by the shop owner (no guessed Legal/A5 rates).

export const PAPER_SIZES = [
  {
    id: 'A4',
    label: 'A4',
    dims: 'Standard sheet',
    bwRate: 2,
    bwBulkRate50: 1.5, // Automatic offer when 50+ A4 B&W pages/copies in order
    colorTextRate: 5,
    colorPhotoRate: 10,
    bwOnly: false,
    verified: true,
  },
  {
    id: 'A3',
    label: 'A3',
    dims: 'Large · B&W Only',
    bwRate: 5,
    bwBulkRate50: 5,
    colorTextRate: 5,
    colorPhotoRate: 5,
    bwOnly: true, // Shop rule: A3 is Black & White only at ₹5/page
    verified: true,
  },
  {
    id: 'Passport-4x6',
    label: 'Passport 4×6',
    dims: '8 copies / sheet',
    bwRate: 50,
    bwBulkRate50: 50,
    colorTextRate: 50,
    colorPhotoRate: 50,
    bwOnly: false,
    flatPerCopy: true, // Flat ₹50 for 8 passport copies on 4×6 glossy sheet
    colorForced: 'color-photo',
    verified: true,
  },
  // flatPerCopy: one price whatever the page count. oneColour: a single colour price.
  // colorForced: no black & white. oneSide: cannot be printed on the back.
  { id: 'ID-card', label: 'ID card with lamination', bwRate: 30, colorTextRate: 30, colorPhotoRate: 30, flatPerCopy: true, colorForced: 'color-photo' },
  { id: 'Sticker-A4', label: 'Sticker sheet A4', bwRate: 10, colorTextRate: 20, colorPhotoRate: 20, oneColour: true, oneSide: true },
  { id: 'Glossy-A4', label: 'Glossy photo paper A4', bwRate: 20, colorTextRate: 20, colorPhotoRate: 20, colorForced: 'color-photo', oneSide: true },
  { id: 'Bond-A4', label: 'Bond paper A4', bwRate: 5, colorTextRate: 10, colorPhotoRate: 10, oneColour: true },
  { id: 'A5', label: 'A5', bwRate: 1, colorTextRate: 5, colorPhotoRate: 5, oneColour: true },
];

export const COLOR_MODES = [
  { id: 'bw', label: 'Black & White', short: 'B&W', hint: '₹2/pg · 50+ = ₹1.5' },
  { id: 'color-text', label: 'Colour text', short: 'Colour text', hint: '₹5/pg on A4' },
  { id: 'color-photo', label: 'Colour photo', short: 'Colour photo', hint: '₹10/pg on A4' },
];

export const LAMINATION_OPTIONS = [
  { id: 'none', label: 'No Lamination', price: 0, per: 'none' },
  { id: 'a4-lam', label: 'Lamination', price: 15, per: 'sheet' },
  { id: 'id-lam', label: 'ID Card Lam.', price: 50, per: 'copy' },
];

export const STORAGE_KEY = 'najam_my_orders_v4';
export const MY_CODES_KEY = 'najam_my_order_codes_v1';

export function generatePickupCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letter = letters[Math.floor(Math.random() * letters.length)];
  return `NJM-${num}${letter}`;
}

// Opens the PDF for real: exact page count and a small picture of page 1.
export async function readPdf(file) {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.min.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    const count = doc.numPages;
    let thumb = null;
    try {
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 320 / base.width });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
      thumb = canvas.toDataURL('image/jpeg', 0.8);
    } catch { /* the count still stands without a picture */ }
    return { count, thumb, problem: null };
  } catch (e) {
    return { count: 1, thumb: null, problem: e?.name === 'PasswordException' ? 'locked' : 'unreadable' };
  } finally {
    task.destroy();
  }
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(iso) {
  return new Date(iso || Date.now()).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function formatINR(amount) {
  const n = Number(amount) || 0;
  return Number.isInteger(n) ? `${n}` : n.toFixed(2).replace(/\.00$/, '');
}

export const DEFAULT_SHOP_SETTINGS = {
  forceStatus: 'auto', // 'auto' | 'open' | 'closed'
  announcement: '',
  bulkThreshold: 50,
  bulkRate: 1.5,
  paperSizes: PAPER_SIZES.map((s) => ({ ...s, active: true })),
  addOns: LAMINATION_OPTIONS.map((a) => ({ ...a, active: true })),
};

/**
 * Calculates pricing using optional live remote settings from Supabase.
 */
export function calculateItemPricing(item, totalBwA4InOrder = 0, liveSettings = null) {
  const sizesList =
    liveSettings?.paperSizes?.length > 0 ? liveSettings.paperSizes : PAPER_SIZES;
  const addOnsList =
    liveSettings?.addOns?.length > 0 ? liveSettings.addOns : LAMINATION_OPTIONS;
  const bulkThreshold = Number(liveSettings?.bulkThreshold) || 50;
  const globalBulkRate =
    liveSettings?.bulkRate !== undefined && liveSettings?.bulkRate !== null
      ? Number(liveSettings.bulkRate)
      : 1.5;

  const sizeObj = sizesList.find((s) => s.id === item.paperSize) || sizesList[0] || PAPER_SIZES[0];
  const lamObj = addOnsList.find((l) => l.id === item.lamination) || addOnsList[0] || LAMINATION_OPTIONS[0];

  const effectiveMode = sizeObj.bwOnly
    ? 'bw'
    : sizeObj.colorForced
    ? sizeObj.colorForced
    : item.colorMode || 'bw';

  const pages = Math.max(1, parseInt(item.pages, 10) || 1);
  const copies = Math.max(1, parseInt(item.copies, 10) || 1);
  const totalImpressions = sizeObj.flatPerCopy ? copies : pages * copies;
  const sheetsPerCopy =
    sizeObj.flatPerCopy ? 1 : item.sides === 'double' ? Math.ceil(pages / 2) : pages;
  const totalSheets = sheetsPerCopy * copies;

  let baseRate = Number(sizeObj.bwRate) || 0;
  let unitRate = baseRate;
  let bulkOfferApplied = false;

  if (sizeObj.flatPerCopy) {
    // The back of an ID card goes on the same card, so only the front is charged.
    baseRate = item.freeBack ? 0 : Number(sizeObj.bwRate) || 0;
    unitRate = baseRate;
  } else if (effectiveMode === 'color-photo') {
    baseRate = Number(sizeObj.colorPhotoRate ?? sizeObj.bwRate) || 0;
    unitRate = baseRate;
  } else if (effectiveMode === 'color-text') {
    baseRate = Number(sizeObj.colorTextRate ?? sizeObj.bwRate) || 0;
    unitRate = baseRate;
  } else {
    baseRate = Number(sizeObj.bwRate) || 0;
    if (sizeObj.id === 'A4' && Math.max(totalImpressions, totalBwA4InOrder) >= bulkThreshold) {
      unitRate = globalBulkRate;
      bulkOfferApplied = unitRate < baseRate;
    } else {
      unitRate = baseRate;
    }
  }

  const printCost = totalImpressions * unitRate;
  const regularPrintCost = totalImpressions * baseRate;
  const bulkSavings = Math.max(0, regularPrintCost - printCost);

  let lamCost = 0;
  const lamPrice = Number(lamObj.price) || 0;
  if (lamObj.per === 'sheet') lamCost = totalSheets * lamPrice;
  else if (lamObj.per === 'copy') lamCost = copies * lamPrice;

  return {
    effectiveMode,
    modeLabel: effectiveMode !== 'bw' && (sizeObj.oneColour || sizeObj.colorForced) ? 'Colour' : COLOR_MODES.find((m) => m.id === effectiveMode)?.short || 'B&W',
    baseRate,
    unitRate,
    bulkOfferApplied,
    bulkSavings,
    pages,
    copies,
    totalImpressions,
    sheetsPerCopy,
    totalSheets,
    printCost,
    lamCost,
    lamLabel: lamObj.label,
    needsQuote: false,
    flatPerCopy: Boolean(sizeObj.flatPerCopy),
    lineTotal: printCost + lamCost,
  };
}

export function loadSavedOrders() {
  try {
    localStorage.removeItem('najam_print_orders_v3'); // old copy held other customers' orders
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOrders(orders) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders.slice(0, 100)));
  } catch {
    // ignore quota errors
  }
}

export function loadMyOrderCodes() {
  try {
    const raw = localStorage.getItem(MY_CODES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMyOrderCode(code) {
  try {
    const prev = loadMyOrderCodes();
    if (!prev.includes(code)) {
      localStorage.setItem(MY_CODES_KEY, JSON.stringify([code, ...prev].slice(0, 50)));
    }
  } catch {
    // ignore
  }
}

/**
 * Checks 24-hour pickup code expiry after an order is marked delivered/handed over.
 * Prevents any customer from reusing the same pickup code twice!
 */
export function getCodeExpiryStatus(order) {
  if (!order || order.status !== 'delivered') {
    return { used: false, expired: false, label: null };
  }
  const deliveredAt = new Date(order.deliveredAt || order.createdAt || Date.now()).getTime();
  const expireAt = deliveredAt + 24 * 60 * 60 * 1000;
  const remainingMs = expireAt - Date.now();

  if (remainingMs <= 0) {
    return {
      used: true,
      expired: true,
      label: 'CODE EXPIRED (24h after pickup)',
      short: 'EXPIRED',
    };
  }

  const hrs = Math.floor(remainingMs / (60 * 60 * 1000));
  const mins = Math.floor((remainingMs % (60 * 60 * 1000)) / (60 * 1000));
  return {
    used: true,
    expired: false,
    label: `USED · Expires in ${hrs}h ${mins}m`,
    short: `USED · ${hrs}h ${mins}m left`,
  };
}

/**
 * Removes an order code ONLY from the customer's own device history.
 * Never deletes from Supabase or the shop owner's sales records!
 */
export function removeMyOrderCode(code) {
  try {
    const prev = loadMyOrderCodes();
    localStorage.setItem(MY_CODES_KEY, JSON.stringify(prev.filter((c) => c !== code)));
  } catch {
    // ignore
  }
}

export function buildOrderWhatsAppMessage(order) {
  const lines = (order.items || [])
    .map((item, idx) => {
      const calc = item.calc;
      const sideText = item.paperSize === 'ID-card'
        ? (item.idSide === 'back' ? 'Back side' : item.idSide === 'front' ? 'Front side' : 'Card')
        : calc.flatPerCopy
        ? '8 copies / 4x6 sheet'
        : item.sides === 'double'
        ? 'Both Sides'
        : 'Single Side';
      const offerTag = calc.bulkOfferApplied ? ' [50+ OFFER]' : '';
      const lamText =
        item.lamination !== 'none'
          ? ` + ${calc.lamLabel} (Rs. ${formatINR(calc.lamCost)})`
          : '';
      const countLabel = calc.flatPerCopy
        ? `${calc.copies} x Rs. ${formatINR(calc.unitRate)}`
        : `${calc.pages}p x ${calc.copies} (${calc.totalSheets} sheet${calc.totalSheets > 1 ? 's' : ''}) x Rs. ${formatINR(calc.unitRate)}`;
      return `${idx + 1}. *${item.fileName}*\n   ${item.sizeLabel || item.paperSize} | ${calc.modeLabel}${offerTag} | ${sideText}\n   ${countLabel}${lamText}\n   Subtotal: *Rs. ${formatINR(calc.lineTotal)}*`;
    })
    .join('\n\n');

  const savingsNote =
    order.totalSavings > 0
      ? `\nBulk Offer Saved: Rs. ${formatINR(order.totalSavings)}`
      : '';
  const phoneLine = order.customerPhone ? `\nPhone: ${order.customerPhone}` : '';
  const noteLine = order.notes ? `\nNotes: ${order.notes}` : '';

  const cancelled = order.status === 'cancelled';
  const early = order.payState === 'paid';

  return `*NAJAM CYBER CAFE & XEROX: ORDER BILL*${cancelled ? '\n*THIS ORDER IS CANCELLED*' : ''}
*PICKUP CODE: ${order.code}*
${cancelled ? `Payment: *NOTHING TO PAY*${early ? '\nThe UPI payment is to be returned.' : ''}` : early ? 'Payment: *PAID BY UPI*' : `Payment Mode: *${order.delivery ? 'PAY ON DELIVERY' : 'PAY AT COUNTER'} (COD)*`}
Date: ${formatDateTime(order.createdAt)}

Customer: ${order.customerName || 'Walk-in Customer'}${phoneLine}${noteLine}

*--- ITEMS ---*
${lines}
${savingsNote}${order.delivery ? `\nHome delivery (${order.delivery.km} km): ${order.delivery.charge ? `Rs. ${formatINR(order.delivery.charge)}` : 'Free'}${order.delivery.handling ? `\nHandling fee: Rs. ${formatINR(order.delivery.handling)}` : ''}` : ''}
${cancelled ? `Order amount: ~Rs. ${formatINR(order.totalAmount)}~\n*TOTAL PAYABLE: Rs. 0 (CANCELLED)*` : early ? `*TOTAL PAID: Rs. ${formatINR(order.totalAmount)}*` : `*TOTAL PAYABLE: Rs. ${formatINR(order.totalAmount)}*`}

${cancelled ? 'This code cannot be used. Place a new order any time.' : order.delivery ? `Keep code *${order.code}* ready when we bring your order.` : `Show code *${order.code}* at Syed Mansion, Jameel Colony counter to collect${early ? '' : ' & pay'}!`}`;
}
