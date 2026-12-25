// What the photo tools do to a picture. Places and sizes are parts of the photo (0 to 1), so a small preview and the full photo come out the same.
import { cutFrame, findPerson, frameInk, newCanvas, paintBehind, touchUp } from './cutout';
import { Paper, inkOn } from './paper';
import { clean } from './scan';

const C = (w, h, fill) => { const c = newCanvas(w, h); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; if (fill) { g.fillStyle = fill; g.fillRect(0, 0, c.width, c.height); } return [c, g]; };
const blobOf = (c, type, q) => new Promise((ok, no) => { c.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), type, q); });
const isHeic = (f) => /hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || '');
/** Opens a photo, also one from an iPhone (HEIC). See-through parts stay so. */
export async function openPhoto(file, most = 4000) {
  let f = file; if (isHeic(file)) { const { default: heic } = await import('heic2any'); f = await heic({ blob: file, toType: 'image/jpeg', quality: 0.95 }); if (Array.isArray(f)) [f] = f; }
  const url = URL.createObjectURL(f);
  try { const i = new Image(); i.src = url; await i.decode(); const W = i.naturalWidth || 1000; const H = i.naturalHeight || 1000; const k = Math.min(1, most / Math.max(W, H)); const [c, g] = C(W * k, H * k); g.drawImage(i, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(url); }
}
export const smaller = (c, most) => { const k = most / Math.max(c.width, c.height); return k >= 1 ? c : cutFrame2(c, c.width * k, c.height * k); };
function cutFrame2(src, w, h) { let s = src; while (s.width / w > 2 && s.width > 64) { const [a, g] = C(s.width / 2, s.height / 2); g.drawImage(s, 0, 0, a.width, a.height); s = a; } const [c, g] = C(w, h); g.drawImage(s, 0, 0, c.width, c.height); return c; }
const onWhite = (c) => { const [o, g] = C(c.width, c.height, '#fff'); g.drawImage(c, 0, 0); return o; };
export const asJpg = (c, q = 0.95) => blobOf(onWhite(c), 'image/jpeg', q);
export const asPng = (c) => blobOf(c, 'image/png');
export const asWebp = async (c) => { const b = await blobOf(c, 'image/webp', 0.9); if (b.type !== 'image/webp') throw new Error('webp'); return b; };
export async function asIco(c) { // a square 256 picture inside an .ico
  const s = Math.max(c.width, c.height); const [q, g] = C(256, 256); const k = 256 / s; g.drawImage(c, (256 - c.width * k) / 2, (256 - c.height * k) / 2, c.width * k, c.height * k); const p = new Uint8Array(await (await asPng(q)).arrayBuffer()); const h = new DataView(new ArrayBuffer(22)); h.setUint16(2, 1, true); h.setUint16(4, 1, true); h.setUint16(10, 1, true); h.setUint16(12, 32, true); h.setUint32(14, p.length, true); h.setUint32(18, 22, true); return new Blob([h.buffer, p], { type: 'image/x-icon' });
}
/** A JPEG of at most max KB and at least min KB. The picture is made smaller only when it would look bad otherwise. */
export async function toKb(canvas, min, max, fixed) {
  const most = max * 1024; let c = onWhite(canvas); let best = null; let q = 0.95;
  for (let n = 0; n < 14 && !best; n += 1) {
    let lo = fixed ? 0.04 : 0.5; let hi = 0.96; const low = await blobOf(c, 'image/jpeg', lo);
    if (low.size <= most) { best = low; q = lo; const top = await blobOf(c, 'image/jpeg', hi); if (top.size <= most) best = top; else for (let i = 0; i < 7; i += 1) { const m = (lo + hi) / 2; const b = await blobOf(c, 'image/jpeg', m); if (b.size <= most) { best = b; lo = m; q = m; } else hi = m; } }
    else if (fixed) return null; else c = cutFrame2(c, c.width * Math.min(0.85, Math.sqrt(most / low.size)), c.height * Math.min(0.85, Math.sqrt(most / low.size)));
  }
  if (!best) return null; let lack = Math.ceil(min * 1024 + 60 - best.size);
  if (lack > 0) { const old = new Uint8Array(await best.arrayBuffer()); const parts = [old.slice(0, 2)]; while (lack > 0) { const n = Math.min(60000, Math.max(8, lack)); const note = new Uint8Array(n + 4).fill(32); note.set([0xff, 0xfe, (n + 2) >> 8, (n + 2) & 255]); parts.push(note); lack -= n + 4; } best = new Blob([...parts, old.slice(2)], { type: 'image/jpeg' }); }
  return { blob: best, w: c.width, h: c.height, q };
}

// Dark ink on clean white paper, cut to the ink.
export function inkOnly(src) { const s = smaller(src, 1800); const o = clean(s.getContext('2d').getImageData(0, 0, s.width, s.height), 'clean'); const c = newCanvas(o.width, o.height); c.getContext('2d').putImageData(new ImageData(o.data, o.width, o.height), 0, 0); const at = frameInk(c, 3); if (!at) return c; const w = at.h * 3; return cutFrame(c, at, Math.min(1400, w), Math.min(1400, w) / 3); }
export function inkOf(src, colour) { const s = inkOnly(src); const g = s.getContext('2d'); const d = g.getImageData(0, 0, s.width, s.height); const p = d.data; const c = colour ? [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)) : null; for (let i = 0; i < p.length; i += 4) { const y = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; p[i + 3] = Math.max(0, Math.min(255, (235 - y) * 1.6)); if (c) { [p[i], p[i + 1], p[i + 2]] = c; } } g.putImageData(d, 0, 0); return s; }

