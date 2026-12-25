// Everything the app can do to a PDF, on the phone itself. pdf.js shows pages, pdf-lib writes them.
// A file travels as a Uint8Array; every change gives a new one, so "undo" is only the one before.

let reader = null;
export async function pdfjs() {
  reader = reader || Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')])
    .then(([m, w]) => { m.GlobalWorkerOptions.workerSrc = w.default; return m; });
  return reader;
}
const lib = () => import('@cantoo/pdf-lib');

/** { doc, close }. Throws 'locked' (needs a password), 'wrong' (not this one) or 'broken'. */
export async function openDoc(bytes, password) {
  const m = await pdfjs();
  const task = m.getDocument({ data: bytes.slice(), password });
  try { return { doc: await task.promise, close: () => task.destroy() }; } catch (e) {
    task.destroy();
    throw new Error(e?.name === 'PasswordException' ? (password ? 'wrong' : 'locked') : 'broken');
  }
}
export async function paint(page, canvas, width, turn = 0) {
  const rotation = (page.rotate + turn * 90) % 360;
  const base = page.getViewport({ scale: 1, rotation });
  let scale = width / base.width;
  const most = 12e6; // more pixels than this and small phones give up
  if (base.width * base.height * scale * scale > most) scale = Math.sqrt(most / (base.width * base.height));
  const viewport = page.getViewport({ scale, rotation });
  canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
  const task = page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport });
  return task;
}
export async function photoOf(doc, n, width, q = 0.85) {
  const page = await doc.getPage(n);
  const c = document.createElement('canvas');
  await (await paint(page, c, width)).promise;
  const blob = await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), 'image/jpeg', q));
  const out = { blob, width: c.width, height: c.height, size: page.getViewport({ scale: 1 }) };
  c.width = 0; // gives the memory back at once
  return out;
}

const load = async (bytes) => (await lib()).PDFDocument.load(bytes, { updateMetadata: false });
const done = (d) => d.save({ addDefaultPage: false });

/** Opens a locked file for good: the copy has no password. */
export async function unlock(bytes, password) {
  const { PDFDocument } = await lib();
  const old = await PDFDocument.load(bytes, { password });
  const d = await PDFDocument.create();
  (await d.copyPages(old, old.getPageIndices())).forEach((p) => d.addPage(p));
  return done(d);
}
export async function lock(bytes, password) {
  const d = await load(bytes);
  d.encrypt({ userPassword: password, ownerPassword: password, permissions: { printing: 'highResolution', copying: true, modifying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true } });
  return d.save();
}

/** order: [{ from: page index, turn: quarter turns }]. Leaving a page out removes it. */
export async function arrange(bytes, order) {
  const { PDFDocument, degrees } = await lib();
  const old = await load(bytes);
  const turn = (p, t) => { if (t) p.setRotation(degrees((p.getRotation().angle + t * 90 + 360) % 360)); };
  if (order.length === old.getPageCount() && order.every((o, i) => o.from === i)) { // only turned: the file keeps its links and forms
    order.forEach((o) => turn(old.getPage(o.from), o.turn));
    return done(old);
  }
  // A new file, so that nothing of a removed page stays hidden inside.
  const d = await PDFDocument.create();
  (await d.copyPages(old, order.map((o) => o.from))).forEach((p, i) => { d.addPage(p); turn(p, order[i].turn); });
  return done(d);
}
export async function joinPdf(bytes, more, at) {
  const d = await load(bytes); const from = await load(more);
  (await d.copyPages(from, from.getPageIndices())).forEach((p, i) => d.insertPage(at + i, p));
  return done(d);
}
const A4 = [595.28, 841.89];
export async function addPhotos(bytes, photos, at) {
  const d = await load(bytes);
  let i = at;
  for (const { blob, width, height } of photos) {
    const img = await d.embedJpg(await blob.arrayBuffer());
    const [W, H] = width > height ? [A4[1], A4[0]] : A4;
    const p = d.insertPage(i, [W, H]);
    const k = Math.min((W - 28) / width, (H - 28) / height);
    p.drawImage(img, { x: (W - width * k) / 2, y: (H - height * k) / 2, width: width * k, height: height * k });
    i += 1;
  }
  return done(d);
}

/* ---------- writing on pages ---------- */

