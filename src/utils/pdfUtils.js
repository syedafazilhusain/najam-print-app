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
];

export const COLOR_MODES = [
  { id: 'bw', label: 'Black & White', short: 'B&W', hint: '₹2/pg · 50+ = ₹1.5' },
  { id: 'color-text', label: 'Color Text', short: 'Color Text', hint: '₹5/pg on A4' },
  { id: 'color-photo', label: 'Color Photo', short: 'Color Photo', hint: '₹10/pg on A4' },
];

export const LAMINATION_OPTIONS = [
  { id: 'none', label: 'No Lamination', price: 0, per: 'none' },
  { id: 'a4-lam', label: 'Lamination', price: 15, per: 'sheet' },
  { id: 'id-lam', label: 'ID Card Lam.', price: 50, per: 'copy' },
];

export const STORAGE_KEY = 'najam_print_orders_v3';
export const MY_CODES_KEY = 'najam_my_order_codes_v1';
export const SHOP_COUNTER_PIN = '1234'; // Change your owner PIN here anytime

export function generatePickupCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letter = letters[Math.floor(Math.random() * letters.length)];
  return `NJM-${num}${letter}`;
}

export async function detectPdfPages(file) {
  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const decoder = new TextDecoder('latin1');
    const text = decoder.decode(bytes);

    const pageMatches = text.match(/\/Type\s*\/Page(?![s\w])/g);
    if (pageMatches && pageMatches.length > 0 && pageMatches.length <= 2000) {
      return { count: pageMatches.length, detected: true };
    }

    const countMatches = [...text.matchAll(/\/Count\s+(\d{1,4})/g)];
    if (countMatches.length > 0) {
      const maxCount = Math.max(...countMatches.map((m) => parseInt(m[1], 10) || 1));
      if (maxCount >= 1 && maxCount <= 2000) {
        return { count: maxCount, detected: true };
      }
    }

    return { count: 1, detected: false };
  } catch {
    return { count: 1, detected: false };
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

export function formatINR(amount) {
  const n = Number(amount) || 0;
  return Number.isInteger(n) ? `${n}` : n.toFixed(2).replace(/\.00$/, '');
}

export const DEFAULT_SHOP_SETTINGS = {
  id: 'main',
  forceStatus: 'auto', // 'auto' | 'open' | 'closed'
  announcement: '',
  promoBadge: '50+ A4 B&W = ₹1.5 / PAGE',
  bulkThreshold: 50,
  bulkRate: 1.5,
  ownerPin: '1234',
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
    baseRate = Number(sizeObj.bwRate) || 0;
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
    modeLabel: COLOR_MODES.find((m) => m.id === effectiveMode)?.short || 'B&W',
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
  const deliveredAt = new Date(order.updatedAt || order.createdAt || Date.now()).getTime();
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
      const sideText = calc.flatPerCopy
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
        ? `${calc.copies} sheet(s) x Rs. ${formatINR(calc.unitRate)}`
        : `${calc.pages}p x ${calc.copies} (${calc.totalSheets} sheet${calc.totalSheets > 1 ? 's' : ''}) x Rs. ${formatINR(calc.unitRate)}`;
      return `${idx + 1}. *${item.fileName}*\n   ${item.paperSize} | ${calc.modeLabel}${offerTag} | ${sideText}\n   ${countLabel}${lamText}\n   Subtotal: *Rs. ${formatINR(calc.lineTotal)}*`;
    })
    .join('\n\n');

  const savingsNote =
    order.totalSavings > 0
      ? `\nBulk Offer Saved: Rs. ${formatINR(order.totalSavings)}`
      : '';
  const phoneLine = order.customerPhone ? `\nPhone: ${order.customerPhone}` : '';
  const noteLine = order.notes ? `\nNotes: ${order.notes}` : '';

  return `*NAJAM PRINT — ORDER BILL*
*PICKUP CODE: ${order.code}*
Payment Mode: *PAY AT COUNTER (COD)*
Date: ${order.dateLabel}

Customer: ${order.customerName || 'Walk-in Customer'}${phoneLine}${noteLine}

*--- ITEMS ---*
${lines}
${savingsNote}
*TOTAL PAYABLE: Rs. ${formatINR(order.totalAmount)}*

Show code *${order.code}* at Syed Mansion, Jameel Colony counter to collect & pay!`;
}

export function parseWhatsAppOrderText(text) {
  if (!text || !text.trim()) return null;
  const codeMatch = text.match(/PICKUP\s*CODE\s*[:\-]?\s*([A-Z0-9\-]{4,14})/i);
  const totalMatch = text.match(/TOTAL\s*(?:PAYABLE)?\s*[:\-]?\s*(?:₹|Rs\.?)?\s*(\d+(?:\.\d{1,2})?)/i);
  const nameMatch = text.match(/Customer\s*[:\-]?\s*([^\n\r*]+)/i);
  const phoneMatch = text.match(/Phone\s*[:\-]?\s*([^\n\r*]+)/i);

  if (!codeMatch && !totalMatch) return null;

  return {
    code: codeMatch ? codeMatch[1].toUpperCase().trim() : 'UNKNOWN',
    totalAmount: totalMatch ? parseFloat(totalMatch[1]) : 0,
    customerName: nameMatch ? nameMatch[1].trim() : 'Customer',
    customerPhone: phoneMatch ? phoneMatch[1].trim() : '',
    rawText: text.trim(),
  };
}
