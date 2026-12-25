import { PH, PW, Paper, fontsFor, inkOn } from './paper';
import { CARDS } from './cardDesigns';
import { LABELS, LABEL_SIZES } from './labelDesigns';

export { CARDS, LABELS };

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
const logoOf = (src) => (src ? new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }) : null);
async function qrOf(text) { if (!text) return null; const { default: QR } = await import('qrcode'); const c = document.createElement('canvas'); await QR.toCanvas(c, text, { width: 420, margin: 1, errorCorrectionLevel: 'M' }); return c; }
const qrText = (v) => { const n = (v.phone || '').replace(/\D/g, '').slice(-10); return v.qr === 'wa' && n.length === 10 ? `https://wa.me/91${n}` : v.qr === 'own' ? (v.link || '').trim() : ''; };
function card(p, x, y, v, pics) {
  const [, , draw] = CARDS[v.design] || CARDS.top; const g = p.g; const w = 85 * MM; const h = 54 * MM; const d = {}; ['shop', 'name', 'work', 'phone', 'mail', 'address'].forEach((t) => { d[t] = (v[t] || '').trim(); });
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
  const put = (t, a, b, wide, o) => { p.y = b; p.text(t, { x: a, w: wide + 1, ...o }); return p.y - b; };
  const kit = {
    g, box: (a, b, c, e, f, r) => p.box(a, b, c, e, f, r),
    one: (t, a, b, wide, size, o = {}) => { if (!t) return 0; let s = size; while (s > 6) { g.font = p.font({ ...o, size: s }); if (g.measureText(t).width <= wide) break; s -= 0.5; } return put(t, a, b, wide, { ...o, size: s }); },
    para: (t, a, b, wide, size, o = {}) => { if (!t) return b; let s = size; while (s > 6.5 && p.split(t, wide, { ...o, size: s }).length > (o.most || 2)) s -= 0.4; return b + put(t, a, b, wide, { ...o, size: s }); },
    logo: (a, b, s, big) => { const i = pics.logo; if (!i) return 0; if (big) p.photo(i, a, b, s, s, 14); else { const z = Math.min(s / i.width, s / i.height); g.drawImage(i, a + (s - i.width * z) / 2, b + (s - i.height * z) / 2, i.width * z, i.height * z); } return s + 12; },
    qr: (a, b, s, room) => { if (!pics.qr) return 0; p.box(a - 3, b - 3, s + 6, s + 6, '#FFFFFF', 4); g.imageSmoothingEnabled = false; g.drawImage(pics.qr, a, b, s, s); g.imageSmoothingEnabled = true; return room || 1; },
  };
  draw(kit, d, v.colour); g.restore(); p.pages[p.n].words = [];
}
const cardPics = async (v) => ({ logo: await logoOf(v.logo), qr: await qrOf(qrText(v)).catch(() => null) });
export async function cards(v, k) {
  await fontsFor(JSON.stringify({ ...v, logo: '' }), true); const p = new Paper(k); p.top = 0; p.foot = 0; p.next = () => {}; const w = 85 * MM; const h = 54 * MM; const x0 = (PW - 2 * w) / 2; const y0 = (PH - 5 * h) / 2; const pics = await cardPics(v);
  for (let i = 0; i < 10; i += 1) { const x = x0 + (i % 2) * w; const y = y0 + Math.floor(i / 2) * h; card(p, x, y, v, pics); cut(p.g, x, y, w, h); }
  return p;
}
const SAMPLE_CARD = { shop: 'Patil Electricals', name: 'Rahul Patil', work: 'All electric work', phone: '98000 00001', mail: 'rahul@example.com', address: 'Rajapeth, Amravati' };
/** Every design as a small picture. put(id, canvas) */
export async function showCards(v, put, live) {
  const own = (v.shop || v.name || '').trim() ? v : { ...v, ...SAMPLE_CARD }; await fontsFor(JSON.stringify({ ...own, logo: '' }), true); const pics = await cardPics(own); const w = 85 * MM; const h = 54 * MM; const p = new Paper(1.5); p.top = 0; p.foot = 0; p.next = () => {};
  for (const [id, [, colour]] of Object.entries(CARDS)) { if (!live()) return; card(p, 0, 0, { ...own, design: id, colour }, pics); const c = document.createElement('canvas'); c.width = Math.floor(w * 1.5); c.height = Math.floor(h * 1.5); c.getContext('2d').drawImage(p.pages[0].canvas, 0, 0); put(id, c); await new Promise((ok) => { setTimeout(ok, 0); }); }
}