const FONT = "Poppins, 'Noto Nastaliq Urdu', 'Noto Sans Devanagari', sans-serif";
export const LINE = 1.45;
/** Words as a picture: any language and any letter then looks the same everywhere. */
export async function wordsPicture(text, { size, colour, bold, alpha = 1 }) {
  await document.fonts?.load(`${bold ? 600 : 400} 20px Poppins`).catch(() => {});
  const k = Math.max(2, Math.min(6, 90 / size));
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `${bold ? 600 : 400} ${size * k}px ${FONT}`;
  const lines = text.split('\n');
  g.font = font;
  const w = Math.max(1, ...lines.map((l) => g.measureText(l).width)) + size * k * 0.3;
  c.width = Math.ceil(w); c.height = Math.ceil(lines.length * size * k * LINE);
  g.font = font; g.fillStyle = colour; g.globalAlpha = alpha; g.textBaseline = 'middle';
  lines.forEach((l, i) => { const rtl = /[\u0600-\u06ff]/.test(l); g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = rtl ? 'right' : 'left'; g.fillText(l, rtl ? c.width - size * k * 0.15 : size * k * 0.15, (i + 0.5) * size * k * LINE); });
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: c.width / k, height: c.height / k };
}
export const textBox = (text, size, bold) => { const g = document.createElement('canvas').getContext('2d'); g.font = `${bold ? 600 : 400} ${size}px ${FONT}`; const l = text.split('\n'); return { w: Math.max(size * 0.6, ...l.map((x) => g.measureText(x).width)) + size * 0.3, h: l.length * size * LINE }; };

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
/* A page as the eye sees it (turned pages too) measures 1 across; heights use the same unit. This puts such a place onto the paper. */
function placer(doc, page) {
  const v = page.getViewport({ scale: 1 });
  return { W: v.width, at: (x, y) => v.convertToPdfPoint(x * v.width, y * v.width), angle: page.rotate };
}
/** items: { page (from 1), kind: 'pen' | 'mark' | 'box' | 'text' | 'pic', ... } */
export async function writeOn(bytes, doc, items) {
  const { rgb, degrees, BlendMode, LineCapStyle } = await lib();
  const d = await load(bytes);
  for (const it of items) {
    const p = d.getPage(it.page - 1);
    const { W, at, angle } = placer(doc, await doc.getPage(it.page));
    const pic = async (img, x, y, w, h) => { const [px, py] = at(x, y + h); p.drawImage(img, { x: px, y: py, width: w * W, height: h * W, rotate: degrees(angle) }); };
    if (it.kind === 'pen' || it.kind === 'mark') {
      const path = it.pts.map(([x, y], i) => { const [a, b] = at(x, y); return `${i ? 'L' : 'M'}${a.toFixed(2)} ${(-b).toFixed(2)}`; }).join('') + (it.pts.length === 1 ? 'l0.01 0' : '');
      p.drawSvgPath(path, { x: 0, y: 0, borderColor: rgb(...hex(it.colour)), borderWidth: it.width * W, borderLineCap: LineCapStyle.Round, ...(it.kind === 'mark' ? { borderOpacity: 0.45, blendMode: BlendMode.Multiply } : {}) });
    } else if (it.kind === 'box') {
      const [x, y] = at(it.x, it.y + it.h);
      p.drawRectangle({ x, y, width: it.w * W, height: it.h * W, rotate: degrees(angle), color: rgb(...hex(it.colour)) });
    } else if (it.kind === 'text') {
      if (!it.text.trim()) continue;
      const t = await wordsPicture(it.text, { size: it.size * W, colour: it.colour, bold: it.bold });
      await pic(await d.embedPng(t.bytes), it.x, it.y, t.width / W, t.height / W);
    } else if (it.kind === 'pic') {
      const b = new Uint8Array(await (await fetch(it.src)).arrayBuffer());
      await pic(it.src.startsWith('data:image/png') ? await d.embedPng(b) : await d.embedJpg(b), it.x, it.y, it.w, it.w * it.ratio);
    }
  }
  const out = await done(d);
  const covered = new Set(items.filter((i) => i.kind === 'box').map((i) => i.page));
  return covered.size ? flattenPages(out, covered) : out;
}
/* A white box alone would leave the words under it in the file, where anyone can copy them. Such a page becomes a photo. */
async function flattenPages(bytes, which) {
  const { PDFDocument } = await lib();
  const from = await load(bytes); const d = await PDFDocument.create();
  const { doc, close } = await openDoc(bytes);
  try {
    for (let n = 1; n <= doc.numPages; n += 1) {
      if (which.has(n)) {
        const s = (await doc.getPage(n)).getViewport({ scale: 1 });
        const { blob } = await photoOf(doc, n, Math.min(2400, (s.width / 72) * 200), 0.88);
        d.addPage([s.width, s.height]).drawImage(await d.embedJpg(await blob.arrayBuffer()), { x: 0, y: 0, width: s.width, height: s.height });
      } else d.addPage((await d.copyPages(from, [n - 1]))[0]);
    }
  } finally { close(); }
  return done(d);
}
export async function numberPages(bytes, doc) {
  const { degrees } = await lib();
  const d = await load(bytes);
  for (let n = 1; n <= doc.numPages; n += 1) {
    const { W, at, angle } = placer(doc, await doc.getPage(n));
    const H = (await doc.getPage(n)).getViewport({ scale: 1 }).height / W;
    const t = await wordsPicture(`${n} / ${doc.numPages}`, { size: W * 0.018, colour: '#15132B' });
    const [x, y] = at(0.5 - t.width / W / 2, H - 0.022);
    d.getPage(n - 1).drawImage(await d.embedPng(t.bytes), { x, y, width: t.width, height: t.height, rotate: degrees(angle) });
  }
  return done(d);
}
export async function watermark(bytes, doc, text) {
  const { degrees } = await lib();
  const d = await load(bytes);
  const t = await wordsPicture(text, { size: 60, colour: '#8A8799', bold: true, alpha: 0.32 });
  const img = await d.embedPng(t.bytes);
  for (let n = 1; n <= doc.numPages; n += 1) {
    const page = await doc.getPage(n);
    const { W, at, angle } = placer(doc, page);
    const H = page.getViewport({ scale: 1 }).height / W;
    const slope = Math.atan2(H, 1); // from corner to corner
    const w = Math.min(0.8, Math.hypot(1, H) * 0.72); const h = (w * t.height) / t.width;
    const c = Math.cos(slope); const s = Math.sin(slope);
    const [x, y] = at(0.5 - (w / 2) * c + (h / 2) * s, H / 2 + (w / 2) * s + (h / 2) * c);
    d.getPage(n - 1).drawImage(img, { x, y, width: w * W, height: h * W, rotate: degrees(angle + (slope * 180) / Math.PI) });
  }
  return done(d);
}
/** Two or four pages on every A4 sheet. */
export async function sheets(bytes, many) {
  const { PDFDocument, degrees } = await lib();
  const old = await load(bytes);
  const d = await PDFDocument.create();
  const src = old.getPages();
  const all = await d.embedPages(src);
  const [W, H] = many === 2 ? [A4[1], A4[0]] : A4;
  const cols = 2; const rows = many === 2 ? 1 : 2; const edge = 16; const gap = 12;
  const cw = (W - 2 * edge - gap * (cols - 1)) / cols; const ch = (H - 2 * edge - gap * (rows - 1)) / rows;
  let sheet;
  all.forEach((p, i) => {
    if (i % many === 0) sheet = d.addPage([W, H]);
    const r = ((src[i].getRotation().angle % 360) + 360) % 360; const lie = r === 90 || r === 270;
    const w0 = lie ? p.height : p.width; const h0 = lie ? p.width : p.height;
    const k = Math.min(cw / w0, ch / h0); const w = w0 * k; const h = h0 * k;
    const x = edge + (i % cols) * (cw + gap) + (cw - w) / 2; const y = H - edge - Math.floor((i % many) / cols) * (ch + gap) - ch + (ch - h) / 2;
    const [ox, oy] = r === 90 ? [x, y + h] : r === 180 ? [x + w, y + h] : r === 270 ? [x + w, y] : [x, y];
    sheet.drawPage(p, { x: ox, y: oy, xScale: k, yScale: k, rotate: degrees(-r) });
  });
  return done(d);
}
/** Pages become photos of themselves: much smaller for scans. dots: pixels for one inch. */
export async function squeeze(doc, dots, q, step) {
  const { PDFDocument } = await lib();
  const d = await PDFDocument.create();
  for (let n = 1; n <= doc.numPages; n += 1) {
    step?.(n);
    const page = await doc.getPage(n);
    const s = page.getViewport({ scale: 1 });
    const { blob } = await photoOf(doc, n, Math.min(2400, (s.width / 72) * dots), q);
    d.addPage([s.width, s.height]).drawImage(await d.embedJpg(await blob.arrayBuffer()), { x: 0, y: 0, width: s.width, height: s.height });
  }
  return done(d);
}