/* ---------- shape ---------- */
export const middle = (c, r) => ({ x: c.width / 2, y: c.height / 2, h: Math.min(c.height, c.width / r) });
export function fitTo(src, w, h, fit, at, colour = '#FFFFFF') {
  if (fit === 'cut') return cutFrame(src, at || middle(src, w / h), w, h, colour);
  const [c, g] = C(w, h, colour); if (fit === 'stretch') { g.drawImage(cutFrame2(src, w, h), 0, 0); return c; }
  if (fit === 'blur') { const s = smaller(cutFrame(src, middle(src, w / h), Math.max(8, w / 12), Math.max(8, h / 12)), 200); g.filter = `blur(${Math.round(Math.max(w, h) / 45)}px)`; const m = Math.max(w, h) * 0.06; g.drawImage(s, -m, -m, w + 2 * m, h + 2 * m); g.filter = 'none'; }
  const k = Math.min(w / src.width, h / src.height); const p = cutFrame2(src, src.width * k, src.height * k); g.drawImage(p, (w - p.width) / 2, (h - p.height) / 2); return c;
}
export const crop = (s, [a, b, c, d]) => { const x = Math.round(a * s.width); const y = Math.round(b * s.height); const [o, g] = C(Math.max(4, (c - a) * s.width), Math.max(4, (d - b) * s.height)); g.drawImage(s, -x, -y); return o; };
export function cutOut(s, kind, v) {
  if (kind === 'lasso') { if (!v.path || v.path.length < 4) return s; const [o, g] = C(s.width, s.height); g.beginPath(); v.path.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * s.width, y * s.height)); g.closePath(); g.clip(); g.drawImage(s, 0, 0); const xs = v.path.map((p) => p[0]); const ys = v.path.map((p) => p[1]); return crop(o, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]); }
  if (kind === 'circle') { const d = Math.min(1000, Math.round(v.at.h)); const [o, g] = C(d, d); g.beginPath(); g.arc(d / 2, d / 2, d / 2, 0, 7); g.clip(); g.drawImage(cutFrame(s, v.at, d, d), 0, 0); return o; }
  const [o, g] = C(s.width, s.height); g.beginPath(); g.roundRect(0, 0, o.width, o.height, (Math.min(o.width, o.height) * v.round) / 200); g.clip(); g.drawImage(s, 0, 0); return o;
}
export function turn(s, { quarter = 0, tilt = 0, flip, over }) {
  const q = ((quarter % 4) + 4) % 4; const w = q % 2 ? s.height : s.width; const h = q % 2 ? s.width : s.height; const a = (tilt * Math.PI) / 180; const k = tilt ? Math.max((w * Math.cos(Math.abs(a)) + h * Math.sin(Math.abs(a))) / w, (h * Math.cos(Math.abs(a)) + w * Math.sin(Math.abs(a))) / h) : 1;
  const [c, g] = C(w, h); g.translate(w / 2, h / 2); g.scale((flip ? -1 : 1) * k, (over ? -1 : 1) * k); g.rotate(a + (q * Math.PI) / 2); g.drawImage(s, -s.width / 2, -s.height / 2); return c;
}
export const pieces = (s, rows, cols) => Array.from({ length: rows * cols }, (_, i) => crop(s, [(i % cols) / cols, Math.floor(i / cols) / rows, ((i % cols) + 1) / cols, (Math.floor(i / cols) + 1) / rows]));