/* ---------- name labels for books ---------- */
const WORDS = { en: ['Name', 'Class', 'Roll', 'Subject'], hi: ['नाम', 'कक्षा', 'रोल', 'विषय'], mr: ['नाव', 'इयत्ता', 'रोल', 'विषय'], ur: ['نام', 'جماعت', 'رول', 'مضمون'] };
function label(p, x, y, w, h, v, one, photo) { // one: { name, cls, roll, subject }
  const D = LABELS[v.design] || LABELS.classic; const g = p.g; const z = w / 242; const H = h / z; const c = v.colour; const words = WORDS[v.lang] || WORDS.en; const rtl = v.lang === 'ur'; const ink = D.ink || '#1B1930'; const soft = D.ink ? 'rgba(255,255,255,.8)' : G;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(z, z); D.draw(g, H, c);
  let [l, t, r] = D.at; const end = H - 9 - (D.foot || 0); const school = (v.school || '').trim();
  if (school) fill(p, school, l, D.head === 'bar' ? 5 : 9, (D.head === 'bar' ? 228 : Math.max(r, 200)) - l, D.head === 'bar' ? 27 : 20, { weight: 700, colour: D.head === 'bar' && !D.ink ? inkOn(c) : D.ink || c, most: 12 }); else if (D.head !== 'bar') t -= 10;
  if (photo) { const s = Math.min(end - t, 52); p.photo(photo, r - s * 0.8, t + 2, s * 0.8, s, 4); g.strokeStyle = c; g.lineWidth = 1; g.strokeRect(r - s * 0.8, t + 2, s * 0.8, s); }
  const step = Math.min(30, (end - t) / 3); const cutAt = (n) => (photo && n * step < 54 ? 50 : 0); const size = Math.min(14, step * (rtl ? 0.42 : 0.52));
  const row = (a, b, n, x0, x1) => {
    const top = t + n * step; const small = size * 0.76; g.font = p.font({ size: small }); const aw = g.measureText(a).width + 5; const wide = x1 - x0; const high = p.high(a, { size: small }); p.y = top + step - high - 1; p.text(a, { x: x0, w: wide, size: small, colour: soft });
    let q = size; while (q > 6) { g.font = p.font({ size: q, weight: 600 }); if (g.measureText(b).width <= wide - aw) break; q -= 0.4; } if (b) { p.y = top + step - p.high(b, { size: q }) - 0.5; const urdu = /[\u0600-\u06ff]/.test(b); p.text(b, { x: rtl ? x0 : x0 + aw, w: wide - aw + 1, size: q, weight: 600, colour: ink, align: rtl && !urdu ? 'end' : 'start' }); }
    g.fillStyle = D.ink ? 'rgba(255,255,255,.45)' : mix(c, 0.5); g.fillRect(rtl ? x0 : x0 + aw, top + step - 1.4, wide - aw, 0.8);
  };
  const e0 = r - cutAt(0); const e1 = r - cutAt(1); const m = l + (e1 - l) * 0.58; row(words[0], one.name || '', 0, l, e0); if (rtl) { row(words[1], one.cls || '', 1, m, e1); row(words[2], one.roll || '', 1, l, m - 6); } else { row(words[1], one.cls || '', 1, l, m - 6); row(words[2], one.roll || '', 1, m, e1); } row(words[3], one.subject || '', 2, l, r - cutAt(2)); g.restore();
}
const listOf = (t) => String(t || '').split(/[,\n\u060c]/).map((s) => s.trim()).filter(Boolean);
/** One child with all the subjects, or a whole class: one child on each line (name, class, roll). */
export function labelList(v, per) {
  const subjects = listOf(v.subject); const kids = v.many ? String(v.kids || '').split('\n').map((l) => l.split(/[,\t\u060c]/).map((s) => s.trim())).filter((l) => l[0]).map(([name, cls, roll]) => ({ name, cls: cls || v.cls, roll })) : null;
  if (kids?.length) return kids.flatMap((k) => (subjects.length ? subjects : ['']).map((subject) => ({ ...k, subject })));
  return Array.from({ length: Math.max(per, subjects.length) }, (_, i) => ({ name: v.name, cls: v.cls, roll: v.roll, subject: subjects.length ? subjects[i % subjects.length] : '' }));
}
export async function labels(v, k) {
  await fontsFor(JSON.stringify({ ...v, photo: '' }) + WORDS[v.lang || 'en'].join('')); const [cols, rows, mw, mh] = LABEL_SIZES[v.size] || LABEL_SIZES[24]; const per = cols * rows; const all = labelList(v, per).slice(0, per * 20); const p = new Paper(k); p.top = 0; p.foot = 0; const w = mw * MM; const h = mh * MM; const x0 = (PW - cols * w) / 2; const y0 = (PH - rows * h) / 2; const photo = v.many ? null : await logoOf(v.photo); const next = p.next.bind(p);
  p.next = () => {}; all.forEach((one, i) => { const at = i % per; if (i && !at) next(); label(p, x0 + (at % cols) * w, y0 + Math.floor(at / cols) * h, w, h, v, one, photo); }); p.pages.forEach((q) => { q.words = []; }); return p;
}
export async function showLabels(v, put, live) {
  const own = { school: 'City Public School', name: 'Ayesha Khan', cls: '5 B', roll: '21', ...Object.fromEntries(Object.entries(v).filter(([, x]) => x)) }; await fontsFor(JSON.stringify({ ...own, photo: '' }) + WORDS[v.lang || 'en'].join('')); const [, , mw, mh] = LABEL_SIZES[v.size] || LABEL_SIZES[24]; const w = 242; const h = (242 * mh) / mw; const photo = await logoOf(v.photo); const p = new Paper(1.6); p.top = 0; p.foot = 0; p.next = () => {}; const subject = listOf(v.subject)[0] || 'Maths';
  for (const [id, D] of Object.entries(LABELS)) { if (!live()) return; p.g.fillStyle = '#FFFFFF'; p.g.fillRect(0, 0, w, h); label(p, 0, 0, w, h, { ...own, design: id, colour: D.colour }, { ...own, subject }, photo); const c = document.createElement('canvas'); c.width = Math.floor(w * 1.6); c.height = Math.floor(h * 1.6); c.getContext('2d').drawImage(p.pages[0].canvas, 0, 0); put(id, c); await new Promise((ok) => { setTimeout(ok, 0); }); }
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

/* ---------- bill with the shop's name ---------- */
export const billRows = (t) => String(t || '').split('\n').map((l) => l.split(',').map((x) => x.trim())).filter((l) => l[0]).map((l) => { const nums = l.slice(1).filter((x) => /^[\d.]+$/.test(x)).map(Number); const [q, r] = nums.length > 1 ? nums : [1, nums[0] || 0]; return { name: l.slice(0, 1).concat(l.slice(1).filter((x) => x && !/^[\d.]+$/.test(x))).join(', '), q, r, t: Math.round(q * r * 100) / 100 }; });
export async function invoice(v, k) {
  await fontsFor(JSON.stringify({ ...v, logo: '' })); const p = new Paper(k); const c = v.colour; const ink = inkOn(c); const logo = await logoOf(v.logo); const rows = billRows(v.items); const money = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  p.box(0, 0, PW, 132, c); if (logo) { p.box(40, 22, 88, 88, '#FFFFFF', 12); const z = Math.min(76 / logo.width, 76 / logo.height); p.g.drawImage(logo, 84 - (logo.width * z) / 2, 66 - (logo.height * z) / 2, logo.width * z, logo.height * z); } const x = logo ? 148 : 48; p.y = 24; p.text(v.shop || ' ', { x, w: 460, size: 26, weight: 700, colour: ink }); p.text([v.address, v.phone].filter((t) => (t || '').trim()).join('\n'), { x, w: 460, size: 12, colour: ink }); p.y = 40; p.text(v.gst?.trim() ? 'TAX INVOICE' : 'BILL', { x: PW - 250, w: 202, size: 24, weight: 700, colour: ink, align: 'end' }); if (v.gst?.trim()) p.text(`GSTIN: ${v.gst.trim()}`, { x: PW - 290, w: 242, size: 11.5, colour: ink, align: 'end' });
  p.left = 48; p.wide = PW - 96; p.y = 156; p.text(`Bill no: ${v.no || '______'}`, { size: 13.5, w: 300 }); p.y = 156; p.text(`Date: ${v.date || '____________'}`, { size: 13.5, align: 'end' }); p.y = 184; p.text(`Name: ${v.to || '______________________________'}`, { size: 14.5, weight: 600, after: 12 });
  const cols = [[48, 40, 'No.'], [88, 330, 'Item'], [418, 80, 'Qty'], [498, 110, 'Rate'], [608, 138, 'Amount']]; const head = () => { p.box(48, p.y, PW - 96, 30, mix(c, 0.86)); const y = p.y; cols.forEach(([a, w, t], i) => { p.y = y + 5; p.text(t, { x: a + 8, w: w - 16, size: 12.5, weight: 600, colour: c, align: i > 1 ? 'end' : 'start' }); }); p.y = y + 30; }; head();
  const need = Math.max(rows.length, 12); for (let i = 0; i < need; i += 1) { const r = rows[i]; const h = Math.max(27, r ? p.tall(r.name, 314, { size: 13 }) + 8 : 27); if (p.y + h > PH - 210) { if (i >= rows.length) break; p.next(); head(); } const y = p.y; if (r) [String(i + 1), r.name, money(r.q), money(r.r), money(r.t)].forEach((t, j) => { p.y = y + 4; p.text(t, { x: cols[j][0] + 8, w: cols[j][1] - 16, size: 13, align: j > 1 ? 'end' : 'start' }); }); p.box(48, y + h - 0.8, PW - 96, 0.8, '#D8D5E8'); p.y = y + h; }
  const sum = rows.reduce((s, r) => s + r.t, 0); const off = Math.min(sum, Number(v.off) || 0); const rate = v.gst?.trim() ? Number(v.tax) || 0 : 0; const tax = Math.round((sum - off) * rate) / 100; const lines = [['Total', sum], ...(off ? [['Discount', -off]] : []), ...(tax ? [[`CGST ${rate / 2}%`, tax / 2], [`SGST ${rate / 2}%`, tax / 2]] : [])]; const all = Math.round(sum - off + tax); p.y += 10; const y0 = p.y;
  if (lines.length > 1) lines.forEach(([a, b]) => { const y = p.y; p.text(a, { x: 440, w: 160, size: 13, colour: G }); p.y = y; p.text(money(b), { x: 600, w: 138, size: 13, align: 'end' }); }); const y = p.y + 4; p.box(430, y, PW - 48 - 430, 40, c, 8); p.y = y + 8; p.text('To pay', { x: 444, w: 120, size: 16, weight: 600, colour: ink }); p.y = y + 6; p.text(`₹${money(all)}`, { x: 540, w: 194, size: 19, weight: 700, colour: ink, align: 'end' }); p.y = y0; p.text(all ? rupeesInWords(all) : '', { w: 350, size: 12.5, colour: G });
  p.y = PH - 92; p.text((v.note || '').trim() || 'Thank you. Please come again.', { w: 380, size: 12.5, colour: G }); p.y = PH - 92; p.text('Signature', { x: PW - 250, w: 202, size: 12.5, colour: G, align: 'center' }); p.box(PW - 250, PH - 98, 202, 1, '#8D8AA3'); return p;
}

/* ---------- ID cards in their real size, 85.6 x 54 mm ---------- */
export const CARD = 85.6 / 54;
export function idSheet(sides, copies, k = 3.125) {
  const p = new Paper(k); const w = 85.6 * MM; const h = 54 * MM; const gap = 8 * MM; const both = sides.length > 1; const x0 = both ? (PW - 2 * w - gap) / 2 : (PW - 2 * w - gap) / 2;
  const list = both ? Array.from({ length: copies }, () => sides).flat() : Array.from({ length: copies }, () => sides[0]);
  list.forEach((img, i) => { const x = x0 + (i % 2) * (w + gap); const y = 14 * MM + Math.floor(i / 2) * (h + 5 * MM); p.photo(img, x, y, w, h, 3 * MM); const g = p.g; g.strokeStyle = '#C9C6D6'; g.lineWidth = 0.6; g.beginPath(); g.roundRect(x, y, w, h, 3 * MM); g.stroke(); });
  return p;
}
