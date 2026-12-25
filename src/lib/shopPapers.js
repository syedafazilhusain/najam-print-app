import { PH, PW, Paper, fontsFor, inkOn } from './paper';

/* Papers the shop makes at the counter: notices, visiting cards, name labels, rent receipts, ID cards on A4. */
const MM = PW / 210;
const mix = (hex, k) => `#${[1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16); return Math.round(c + (255 - c) * k).toString(16).padStart(2, '0'); }).join('')}`;
const G = '#5A5770';
const cut = (g, x, y, w, h) => { g.save(); g.strokeStyle = '#B9B6C8'; g.lineWidth = 0.7; g.setLineDash([4, 4]); g.strokeRect(x, y, w, h); g.restore(); };
// Text made as big as the space allows.
function fill(p, text, x, y, w, h, o = {}) {
  let size = o.most || 120;
  while (size > 8 && (p.tall(text, w, { ...o, size }) > h || String(text).split(/\s+/).some((t) => { p.g.font = p.font({ ...o, size }); return p.g.measureText(t).width > w; }))) size *= 0.94;
  const tall = p.tall(text, w, { ...o, size }); p.y = y + (o.at === 'top' ? 0 : (h - tall) / 2); p.text(text, { x, w, align: 'center', ...o, size }); return size;
}

/* ---------- notice ---------- */
export const NOTICES = [
  ['closed', ['Shop is closed today', 'आज दुकान बंद है', 'آج دکان بند ہے', 'आज दुकान बंद आहे']], ['rent', ['Room for rent', 'कमरा किराए पर देना है', 'کمرہ کرائے پر دینا ہے', 'खोली भाड्याने देणे आहे']],
  ['sale', ['For sale', 'बेचना है', 'فروخت کرنا ہے', 'विकणे आहे']], ['parking', ['No parking here', 'यहाँ गाड़ी खड़ी न करें', 'یہاں گاڑی کھڑی نہ کریں', 'येथे गाडी उभी करू नये']],
  ['staff', ['Staff wanted', 'काम के लिए लड़का या लड़की चाहिए', 'کام کے لیے ملازم چاہیے', 'कामासाठी मुलगा किंवा मुलगी पाहिजे']], ['tuition', ['Tuition classes', 'ट्यूशन क्लास', 'ٹیوشن کلاس', 'शिकवणी वर्ग']],
  ['camera', ['CCTV is on', 'आप कैमरे की नज़र में हैं', 'آپ کیمرے کی نظر میں ہیں', 'तुम्ही कॅमेऱ्याच्या नजरेत आहात']], ['shoes', ['Please leave your shoes outside', 'कृपया जूते बाहर उतारें', 'براہ کرم جوتے باہر اتاریں', 'कृपया चप्पल बाहेर काढा']],
];
export async function notice(v, k) {
  await fontsFor(v.big + v.small + v.phone, true); const p = new Paper(k); const c = v.colour; const g = p.g; const ink = inkOn(c); const S = v.design;
  p.top = 0; p.foot = 0; const top = S === 'full' ? c : '#FFFFFF'; g.fillStyle = top; g.fillRect(0, 0, PW, PH);
  if (S === 'frame') { g.strokeStyle = c; g.lineWidth = 22; g.strokeRect(40, 40, PW - 80, PH - 80); g.lineWidth = 3; g.strokeRect(66, 66, PW - 132, PH - 132); }
  if (S === 'band') { p.box(0, 0, PW, 610, c); p.box(0, 610, PW, 14, '#FFC21A'); }
  if (S === 'full') { g.strokeStyle = ink; g.globalAlpha = 0.5; g.lineWidth = 4; g.strokeRect(44, 44, PW - 88, PH - 88); g.globalAlpha = 1; }
  const big = S === 'frame' ? c : ink; const rest = S === 'full' ? ink : '#15132B'; const phone = (v.phone || '').trim(); const small = (v.small || '').trim();
  fill(p, v.big.trim() || ' ', 100, S === 'band' ? 60 : 110, PW - 200, S === 'band' ? 490 : small || phone ? 480 : 900, { weight: 700, colour: big, most: 170 });
  if (small) fill(p, small, 110, 650, PW - 220, phone ? 220 : 340, { weight: 500, colour: rest, most: 48 });
  if (phone) { const w = 560; p.box((PW - w) / 2, 905, w, 104, S === 'full' ? ink : c, 52); fill(p, phone, (PW - w) / 2 + 30, 905, w - 60, 104, { weight: 700, colour: S === 'full' ? c : ink, most: 58 }); }
  return p;
}

