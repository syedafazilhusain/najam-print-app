// Client-side PDF page counting, updated shop pricing rules, pickup codes & local order store

export const PAPER_SIZES = [
  {
    id: 'A4',
    label: 'A4',
    dims: '210 × 297 mm',
    bwRate: 2,
    bwBulkRate50: 1.5, // Automatic offer when 50+ B&W A4 pages/copies
    colorTextRate: 5,
    colorPhotoRate: 10,
    bwOnly: false,
    verified: true,
  },
  {
    id: 'A3',
    label: 'A3',
    dims: 'B&W Only · Large',
    bwRate: 5,
    bwBulkRate50: 5,
    colorTextRate: 5,
    colorPhotoRate: 5,
    bwOnly: true, // Shop rule: A3 is Black & White only at ₹5/page
    verified: true,
  },
  {
    id: 'Legal',
    label: 'Legal',
    dims: '216 × 356 mm',
    bwRate: 3,
    bwBulkRate50: 2.5,
    colorTextRate: 7,
    colorPhotoRate: 12,
    bwOnly: false,
    verified: false,
  },
  {
    id: 'A5',
    label: 'A5',
    dims: '148 × 210 mm',
    bwRate: 2,
    bwBulkRate50: 1.5,
    colorTextRate: 4,
    colorPhotoRate: 8,
    bwOnly: false,
    verified: false,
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
    flatPerCopy: true, // Flat ₹50 for 8 passport photos on 4×6 sheet
    colorForced: 'color-photo',
    verified: true,
  },
];

// Color modes matching exact updated shop rate chart
export const COLOR_MODES = [
  { id: 'bw', label: 'Black & White', short: 'B&W', desc: '₹2/pg (50+ = ₹1.5)' },
  { id: 'color-text', label: 'Color (Text)', short: 'Color Text', desc: '₹5/pg on A4' },
  { id: 'color-photo', label: 'Color (Photo)', short: 'Color Photo', desc: '₹10/pg on A4' },
];

export const LAMINATION_OPTIONS = [
  { id: 'none', label: 'No Lamination', price: 0, per: 'none' },
  { id: 'a4-lam', label: 'Lamination', price: 15, per: 'sheet' }, // Updated ₹15 flat lamination rate
  { id: 'id-lam', label: 'ID Card Lamination', price: 50, per: 'copy' },
  { id: 'spiral', label: 'Spiral Binding', price: 0, per: 'quote' },
];

export const STORAGE_KEY = 'najam_print_orders_v2';
export const SHOP_COUNTER_PIN = '1234'; // Change your shop owner PIN anytime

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

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Formats INR cleanly without unnecessary trailing .00
 */
export function formatINR(amount) {
  const n = Number(amount) || 0;
  return Number.isInteger(n) ? `${n}` : n.toFixed(2).replace(/\.00$/, '');
}

/**
 * Calculates pricing for a single uploaded item.
 * totalBwA4InOrder enables automatic bulk offer (₹1.5/pg when 50+ B&W A4 prints in the order!)
 */
export function calculateItemPricing(item, totalBwA4InOrder = 0) {
  const sizeObj = PAPER_SIZES.find((s) => s.id === item.paperSize) || PAPER_SIZES[0];
  const lamObj = LAMINATION_OPTIONS.find((l) => l.id === item.lamination) || LAMINATION_OPTIONS[0];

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

  let baseRate = sizeObj.bwRate;
  let unitRate = sizeObj.bwRate;
  let bulkOfferApplied = false;

  if (sizeObj.flatPerCopy) {
    baseRate = sizeObj.bwRate;
    unitRate = sizeObj.bwRate; // ₹50 per 8-copy 4×6 passport sheet
  } else if (effectiveMode === 'color-photo') {
    baseRate = sizeObj.colorPhotoRate;
    unitRate = sizeObj.colorPhotoRate;
  } else if (effectiveMode === 'color-text') {
    baseRate = sizeObj.colorTextRate;
    unitRate = sizeObj.colorTextRate;
  } else {
    // B&W pricing with automatic 50+ bulk offer!
    baseRate = sizeObj.bwRate;
    const qualifyingCount = Math.max(totalImpressions, totalBwA4InOrder);
    if (sizeObj.id === 'A4' && qualifyingCount >= 50) {
      unitRate = sizeObj.bwBulkRate50; // Automatic ₹1.5 / page!
      bulkOfferApplied = true;
    } else if (sizeObj.bwBulkRate50 < sizeObj.bwRate && totalImpressions >= 50) {
      unitRate = sizeObj.bwBulkRate50;
      bulkOfferApplied = true;
    }
  }

  const printCost = totalImpressions * unitRate;
  const regularPrintCost = totalImpressions * baseRate;
  const bulkSavings = Math.max(0, regularPrintCost - printCost);

  let lamCost = 0;
  if (lamObj.per === 'sheet') lamCost = totalSheets * lamObj.price;
  else if (lamObj.per === 'copy') lamCost = copies * lamObj.price;

  return {
    effectiveMode,
    modeLabel:
      COLOR_MODES.find((m) => m.id === effectiveMode)?.short || 'B&W',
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
    needsQuote: lamObj.per === 'quote',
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

export function buildOrderWhatsAppMessage(order) {
  const lines = order.items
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
          ? ` + ${calc.lamLabel}${calc.needsQuote ? ' (Quote)' : ` (Rs. ${formatINR(calc.lamCost)})`}`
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
  const quoteNote = order.hasQuoteItem
    ? '\nNote: Spiral binding rate will be confirmed at counter.'
    : '';
  const phoneLine = order.customerPhone ? `\nPhone: ${order.customerPhone}` : '';
  const noteLine = order.notes ? `\nNotes: ${order.notes}` : '';

  return `*NAJAM CYBER CAFE & XEROX*
*PICKUP CODE: ${order.code}*
Payment Mode: *PAY AT COUNTER (COD)*
Date: ${order.dateLabel}

Customer: ${order.customerName || 'Walk-in Customer'}${phoneLine}${noteLine}

*--- PRINT ORDER BILL ---*
${lines}
${savingsNote}
*TOTAL PAYABLE: Rs. ${formatINR(order.totalAmount)}*${quoteNote}

[IMPORTANT] Please attach your PDF/Image file(s) right below this message.
Show code *${order.code}* at Syed Mansion counter to collect & pay!`;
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