/* ---------- light and colour ---------- */
const soft = (s, px, f = '') => { const [c, g] = C(s.width, s.height); const m = px * 2; g.filter = `blur(${px}px) ${f}`; g.drawImage(s, -m, -m, s.width + 2 * m, s.height + 2 * m); return c; };
export function light(s, v) {
  const [c, g] = C(s.width, s.height); g.filter = `brightness(${1 + v.bright / 100}) contrast(${1 + v.contrast / 100}) saturate(${1 + v.colour / 100})`; g.drawImage(s, 0, 0); g.filter = 'none'; if (!v.warm && !v.sharp) return c;
  const d = g.getImageData(0, 0, c.width, c.height); const p = d.data; const w = v.warm * 0.4;
  if (v.sharp) { const b = soft(c, Math.max(0.8, Math.max(c.width, c.height) / 1400)).getContext('2d').getImageData(0, 0, c.width, c.height).data; const k = v.sharp / 40; for (let i = 0; i < p.length; i += 4) { p[i] += (p[i] - b[i]) * k; p[i + 1] += (p[i + 1] - b[i + 1]) * k; p[i + 2] += (p[i + 2] - b[i + 2]) * k; } }
  if (w) for (let i = 0; i < p.length; i += 4) { p[i] += w; p[i + 2] -= w; } g.putImageData(d, 0, 0); return c;
}
export function up(s, k) { const z = Math.min(k, 6400 / Math.max(s.width, s.height)); const [c, g] = C(s.width * z, s.height * z); g.drawImage(s, 0, 0, c.width, c.height); return light(c, { bright: 0, contrast: 3, colour: 0, warm: 0, sharp: 38 }); }
export const look = (s, v) => (v.look === 'old' ? light(touchUp(s, null, 'enhance', 1, 0), { bright: 2, contrast: 14, colour: 12, warm: 0, sharp: 30 }) : touchUp(s, null, v.look, v.force / 100, 0));
export function effect(s, v) {
  const W = s.width; const H = s.height; const k = v.force / 100; const big = Math.max(W, H); const f = { grey: 'grayscale(1)', sepia: 'sepia(.85)', negative: 'invert(1)' }[v.kind];
  if (f) { const [c, g] = C(W, H); g.filter = f; g.drawImage(s, 0, 0); return c; }
  if (v.kind === 'blur') return soft(s, Math.max(1, big * 0.03 * k));
  if (v.kind === 'pixel' || v.kind === 'art') { const n = Math.max(8, Math.round((v.kind === 'art' ? 90 : 110) - 70 * k)); const [a, q] = C(W >= H ? n : (n * W) / H, W >= H ? (n * H) / W : n); q.drawImage(cutFrame2(s, a.width, a.height), 0, 0); if (v.kind === 'art') { const d = q.getImageData(0, 0, a.width, a.height); for (let i = 0; i < d.data.length; i += 1) if (i % 4 < 3) d.data[i] = Math.round(d.data[i] / 42.5) * 42.5; q.putImageData(d, 0, 0); } const [c, g] = C(W, H); g.imageSmoothingEnabled = false; g.drawImage(a, 0, 0, W, H); return c; }
  if (v.kind === 'motion') { const [c, g] = C(W, H); const n = 24; const l = big * 0.09 * k; for (let i = 0; i < n; i += 1) { g.globalAlpha = 1 / (i + 1); g.drawImage(s, ((i / (n - 1)) - 0.5) * l, 0); } g.globalCompositeOperation = 'destination-over'; g.globalAlpha = 1; g.drawImage(s, 0, 0); return c; }
  const [c, g] = C(W, H); g.drawImage(s, 0, 0); const d = g.getImageData(0, 0, W, H); const p = d.data;
  if (v.kind === 'bw') { const t = 70 + 115 * k; for (let i = 0; i < p.length; i += 4) { const y = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11 > t ? 255 : 0; p[i] = y; p[i + 1] = y; p[i + 2] = y; } }
  if (v.kind === 'sketch') { const b = soft(s, Math.max(1, big / 160 * (0.4 + k))).getContext('2d').getImageData(0, 0, W, H).data; for (let i = 0; i < p.length; i += 4) { const y = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; const z = b[i] * 0.3 + b[i + 1] * 0.59 + b[i + 2] * 0.11; const o = Math.min(255, (y * 256) / (z + 1)) ** 2.2 / 255 ** 1.2; p[i] = o; p[i + 1] = o; p[i + 2] = o; } }
  if (v.kind === 'fry') for (let i = 0; i < p.length; i += 4) for (let j = 0; j < 3; j += 1) { const q = p[i + j] / 255; p[i + j] = 255 * Math.min(1, Math.max(0, (Math.round(((q - 0.5) * (1 + 3 * k) + 0.5 + (j ? 0 : 0.12)) * 9) / 9) + ((i * 7919) % 13 - 6) / 120)); }
  g.putImageData(d, 0, 0); return c;
}