/* ---------- visiting cards, ten on a page, 85 x 54 mm ---------- */
export async function cards(v, k) {
  await fontsFor(JSON.stringify(v), true); const p = new Paper(k); p.top = 0; p.foot = 0; const c = v.colour; const w = 85 * MM; const h = 54 * MM; const x0 = (PW - 2 * w) / 2; const y0 = (PH - 5 * h) / 2;
  const line = [v.phone, v.mail].map((t) => (t || '').trim()).filter(Boolean).join('   '); const shop = (v.shop || '').trim(); const name = (v.name || '').trim(); const work = (v.work || '').trim(); const address = (v.address || '').trim();
  for (let i = 0; i < 10; i += 1) {
    const x = x0 + (i % 2) * w; const y = y0 + Math.floor(i / 2) * h; const g = p.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    const put = (t, dx, dy, o) => { if (!t) return 0; p.y = y + dy; p.text(t, { x: x + dx, w: w - dx - (o.right ?? 16), ...o }); return p.y - y; };
    const one = (t, dx, dy, size, o) => { let s = size; const room = w - dx - (o.right ?? 16); while (s > 8) { p.g.font = p.font({ ...o, size: s }); if (p.g.measureText(t).width <= room) break; s -= 0.5; } return put(t, dx, dy, { ...o, size: s }); };
    if (v.design === 'left') { p.box(x, y, 14, h, c); one(shop || name, 30, 18, 21, { weight: 700, colour: c }); if (shop) one(name, 30, 56, 14, { weight: 600 }); one(work, 30, 78, 11, { colour: G }); p.box(x + 30, y + 122, 40, 2, '#FFC21A'); one(line, 30, 132, 12, { weight: 600 }); put(address, 30, 153, { size: 10, colour: G }); }
    else if (v.design === 'dark') { const ink = inkOn(c); p.box(x, y, w, h, c); g.globalAlpha = 0.14; g.fillStyle = ink; g.beginPath(); g.arc(x + w - 10, y + 10, 96, 0, 7); g.fill(); g.globalAlpha = 1; one(shop || name, 20, 22, 22, { weight: 700, colour: ink }); if (shop) one(name, 20, 60, 14, { weight: 600, colour: ink }); one(work, 20, 82, 11, { colour: ink }); one(line, 20, 132, 12.5, { weight: 600, colour: ink }); put(address, 20, 154, { size: 10, colour: ink }); }
    else if (v.design === 'serif') { g.strokeStyle = c; g.lineWidth = 1; g.strokeRect(x + 9, y + 9, w - 18, h - 18); const o = { align: 'center', face: 'serif', right: 20 }; one(shop || name, 20, 28, 22, { ...o, weight: 700, colour: c }); if (shop) one(name, 20, 66, 14, { ...o, weight: 600 }); one(work, 20, 88, 11.5, { ...o, colour: G }); p.box(x + w / 2 - 22, y + 114, 44, 1, c); one(line, 20, 126, 12, { ...o, weight: 600 }); put(address, 20, 148, { ...o, size: 10.5, colour: G }); }
    else { p.box(x, y, w, 82, c); const ink = inkOn(c); one(shop || name, 18, 14, 22, { weight: 700, colour: ink }); one(work, 18, 50, 11.5, { colour: ink }); if (shop) one(name, 18, 92, 15, { weight: 700, colour: c }); one(line, 18, 122, 12.5, { weight: 600 }); put(address, 18, 146, { size: 10.5, colour: G }); }
    g.restore(); cut(p.g, x, y, w, h);
  }
  return p;
}

/* ---------- name labels for school books: 3 x 8 on a page ---------- */
export async function labels(v, k) {
  await fontsFor(JSON.stringify(v)); const p = new Paper(k); p.top = 0; p.foot = 0; const c = v.colour; const w = 64 * MM; const h = 34 * MM; const x0 = (PW - 3 * w) / 2; const y0 = (PH - 8 * h) / 2; const subjects = String(v.subject || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  for (let i = 0; i < 24; i += 1) {
    const x = x0 + (i % 3) * w; const y = y0 + Math.floor(i / 3) * h; const g = p.g; g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 5, y + 5, w - 10, h - 10, 9); g.stroke(); p.box(x + 5, y + 5, w - 10, 27, c, 9); p.box(x + 5, y + 20, w - 10, 12, c);
    fill(p, v.school || ' ', x + 10, y + 5, w - 20, 27, { weight: 600, colour: inkOn(c), most: 11.5 });
    const row = (a, b, dy, dx = 0, ww = w - 24) => { p.y = y + dy; p.text(a, { x: x + 12 + dx, w: 60, size: 8.5, colour: G }); p.g.font = p.font({ size: 8.5 }); const s = p.g.measureText(a).width + 5; p.y = y + dy - 2; let size = 11.5; while (size > 7) { p.g.font = p.font({ size, weight: 600 }); if (p.g.measureText(b).width <= ww - s) break; size -= 0.4; } if (b) p.text(b, { x: x + 12 + dx + s, w: ww - s + 2, size, weight: 600 }); p.box(x + 12 + dx + s, y + dy + 15, ww - s, 0.7, mix(c, 0.5)); };
    row(v.words[0], v.name || '', 38); row(v.words[1], v.cls || '', 60, 0, (w - 24) * 0.56); row(v.words[2], v.roll || '', 60, (w - 24) * 0.6, (w - 24) * 0.4); row(v.words[3], subjects.length ? subjects[i % subjects.length] : '', 82);
  }
  return p;
}

