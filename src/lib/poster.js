// Sale boards and stickers. A poster is a page and a list of things on it; each thing has a middle (x, y), a size and a turn.
const REST = "'Baloo 2', 'Noto Sans Devanagari', Lalezar, 'Noto Nastaliq Urdu', Poppins, sans-serif";
export const FONTS = {
  anton: ['Anton', 400, 'Anton'], kanit: ['Kanit', 800, 'Kanit'], slant: ['Kanit', 800, 'Kanit slant', 'italic'], bangers: ['Bangers', 400, 'Bangers'], lucky: ["'Luckiest Guy', Kanit", 400, 'Lucky'], bowlby: ["'Bowlby One', Kanit", 400, 'Bowlby'], baloo: ["'Baloo 2'", 800, 'Baloo हिंदी'], modak: ["Modak, 'Baloo 2'", 400, 'Modak हिंदी'], teko: ['Teko', 700, 'Teko हिंदी'], rozha: ["'Rozha One'", 400, 'Rozha हिंदी'], poppins: ['Poppins', 700, 'Poppins'], lora: ['Lora', 700, 'Lora'], vibes: ["'Great Vibes', Lora", 400, 'Great Vibes'], lalezar: ["Lalezar, 'Noto Nastaliq Urdu'", 400, 'Lalezar اردو'], urdu: ["'Noto Nastaliq Urdu'", 700, 'Nastaliq اردو'],
};
const fontOf = (face, size) => { const [f, w, , i] = FONTS[face] || FONTS.anton; return `${i || 'normal'} ${w} ${size}px ${f}, ${REST}`; };
let loaded = null;
export async function posterFonts(text = '') {
  await Promise.all([import('./posterFonts'), import('./fancyFonts')]); const t = `A₹1कا${text.slice(0, 400)}`;
  loaded = loaded || Promise.all(Object.keys(FONTS).map((f) => document.fonts.load(fontOf(f, 30), t).catch(() => {}))).then(() => document.fonts.load("700 30px 'Noto Nastaliq Urdu'", 'ا').catch(() => {})); await loaded; await Promise.all(Object.keys(FONTS).map((f) => document.fonts.load(fontOf(f, 30), t).catch(() => {})));
}
/** Colour as a black and white printer should show it: strong colours black, light ones white. */
const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
const tone = (c, bw) => (!bw || !c ? c : light(c) > 0.56 ? '#FFFFFF' : '#000000');

/* ---------- words that fill their box ---------- */
export function words(g, t, w, h, o = {}) { // around 0,0
  const lines = String(t || '').split('\n').filter((l, i, a) => l.trim() || a.length === 1); if (!lines.join('').trim()) return; g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = fontOf(o.face, 100); if ('letterSpacing' in g) g.letterSpacing = `${o.space || 0}px`; g.direction = /[\u0600-\u06ff]/.test(t) ? 'rtl' : 'ltr';
  const m = lines.map((l) => g.measureText(l)); const up = Math.max(...m.map((x) => x.actualBoundingBoxAscent)); const low = Math.max(...m.map((x) => x.actualBoundingBoxDescent)); const step = (up + low) * 1.1; const high = up + low + step * (lines.length - 1); const left = Math.max(...m.map((x) => x.actualBoundingBoxLeft)); const right = Math.max(...m.map((x) => x.actualBoundingBoxRight)); const tilt = Math.tan(((o.tilt || 0) * Math.PI) / 180); const wide = left + right + Math.abs(tilt) * high; const edge = (o.edge || 0) * 100 / 100;
  const kx = w / (wide + edge); const ky = h / (high + edge); let k = Math.min(kx, ky); let sx = k; let sy = k; if (o.fill) { sx = Math.min(kx, k * o.fill); sy = Math.min(ky, k * o.fill); }
  g.scale(sx, sy); if (tilt) g.transform(1, 0, -tilt, 1, 0, 0); g.translate((left - right) / 2, (up - low) / 2 - (step * (lines.length - 1)) / 2);
  const each = (f) => lines.forEach((l, i) => f(l, i * step)); g.lineJoin = 'round';
  if (o.shade) { g.fillStyle = o.shade; const d = 4.5; if (o.edge) { g.strokeStyle = o.shade; g.lineWidth = o.edge; each((l, y) => g.strokeText(l, d, y + d)); } each((l, y) => g.fillText(l, d, y + d)); }
  if (o.edge && o.line) { g.strokeStyle = o.line; g.lineWidth = o.edge; each((l, y) => g.strokeText(l, 0, y)); }
  if (o.hollow) { g.strokeStyle = o.colour; g.lineWidth = 3.2; each((l, y) => g.strokeText(l, 0, y)); } else { g.fillStyle = o.colour; each((l, y) => g.fillText(l, 0, y)); } g.restore();
}