/* ---------- background ---------- */
const people = new WeakMap();
export const person = async (s) => { if (!people.has(s)) people.set(s, await findPerson(onWhite(s))); return people.get(s); };
export async function behind(s, v, base, second) {
  const p = await person(base); if (!p) throw new Error('nobody'); const W = s.width; const H = s.height; const top = paintBehind(s, p, 'clear'); if (v.kind === 'none') return top;
  const [c, g] = C(W, H, v.kind === 'colour' ? v.colour : '#fff'); if (v.kind === 'blur') g.drawImage(soft(s, Math.max(1, (Math.max(W, H) * 0.035 * v.force) / 100)), 0, 0); if (v.kind === 'photo' && second) g.drawImage(cutFrame(second, middle(second, W / H), W, H), 0, 0); g.drawImage(top, 0, 0); return c;
}

/* ---------- covering ---------- */
export function hide(s, v) {
  const [c, g] = C(s.width, s.height); g.drawImage(s, 0, 0); const whole = v.kind === 'blur' ? soft(s, Math.max(3, Math.max(s.width, s.height) / 45)) : v.kind === 'pixel' ? effect(s, { kind: 'pixel', force: 95 }) : null;
  (v.boxes || []).forEach(([a, b, x, y]) => { const r = [Math.min(a, x) * s.width, Math.min(b, y) * s.height, Math.abs(x - a) * s.width, Math.abs(y - b) * s.height]; if (whole) g.drawImage(whole, ...r, ...r); else { g.fillStyle = v.kind === 'white' ? '#fff' : '#000'; g.fillRect(...r); } }); return c;
}

