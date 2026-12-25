import { ENDS, LETTERS } from '../data/letters';
import { PH, PW, Paper, fontsFor, inkOn } from './paper';

/* ---------- resume ---------- */
export const JOBS = { name: '', title: '', phone: '', mail: '', address: '', about: '', study: [{}], work: [{}], skills: '', langs: '', more: '', design: 'side', colour: '#1F3A5F' };
const list = (v) => String(v || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
const full = (rows) => (rows || []).filter((r) => Object.values(r).some((x) => x && String(x).trim()));
export async function resume(v, photo) {
  await fontsFor(JSON.stringify(v));
  const p = new Paper(); const c = v.colour; const study = full(v.study); const work = full(v.work); const grey = '#5A5770';
  const contacts = [v.phone, v.mail, v.address].map((x) => (x || '').trim()).filter(Boolean);
  const head = (t, o = {}) => { p.need(70); p.y += 14; p.text(t, { size: 15, weight: 700, colour: o.colour || c, ...o }); p.y += 3; p.line(o.line || c, o.x, o.w, 1.6); p.y += 9; };
  const row = (big, right, small, long) => {
    p.need(46); const y = p.y;
    if (right) { p.text(right, { size: 12.5, colour: grey, align: 'end' }); p.y = y; }
    p.text(big, { size: 14, weight: 600, w: p.wide - (right ? 130 : 0) }); if (!big) p.y = y + 20;
    if (small) p.text(small, { size: 13, colour: grey });
    if (long) p.text(long, { size: 13 });
    p.y += 9;
  };
  const main = () => {
    if (v.about.trim()) { head('About me'); p.text(v.about.trim(), { size: 13.5, after: 4 }); }
    if (work.length) { head('Experience'); work.forEach((r) => row(r.a || '', r.c, r.b, r.d)); }
    if (study.length) { head('Education'); study.forEach((r) => row(r.a || '', r.c, [r.b, r.d].filter(Boolean).join(', '))); }
  };
  const skills = list(v.skills); const langs = list(v.langs); const more = list(v.more);
  if (v.design === 'side') {
    const S = 252; const ink = inkOn(c);
    p.setBack((g) => { g.fillStyle = c; g.fillRect(0, 0, S, PH); });
    p.left = 28; p.wide = S - 52; p.y = 44;
    if (photo) { p.photo(photo, 56, 44, 140, 140, 70); p.y = 206; }
    const side = (t, items) => { if (!items.length) return; p.y += 14; p.text(t, { size: 14.5, weight: 700, colour: ink }); p.y += 3; p.line(ink, undefined, undefined, 1.2); p.y += 8; items.forEach((i) => p.text(i, { size: 12.5, colour: ink, after: 5 })); };
    side('Contact', contacts); side('Skills', skills); side('Languages', langs); side('Other', more);
    p.left = S + 34; p.wide = PW - S - 78; p.go(0, 48);
    p.text(v.name.trim() || 'Your name', { size: 32, weight: 700, colour: c === '#15132B' ? '#15132B' : c }); if (v.title.trim()) p.text(v.title.trim(), { size: 16, colour: grey, weight: 500 }); p.y += 8;
    main();
  } else {
    const top = v.design === 'top'; const ink = top ? inkOn(c) : '#15132B';
    const w = p.wide - (photo ? 134 : 0);
    const tall = 40 + p.tall(v.name.trim() || 'Your name', w, { size: 32, weight: 700 }) + (v.title.trim() ? 26 : 0) + p.tall(contacts.join('   |   '), w, { size: 12.5 }) + 34;
    const high = Math.max(tall, photo ? 158 : 0);
    if (top) p.box(0, 0, PW, high, c);
    if (photo) p.photo(photo, PW - 60 - 110, (high - 118) / 2 + (top ? 0 : 8), 110, 118, 12);
    p.y = 38; p.text(v.name.trim() || 'Your name', { size: 32, weight: 700, colour: ink, w });
    if (v.title.trim()) p.text(v.title.trim(), { size: 16, weight: 500, colour: top ? ink : grey, w }); p.y += 6;
    p.text(contacts.join('   |   '), { size: 12.5, colour: top ? ink : grey, w });
    p.y = high + 8;
    main();
    [['Skills', skills], ['Languages', langs], ['Other', more]].forEach(([t, l]) => { if (l.length) { head(t); p.text(l.join(', '), { size: 13.5, after: 4 }); } });
  }
  return p;
}

/* ---------- marriage biodata ---------- */
export const BIO = {
  en: ['Biodata', ['Personal details', ['Name', 'Date of birth', 'Birth time', 'Birth place', 'Height', 'Religion and community', 'Education', 'Job or business', 'Income']], ['Family details', ['Father', "Father's work", 'Mother', "Mother's work", 'Brothers', 'Sisters', 'Native place']], ['Contact', ['Mobile', 'Address']]],
  hi: ['परिचय पत्र', ['निजी जानकारी', ['नाम', 'जन्म तारीख', 'जन्म समय', 'जन्म स्थान', 'ऊँचाई', 'धर्म और समाज', 'शिक्षा', 'नौकरी या व्यवसाय', 'आय']], ['परिवार की जानकारी', ['पिता', 'पिता का काम', 'माता', 'माता का काम', 'भाई', 'बहन', 'मूल निवास']], ['संपर्क', ['मोबाइल', 'पता']]],
  mr: ['परिचय पत्र', ['वैयक्तिक माहिती', ['नाव', 'जन्म तारीख', 'जन्म वेळ', 'जन्म ठिकाण', 'उंची', 'धर्म आणि समाज', 'शिक्षण', 'नोकरी किंवा व्यवसाय', 'उत्पन्न']], ['कौटुंबिक माहिती', ['वडील', 'वडिलांचे काम', 'आई', 'आईचे काम', 'भाऊ', 'बहीण', 'मूळ गाव']], ['संपर्क', ['मोबाईल', 'पत्ता']]],
  ur: ['تعارف نامہ', ['ذاتی معلومات', ['نام', 'تاریخ پیدائش', 'وقت پیدائش', 'جائے پیدائش', 'قد', 'مذہب اور برادری', 'تعلیم', 'نوکری یا کاروبار', 'آمدنی']], ['خاندان کی معلومات', ['والد', 'والد کا کام', 'والدہ', 'والدہ کا کام', 'بھائی', 'بہن', 'آبائی وطن']], ['رابطہ', ['موبائل', 'پتہ']]],
};
export const HEADS = ['', '॥ श्री गणेशाय नमः ॥', 'بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ', 'ੴ', 'Praise the Lord', '॥ नमो बुद्धाय ॥', '॥ जय जिनेन्द्र ॥'];
export const biodataStart = (lang) => ({ lang, head: '', colour: '#9B1C31', values: [[], [], []], extra: [] });
export async function biodata(v, photo) {
  const [title, ...parts] = BIO[v.lang]; const rtl = v.lang === 'ur';
  await fontsFor(JSON.stringify(v) + JSON.stringify(BIO[v.lang]));
  const p = new Paper(); const c = v.colour; const gold = '#C9A24B';
  p.top = 74; p.foot = 74; p.left = 84; p.wide = PW - 168;
  p.setBack((g) => { // a double frame with corners
    g.fillStyle = '#FFFDF8'; g.fillRect(0, 0, PW, PH);
    g.strokeStyle = c; g.lineWidth = 5; g.strokeRect(26, 26, PW - 52, PH - 52);
    g.strokeStyle = gold; g.lineWidth = 1.5; g.strokeRect(37, 37, PW - 74, PH - 74);
    [[37, 37, 1, 1], [PW - 37, 37, -1, 1], [37, PH - 37, 1, -1], [PW - 37, PH - 37, -1, -1]].forEach(([x, y, a, b]) => {
      g.save(); g.translate(x, y); g.scale(a, b);
      g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(46, 0); g.quadraticCurveTo(14, 14, 0, 46); g.fill();
      g.strokeStyle = gold; g.lineWidth = 2; [58, 70].forEach((r) => { g.beginPath(); g.moveTo(r, 0); g.quadraticCurveTo(r * 0.3, r * 0.3, 0, r); g.stroke(); }); g.fillStyle = gold; g.beginPath(); g.arc(30, 30, 4, 0, 7); g.fill(); g.restore();
    });
  });
  p.y = 74;
  if (v.head) p.text(v.head, { size: 19, weight: 600, colour: c, align: 'center', after: 2 });
  p.text(title, { size: 30, weight: 700, colour: c, align: 'center', after: 4 });
  p.box(PW / 2 - 60, p.y, 120, 2, gold); p.y += 16;
  let near = 0; // the photo stands beside the first lines
  if (photo) { near = p.y + 196; p.g.strokeStyle = gold; p.g.lineWidth = 2; const x = rtl ? p.left : p.left + p.wide - 146; p.g.strokeRect(x - 4, p.y + 2, 154, 188); p.photo(photo, x, p.y + 6, 146, 180); }
  const beside = () => (p.n === 0 && p.y < near ? 172 : 0);
  const row = (name, value) => {
    const cut = beside(); const w = p.wide - cut; const x = p.left + (rtl ? cut : 0); const a = Math.min(200, w * 0.4);
    p.need(p.tall(value, w - a - 22, { size: 15, weight: 500 })); const y = p.y; const n = p.n;
    p.text(name, { x: rtl ? x + w - a : x, w: a, size: 15, colour: '#5A5148', rtl: false }); const end = p.y;
    p.go(n, y); p.text(':', { x: rtl ? x + w - a - 16 : x + a + 4, w: 10, size: 15 });
    p.go(n, y); p.text(value, { x: rtl ? x : x + a + 20, w: w - a - 22, size: 15, weight: 500, align: rtl && !/[\u0600-\u06ff]/.test(value) ? 'end' : 'start' });
    p.y = Math.max(p.y, p.n === n ? end : 0) + 5;
  };
  parts.forEach(([name, labels], i) => {
    const rows = labels.map((l, j) => [l, (v.values[i]?.[j] || '').trim()]).concat(i === 1 ? v.extra.map((e) => [(e.a || '').trim(), (e.b || '').trim()]) : []).filter(([, x]) => x);
    if (!rows.length) return;
    if (i && p.n === 0 && p.y < near) p.y = near;
    p.need(80); p.y += i ? 14 : 0;
    const cut = beside(); const w = p.wide - cut; p.box(p.left + (rtl ? cut : 0), p.y, w, rtl ? 36 : 32, c, 6); const y = p.y; p.y += rtl ? 0 : 5;
    p.text(name, { x: p.left + (rtl ? cut : 0) + 14, w: w - 28, size: 15, weight: 600, colour: '#FFFFFF' }); p.y = y + (rtl ? 46 : 42);
    rows.forEach(([a, b]) => row(a, b));
  });
  return p;
}

/* ---------- applications ---------- */
const showDate = (s) => (/^\d{4}-\d\d-\d\d$/.test(s || '') ? s.split('-').reverse().join('/') : s);
export function letterText(id, lang, v) {
  const l = LETTERS.find((x) => x.id === id);
  const put = (t) => t.replace(/\{(\w+)\}/g, (_, k) => showDate((v[k] || '').trim()) || '____________');
  const [to, subject, body] = l[lang].map(put);
  return { to, subject, body };
}
export async function letter({ lang, to, subject, body, name, date }) {
  await fontsFor(to + subject + body + name);
  const [dateWord, subjectWord, toWord, end] = ENDS[lang];
  const p = new Paper(); const o = { size: 15.5 }; p.left = 76; p.wide = PW - 152; p.top = 76; p.y = 76;
  p.text(`${dateWord}: ${showDate(date)}`, { ...o, align: 'end', after: 10 });
  p.text(`${toWord}\n${to}`, { ...o, after: 20 });
  p.text(`${subjectWord}: ${subject}`, { ...o, weight: 600, after: 18 });
  p.text(body, { ...o, after: 26 });
  p.need(110); p.text(end, { ...o, align: 'end', after: 44 }); p.text(name || '____________', { ...o, weight: 600, align: 'end' });
  return p;
}