/* ---------- shapes, drawn around 0,0 in a box w x h ---------- */
const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
const spikes = (g, w, h, n, k, wild) => { const p = []; for (let i = 0; i < n * 2; i += 1) { const a = (i * Math.PI) / n - Math.PI / 2; const v = wild ? 1 - (((i * 37) % 11) / 11) * 0.16 : 1; const r = i % 2 ? k * (wild ? 1 + (((i * 13) % 7) / 7) * 0.06 : 1) : v; const c = Math.cos(a); const s = Math.sin(a); const q = wild ? (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25 : 1; p.push([(c * r * q * w) / 2, (s * r * q * h) / 2]); } poly(g, p); };
export const SHAPES = {
  rect: (g, w, h) => { g.beginPath(); g.rect(-w / 2, -h / 2, w, h); }, round: (g, w, h) => { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.16); }, pill: (g, w, h) => { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2); }, oval: (g, w, h) => { g.beginPath(); g.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); },
  boom: (g, w, h) => spikes(g, w, h, 13, 0.76, true), sun: (g, w, h) => spikes(g, w, h, 24, 0.87), star: (g, w, h) => spikes(g, w, h, 5, 0.42), seal: (g, w, h) => { const n = 18; g.beginPath(); for (let i = 0; i <= n * 8; i += 1) { const a = (i * Math.PI) / (n * 4); const r = 0.94 + 0.06 * Math.cos(a * n); g[i ? 'lineTo' : 'moveTo']((Math.cos(a) * r * w) / 2, (Math.sin(a) * r * h) / 2); } g.closePath(); },
  tag: (g, w, h) => poly(g, [[-w / 2, -h * 0.4], [w / 2, -h / 2], [w * 0.47, h * 0.36], [-w * 0.46, h / 2]]), lean: (g, w, h) => poly(g, [[-w / 2 + h * 0.25, -h / 2], [w / 2, -h / 2], [w / 2 - h * 0.25, h / 2], [-w / 2, h / 2]]),
  brush: (g, w, h) => { const p = []; const n = 11; for (let i = 0; i <= n; i += 1) p.push([-w / 2 + w * 0.06 + (w * 0.86 * i) / n, -h / 2 + h * (0.1 - 0.07 * Math.sin(i * 2.1)) - (h * 0.05 * i) / n]); for (let i = 0; i < 9; i += 1) p.push([w / 2 - w * (i % 2 ? 0.085 : 0.004 + ((i * 7) % 5) * 0.008), -h * 0.42 + (h * 0.84 * i) / 8]); for (let i = n; i >= 0; i -= 1) p.push([-w / 2 + w * 0.06 + (w * 0.86 * i) / n, h / 2 - h * (0.1 - 0.07 * Math.sin(i * 1.7))]); for (let i = 8; i >= 0; i -= 1) p.push([-w / 2 + w * (i % 2 ? 0.08 : 0.004 + ((i * 5) % 7) * 0.007), -h * 0.36 + (h * 0.8 * i) / 8]); poly(g, p); },
  ribbon: (g, w, h) => poly(g, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 - h * 0.35, 0], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2 + h * 0.35, 0]]), swoosh: (g, w, h) => { g.beginPath(); g.moveTo(-w / 2, h / 2); g.quadraticCurveTo(-w * 0.1, -h * 0.95, w / 2, -h * 0.05); g.quadraticCurveTo(w * 0.42, -h * 0.35, w * 0.1, -h * 0.28); g.quadraticCurveTo(-w * 0.2, -h * 0.2, -w / 2, h / 2); g.closePath(); },
  arrow: (g, w, h) => poly(g, [[-w / 2, -h * 0.22], [w * 0.14, -h * 0.22], [w * 0.14, -h / 2], [w / 2, 0], [w * 0.14, h / 2], [w * 0.14, h * 0.22], [-w / 2, h * 0.22]]), bubble: (g, w, h) => { const r = Math.min(w, h) * 0.2; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h * 0.82, r); g.moveTo(-w * 0.2, h * 0.31); g.lineTo(-w * 0.28, h / 2); g.lineTo(-w * 0.04, h * 0.31); }, ticket: (g, w, h) => { const r = h * 0.16; g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(w / 2, -r); g.arc(w / 2, 0, r, -Math.PI / 2, Math.PI / 2, true); g.lineTo(w / 2, h / 2); g.lineTo(-w / 2, h / 2); g.lineTo(-w / 2, r); g.arc(-w / 2, 0, r, Math.PI / 2, -Math.PI / 2, true); g.closePath(); },
  price: (g, w, h) => { const c = h * 0.36; g.beginPath(); g.moveTo(-w / 2 + c, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(w / 2, h / 2); g.lineTo(-w / 2 + c, h / 2); g.lineTo(-w / 2, 0); g.closePath(); g.moveTo(-w / 2 + c * 1.15 + h * 0.07, 0); g.arc(-w / 2 + c * 1.15, 0, h * 0.07, 0, 7, true); }, moon: (g, w, h) => { const r = Math.min(w, h) / 2; g.beginPath(); g.arc(0, 0, r, 0.62, Math.PI * 2 - 0.62); g.arc(r * 0.42, 0, r * 0.7, Math.PI * 2 - 0.98, 0.98, true); g.closePath(); }, heart: (g, w, h) => { g.beginPath(); g.moveTo(0, h / 2); g.bezierCurveTo(-w * 0.75, 0, -w * 0.45, -h * 0.72, 0, -h * 0.25); g.bezierCurveTo(w * 0.45, -h * 0.72, w * 0.75, 0, 0, h / 2); },
  corner: (g, w, h) => poly(g, [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2]]), rays: null, burstlines: null, dots: null, strike: null,
};
export const SHAPE_NAMES = Object.keys(SHAPES);
function shape(g, e, bw) {
  const c = tone(e.colour, bw); const { w, h } = e;
  if (e.kind === 'rays') { g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip(); g.fillStyle = c; const r = Math.hypot(w, h); for (let i = 0; i < 16; i += 1) { const a = (i * Math.PI) / 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + 0.196) * r, Math.sin(a + 0.196) * r); g.fill(); } g.restore(); return; }
  if (e.kind === 'burstlines') { [-0.62, -0.24, 0.16, 0.56].forEach((a, i) => { const r0 = 0.42 + (i % 2) * 0.05; const r1 = 1; g.fillStyle = i % 2 && e.line ? tone(e.line, bw) : c; const p = (r, b) => [w / 2 - Math.cos(b) * r * w, Math.sin(b) * r * h * 0.92]; poly(g, [p(r0, a), p(r1, a - 0.1), p(r1, a + 0.1)]); g.fill(); }); return; }
  if (e.kind === 'dots') { g.fillStyle = c; const s = Math.max(10, Math.min(w, h) / 9); for (let y = 0; y * s <= h; y += 1) for (let x = 0; x * s <= w; x += 1) { const r = s * 0.44 * (1 - y / (h / s + 1)); if (r > 0.6) { g.beginPath(); g.arc(-w / 2 + x * s + (y % 2 ? s / 2 : 0), -h / 2 + y * s, r, 0, 7); g.fill(); } } return; }
  if (e.kind === 'strike') { g.strokeStyle = c; g.lineWidth = Math.max(4, h * 0.16); g.lineCap = 'round'; g.beginPath(); g.moveTo(-w / 2, h * 0.36); g.lineTo(w / 2, -h * 0.36); g.stroke(); return; }
  if (e.shade) { g.save(); g.translate(e.shift || 9, e.shift || 9); SHAPES[e.kind](g, w, h); g.fillStyle = tone(e.shade, bw); g.fill(); g.restore(); }
  SHAPES[e.kind](g, w, h); if (e.colour) { g.fillStyle = c; g.fill('evenodd'); } const line = e.line || (bw && e.colour && tone(e.colour, bw) === '#FFFFFF' ? '#000000' : ''); if (line && (e.lw || !e.line)) { g.strokeStyle = tone(line, bw); g.lineWidth = e.lw || 5; g.lineJoin = 'round'; if (e.dash) g.setLineDash([e.lw * 3, e.lw * 2.2]); g.stroke(); g.setLineDash([]); }
}
const pics = new Map();
export const picture = (src) => { if (!pics.has(src)) pics.set(src, new Promise((ok) => { const i = new Image(); i.onload = () => { pics.get(src).img = i; ok(i); }; i.onerror = () => ok(null); i.src = src; })); return pics.get(src); };
export async function ready(d) { await posterFonts(d.list.map((e) => e.text || '').join('')); await Promise.all(d.list.filter((e) => e.src).map((e) => picture(e.src))); }