/* ---------- words and pictures on a photo ---------- */
const REST = "'Noto Nastaliq Urdu', 'Noto Sans Devanagari', sans-serif"; export const FACE = { plain: `Poppins, ${REST}`, serif: `Lora, Poppins, ${REST}`, deco: `'Yatra One', Poppins, ${REST}`, hand: `Kalam, ${REST}` };
export function write(s, v) {
  const [c, g] = C(s.width, s.height); g.drawImage(s, 0, 0); const t = (v.text || '').trim(); if (!t) return c; const size = (Math.min(s.width, s.height * 1.4) * v.size) / 500; g.font = `${v.face === 'deco' ? 400 : 700} ${size}px ${FACE[v.face]}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const l = t.split('\n'); const h = size * (/[\u0600-\u06ff]/.test(t) ? 2 : 1.35); const w = Math.max(...l.map((x) => g.measureText(x).width)); const x = v.x * s.width; const y = v.y * s.height;
  if (v.back) { g.fillStyle = v.colour; g.beginPath(); g.roundRect(x - w / 2 - size * 0.5, y - (h * l.length) / 2 - size * 0.12, w + size, h * l.length + size * 0.24, size * 0.28); g.fill(); g.fillStyle = inkOn(v.colour); } else { g.fillStyle = v.colour; g.strokeStyle = inkOn(v.colour) === '#FFFFFF' ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.6)'; g.lineWidth = size * 0.09; g.lineJoin = 'round'; l.forEach((q, i) => g.strokeText(q, x, y + (i - (l.length - 1) / 2) * h)); }
  l.forEach((q, i) => g.fillText(q, x, y + (i - (l.length - 1) / 2) * h)); return c;
}
export function nameDate(s, v) { // a white strip with the name and the date, as exam forms ask for
  const l = [(v.name || '').trim().toUpperCase(), (v.date || '').trim()].filter(Boolean); if (!l.length) return s; const W = s.width; const size = W * 0.075; const [m, q] = C(4, 4); q.font = `600 ${size}px ${FACE.plain}`; const z = Math.min(1, (W * 0.94) / Math.max(...l.map((t) => q.measureText(t).width))); m.width = 1; const line = size * z * 1.32; const band = line * l.length + size * 0.35; const [c, g] = C(W, v.where === 'under' ? s.height + band : s.height, '#fff'); g.drawImage(s, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, c.height - band, W, band); g.fillStyle = '#000'; g.font = `600 ${size * z}px ${FACE.plain}`; g.textAlign = 'center'; g.textBaseline = 'middle'; l.forEach((t, i) => g.fillText(t, W / 2, c.height - band + size * 0.2 + line * (i + 0.5))); return c;
}
export function mark(s, v) {
  const [c, g] = C(s.width, s.height); g.drawImage(s, 0, 0); const t = (v.text || '').trim(); if (!t) return c; const size = (Math.min(s.width, s.height) * v.size) / 500; g.globalAlpha = v.force / 100; g.fillStyle = v.colour; g.font = `700 ${size}px ${FACE.plain}`; g.textBaseline = 'middle'; g.textAlign = 'center';
  if (v.kind === 'one') { g.textAlign = 'right'; g.fillText(t, s.width - size * 0.6, s.height - size * 0.9); return c; }
  g.translate(s.width / 2, s.height / 2); g.rotate(-Math.PI / 6); if (v.kind === 'big') { g.font = `700 ${Math.min(size * 3, (size * 0.9 * s.width) / g.measureText(t).width)}px ${FACE.plain}`; g.fillText(t, 0, 0); return c; }
  const w = g.measureText(t).width + size * 2; const r = Math.hypot(s.width, s.height) / 2; for (let y = -r, n = 0; y < r; y += size * 3, n += 1) for (let x = -r - (n % 2) * (w / 2); x < r + w; x += w) g.fillText(t, x, y); return c;
}
export function border(s, v) { const b = (Math.min(s.width, s.height) * v.size) / 400; const [c, g] = C(s.width + 2 * b, s.height + 2 * b + (v.kind === 'polaroid' ? b * 3 : 0), v.colour); g.drawImage(s, b, b); if (v.kind === 'double') { g.strokeStyle = inkOn(v.colour); g.lineWidth = Math.max(1, b * 0.08); g.strokeRect(b * 0.55, b * 0.55, c.width - b * 1.1, c.height - b * 1.1); } return c; }
export function logo(s, v, p) { const [c, g] = C(s.width, s.height); g.drawImage(s, 0, 0); if (!p) return c; const w = (s.width * v.size) / 100; const h = (w * p.height) / p.width; g.globalAlpha = v.force / 100; g.drawImage(cutFrame2(p, w, h), v.x * s.width - w / 2, v.y * s.height - h / 2); return c; }
export function photoSign(s, v, p) { const W = 600; const H = Math.round((W * 4.5) / 3.5); const S = v.sign ? 200 : 0; const [c, g] = C(W, H + S, '#fff'); g.drawImage(cutFrame(s, middle(s, W / H), W, H), 0, 0); if (p) { const k = Math.min((W - 40) / p.width, (S - 24) / p.height); g.drawImage(p, (W - p.width * k) / 2, H + (S - p.height * k) / 2, p.width * k, p.height * k); } g.strokeStyle = '#999'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H + S - 2); return c; }

/* ---------- many photos ---------- */
export function join(list, v) {
  const gap = v.gap * 4; const down = v.kind === 'down'; const base = Math.min(1600, Math.max(...list.map((s) => (down ? s.width : s.height)))); const sz = list.map((s) => (down ? [base, (s.height * base) / s.width] : [(s.width * base) / s.height, base])); const long = sz.reduce((a, b) => a + (down ? b[1] : b[0]), 0) + gap * (list.length + 1); const k = Math.min(1, 9000 / long); const [c, g] = C((down ? base + 2 * gap : long) * k, (down ? long : base + 2 * gap) * k, v.colour); g.scale(k, k); let at = gap;
  list.forEach((s, i) => { g.drawImage(cutFrame2(s, ...sz[i]), down ? gap : at, down ? at : gap, ...sz[i]); at += (down ? sz[i][1] : sz[i][0]) + gap; }); return c;
}
export const PAPERS = { a4: [210, 297], a4side: [297, 210], '4x6': [101.6, 152.4], '6x4': [152.4, 101.6], square: [200, 200] };
export function collage(list, v, k = 11.811) { // 300 dots an inch
  const [mw, mh] = PAPERS[v.paper]; const W = mw * k; const H = mh * k; const [c, g] = C(W, H, v.colour); const gap = v.gap * 0.5 * k; const n = list.length; const cells = []; const block = (x, y, w, h, m, off) => { const rows = Math.max(1, Math.round(Math.sqrt((m * h) / w))); let i = 0; for (let r = 0; r < rows; r += 1) { const cols = Math.ceil((m - i) / (rows - r)); for (let q = 0; q < cols; q += 1) { cells[off + i] = [x + (q * w) / cols, y + (r * h) / rows, w / cols, h / rows]; i += 1; } } };
  if (v.kind === 'big' && n > 1) { const top = H >= W; const part = n > 5 ? 0.5 : 0.62; cells[0] = top ? [0, 0, W, H * part] : [0, 0, W * part, H]; if (top) block(0, H * part, W, H * (1 - part), n - 1, 1); else block(W * part, 0, W * (1 - part), H, n - 1, 1); } else block(0, 0, W, H, n, 0);
  list.forEach((s, i) => { const [x, y, w, h] = cells[i]; const a = x + gap * (x < 1 ? 1 : 0.5); const b = y + gap * (y < 1 ? 1 : 0.5); const r = x + w - gap * (x + w > W - 1 ? 1 : 0.5); const d = y + h - gap * (y + h > H - 1 ? 1 : 0.5); g.save(); g.beginPath(); g.roundRect(a, b, r - a, d - b, v.round ? gap * 0.8 + k * 2 : 0); g.clip(); const m = middle(s, (r - a) / (d - b)); if (s.height > s.width) m.y = Math.max(m.h / 2, s.height * 0.42); g.drawImage(cutFrame(s, m, r - a, d - b), a, b); g.restore(); }); return c;
}
export const PRINTS = { stamp: [20, 25], pass: [35, 45], two: [50.8, 50.8], '3x4': [76.2, 101.6], '35x5': [88.9, 127], '4x6': [101.6, 152.4], '5x7': [127, 177.8], a5: [138, 200], full: [200, 287] };
/** Photos in their real size on A4 pages. */
export function onPages(list, v, k = 11.811) {
  const [a, b] = v.size === 'own' ? [Math.max(10, Math.min(200, Number(v.w) || 35)), Math.max(10, Math.min(287, Number(v.h) || 45))] : PRINTS[v.size]; const gap = 3; const room = (w, h) => [Math.max(0, Math.floor((202 + gap) / (w + gap))), Math.max(0, Math.floor((289 + gap) / (h + gap)))]; const r1 = room(a, b); const r2 = room(b, a); const lie = r2[0] * r2[1] > r1[0] * r1[1]; const [cols, rows] = lie ? r2 : r1; const w = lie ? b : a; const h = lie ? a : b; const per = Math.max(1, cols * rows);
  const all = []; const n = v.copies === 'fill' ? (list.length > 1 ? Math.max(1, Math.floor(per / list.length)) : per) : Number(v.copies); list.forEach((s) => { for (let i = 0; i < n; i += 1) all.push(s); }); const made = new Map(); const pages = [];
  all.forEach((s, i) => { const at = i % per; if (!at) pages.push(C(210 * k, 297 * k, '#fff')); const g = pages[pages.length - 1][1]; if (!made.has(s)) { const p = s.width > s.height === a > b || a === b || s.width === s.height || ['stamp', 'pass'].includes(v.size) ? s : turn(s, { quarter: 1 }); const f = fitTo(p, a * k, b * k, v.fit, null); made.set(s, lie ? turn(f, { quarter: 1 }) : f); } const x = ((210 - cols * w - (cols - 1) * gap) / 2 + (at % cols) * (w + gap)) * k; const y = (4 + Math.floor(at / cols) * (h + gap)) * k; g.drawImage(made.get(s), x, y, w * k, h * k); g.strokeStyle = '#C9C9C9'; g.lineWidth = Math.max(1, k / 8); g.strokeRect(x, y, w * k, h * k); });
  return { pages: pages.map((p) => p[0]), per, count: all.length };
}
/** Pictures as a PDF. size: a4 | same. max: KB, or 0. */
export async function toPdf(list, { size = 'a4', max = 0, margin = 0 } = {}) {
  const { PDFDocument } = await import('@cantoo/pdf-lib'); let best = null;
  for (const [most, q] of [[2400, 0.92], [2000, 0.82], [1700, 0.72], [1400, 0.62], [1200, 0.52], [1000, 0.45], [800, 0.4], [640, 0.35], [500, 0.3], [380, 0.26]]) {
    const d = await PDFDocument.create(); d.setCreator('Najam Print');
    for (const s of list) { const c = smaller(s, most); const i = await d.embedJpg(await (await asJpg(c, q)).arrayBuffer()); const lie = s.width > s.height; const [W, H] = size === 'a4' ? (lie ? [841.89, 595.28] : [595.28, 841.89]) : [595.28, (595.28 * s.height) / s.width]; const m = size === 'a4' ? margin : 0; const k = Math.min((W - 2 * m) / i.width, (H - 2 * m) / i.height); const p = d.addPage([W, H]); p.drawImage(i, { x: (W - i.width * k) / 2, y: (H - i.height * k) / 2, width: i.width * k, height: i.height * k }); }
    best = new Blob([await d.save()], { type: 'application/pdf' }); if (!max || best.size <= max * 1024) return best;
  }
  return null;
}

/* ---------- handwriting ---------- */
export const HANDS = { kalam: [`Kalam, ${REST}`, 1, 'Kalam'], caveat: [`Caveat, Kalam, ${REST}`, 1.22, 'Caveat'], dance: [`'Dancing Script', Kalam, ${REST}`, 1.08, 'Dancing Script'] };
export const SIGNS = { vibes: ["'Great Vibes'", 1], sacra: ['Sacramento', 1.12], dance: ["'Dancing Script'", 0.9], caveat: ['Caveat', 1.02] };
export async function handFonts(text = 'A') { await import('./handFonts'); await Promise.all(['Kalam', 'Caveat', "'Dancing Script'", "'Great Vibes'", 'Sacramento'].map((f) => document.fonts.load(`400 30px ${f}`, `A${text.slice(0, 500)}`).catch(() => {}))); }
export async function handwriting(v, k = 2.6) {
  await handFonts(v.text); const p = new Paper(k); const [face, z] = HANDS[v.face]; const pitch = 34; const size = 20.5 * z * (v.size / 100); const margin = v.paper === 'plain' ? 60 : 96; const top = 104; const W = 794 - margin - 44; const ink = v.colour; let n = -1; let y = 1e9; const bottom = 1123 - 50; let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  p.setBack((g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 794, 1123); if (v.paper === 'plain') return; g.fillStyle = '#C6D3EA'; for (let q = top; q < 1123 - 20; q += pitch) g.fillRect(0, q, 794, 1); g.fillStyle = '#EBA3AC'; g.fillRect(margin - 14, 0, 1.4, 1123); });
  const g0 = () => p.g; const lines = []; g0().font = `${size}px ${face}`; v.text.split('\n').forEach((para) => { let l = ''; para.split(/ +/).forEach((t) => { const both = l ? `${l} ${t}` : t; if (g0().measureText(both).width > W && l) { lines.push(l); l = t; } else l = both; }); lines.push(l); });
  lines.forEach((l) => { if (y + pitch > bottom) { n += 1; if (n) p.next(); y = top; } const g = p.g; g.font = `${size}px ${face}`; g.fillStyle = ink; g.textBaseline = 'alphabetic'; const rtl = /[\u0600-\u06ff]/.test(l); g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = rtl ? 'right' : 'left'; let x = rtl ? margin + W : margin + rnd() * 4; l.split(' ').forEach((t) => { g.save(); g.translate(x, y - 5 + rnd() * 2.2); g.rotate(rnd() * 0.014); g.fillText(t, 0, 0); g.restore(); const w = g.measureText(`${t} `).width + rnd() * 1.6; x += rtl ? -w : w; }); y += pitch; });
  return p;
}
export async function typedSign(v) { await handFonts(v.text); const [f, z] = SIGNS[v.face]; const size = 170 * z; const [m, q] = C(4, 4); q.font = `400 ${size}px ${f}, Kalam`; const w = q.measureText(v.text).width; m.width = 1; const [c, g] = C(w + 150, 300); g.font = `400 ${size}px ${f}, Kalam`; g.fillStyle = v.colour; g.textBaseline = 'middle'; g.translate(70, 150); g.rotate(-0.035); g.fillText(v.text, 0, 8); if (v.line) { g.strokeStyle = v.colour; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.1, 96); g.quadraticCurveTo(w * 0.6, 78, w * 0.98, 88); g.stroke(); } return c; }

/* ---------- moving pictures ---------- */
const frame = (list, i, w, h) => fitTo(list[i], w, h, 'blur');
export async function toGif(list, v, step) { const { GIFEncoder, quantize, applyPalette } = await import('gifenc'); const r = list[0].width / list[0].height; const w = Math.round(r > 1 ? 480 : 480 * r); const h = Math.round(r > 1 ? 480 / r : 480); const e = GIFEncoder(); for (let i = 0; i < list.length; i += 1) { const d = frame(list, i, w, h).getContext('2d').getImageData(0, 0, w, h).data; const p = quantize(d, 256); e.writeFrame(applyPalette(d, p), w, h, { palette: p, delay: v.secs * 1000 }); step?.((i + 1) / list.length); await new Promise((ok) => { setTimeout(ok, 0); }); } e.finish(); return new Blob([e.bytes()], { type: 'image/gif' }); }
export async function toVideo(list, v, step) {
  const kind = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t)); if (!kind) throw new Error('video'); const [w, h] = { tall: [720, 1280], wide: [1280, 720], square: [900, 900] }[v.shape]; const [c, g] = C(w, h, '#000'); document.body.append(c); c.style.cssText = 'position:fixed;left:-9999px;top:0'; const f = list.map((_, i) => frame(list, i, w, h)); const rec = new MediaRecorder(c.captureStream(30), { mimeType: kind, videoBitsPerSecond: 5e6 }); const bits = []; rec.ondataavailable = (e) => e.data.size && bits.push(e.data); const done = new Promise((ok) => { rec.onstop = ok; }); const all = f.length * v.secs * 1000; g.drawImage(f[0], 0, 0); rec.start(500); const t0 = performance.now();
  await new Promise((ok) => { const go = () => { const t = performance.now() - t0; if (t >= all) { ok(); return; } const n = Math.floor(t / 1000 / v.secs); const q = t / 1000 - n * v.secs; g.globalAlpha = 1; g.drawImage(f[Math.max(0, n - (q < 0.5 ? 1 : 0))], 0, 0); if (q < 0.5 && n) { g.globalAlpha = q * 2; g.drawImage(f[n], 0, 0); } step?.(t / all); setTimeout(go, 30); }; go(); }); rec.stop(); await done; c.remove(); return new Blob(bits, { type: kind.split(';')[0] });
}
