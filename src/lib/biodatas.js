import { PH, PW, fitted, fontsFor, inkOn } from './paper';

/* Marriage biodata (nikah). Twenty designs, ten modern and ten rich; each one with a photo or without. */
export const BIO = {
  en: ['Marriage Biodata', ['Personal details', ['Name', 'Date of birth', 'Birth place', 'Height', 'Complexion', 'Maslak and biradari', 'Quran and deeni education', 'Education', 'Job or business', 'Income']], ['Family details', ['Father', "Father's work", 'Mother', "Mother's work", 'Brothers', 'Sisters', 'Native place']], ['Contact', ['Mobile', 'Address']]],
  hi: ['निकाह बायोडाटा', ['ज़ाती जानकारी', ['नाम', 'पैदाइश की तारीख', 'पैदाइश की जगह', 'क़द', 'रंग', 'मसलक और बिरादरी', 'क़ुरआन और दीनी तालीम', 'तालीम', 'नौकरी या कारोबार', 'आमदनी']], ['ख़ानदान की जानकारी', ['वालिद', 'वालिद का काम', 'वालिदा', 'वालिदा का काम', 'भाई', 'बहनें', 'असल वतन']], ['राब्ता', ['मोबाइल', 'पता']]],
  mr: ['निकाह बायोडाटा', ['वैयक्तिक माहिती', ['नाव', 'जन्म तारीख', 'जन्म ठिकाण', 'उंची', 'रंग', 'मसलक आणि बिरादरी', 'कुरआन आणि दीनी शिक्षण', 'शिक्षण', 'नोकरी किंवा व्यवसाय', 'उत्पन्न']], ['कौटुंबिक माहिती', ['वडील', 'वडिलांचे काम', 'आई', 'आईचे काम', 'भाऊ', 'बहिणी', 'मूळ गाव']], ['संपर्क', ['मोबाईल', 'पत्ता']]],
  ur: ['تعارف نامہ برائے نکاح', ['ذاتی معلومات', ['نام', 'تاریخ پیدائش', 'جائے پیدائش', 'قد', 'رنگ', 'مسلک اور برادری', 'قرآن اور دینی تعلیم', 'تعلیم', 'نوکری یا کاروبار', 'آمدنی']], ['خاندان کی معلومات', ['والد', 'والد کا کام', 'والدہ', 'والدہ کا کام', 'بھائی', 'بہنیں', 'آبائی وطن']], ['رابطہ', ['موبائل', 'پتہ']]],
};
export const HEADS = ['بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ', 'Bismillahir Rahmanir Rahim', '786', ''];
export const biodataStart = (lang) => ({ v: 2, lang: BIO[lang] ? lang : 'en', head: HEADS[0], design: 'mehrab', colour: '#0B6B4F', values: [[], [], []], extra: [], about: '', want: '', photos: [], zoom: 1, hide: false });
export const BIO_MORE = { en: ['A few words', 'About', 'Looking for', 'years', 'Photos'], hi: ['कुछ और बातें', 'अपने बारे में', 'कैसा रिश्ता चाहिए', 'साल', 'तस्वीरें'], mr: ['आणखी थोडे', 'स्वतःबद्दल', 'कसे स्थळ हवे', 'वर्षे', 'फोटो'], ur: ['کچھ اور باتیں', 'اپنے بارے میں', 'کیسا رشتہ چاہیے', 'سال', 'تصاویر'] };
export const BIO_LINES = {
  en: [['Simple, polite and home loving.', 'Prays regularly and respects elders.', 'Likes cooking and reading.', 'Hard working and settled in business.'], ['A deendar and educated family.', 'A settled boy with a good job or business.', 'A simple, homely and educated girl.', 'No dowry, simple nikah.']],
  hi: [['सीधे-सादे, बाअख़लाक़ और घरेलू मिज़ाज।', 'नमाज़ की पाबंद, बड़ों का अदब करने वाली।', 'खाना बनाने और पढ़ने का शौक़।', 'मेहनती और अपने कारोबार में सेटल।'], ['दीनदार और पढ़ा-लिखा घराना।', 'सेटल लड़का, अच्छी नौकरी या कारोबार।', 'सीधी-सादी, घरेलू और पढ़ी-लिखी लड़की।', 'बिना जहेज़, सादा निकाह।']],
  mr: [['साधे, नम्र आणि घरगुती स्वभाव.', 'नमाज नियमित, मोठ्यांचा आदर.', 'स्वयंपाक आणि वाचनाची आवड.', 'मेहनती आणि व्यवसायात स्थिर.'], ['दीनदार आणि सुशिक्षित कुटुंब.', 'स्थिर मुलगा, चांगली नोकरी किंवा व्यवसाय.', 'साधी, घरगुती आणि शिकलेली मुलगी.', 'हुंडा नाही, साधा निकाह.']],
  ur: [['سادہ، بااخلاق اور گھریلو مزاج۔', 'نماز کی پابندی، بڑوں کا ادب۔', 'کھانا پکانے اور پڑھنے کا شوق۔', 'محنتی اور اپنے کاروبار میں سیٹل۔'], ['دیندار اور تعلیم یافتہ گھرانہ۔', 'سیٹل لڑکا، اچھی نوکری یا کاروبار۔', 'سادہ، گھریلو اور تعلیم یافتہ لڑکی۔', 'بغیر جہیز، سادہ نکاح۔']],
};
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** Full years from a written date of birth: 14/03/2000, 14-3-2000 or 14 March 2000. 0 when it cannot be read. */
export function yearsOld(text, now = new Date()) {
  const t = String(text || '').toLowerCase(); let m = /(\d{1,2})\s*[/.\- ]\s*(\d{1,2})\s*[/.\- ]\s*(\d{4})/.exec(t); let d; if (m) d = [Number(m[1]), Number(m[2]), Number(m[3])]; else { m = /(\d{1,2})\s*(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})/.exec(t); if (!m || !MONTHS.includes(m[2])) return 0; d = [Number(m[1]), MONTHS.indexOf(m[2]) + 1, Number(m[3])]; }
  if (d[1] > 12 || d[0] > 31) return 0; const n = now.getFullYear() - d[2] - (now.getMonth() + 1 < d[1] || (now.getMonth() + 1 === d[1] && now.getDate() < d[0]) ? 1 : 0); return n > 0 && n < 100 ? n : 0;
}
export const SAMPLE_BIO = {
  en: [['Ayesha Khan', '14 March 2000', 'Amravati', '5 ft 4 in', 'Fair', 'Sunni, Pathan', 'Nazra Quran, Alima course', 'B.Com, B.Ed', 'Teacher'], ['Ahmed Khan', 'Business', 'Salma Khan', 'Home maker', '1, married', '1, studying', 'Achalpur'], ['98000 00001', 'Amravati']],
  hi: [['आयशा ख़ान', '14 मार्च 2000', 'अमरावती', '5 फ़ुट 4 इंच', 'गोरा', 'सुन्नी, पठान', 'नाज़रा क़ुरआन, आलिमा कोर्स', 'बी.कॉम, बी.एड', 'टीचर'], ['अहमद ख़ान', 'कारोबार', 'सलमा ख़ान', 'घर संभालती हैं', '1, शादीशुदा', '1, पढ़ रही है', 'अचलपुर'], ['98000 00001', 'अमरावती']],
  mr: [['आयशा खान', '14 मार्च 2000', 'अमरावती', '5 फूट 4 इंच', 'गोरा', 'सुन्नी, पठाण', 'नाजरा कुरआन, आलिमा कोर्स', 'बी.कॉम, बी.एड', 'शिक्षिका'], ['अहमद खान', 'व्यवसाय', 'सलमा खान', 'गृहिणी', '1, विवाहित', '1, शिक्षण सुरू', 'अचलपूर'], ['98000 00001', 'अमरावती']],
  ur: [['عائشہ خان', '14 مارچ 2000', 'امراوتی', '5 فٹ 4 انچ', 'گورا', 'سنی، پٹھان', 'ناظرہ قرآن، عالمہ کورس', 'بی کام، بی ایڈ', 'معلمہ'], ['احمد خان', 'کاروبار', 'سلمیٰ خان', 'گھریلو', '1، شادی شدہ', '1، زیر تعلیم', 'اچل پور'], ['98000 00001', 'امراوتی']],
};

