import { PH, PW, fitted, fontsFor, inkOn } from './paper';

/* Ten resume designs. Each one works with a photo and without. */
export const RESUMES = [
  ['side', 'Side colour', '#1F3A5F'], ['top', 'Colour on top', '#5B3DF5'], ['right', 'Right column', '#0B6B4F'], ['classic', 'Classic', '#15132B'], ['line', 'Time line', '#A34E00'],
  ['pill', 'Rounded heads', '#9B1C31'], ['twin', 'Two columns', '#1457A8'], ['curve', 'Curve', '#B8246F'], ['table', 'Tables', '#15132B'], ['dark', 'Dark top', '#0A7280'],
];
export const JOBS = { name: '', title: '', phone: '', mail: '', address: '', about: '', study: [{}], work: [{}], skills: '', langs: '', more: '', father: '', dob: '', gender: '', marital: '', declare: false, extra: [], sign: '', zoom: 1, design: 'side', colour: '#1F3A5F' };
export const SAMPLE_JOB = {
  ...JOBS, name: 'Rahul Patil', title: 'Accountant', phone: '98000 00001', mail: 'rahul@example.com', address: 'Rajapeth, Amravati', about: 'I keep accounts for small shops and like tidy work. I am looking for a full time post in Amravati.',
  study: [{ a: 'B.Com', b: 'City College, Amravati', c: '2022', d: '72%' }, { a: 'Class 12', b: 'Maharashtra Board', c: '2019', d: '68%' }], work: [{ a: 'Accounts assistant', b: 'Patil Traders', c: '2022 to 2024', d: 'Daily entries in Tally, GST bills and bank work.' }, { a: 'Computer operator', b: 'Shree Services', c: '2020 to 2022', d: 'Typing, forms and customer help.' }],
  skills: 'Tally, MS Excel, Typing, GST', langs: 'Marathi, Hindi, English', father: 'Suresh Patil', dob: '12/04/2001', gender: 'Male', marital: 'Single', declare: true,
};
const G = '#5A5770'; const K = '#1B1930';
const list = (v) => String(v || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
const full = (rows) => (rows || []).filter((r) => Object.values(r).some((x) => x && String(x).trim()));
const mix = (hex, k) => `#${[1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16); return Math.round(c + (255 - c) * k).toString(16).padStart(2, '0'); }).join('')}`;

// How a heading looks: h(p, words).
const HEAD = {
  rule: (c) => (p, t) => { p.need(70); p.y += 14 * p.z; p.text(t, { size: 15, weight: 700, colour: c }); p.y += 3 * p.z; p.line(c, undefined, undefined, 1.6); p.y += 9 * p.z; },
  pill: (c) => (p, t) => { p.need(80); p.y += 14 * p.z; const y = p.y; p.g.font = p.font({ size: 14, weight: 600 }); p.box(p.left, y, p.g.measureText(t).width + 34, 30, c, 15); p.y = y + 4.5; p.text(t, { x: p.left + 17, size: 14, weight: 600, colour: inkOn(c) }); p.y = y + 40; },
  bar: (c) => (p, t) => { p.need(70); p.y += 14 * p.z; p.box(p.left, p.y + 2, 5, 19, c); p.text(t, { x: p.left + 15, size: 15.5, weight: 700, colour: K }); p.y += 8 * p.z; },
  centre: (c) => (p, t) => { p.need(76); p.y += 16 * p.z; const y = p.y; const o = { size: 16, weight: 600, colour: c, align: 'center' }; p.g.font = p.font(o); const w = p.g.measureText(t).width / 2 + 18; p.text(t, o); const m = p.left + p.wide / 2; const side = p.wide / 2 - w; p.box(p.left, y + 11, side, 1, mix(c, 0.55)); p.box(m + w, y + 11, side, 1, mix(c, 0.55)); p.y += 8; },
  label: (c) => (p, t) => { p.need(74); p.y += 16; const y = p.y; const n = p.n; p.line('#D8D5E8', 60, PW - 120, 1); p.y += 12; const at = p.y; p.text(t, { x: 60, w: 128, size: 14.5, weight: 700, colour: c }); p.go(n, at); return y; },
  fill: (c) => (p, t) => { p.need(76); p.y += 14; const y = p.y; p.box(p.left, y, p.wide, 28, mix(c, 0.86)); p.y = y + 3; p.text(t, { x: p.left + 12, size: 14.5, weight: 700, colour: c }); p.y = y + 38; },
};

function facts(v) {
  return {
    name: (v.name || '').trim() || 'Your name', title: (v.title || '').trim(), about: (v.about || '').trim(), contacts: [v.phone, v.mail, v.address].map((x) => (x || '').trim()).filter(Boolean),
    study: full(v.study), work: full(v.work), skills: list(v.skills), langs: list(v.langs), more: list(v.more),
    own: [["Father's name", v.father], ['Date of birth', v.dob], ['Gender', v.gender], ['Marital status', v.marital]].map(([a, b]) => [a, (b || '').trim()]).filter(([, b]) => b), declare: v.declare, extra: (v.extra || []).map((e) => ({ a: (e.a || '').trim(), b: (e.b || '').trim() })).filter((e) => e.b),
  };
}
function row(p, big, right, small, long, dot) {
  p.need(46); const y = p.y;
  if (dot) { const g = p.g; g.fillStyle = dot; g.beginPath(); g.arc(p.left - 21, y + 10.5, 5, 0, 7); g.fill(); }
  if (right) { p.text(right, { size: 12.5, colour: G, align: 'end' }); p.y = y; }
  p.text(big, { size: 14, weight: 600, w: p.wide - (right ? 130 : 0) }); if (!big) p.y = y + 20;
  if (small) p.text(small, { size: 13, colour: G });
  if (long) p.text(long, { size: 13 });
  p.y += 9 * p.z;
}
function grid(p, c, heads, rows, parts) {
  const xs = parts.map((_, i) => p.left + p.wide * parts.slice(0, i).reduce((a, b) => a + b, 0));
  const one = (cells, top) => {
    const o = { size: 12.5, weight: top ? 600 : 400, colour: top ? c : K };
    const h = Math.max(...cells.map((t, i) => p.tall(t || ' ', p.wide * parts[i] - 16, o))) + 12; p.need(h); const y = p.y; const n = p.n;
    if (top) p.box(p.left, y, p.wide, h, mix(c, 0.9));
    cells.forEach((t, i) => { p.go(n, y + 6); p.text(t, { ...o, x: xs[i] + 8, w: p.wide * parts[i] - 16 }); });
    p.g.strokeStyle = '#8D8AA3'; p.g.lineWidth = 1; cells.forEach((_, i) => p.g.strokeRect(xs[i], y, p.wide * parts[i], h)); p.go(n, y + h);
  };
  if (heads) one(heads, true); rows.forEach((r) => one(r));
  p.y += 6;
}
// The parts of a resume, one after another. only: which ones.
function parts(p, d, head, only, o = {}) {
  const line = (items) => p.text(items.join(', '), { size: 13.5, after: 4 });
  const to = {
    about: () => d.about && (head(p, 'About me'), p.text(d.about, { size: 13.5, after: 4 })),
    work: () => d.work.length > 0 && (head(p, 'Experience'), o.table ? grid(p, o.table, ['Post', 'Company', 'Years', 'Work'], d.work.map((r) => [r.a, r.b, r.c, r.d]), [0.24, 0.25, 0.17, 0.34]) : d.work.forEach((r) => row(p, r.a || '', r.c, r.b, r.d, o.dot))),
    study: () => { if (d.study.length) { head(p, 'Education'); o.table ? grid(p, o.table, ['Course', 'School, college or board', 'Year', 'Marks'], d.study.map((r) => [r.a, r.b, r.c, r.d]), [0.27, 0.41, 0.16, 0.16]) : d.study.forEach((r) => row(p, r.a || '', r.c, [r.b, r.d].filter(Boolean).join(', '), '', o.dot)); } d.extra.forEach((e) => { head(p, e.a || 'Other'); e.b.split('\n').filter((t) => t.trim()).forEach((t, _, all) => { if (all.length > 1) { p.need(22); const y = p.y; p.g.fillStyle = K; p.g.beginPath(); p.g.arc(p.left + 4, y + 10, 2, 0, 7); p.g.fill(); p.text(t.trim(), { size: 13, x: p.left + 14, w: p.wide - 14, after: 1 }); } else p.text(t, { size: 13.5 }); }); p.y += 4; }); },
    skills: () => d.skills.length > 0 && (head(p, 'Skills'), line(d.skills)), langs: () => d.langs.length > 0 && (head(p, 'Languages'), line(d.langs)), more: () => d.more.length > 0 && (head(p, 'Other'), line(d.more)),
    own: () => d.own.length > 0 && (head(p, 'Personal details'), o.table ? grid(p, o.table, null, d.own, [0.32, 0.68]) : d.own.forEach(([a, b]) => { p.need(24); const y = p.y; const n = p.n; p.text(a, { size: 13, colour: G, w: 140 }); p.go(n, y); p.text(b, { size: 13.5, x: p.left + 146, w: p.wide - 146, after: 3 }); })),
    declare: () => {
      if (!d.declare) return; const gone = p.left; const w = p.wide; if (o.label) { p.left = 60; p.wide = PW - 120; }
      p.need(100); p.y += 16 * p.z; p.text('I declare that the details above are true to the best of my knowledge.', { size: 13, after: 30 });
      const y = p.y; const n = p.n; const tight = p.wide < 560; p.text(`Date and place: ${'_'.repeat(tight ? 14 : 20)}`, { size: 13, colour: G, after: tight ? (d.sign ? 34 : 16) : 0 }); if (!tight) p.go(n, y); if (d.sign) { const z = Math.min(130 / d.sign.width, 40 / d.sign.height); const w1 = d.sign.width * z; const h1 = d.sign.height * z; p.g.drawImage(d.sign, tight ? p.left + 78 : p.left + p.wide - 20 - w1, p.y + 14 - h1, w1, h1); } p.text(`Signature: ${'_'.repeat(tight ? 18 : 20)}`, { size: 13, colour: G, align: tight ? 'start' : 'end' }); p.left = gone; p.wide = w;
    },
  };
  only.forEach((k) => to[k]());
}
const ALL = ['about', 'work', 'study', 'skills', 'langs', 'own', 'more', 'declare'];
// Short lists in a narrow column.
function column(p, d, ink, items = ['contacts', 'skills', 'langs', 'more'], line = ink) {
  const names = { contacts: 'Contact', skills: 'Skills', langs: 'Languages', more: 'Other', own: 'Personal' };
  items.forEach((k) => {
    const l = k === 'own' ? d.own.map(([a, b]) => `${a}: ${b}`) : d[k]; if (!l.length) return;
    p.y += 14; p.text(names[k], { size: 14.5, weight: 700, colour: line }); p.y += 3; p.line(line, undefined, undefined, 1.2); p.y += 8; l.forEach((i) => p.text(i, { size: 12.5, colour: ink, after: 5 }));
  });
}
const ring = (p, photo, x, y, r, colour, w = 5) => { p.photo(photo, x - r, y - r, r * 2, r * 2, r); const g = p.g; g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); g.arc(x, y, r + w / 2, 0, 7); g.stroke(); };