/* ---------- rent receipt, two on a page ---------- */
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);
export function rupeesInWords(n) {
  if (!(n > 0) || n > 999999999) return '';
  const out = []; let r = Math.floor(n);
  [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']].forEach(([d, w]) => { const q = Math.floor(r / d); if (q) out.push(`${two(q)} ${w}`); r %= d; });
  if (r) out.push(two(r)); return `Rupees ${out.join(' ')} only`;
}
export async function rent(v, k) {
  await fontsFor(JSON.stringify(v)); const p = new Paper(k); p.top = 0; p.foot = 0; const c = v.colour; const n = Number(v.amount) || 0; const blank = (t, l = 24) => (t || '').trim() || '_'.repeat(l);
  [0, 1].forEach((i) => {
    const y = i * (PH / 2); const g = p.g; g.strokeStyle = c; g.lineWidth = 2; g.strokeRect(44, y + 36, PW - 88, PH / 2 - 72); p.box(44, y + 36, PW - 88, 52, c); p.y = y + 46; p.text('RENT RECEIPT', { size: 20, weight: 700, colour: inkOn(c), align: 'center' });
    p.left = 72; p.wide = PW - 144; p.y = y + 104; p.text(`No. ${blank(v.no, 8)}`, { size: 13.5 }); p.y = y + 104; p.text(`Date: ${blank(v.date, 14)}`, { size: 13.5, align: 'end' }); p.y = y + 140;
    p.text(`Received with thanks from ${blank(v.tenant)} the sum of Rs. ${n ? n.toLocaleString('en-IN') : '__________'}${n ? ` (${rupeesInWords(n)})` : ''} as rent for ${blank(v.month, 18)} for the property at ${blank(v.address, 40)}.`, { size: 15.5, after: 14 });
    if ((v.how || '').trim()) p.text(`Paid by: ${v.how.trim()}`, { size: 13.5, colour: G });
    p.box(72, y + PH / 2 - 128, 170, 48, mix(c, 0.88), 8); p.y = y + PH / 2 - 119; p.text(`Rs. ${n ? n.toLocaleString('en-IN') : ''}`, { x: 84, w: 150, size: 18, weight: 700, colour: c });
    g.strokeStyle = '#8D8AA3'; g.lineWidth = 1; g.strokeRect(PW / 2 - 34, y + PH / 2 - 136, 66, 60); p.y = y + PH / 2 - 118; p.text('Revenue stamp', { x: PW / 2 - 32, w: 62, size: 8.5, colour: G, align: 'center' });
    p.y = y + PH / 2 - 100; p.box(PW - 270, p.y - 6, 198, 1, '#15132B'); p.text(blank(v.owner, 0) || 'Owner', { x: PW - 270, w: 198, size: 13.5, weight: 600, align: 'center' }); p.text('Signature of the owner', { x: PW - 270, w: 198, size: 11, colour: G, align: 'center' });
  });
  cut(p.g, -5, PH / 2, PW + 10, 0.1); return p;
}

/* ---------- ID cards in their real size, 85.6 x 54 mm ---------- */
export const CARD = 85.6 / 54;
export function idSheet(sides, copies, k = 3.125) {
  const p = new Paper(k); const w = 85.6 * MM; const h = 54 * MM; const gap = 8 * MM; const both = sides.length > 1; const x0 = both ? (PW - 2 * w - gap) / 2 : (PW - 2 * w - gap) / 2;
  const list = both ? Array.from({ length: copies }, () => sides).flat() : Array.from({ length: copies }, () => sides[0]);
  list.forEach((img, i) => { const x = x0 + (i % 2) * (w + gap); const y = 14 * MM + Math.floor(i / 2) * (h + 5 * MM); p.photo(img, x, y, w, h, 3 * MM); const g = p.g; g.strokeStyle = '#C9C6D6'; g.lineWidth = 0.6; g.beginPath(); g.roundRect(x, y, w, h, 3 * MM); g.stroke(); });
  return p;
}