const mix = (hex, k, to = 255) => `#${[1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16); return Math.round(c + (to - c) * k).toString(16).padStart(2, '0'); }).join('')}`;
const GOLD = '#C9A24B';
const paint = (g, c, x = 0, y = 0, w = PW, h = PH) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const round = (g, x, y, w, h, r, c, line, lw = 1) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
const corners = (m, g, f) => [[m, m, 1, 1], [PW - m, m, -1, 1], [m, PH - m, 1, -1], [PW - m, PH - m, -1, -1]].forEach(([x, y, a, b]) => { g.save(); g.translate(x, y); g.scale(a, b); f(); g.restore(); });
const flower = (g, x, y, r, c, mid = GOLD, n = 5) => { for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2 - Math.PI / 2; g.fillStyle = c; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.56, r * 0.36, a, 0, 7); g.fill(); } dot(g, x, y, r * 0.28, mid); };
const leaf = (g, x, y, l, a, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.34, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.34, 0, 0); g.fill(); g.restore(); };
// Two squares, one turned: the eight-point star of old tile work.
const star8 = (g, x, y, r, c, hole) => { [0, Math.PI / 4].forEach((a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }); if (hole) dot(g, x, y, r * 0.55, hole); };
const starLine = (g, x, y, r) => { g.beginPath(); for (let i = 0; i <= 16; i += 1) { const a = (i * Math.PI) / 8; const q = i % 2 ? r * 0.765 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.stroke(); };
const moon = (g, x, y, r, c, a = -0.5) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0.62, Math.PI * 2 - 0.62); g.arc(r * 0.42, 0, r * 0.7, Math.PI * 2 - 0.98, 0.98, true); g.closePath(); g.fill(); g.restore(); };
const star5 = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i += 1) { const a = (i * Math.PI) / 5 - Math.PI / 2; const q = i % 2 ? r * 0.42 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
const jaali = (g, x, y, w, h, s, c, lw = 1) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = c; g.lineWidth = lw; for (let j = 0; j * s < h + s; j += 1) for (let i = 0; i * s < w + s; i += 1) { starLine(g, x + i * s, y + j * s, s * 0.5); g.strokeRect(x + i * s + s * 0.38, y + j * s + s * 0.38, s * 0.24, s * 0.24); } g.restore(); };
const lantern = (g, x, y, s, c, light = '#FFE7A8') => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = c; g.lineWidth = 1.6 / s; g.beginPath(); g.moveTo(0, -y / s); g.lineTo(0, -34); g.stroke(); g.fillStyle = c; dot(g, 0, -32, 4, c); g.beginPath(); g.moveTo(-15, -12); g.quadraticCurveTo(-12, -26, 0, -29); g.quadraticCurveTo(12, -26, 15, -12); g.closePath(); g.fill(); g.fillRect(-18, -12, 36, 5); g.fillStyle = light; g.beginPath(); g.moveTo(-14, -7); g.lineTo(14, -7); g.lineTo(20, 14); g.lineTo(12, 34); g.lineTo(-12, 34); g.lineTo(-20, 14); g.closePath(); g.fill(); g.strokeStyle = c; g.lineWidth = 2; g.stroke(); [-7, 7].forEach((q) => { g.beginPath(); g.moveTo(q, -7); g.lineTo(q * 1.4, 14); g.lineTo(q * 0.9, 34); g.stroke(); }); g.beginPath(); g.moveTo(-20, 14); g.lineTo(20, 14); g.stroke(); g.fillStyle = c; g.fillRect(-15, 34, 30, 5); g.beginPath(); g.moveTo(-8, 39); g.lineTo(8, 39); g.lineTo(0, 54); g.fill(); g.restore(); };
const arch = (g, m, top, side, base) => { const w = PW - 2 * m; const c = PW / 2; g.beginPath(); g.moveTo(m, base); g.lineTo(m, side); g.bezierCurveTo(m, side - 80, m + w * 0.17, side - 66, m + w * 0.33, top + (side - top) * 0.42); g.bezierCurveTo(m + w * 0.42, top + (side - top) * 0.27, c - w * 0.03, top + (side - top) * 0.2, c, top); g.bezierCurveTo(c + w * 0.03, top + (side - top) * 0.2, PW - m - w * 0.42, top + (side - top) * 0.27, PW - m - w * 0.33, top + (side - top) * 0.42); g.bezierCurveTo(PW - m - w * 0.17, side - 66, PW - m, side - 80, PW - m, side); g.lineTo(PW - m, base); g.closePath(); };
const dome = (g, x, y, r, c, tip = true) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - r, y); g.bezierCurveTo(x - r * 1.3, y - r * 0.8, x - r * 0.35, y - r * 1.05, x, y - r * 1.55); g.bezierCurveTo(x + r * 0.35, y - r * 1.05, x + r * 1.3, y - r * 0.8, x + r, y); g.fill(); if (tip) { g.fillRect(x - 1.2, y - r * 1.55 - 16, 2.4, 18); moon(g, x, y - r * 1.55 - 21, 6, c, -Math.PI / 2); } };
const mosque = (g, base, c, k = 1) => { const m = PW / 2; [[-250, 128], [250, 128], [-330, 92], [330, 92]].forEach(([dx, h]) => { const x = m + dx * k; g.fillStyle = c; g.fillRect(x - 8, base - h * k, 16, h * k); g.fillRect(x - 13, base - h * k * 0.7, 26, 5); dome(g, x, base - h * k, 10, c); }); [[-150, 40], [150, 40], [0, 76]].forEach(([dx, r]) => { const x = m + dx * k; const h = r === 76 ? 58 : 44; g.fillStyle = c; g.fillRect(x - r * k * 1.02, base - h * k, r * 2.04 * k, h * k); dome(g, x, base - h * k, r * k, c); }); g.fillStyle = c; g.fillRect(m - 210 * k, base - 30 * k, 420 * k, 30 * k); };