const DRAW = {
  side(p, d, c, photo) {
    const S = 252; const ink = inkOn(c);
    p.setBack((g) => { g.fillStyle = c; g.fillRect(0, 0, S, PH); }); p.left = 28; p.wide = S - 52; p.y = 44;
    if (photo) { p.photo(photo, 56, 44, 140, 140, 70); p.y = 206; }
    column(p, d, ink, ['contacts', 'skills', 'langs', 'own', 'more']);
    p.left = S + 34; p.wide = PW - S - 78; p.go(0, 48);
    p.text(d.name, { size: 32, weight: 700, colour: c }); if (d.title) p.text(d.title, { size: 16, colour: G, weight: 500 }); p.y += 8;
    parts(p, d, HEAD.rule(c), ['about', 'work', 'study', 'declare']);
  },
  top(p, d, c, photo) {
    const ink = inkOn(c); const w = p.wide - (photo ? 134 : 0); const line = d.contacts.join('   |   ');
    const high = Math.max(74 + p.tall(d.name, w, { size: 32, weight: 700 }) + (d.title ? 26 : 0) + p.tall(line, w, { size: 12.5 }), photo ? 158 : 0);
    p.box(0, 0, PW, high, c); if (photo) p.photo(photo, PW - 170, (high - 118) / 2, 110, 118, 12);
    p.y = 38; p.text(d.name, { size: 32, weight: 700, colour: ink, w }); if (d.title) p.text(d.title, { size: 16, weight: 500, colour: ink, w }); p.y += 6; p.text(line, { size: 12.5, colour: ink, w }); p.y = high + 8;
    parts(p, d, HEAD.rule(c), ALL);
  },
  right(p, d, c, photo) {
    const S = 236; p.setBack((g, n) => { g.fillStyle = mix(c, 0.9); g.fillRect(PW - S, 0, S, PH); g.fillStyle = c; g.fillRect(0, 0, PW, n ? 8 : 14); });
    p.left = PW - S + 26; p.wide = S - 52; p.y = 52; if (photo) { p.photo(photo, p.left, 52, p.wide, 200, 14); p.y = 264; }
    column(p, d, K, ['contacts', 'skills', 'langs', 'own', 'more'], c);
    p.left = 48; p.wide = PW - S - 84; p.go(0, 50); p.text(d.name, { size: 34, weight: 700, colour: c }); if (d.title) p.text(d.title, { size: 16, colour: G, weight: 500 }); p.y += 6;
    parts(p, d, HEAD.bar(c), ['about', 'work', 'study', 'declare']);
  },
  classic(p, d, c, photo) {
    p.face = 'serif'; p.left = 72; p.wide = PW - 144; p.y = 56; const w = p.wide - (photo ? 124 : 0);
    if (photo) { p.photo(photo, PW - 72 - 104, 54, 104, 124); p.g.strokeStyle = c; p.g.lineWidth = 1; p.g.strokeRect(PW - 72 - 104, 54, 104, 124); }
    const o = { align: photo ? 'start' : 'center', w };
    p.text(d.name, { ...o, size: 35, weight: 700, colour: c }); if (d.title) p.text(d.title, { ...o, size: 16.5, colour: G }); p.y += 6; p.text(d.contacts.join('   |   '), { ...o, size: 13, colour: K }); p.y = Math.max(p.y + 12, photo ? 192 : 0);
    p.line(c, undefined, undefined, 2); p.y += 4; p.line(c, undefined, undefined, 0.8); p.y += 4;
    parts(p, d, HEAD.centre(c), ALL);
  },
  line(p, d, c, photo) {
    p.y = 52; const x = photo ? 178 : 60; if (photo) ring(p, photo, 60 + 46, 106, 46, c, 4);
    p.text(d.name, { x, w: PW - 60 - x, size: 33, weight: 700, colour: c }); if (d.title) p.text(d.title, { x, w: PW - 60 - x, size: 16, colour: G, weight: 500 }); p.y += 4; p.text(d.contacts.join('   |   '), { x, w: PW - 60 - x, size: 12.5 }); p.y = Math.max(p.y, photo ? 164 : 0);
    p.left = 236; p.wide = PW - 60 - 236;
    const from = p.y + 36; parts(p, d, HEAD.label(c), ALL.slice(0, -1), { dot: c, label: true });
    p.pages.forEach(({ g }, n) => { const a = n ? 60 : from; const b = n === p.pages.length - 1 ? p.y : PH - 60; g.fillStyle = c; if (b > a) g.fillRect(214, a, 2, b - a); });
    parts(p, d, HEAD.label(c), ['declare'], { label: true });
  },
  pill(p, d, c, photo) {
    p.box(36, 34, PW - 72, 138, mix(c, 0.88), 26); p.y = 60; const x = photo ? 190 : 66; const w = PW - 60 - x; if (photo) ring(p, photo, 116, 103, 50, '#FFFFFF', 5);
    p.text(d.name, { x, w, size: 31, weight: 700, colour: c }); if (d.title) p.text(d.title, { x, w, size: 15.5, weight: 500 }); p.y += 2; p.text(d.contacts.join('   |   '), { x, w, size: 12.5, colour: G }); p.y = Math.max(p.y + 10, 180);
    parts(p, d, HEAD.pill(c), ALL);
  },
  twin(p, d, c, photo) {
    p.y = 46; const x = photo ? 196 : 176; const w = PW - 56 - x;
    if (photo) p.photo(photo, 56, 46, 120, 132, 16); else { p.box(56, 46, 100, 100, c, 18); p.y = 64; p.text(d.name.split(/\s+/).slice(0, 2).map((s) => [...s][0]).join('').toUpperCase(), { x: 56, w: 100, size: 42, weight: 700, colour: inkOn(c), align: 'center' }); p.y = 46; }
    p.text(d.name, { x, w, size: 32, weight: 700, colour: K }); if (d.title) p.text(d.title, { x, w, size: 16.5, weight: 600, colour: c }); p.y += 3; if (d.about) p.text(d.about, { x, w, size: 12.5, colour: G }); p.y = Math.max(p.y + 14, photo ? 194 : 162);
    p.line(c, 56, PW - 112, 3); p.y += 6; const from = p.y;
    p.left = PW - 56 - 208; p.wide = 208; column(p, d, K, ['contacts', 'skills', 'langs', 'own', 'more'], c);
    p.left = 56; p.wide = PW - 112 - 244; p.go(0, from); parts(p, d, HEAD.bar(c), ['work', 'study', 'declare']);
  },
  curve(p, d, c, photo) {
    p.setBack((g, n) => { g.fillStyle = mix(c, 0.82); g.beginPath(); g.arc(PW - 40, n ? -120 : -20, 300, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(PW + 20, n ? -170 : -70, 280, 0, 7); g.fill(); g.fillStyle = mix(c, 0.82); g.beginPath(); g.arc(-30, PH + 40, 120, 0, 7); g.fill(); });
    if (photo) ring(p, photo, PW - 142, 128, 74, '#FFFFFF', 7);
    p.y = 62; const w = 440; p.text(d.name, { size: 36, weight: 700, colour: c, w }); if (d.title) p.text(d.title, { size: 17, weight: 500, w }); p.y += 6; d.contacts.forEach((t) => p.text(t, { size: 13, colour: G, w })); p.y = Math.max(p.y + 8, 226);
    parts(p, d, HEAD.fill(c), ALL);
  },
  table(p, d, c, photo) {
    p.setBack((g) => { g.strokeStyle = c; g.lineWidth = 1.6; g.strokeRect(30, 30, PW - 60, PH - 60); }); p.left = 54; p.wide = PW - 108; p.y = 48; p.foot = 54;
    p.text('RESUME', { size: 21, weight: 700, colour: c, align: 'center' }); p.box(PW / 2 - 52, p.y, 104, 2, c); p.y += 16; const w = p.wide - (photo ? 128 : 0); const from = p.y;
    if (photo) { p.photo(photo, p.left + p.wide - 108, from, 108, 128); p.g.strokeStyle = '#8D8AA3'; p.g.strokeRect(p.left + p.wide - 108, from, 108, 128); }
    p.text(d.name, { size: 25, weight: 700, w }); if (d.title) p.text(d.title, { size: 15, colour: G, w }); d.contacts.forEach((t) => p.text(t, { size: 13, w })); p.y = Math.max(p.y, photo ? from + 134 : 0);
    parts(p, d, HEAD.fill(c), ['about', 'study', 'work', 'skills', 'langs', 'own', 'more', 'declare'], { table: c });
  },
  dark(p, d, c, photo) {
    p.box(0, 0, PW, 176, '#15132B'); p.box(0, 176, PW, 8, c); p.y = 46; const x = photo ? 214 : 60; const w = PW - 60 - x; if (photo) p.photo(photo, 60, 40, 130, 164, 10);
    p.text(d.name, { x, w, size: 34, weight: 700, colour: '#FFFFFF' }); if (d.title) p.text(d.title, { x, w, size: 16.5, weight: 600, colour: mix(c, 0.55) }); p.y += 4; p.text(d.contacts.join('   |   '), { x, w, size: 12.5, colour: '#DAD7EA' }); p.y = photo ? 214 : 196;
    parts(p, d, HEAD.rule(c), ALL);
  },
};
export async function resume(v, photo, k, sign) {
  await fontsFor(JSON.stringify({ ...v, photo: '', sign: '' }), true);
  const d = facts(v); d.sign = sign; const draw = DRAW[v.design] || DRAW[v.design === 'plain' ? 'classic' : 'side'];
  return fitted((p) => { draw(p, d, v.colour, photo); return p; }, k, v.zoom);
}

/** The same resume as lines for a Word file. */
export function resumeWords(v) {
  const d = facts(v); const c = v.colour; const out = [{ t: d.name, size: 24, bold: true, colour: c, after: 0 }]; const head = (t) => out.push({ t, size: 13, bold: true, colour: c, line: true, after: 5 });
  if (d.title) out.push({ t: d.title, size: 13, after: 2 }); out.push({ t: d.contacts.join('   |   '), size: 10.5, after: 8 }); if (d.about) { head('About me'); out.push({ t: d.about, after: 8 }); }
  if (d.work.length) { head('Experience'); d.work.forEach((r) => { out.push({ t: [r.a, r.b, r.c].filter(Boolean).join(', '), bold: true, after: 1 }); if (r.d) out.push({ t: r.d, after: 6 }); }); }
  if (d.study.length) { head('Education'); d.study.forEach((r) => out.push({ t: [r.a, r.b, r.c, r.d].filter(Boolean).join(', '), dot: true })); }
  d.extra.forEach((e) => { head(e.a || 'Other'); e.b.split('\n').filter((t) => t.trim()).forEach((t) => out.push({ t: t.trim(), dot: true })); });
  [['Skills', d.skills], ['Languages', d.langs], ['Other', d.more]].forEach(([n, l]) => { if (l.length) { head(n); out.push({ t: l.join(', '), after: 8 }); } });
  if (d.own.length) { head('Personal details'); d.own.forEach(([a, b]) => out.push({ t: `${a}: ${b}`, after: 2 })); }
  if (d.declare) out.push({ t: '' }, { t: 'I declare that the details above are true to the best of my knowledge.' }, { t: '' }, { t: 'Date and place: ____________________          Signature: ____________________' }); return out;
}
/** A letter that goes with the resume. */
export function coverText(v, post, firm) {
  const d = facts(v); const job = d.work[0]; const st = d.study[0]; const skills = d.skills.slice(0, 4);
  const to = `The Manager,\n${firm || '____________'}`; const subject = `Application for the post of ${post || d.title || '____________'}`;
  const body = ['Respected Sir/Madam,', `I would like to apply for the post of ${post || d.title || '____________'} in your company. My resume is attached with this letter.`, [st?.a ? `I have completed ${st.a}${st.b ? ` from ${st.b}` : ''}${st.c ? ` (${st.c})` : ''}.` : '', job?.a ? `I have worked as ${job.a}${job.b ? ` at ${job.b}` : ''}${job.c ? ` (${job.c})` : ''}.` : '', skills.length ? `I know ${skills.length > 1 ? `${skills.slice(0, -1).join(', ')} and ${skills[skills.length - 1]}` : skills[0]}.` : ''].filter(Boolean).join(' '), 'I will do the work given to me sincerely and on time. Please give me a chance to meet you for an interview.', `You can call me on ${v.phone || '____________'}. Thank you for your time.`].filter(Boolean).join('\n\n');
  return { to, subject, body };
}