/* ---------- finding words ---------- */

export async function textOf(doc, n) {
  const page = await doc.getPage(n);
  const { items } = await page.getTextContent();
  let text = ''; const parts = [];
  items.forEach((i) => { if (typeof i.str !== 'string') return; parts.push({ from: text.length, item: i }); text += i.str + (i.hasEOL ? '\n' : ''); });
  return { text, parts, page };
}
/** Places of a word on one page, as { x, y, w, h } in parts of the page's width and height. */
export function placesOf({ text, parts, page }, word) {
  const out = []; const v = page.getViewport({ scale: 1 }); const low = text.toLowerCase(); const q = word.toLowerCase();
  for (let i = low.indexOf(q); i >= 0 && out.length < 200; i = low.indexOf(q, i + q.length)) {
    const boxes = [];
    parts.forEach(({ from, item }) => {
      const a = Math.max(i, from); const b = Math.min(i + q.length, from + item.str.length);
      if (a >= b || !item.str.length) return;
      const [m0, m1, , , e, f] = item.transform; const len = Math.hypot(m0, m1) || 1; const ux = m0 / len; const uy = m1 / len;
      const h = item.height || len; const x0 = (item.width * (a - from)) / item.str.length; const x1 = (item.width * (b - from)) / item.str.length;
      const p = [[x0, -h * 0.22], [x1, -h * 0.22], [x1, h * 0.95], [x0, h * 0.95]].map(([x, y]) => v.convertToViewportPoint(e + ux * x - uy * y, f + uy * x + ux * y));
      const xs = p.map((c) => c[0]); const ys = p.map((c) => c[1]);
      boxes.push({ x: Math.min(...xs) / v.width, y: Math.min(...ys) / v.height, w: (Math.max(...xs) - Math.min(...xs)) / v.width, h: (Math.max(...ys) - Math.min(...ys)) / v.height });
    });
    if (boxes.length) out.push(boxes);
  }
  return out;
}