/* pad: free space on both sides. mid: the photo stands in the middle. head: how a part's name looks. row: how the lines look.
   ink: words on a dark page. sheet: how the page is laid out (flow, cards, split). name: the name stands big at the top. */
export const BIODATAS = {
  // ---------- rich ----------
  mehrab: { kind: 'rich', name: 'Mehrab', colour: '#0B6B4F', pad: 92, top: 138, mid: true, head: 'line', row: 'plain', back(g, c, n) {
    paint(g, mix(c, 0.92)); if (n) { paint(g, '#FFFEFA', 34, 34, PW - 68, PH - 68); g.strokeStyle = GOLD; g.lineWidth = 3; g.strokeRect(34, 34, PW - 68, PH - 68); return; }
    paint(g, c); jaali(g, 0, 0, PW, 250, 58, mix(c, 0.16)); arch(g, 32, 26, 236, PH - 32); g.fillStyle = '#FFFEFA'; g.fill(); g.strokeStyle = GOLD; g.lineWidth = 5; g.stroke(); arch(g, 44, 44, 244, PH - 44); g.strokeStyle = c; g.lineWidth = 1.4; g.stroke(); [84, PW - 84].forEach((x) => { star8(g, x, 74, 15, GOLD, c); });
  } },
  shahi: { kind: 'rich', name: 'Shahi', colour: '#5A1230', pad: 100, top: 92, mid: true, head: 'flower', row: 'zebra', back(g, c) {
    paint(g, c); const m = 25; const s = 27; const nx = Math.round((PW - 2 * m) / s); const ny = Math.round((PH - 2 * m) / s); const put = (x, y, i) => (i % 2 ? flower(g, x, y, 8.5, GOLD, c, 6) : star8(g, x, y, 3.4, mix(GOLD, 0.35)));
    for (let i = 0; i <= nx; i += 1) { const x = m + (i * (PW - 2 * m)) / nx; put(x, m, i); put(x, PH - m, i); } for (let i = 1; i < ny; i += 1) { const y = m + (i * (PH - 2 * m)) / ny; put(m, y, i); put(PW - m, y, i); }
    round(g, 52, 52, PW - 104, PH - 104, 24, '#FFFBF0', GOLD, 4); round(g, 62, 62, PW - 124, PH - 124, 17, '', GOLD, 1);
  } },
  fanous: { kind: 'rich', name: 'Fanous', colour: '#1E3F66', pad: 90, top: 156, head: 'bar', row: 'colon', back(g, c, n) {
    paint(g, '#FFFDF6'); g.strokeStyle = c; g.lineWidth = 3; g.strokeRect(24, 24, PW - 48, PH - 48); g.strokeStyle = GOLD; g.lineWidth = 1; g.strokeRect(33, 33, PW - 66, PH - 66); if (n) return;
    paint(g, c, 24, 24, PW - 48, 14); [[92, 106, 1.05], [166, 74, 0.66], [PW - 92, 106, 1.05], [PW - 166, 74, 0.66]].forEach(([x, y, s]) => lantern(g, x, y, s, GOLD)); moon(g, PW / 2, 92, 26, GOLD, -0.6); star5(g, PW / 2 + 15, 82, 8, GOLD);
  } },
  masjid: { kind: 'rich', name: 'Masjid', colour: '#0A5C6B', pad: 84, top: 74, foot: 210, head: 'line', row: 'plain', back(g, c) {
    paint(g, '#FBFDFC'); const s = g.createLinearGradient(0, PH - 330, 0, PH); s.addColorStop(0, mix(c, 1)); s.addColorStop(1, mix(c, 0.72)); g.fillStyle = s; g.fillRect(0, PH - 330, PW, 330); mosque(g, PH - 34, mix(c, 0.55), 1.06); paint(g, c, 0, PH - 34, PW, 34); paint(g, GOLD, 0, PH - 38, PW, 4);
    g.strokeStyle = GOLD; g.lineWidth = 2; corners(26, g, () => { g.beginPath(); g.moveTo(0, 90); g.lineTo(0, 0); g.lineTo(90, 0); g.stroke(); star8(g, 0, 0, 6, c, GOLD); });
  } },
  jaali: { kind: 'rich', name: 'Jaali', colour: '#7A4A12', pad: 104, top: 88, head: 'bar', row: 'zebra', back(g, c) { paint(g, mix(c, 0.8)); jaali(g, 0, 0, PW, PH, 46, c, 1.5); round(g, 58, 58, PW - 116, PH - 116, 6, '#FFFDF7', c, 3); round(g, 66, 66, PW - 132, PH - 132, 3, '', GOLD, 1.4); } },
  raat: { kind: 'rich', name: 'Chandni raat', colour: '#14213D', pad: 88, top: 92, mid: true, head: 'line', row: 'plain', ink: ['#FFFFFF', '#E9D9A8'], back(g, c, n) {
    paint(g, c); const s = g.createLinearGradient(0, 0, 0, PH); s.addColorStop(0, 'rgba(0,0,0,.35)'); s.addColorStop(1, 'rgba(255,255,255,.08)'); g.fillStyle = s; g.fillRect(0, 0, PW, PH); g.strokeStyle = GOLD; g.lineWidth = 2; g.strokeRect(28, 28, PW - 56, PH - 56); g.lineWidth = 0.8; g.strokeRect(36, 36, PW - 72, PH - 72);
    for (let i = 0; i < 46; i += 1) dot(g, 50 + ((i * 97) % (PW - 100)), 50 + ((i * 53) % 230), 0.8 + (i % 3) * 0.6, 'rgba(255,240,200,.75)'); if (!n) { moon(g, 118, 118, 40, GOLD, -0.6); [[PW - 96, 86, 0.8], [PW - 150, 60, 0.5]].forEach(([x, y, k]) => lantern(g, x, y, k, GOLD)); }
  } },
  sitara: { kind: 'rich', name: 'Sitara', colour: '#0A5C6B', pad: 96, top: 90, head: 'flower', row: 'colon', back(g, c) {
    paint(g, '#FFFFFF'); paint(g, mix(c, 0.86), 20, 20, PW - 40, PH - 40); const m = 40; const nx = 20; const ny = 29; const put = (x, y, i) => star8(g, x, y, 9, i % 2 ? c : GOLD, '#FFFFFF');
    for (let i = 0; i <= nx; i += 1) { const x = m + (i * (PW - 2 * m)) / nx; put(x, m, i); put(x, PH - m, i); } for (let i = 1; i < ny; i += 1) { const y = m + (i * (PH - 2 * m)) / ny; put(m, y, i); put(PW - m, y, i); }
    paint(g, '#FFFFFF', 60, 60, PW - 120, PH - 120); g.strokeStyle = c; g.lineWidth = 2; g.strokeRect(20, 20, PW - 40, PH - 40); g.strokeRect(60, 60, PW - 120, PH - 120);
  } },
  gulab: { kind: 'rich', name: 'Gulab', colour: '#A3244F', pad: 90, top: 86, mid: true, head: 'flower', row: 'plain', back(g, c) {
    paint(g, '#FFF9FA'); round(g, 34, 34, PW - 68, PH - 68, 26, '', GOLD, 2); round(g, 42, 42, PW - 84, PH - 84, 20, '', mix(c, 0.5), 1);
    corners(0, g, () => { const l = '#4F8A5B'; leaf(g, 56, 56, 82, 0.16, l); leaf(g, 56, 56, 82, 1.41, l); leaf(g, 96, 34, 60, 0.04, mix(l, 0.35)); leaf(g, 34, 96, 60, 1.53, mix(l, 0.35)); [[50, 50, 37, 0], [114, 38, 22, 0.35], [38, 114, 22, 0.35], [160, 33, 12, 0.15], [33, 160, 12, 0.15]].forEach(([x, y, r, k]) => { flower(g, x, y, r, mix(c, k + 0.18), GOLD, 7); flower(g, x, y, r * 0.62, mix(c, k), GOLD, 5); }); });
  } },
  mahal: { kind: 'rich', name: 'Mahal', colour: '#6B4A1E', pad: 112, top: 148, head: 'line', row: 'colon', back(g, c, n) {
    paint(g, '#FFFCF4'); [30, PW - 82].forEach((x) => { paint(g, mix(c, 0.82), x, 150, 52, PH - 190); g.strokeStyle = c; g.lineWidth = 1.6; g.strokeRect(x, 150, 52, PH - 190); for (let y = 186; y < PH - 60; y += 54) star8(g, x + 26, y, 10, c, GOLD); paint(g, c, x - 6, 138, 64, 14); paint(g, c, x - 6, PH - 46, 64, 16); });
    if (n) { paint(g, c, 24, 124, PW - 48, 14); return; } g.save(); g.beginPath(); g.rect(24, 24, PW - 48, 114); g.clip(); paint(g, c, 24, 24, PW - 48, 114); g.restore(); g.save(); g.beginPath(); g.moveTo(92, 140); g.quadraticCurveTo(120, 74, 250, 70); g.quadraticCurveTo(350, 64, PW / 2, 36); g.quadraticCurveTo(PW - 350, 64, PW - 250, 70); g.quadraticCurveTo(PW - 120, 74, PW - 92, 140); g.fillStyle = '#FFFCF4'; g.fill(); g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke(); g.restore(); [64, PW - 64].forEach((x) => star8(g, x, 70, 14, GOLD, c)); moon(g, PW / 2, 100, 17, GOLD, -0.6);
  } },
  zari: { kind: 'rich', name: 'Zari corners', colour: '#0E4D45', pad: 86, top: 80, head: 'bar', row: 'colon', back(g, c) {
    paint(g, '#FFFDF8'); g.strokeStyle = c; g.lineWidth = 6; g.strokeRect(25, 25, PW - 50, PH - 50); g.strokeStyle = GOLD; g.lineWidth = 1.6; g.strokeRect(37, 37, PW - 74, PH - 74);
    corners(37, g, () => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(104, 0); g.bezierCurveTo(80, 8, 74, 26, 50, 28); g.bezierCurveTo(36, 30, 30, 36, 28, 50); g.bezierCurveTo(26, 74, 8, 80, 0, 104); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke(); star8(g, 22, 22, 8, GOLD, c); dot(g, 54, 13, 3, GOLD); dot(g, 13, 54, 3, GOLD); });
  } },
  // ---------- modern ----------
  strip: { kind: 'modern', name: 'Side strip', colour: '#1F3A5F', pad: 116, right: 60, top: 64, head: 'under', row: 'colon', start: true, back(g, c, n) { paint(g, '#FFFFFF'); paint(g, c, 0, 0, 72, PH); jaali(g, 0, 0, 72, PH, 36, mix(c, 0.2)); paint(g, GOLD, 72, 0, 6, PH); if (!n) { dot(g, 36, 72, 27, c); moon(g, 36, 72, 18, GOLD, -0.6); } } },
  naam: { kind: 'modern', name: 'Big name', colour: '#0B6B4F', pad: 60, top: 0, name_: true, head: 'under', row: 'plain', back(g, c, n) { paint(g, '#FFFFFF'); paint(g, c, 0, 0, PW, n ? 14 : 232); if (!n) { jaali(g, 0, 0, PW, 232, 64, mix(c, 0.1)); paint(g, GOLD, 0, 232, PW, 5); } } },
  cards: { kind: 'modern', name: 'Cards', colour: '#5B3DF5', pad: 58, top: 56, head: 'soft', row: 'plain', sheet: 'cards', back(g, c) { paint(g, mix(c, 0.93)); } },
  split: { kind: 'modern', name: 'Two sides', colour: '#0A7280', pad: 48, top: 0, name_: true, sheet: 'split', head: 'under', row: 'stack', back(g, c, n) { paint(g, '#FFFFFF'); if (n) return; paint(g, mix(c, 0.9), 0, 0, PW, 210); moon(g, PW - 74, 74, 34, mix(c, 0.55), -0.6); star5(g, PW - 54, 62, 9, mix(c, 0.55)); paint(g, c, 0, 210, PW, 4); } },
  halka: { kind: 'modern', name: 'Soft', colour: '#B8577A', pad: 84, top: 78, mid: true, head: 'pill', row: 'plain', back(g, c) { paint(g, '#FFFFFF'); [[-30, -20, 210, 0.84], [PW + 20, 60, 150, 0.9], [PW + 10, PH + 10, 240, 0.84], [-20, PH - 60, 130, 0.9]].forEach(([x, y, r, k]) => dot(g, x, y, r, mix(c, k))); } },
  lakeer: { kind: 'modern', name: 'Fine line', colour: '#15132B', pad: 90, top: 78, mid: true, head: 'under', row: 'plain', serif: true, back(g, c) { paint(g, '#FFFFFF'); g.strokeStyle = c; g.lineWidth = 1.2; g.strokeRect(34, 34, PW - 68, PH - 68); corners(34, g, () => { g.fillStyle = '#FFFFFF'; g.fillRect(-4, -4, 26, 26); g.beginPath(); g.moveTo(22, -0.6); g.lineTo(22, 22); g.lineTo(-0.6, 22); g.stroke(); }); } },
  pastel: { kind: 'modern', name: 'Pastel arch', colour: '#6B8E5A', pad: 96, top: 128, mid: true, head: 'line', row: 'plain', back(g, c, n) { paint(g, mix(c, 0.72)); if (n) { round(g, 40, 40, PW - 80, PH - 80, 30, '#FFFFFF'); return; } g.beginPath(); g.moveTo(40, PH); g.lineTo(40, 300); g.bezierCurveTo(40, 110, 220, 40, PW / 2, 40); g.bezierCurveTo(PW - 220, 40, PW - 40, 110, PW - 40, 300); g.lineTo(PW - 40, PH); g.closePath(); g.fillStyle = '#FFFFFF'; g.fill(); moon(g, PW / 2, 92, 20, c, -0.6); } },
  tirchha: { kind: 'modern', name: 'Slant', colour: '#A34E00', pad: 64, top: 0, name_: true, head: 'bar', row: 'zebra', back(g, c, n) { paint(g, '#FFFFFF'); g.fillStyle = mix(c, 0.75); g.beginPath(); g.moveTo(0, 0); g.lineTo(PW, 0); g.lineTo(PW, n ? 20 : 170); g.lineTo(0, n ? 40 : 268); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(PW, 0); g.lineTo(PW, n ? 8 : 140); g.lineTo(0, n ? 24 : 244); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(PW, PH); g.lineTo(PW, PH - 70); g.lineTo(PW - 360, PH); g.fill(); } },
  kala: { kind: 'modern', name: 'Black and gold', colour: '#15131F', pad: 70, top: 70, head: 'under', row: 'colon', start: true, ink: ['#FFFFFF', '#D8BE7A'], back(g, c) { paint(g, c); g.fillStyle = GOLD; g.fillRect(0, 0, 10, PH); g.save(); g.globalAlpha = 0.13; jaali(g, PW - 260, 0, 260, PH, 65, GOLD, 1.4); g.restore(); } },
  khana: { kind: 'modern', name: 'Table', colour: '#33415C', pad: 56, top: 52, head: 'bar', row: 'grid', back(g, c) { paint(g, '#FFFFFF'); paint(g, c, 0, 0, PW, 12); paint(g, GOLD, 0, 12, PW, 3); paint(g, c, 0, PH - 12, PW, 12); } },
};