/** Draws the whole page at k points for one unit. */
export function paint(g, d, k = 1) {
  const bw = d.bw; g.save(); g.scale(k, k); g.fillStyle = tone(d.back, bw); g.fillRect(0, 0, d.w, d.h); if (bw && d.back !== '#FFFFFF' && tone(d.back, bw) === '#000000') { g.fillStyle = '#000000'; g.fillRect(0, 0, d.w, d.h); }
  d.list.forEach((e) => {
    g.save(); g.translate(e.x, e.y); g.rotate(((e.rot || 0) * Math.PI) / 180); g.globalAlpha = e.alpha ?? 1;
    if (e.type === 'text') { let colour = tone(e.colour, bw); let line = tone(e.line, bw); if (bw && line === colour && e.edge) line = colour === '#000000' ? '#FFFFFF' : '#000000'; if (bw && e.on) colour = tone(e.on, true) === '#000000' ? '#FFFFFF' : '#000000'; else if (bw && !e.edge && !e.on && colour === '#FFFFFF' && tone(d.back, true) === '#FFFFFF') colour = '#000000'; if (bw && e.on && e.edge) line = colour === '#000000' ? '#FFFFFF' : '#000000'; words(g, e.text, e.w, e.h, { ...e, colour, line, shade: bw ? '' : e.shade }); } else if (e.type === 'image') { const i = pics.get(e.src)?.img; if (i) { const s = Math.min(e.w / i.width, e.h / i.height); if (bw) g.filter = 'grayscale(1)'; g.drawImage(i, (-i.width * s) / 2, (-i.height * s) / 2, i.width * s, i.height * s); g.filter = 'none'; } } else shape(g, e, bw);
    g.restore();
  }); g.restore();
}
/** The thing under a point, from the top. Big backgrounds are passed over first. */
export function under(d, x, y, slack = 0) {
  const inside = (e) => { const a = (-(e.rot || 0) * Math.PI) / 180; const dx = x - e.x; const dy = y - e.y; const p = dx * Math.cos(a) - dy * Math.sin(a); const q = dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(p) <= e.w / 2 + slack && Math.abs(q) <= e.h / 2 + slack; };
  return [...d.list].reverse().find((e) => !e.fixed && inside(e)) || null;
}