export async function biodata(v, photo, k, photos = []) {
  const [title, ...parts] = BIO[v.lang]; const rtl = v.lang === 'ur'; const D = BIODATAS[v.design] || BIODATAS.mehrab; const c = v.colour;
  await fontsFor(JSON.stringify({ ...v, photo: '', photos: 0 }) + JSON.stringify(BIO[v.lang]) + BIO_MORE[v.lang].join(''), true); const M = BIO_MORE[v.lang];
  const list = parts.map(([name, labels], i) => ({ name, rows: labels.map((l, j) => [l, (v.values[i]?.[j] || '').trim(), i === 0 && j === 0]).concat(i === 1 ? v.extra.map((e) => [(e.a || '').trim(), (e.b || '').trim()]) : []).filter((r) => r[1]) })).filter((x, i) => x.rows.length && !(v.hide && i === 2));
  const words = [[M[1], (v.about || '').trim()], [M[2], (v.want || '').trim()]].filter((r) => r[1]); if (words.length) list.splice(Math.min(2, list.length), 0, { name: M[0], rows: words });
  const old = v.age ? yearsOld(v.values[0]?.[1]) : 0; if (old) list[0].rows = list[0].rows.map((r) => (r[0] === parts[0][1][1] ? [r[0], `${r[1]} (${old} ${M[3]})`, r[2]] : r));
  const p = fitted((q) => sheet(q, { v, photo, title, list, rtl, D, c }), k, v.zoom);
  if (photos.length) { // more photos on a page of their own, in the same design
    p.n = p.pages.length - 1; p.top = Math.max(100, Math.min(150, D.top)); p.next(); const l = D.pad; const w = PW - D.pad - (D.right || D.pad); const foot = Math.max(D.foot || 0, 76); p.text(M[4], { x: l, w, size: 24, weight: 700, align: 'center', colour: D.ink ? GOLD : c, face: rtl ? undefined : 'deco', after: 12 }); const top = p.y; const high = PH - foot - top; const gap = 18; const cols = photos.length > 2 ? 2 : 1; const rows = Math.ceil(photos.length / cols);
    photos.forEach((i, n) => { const last = n === photos.length - 1 && photos.length % cols === 1; const W1 = (w - (cols - 1) * gap) / cols; const H1 = (high - (rows - 1) * gap) / rows; const s = Math.min(W1 / i.width, H1 / i.height); const a = i.width * s; const b = i.height * s; const x = l + (last ? (w - W1) / 2 : (n % cols) * (W1 + gap)) + (W1 - a) / 2; const y = top + Math.floor(n / cols) * (H1 + gap) + (H1 - b) / 2; p.photo(i, x, y, a, b, 8); round(p.g, x - 4, y - 4, a + 8, b + 8, 11, '', GOLD, 2); });
  }
  return p;
}
function sheet(p, { v, photo, title, list, rtl, D, c }) {
  const dark = D.ink; const INK = dark ? dark[0] : '#1B1930'; const SOFT = dark ? dark[1] : '#5A5148'; const C = dark ? GOLD : c; const thin = dark ? 'rgba(201,162,75,.35)' : mix(c, 0.8);
  p.left = D.pad; p.wide = PW - D.pad - (D.right || D.pad); p.setBack((g, n) => { g.save(); D.back(g, c, n); g.restore(); });
  if (D.serif) p.face = 'serif';
  p.top = 84; p.foot = D.foot || Math.max(56, D.pad - 10); const deco = rtl ? undefined : D.serif ? 'serif' : 'deco'; const g0 = p.g; let near = 0; let named = false;
  const headAt = !rtl && /[\u0600-\u06ff]/.test(v.head) ? 'end' : 'start'; // Arabic words on a left-to-right page stand on the left too

  if (D.name_) { // a coloured top with the name
    const onTop = D.sheet === 'split' ? c : inkOn(c); const w = photo ? 132 : 0; const x = p.left + (w && !rtl ? w + 26 : 0); const wide = p.wide - (w ? w + 26 : 0); const px = rtl ? p.left + p.wide - 132 : p.left;
    if (photo) { p.photo(photo, px, 32, 132, 160, 16); round(g0, px, 32, 132, 160, 16, '', D.sheet === 'split' ? c : '#FFFFFF', 4); }
    p.y = 26; if (v.head) p.text(v.head, { x, w: wide, size: 15, weight: 500, colour: onTop, align: headAt, after: 4 }); const name = list[0]?.rows.find((r) => r[2])?.[1]; named = Boolean(name);
    let s = 40; const big = name || title; while (s > 20 && p.tall(big, wide, { size: s, weight: 700, face: deco }) > p.high(big, { size: s }) * 1.1) s -= 2; p.text(big, { x, w: wide, size: s, weight: 700, colour: onTop, face: deco }); if (name) p.text(title, { x, w: wide, size: 16, weight: 500, colour: onTop }); p.y = 258;
  } else {
    p.y = D.top; const at = D.start ? 'start' : 'center';
    if (v.head) p.text(v.head, { size: 19, weight: 600, colour: C, align: D.start ? headAt : at, after: 2 });
    p.text(title, { size: D.start ? 36 : 33, weight: 700, colour: C, align: at, face: deco, after: 2 });
    if (D.start) { p.box(rtl ? p.left + p.wide - 90 : p.left, p.y, 90, 4, GOLD); p.y += 20; } else { const m = p.left + p.wide / 2; p.box(m - 72, p.y + 4, 56, 1.6, GOLD); p.box(m + 16, p.y + 4, 56, 1.6, GOLD); star8(g0, m, p.y + 5, 5, GOLD, dark ? c : '#FFFFFF'); p.y += 26; }
    if (photo && D.mid) { const s1 = p.z < 0.9 ? 0.74 : 1; const w = 144 * s1; const h = 172 * s1; const x = p.left + (p.wide - w) / 2; const y = p.y; const r = D.serif ? 4 : 72; p.photo(photo, x, y, w, h, r); round(g0, x - 4, y - 4, w + 8, h + 8, r + 4, '', GOLD, 3); p.y = y + h + 12; }
    else if (photo && D.sheet !== 'cards') { near = p.y + 192; const x = rtl ? p.left : p.left + p.wide - 142; p.photo(photo, x, p.y + 4, 142, 176, 6); round(g0, x - 4, p.y, 150, 184, 8, '', GOLD, 2); }
  }
  const beside = () => (p.n === 0 && p.y < near ? 170 : 0); let count = 0;

  const row = (name, value) => {
    const cut = beside(); const w = p.wide - cut; const x = p.left + (rtl ? cut : 0); const o = { size: 15, weight: 500, colour: INK };
    if (D.row === 'stack') { p.need(44); p.text(name, { size: 12, colour: SOFT }); p.text(value, { ...o, weight: 600, after: 7 }); return; }
    const a = Math.min(210, w * 0.4); const gap = D.row === 'grid' ? 14 : 0; const h = Math.max(p.tall(value, w - a - 22 - gap, o), p.tall(name, a - gap, { size: 15 })); p.need(h + 6); const y = p.y; const n = p.n; const g = p.g;
    if (D.row === 'zebra' && count % 2 === 0) p.box(x - 8, y - 2, w + 16, h + 4, dark ? 'rgba(255,255,255,.06)' : mix(c, 0.93), 6); count += 1;
    if (D.row === 'grid') { g.strokeStyle = mix(c, 0.6); g.lineWidth = 1; paint(g, mix(c, 0.93), rtl ? x + w - a : x, y, a, h + 8); g.strokeRect(x, y, w, h + 8); g.beginPath(); const l = rtl ? x + w - a : x + a; g.moveTo(l, y); g.lineTo(l, y + h + 8); g.stroke(); p.y = y + 4; }
    const t = p.y; p.text(name, { x: rtl ? x + w - a + (gap ? 4 : 0) : x + gap * 0.8, w: a - gap, size: 15, colour: SOFT });
    if (D.row === 'colon') { p.go(n, t); p.text(':', { x: rtl ? x + w - a - 16 : x + a + 4, w: 10, size: 15, colour: SOFT }); }
    p.go(n, t); p.text(value, { x: rtl ? x + gap : x + a + (gap || 20), w: w - a - 22 - gap, ...o, align: rtl && !/[\u0600-\u06ff]/.test(value) ? 'end' : 'start' });
    p.go(n, y + h); if (D.row === 'plain') { p.box(x, p.y + 1, w, 0.8, thin); p.y += 2; } p.y += D.row === 'grid' ? 8 : (D.row === 'zebra' ? 4 : 5) * p.z ** 3;
  };
  const heading = (name) => {
    p.need(84); const cut = beside(); const w = p.wide - cut; const x = p.left + (rtl ? cut : 0); const y = p.y; const g = p.g;
    if (D.head === 'bar') { p.box(x, y, w, rtl ? 36 : 32, c, D.row === 'grid' ? 0 : 6); p.y = y + (rtl ? 0 : 5); p.text(name, { x: x + 14, w: w - 28, size: 15, weight: 600, colour: inkOn(c) }); p.y = y + (rtl ? 36 : 32) + (D.row === 'grid' ? 0 : 10); return; }
    const o = { x, w, size: 17.5, weight: 700, colour: C }; g.font = p.font(o); const half = g.measureText(name).width / 2; const m = x + w / 2; const h = p.high(name, o);
    if (D.head === 'under') { p.text(name, o); p.box(x, p.y + 2, w, 1.6, C); p.y += 12; return; }
    if (D.head === 'soft') { p.text(name, { ...o, after: 4 }); return; }
    if (D.head === 'pill') { p.box(m - half - 26, y, half * 2 + 52, h + 6, mix(c, 0.8), 18); p.y = y + 3; p.text(name, { ...o, align: 'center', colour: mix(c, 0.45, 0) }); p.y = y + h + 16; return; }
    p.text(name, { ...o, align: 'center' }); const l = w / 2 - half - 26;
    if (l > 10) [[x, x + l], [m + half + 26, x + w]].forEach(([a, b], i) => { p.box(a, y + h / 2, b - a, 1.2, GOLD); if (D.head === 'flower') flower(g, i ? a - 6 : b + 6, y + h / 2, 8, C, GOLD, 6); else star8(g, i ? a : b, y + h / 2, 3.2, GOLD); });
    p.y += 8;
  };
  const part = ({ name, rows }) => { const l = rows.filter((r) => !(named && r[2])); if (!l.length) return; heading(name); count = 0; l.forEach(([a, b]) => row(a, b)); };

  if (D.sheet === 'split') {
    const half = (PW - 48 * 2 - 44) / 2; const from = 236; const [first, ...rest] = list; const at = (right) => { p.left = right !== rtl ? 48 + half + 44 : 48; p.wide = half; p.go(0, from); };
    at(false); if (first) part(first); const end = [p.n, p.y]; at(true); rest.forEach((x, i) => { if (i) p.y += 16; part(x); }); if (end[0] > p.n || (end[0] === p.n && end[1] > p.y)) p.go(...end);
    return p;
  }
  if (D.sheet === 'cards') {
    const L = p.left; const W = p.wide;
    list.forEach((x, i) => { // measured first, so the card is as tall as its lines
      const cut = photo && !i ? 176 : 0; const inner = W - 48 - cut; const a = Math.min(210, inner * 0.4); const tall = x.rows.reduce((s, [n, t]) => s + Math.max(p.tall(t, inner - a - 22, { size: 15, weight: 500 }), p.tall(n, a, { size: 15 })) + 7, p.high(x.name, { size: 17.5 }) + 36);
      const h = cut ? Math.max(tall, 224) : tall; p.need(h); const y = p.y; round(p.g, L, y, W, h, 22, '#FFFFFF');
      if (cut) p.photo(photo, rtl ? L + 24 : L + W - 24 - 150, y + 22, 150, 180, 16);
      p.left = L + 24 + (rtl ? cut : 0); p.wide = inner; p.y = y + 16; const foot = p.foot; p.foot = 0; part(x); p.foot = foot; p.left = L; p.wide = W; p.y = y + h + 16;
    });
    return p;
  }
  list.forEach((x, i) => { if (i && p.n === 0 && p.y < near) p.y = near; p.y += i ? 15 * p.z ** 2 : 0; part(x); });
  return p;
}

/** The same biodata as lines for a Word file. */
export function bioWords(v) {
  const [title, ...parts] = BIO[v.lang]; const M = BIO_MORE[v.lang]; const out = [{ t: v.head, size: 14, align: 'center', colour: v.colour }, { t: title, size: 20, bold: true, align: 'center', colour: v.colour, after: 10 }].filter((x) => x.t);
  parts.forEach(([name, labels], i) => { const rows = labels.map((l, j) => [l, (v.values[i]?.[j] || '').trim()]).concat(i === 1 ? v.extra.map((e) => [e.a || '', (e.b || '').trim()]) : []).filter((r) => r[1]); if (!rows.length || (v.hide && i === 2)) return; out.push({ t: name, size: 14, bold: true, colour: v.colour, line: true, after: 6 }); rows.forEach(([a, b]) => out.push({ t: `${a}: ${b}`, size: 12 })); });
  [[M[1], v.about], [M[2], v.want]].forEach(([a, b]) => { if ((b || '').trim()) out.push({ t: a, size: 14, bold: true, colour: v.colour, line: true, after: 6 }, { t: b.trim(), size: 12 }); }); return out;
}
