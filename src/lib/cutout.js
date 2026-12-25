// Finds the person in a photo (MediaPipe Selfie Segmentation, Apache 2.0, kept in ./seg/) and puts another colour behind.
// Everything happens on the phone; the photo is sent nowhere.
let loading = null;
function engine() {
  loading = loading || new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = './seg/selfie_segmentation.js';
    s.onerror = () => no(new Error('load'));
    s.onload = async () => {
      try {
        const m = new window.SelfieSegmentation({ locateFile: (f) => new URL(`./seg/${f}`, document.baseURI).href });
        m.setOptions({ modelSelection: 0, selfieMode: false });
        await m.initialize();
        ok(m);
      } catch (e) { no(e); }
    };
    document.head.append(s);
  }).catch((e) => { loading = null; throw e; });
  return loading;
}

export const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const ctx = (c) => c.getContext('2d', { willReadFrequently: true });

const near = (f, i0, i1, i2, i3, fx, fy) => (f[i0] * (1 - fx) + f[i1] * fx) * (1 - fy) + (f[i2] * (1 - fx) + f[i3] * fx) * fy;

/* Mean over a square around every point. */
function blur(src, w, h, r) {
  const mid = new Float32Array(w * h); const out = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    let s = 0; let n = 0; const o = y * w;
    for (let x = 0; x < Math.min(r, w); x += 1) { s += src[o + x]; n += 1; }
    for (let x = 0; x < w; x += 1) { if (x + r < w) { s += src[o + x + r]; n += 1; } if (x - r - 1 >= 0) { s -= src[o + x - r - 1]; n -= 1; } mid[o + x] = s / n; }
  }
  for (let x = 0; x < w; x += 1) {
    let s = 0; let n = 0;
    for (let y = 0; y < Math.min(r, h); y += 1) { s += mid[y * w + x]; n += 1; }
    for (let y = 0; y < h; y += 1) { if (y + r < h) { s += mid[(y + r) * w + x]; n += 1; } if (y - r - 1 >= 0) { s -= mid[(y - r - 1) * w + x]; n -= 1; } out[y * w + x] = s / n; }
  }
  return out;
}

/** photo: a canvas. Gives what paintBehind and frameFace need, or null when nobody is in the photo. */
export async function findPerson(photo) {
  const m = await engine();
  const k = Math.min(1, 640 / Math.max(photo.width, photo.height));
  const small = newCanvas(photo.width * k, photo.height * k);
  const { width: w, height: h } = small;
  const g = ctx(small);
  g.imageSmoothingQuality = 'high'; g.drawImage(photo, 0, 0, w, h);
  const res = await new Promise((ok, no) => { m.onResults(ok); m.send({ image: small }).catch(no); });
  const px = g.getImageData(0, 0, w, h).data;
  g.clearRect(0, 0, w, h); g.drawImage(res.segmentationMask, 0, 0, w, h);
  const md = g.getImageData(0, 0, w, h).data;
  const n = w * h; const raw = new Float32Array(n); const grey = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i += 1) { raw[i] = md[i * 4 + 3] / 255; sum += raw[i]; grey[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255; }
  if (sum / n < 0.03) return null;
  // The found shape is coarse. It is fitted to the edges of the photo itself (guided filter), so hair and shoulders come out clean.
  const r = Math.max(4, Math.round(Math.max(w, h) / 90));
  const mul = (a, b) => { const o = new Float32Array(n); for (let i = 0; i < n; i += 1) o[i] = a[i] * b[i]; return o; };
  const mi = blur(grey, w, h, r); const mp = blur(raw, w, h, r); const ip = blur(mul(grey, raw), w, h, r); const ii = blur(mul(grey, grey), w, h, r);
  let a = new Float32Array(n); let b = new Float32Array(n);
  for (let i = 0; i < n; i += 1) { a[i] = (ip[i] - mi[i] * mp[i]) / (ii[i] - mi[i] * mi[i] + 0.0006); b[i] = mp[i] - a[i] * mi[i]; }
  a = blur(a, w, h, r); b = blur(b, w, h, r);
  // The old background's colour near every point, to take it out of the half-clear edge.
  const far = new Float32Array(n); for (let i = 0; i < n; i += 1) far[i] = raw[i] < 0.12 ? 1 : 0.0005;
  const R = r * 4; const fb = blur(far, w, h, R);
  const back = [0, 1, 2].map((c) => { const o = new Float32Array(n); for (let i = 0; i < n; i += 1) o[i] = px[i * 4 + c] * far[i]; const s = blur(o, w, h, R); for (let i = 0; i < n; i += 1) s[i] /= fb[i]; return s; });
  return { w, h, k, a, b, raw, back };
}

/** The photo with colour behind the person. touched: the same photo after touchUp. */
export function paintBehind(photo, person, colour, touched = photo) {
  const { width: W, height: H } = photo;
  if (!colour || !person) return touched;
  const out = newCanvas(W, H); const g = ctx(out);
  g.drawImage(photo, 0, 0);
  const img = g.getImageData(0, 0, W, H); const d = img.data;
  const nice = touched === photo ? null : ctx(touched).getImageData(0, 0, W, H).data;
  const { w, h, a, b, raw, back } = person;
  const clear = colour === 'clear'; const to = clear ? [0, 0, 0] : [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)); // clear: a see-through picture of the person alone
  for (let y = 0; y < H; y += 1) {
    const sy = Math.min(h - 1, Math.max(0, ((y + 0.5) * h) / H - 0.5)); const y0 = sy | 0; const y1 = Math.min(h - 1, y0 + 1); const fy = sy - y0;
    for (let x = 0; x < W; x += 1) {
      const sx = Math.min(w - 1, Math.max(0, ((x + 0.5) * w) / W - 0.5)); const x0 = sx | 0; const x1 = Math.min(w - 1, x0 + 1); const fx = sx - x0;
      const i0 = y0 * w + x0; const i1 = y0 * w + x1; const i2 = y1 * w + x0; const i3 = y1 * w + x1;
      const i = (y * W + x) * 4;
      const v = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
      const m = near(raw, i0, i1, i2, i3, fx, fy);
      let t = near(a, i0, i1, i2, i3, fx, fy) * v + near(b, i0, i1, i2, i3, fx, fy);
      t = m > 0.97 ? Math.max(t, m) : m < 0.02 ? Math.min(t, m) : t; // sure places stay sure
      t = Math.min(1, Math.max(0, (t - 0.27) / 0.6)); t = t * t * (3 - 2 * t);
      for (let c = 0; c < 3; c += 1) {
        let f = d[i + c];
        if (t < 0.99 && t > 0.02) f = Math.min(255, Math.max(0, (f - (1 - t) * near(back[c], i0, i1, i2, i3, fx, fy)) / t));
        if (nice) f = Math.min(255, Math.max(0, f + nice[i + c] - d[i + c]));
        d[i + c] = clear ? f : f * t + to[c] * (1 - t);
      }
      if (clear) d[i + 3] = t * 255;
    }
  }
  g.putImageData(img, 0, 0);
  return out;
}

/* The looks: every number is for full strength. auto: light and contrast are set from the photo itself. */
export const LOOKS = {
  none: {}, enhance: { auto: 1, smooth: 0.25, sharp: 0.7, pop: 0.15 }, smooth: { smooth: 1, bright: 0.1 }, bright: { bright: 0.8, smooth: 0.45 },
  glow: { auto: 0.6, smooth: 0.8, bright: 0.5, warm: 0.7, pop: 0.2 }, studio: { auto: 0.8, smooth: 0.4, sharp: 0.6, pop: 0.8 }, bw: { auto: 0.8, smooth: 0.3, pop: 0.4, grey: 1 },
};
/** Enhance and beauty looks. Skin is made smooth and bright; eyes, hair and the edges of the face stay as they are. k: strength 0 to 1, light: -30 to 40. */
export function touchUp(photo, person, look, k = 0.6, light = 0) {
  const o = LOOKS[look] || {};
  if (!Object.keys(o).length && !light) return photo;
  const { width: W, height: H } = photo;
  const z = Math.min(1, 640 / Math.max(W, H)); const small = newCanvas(W * z, H * z); const { width: w, height: h } = small; const n = w * h;
  const sg = ctx(small); sg.imageSmoothingQuality = 'high'; sg.drawImage(photo, 0, 0, w, h);
  const px = sg.getImageData(0, 0, w, h).data;
  const body = person && person.w === w && person.h === h ? person.raw : null;
  const grey = new Float32Array(n); let skin = new Float32Array(n); const bars = new Uint32Array(256); let all = 0; let face = 0; let count = 0;
  for (let i = 0; i < n; i += 1) {
    const r = px[i * 4]; const g = px[i * 4 + 1]; const b = px[i * 4 + 2]; const y = 0.299 * r + 0.587 * g + 0.114 * b; const m = body ? body[i] : 1;
    grey[i] = y / 255;
    const cb = 128 + 0.564 * (b - y); const cr = 128 + 0.713 * (r - y);
    const off = Math.max(0, Math.abs(cr - 152) - 14) / 7 + Math.max(0, Math.abs(cb - 106) - 17) / 8; // how far from the colours that skin has, light or dark
    skin[i] = m * Math.max(0, 1 - off) * Math.min(1, Math.max(0, (y - 38) / 34));
    if (m > 0.5) { bars[y | 0] += 1; all += 1; }
    if (skin[i] > 0.6) { face += y; count += 1; }
  }
  skin = blur(skin, w, h, 3);
  // Smoothing that stops at edges (guided filter of the picture with itself).
  const R = Math.max(4, Math.round(Math.max(w, h) / 75)); const mean = blur(grey, w, h, R); const sq = blur(grey.map((v) => v * v), w, h, R);
  let a = new Float32Array(n); let b = new Float32Array(n);
  for (let i = 0; i < n; i += 1) { const v = Math.max(0, sq[i] - mean[i] * mean[i]); a[i] = v / (v + 0.0045); b[i] = mean[i] * (1 - a[i]); }
  a = blur(a, w, h, R); b = blur(b, w, h, R);
  const auto = (o.auto || 0) * k;
  const edge = (part) => { let s = 0; for (let i = 0; i < 256; i += 1) { s += bars[i]; if (s >= all * part) return i / 255; } return 1; };
  const lo = Math.min(0.12, edge(0.01)) * auto; const hi = 1 - (1 - Math.max(0.8, edge(0.99))) * auto;
  const mid = count > 50 ? (face / count / 255 - lo) / (hi - lo) : 0.6;
  const gamma = (Math.min(1.25, Math.max(0.62, Math.log(0.62) / Math.log(Math.min(0.95, Math.max(0.1, mid)))) ) ** auto) * 2 ** (-light / 50);
  const lut = new Float32Array(1025);
  const pop = (o.pop || 0) * k;
  for (let i = 0; i <= 1024; i += 1) { let v = Math.min(1, Math.max(0, (i / 1024 - lo) / (hi - lo))) ** gamma; v += pop * 0.5 * (v * v * (3 - 2 * v) - v); lut[i] = v; }
  const smooth = (o.smooth || 0) * k * 1.15; const bright = (o.bright || 0) * k; const warm = (o.warm || 0) * k; const sharp = (o.sharp || 0) * k; const mono = o.grey ? 1 : 0;
  const out = newCanvas(W, H); const g = ctx(out); g.drawImage(photo, 0, 0);
  const img = g.getImageData(0, 0, W, H); const d = img.data;
  for (let y = 0; y < H; y += 1) {
    const sy = Math.min(h - 1, Math.max(0, ((y + 0.5) * h) / H - 0.5)); const y0 = sy | 0; const y1 = Math.min(h - 1, y0 + 1); const fy = sy - y0;
    for (let x = 0; x < W; x += 1) {
      const sx = Math.min(w - 1, Math.max(0, ((x + 0.5) * w) / W - 0.5)); const x0 = sx | 0; const x1 = Math.min(w - 1, x0 + 1); const fx = sx - x0;
      const i0 = y0 * w + x0; const i1 = y0 * w + x1; const i2 = y1 * w + x0; const i3 = y1 * w + x1; const i = (y * W + x) * 4;
      const v = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255; const s = near(skin, i0, i1, i2, i3, fx, fy);
      const q = near(a, i0, i1, i2, i3, fx, fy) * v + near(b, i0, i1, i2, i3, fx, fy);
      let t = v + (q - v) * Math.min(1, s * smooth) + (v - q) * sharp * (1 - s * 0.75);
      t = lut[Math.min(1024, Math.max(0, t * 1024)) | 0];
      if (bright) t += s * bright * 0.62 * t * (1 - t);
      const m = t / Math.max(0.02, v); const c = (1 + pop * 0.22 + auto * 0.08) * (1 - s * bright * 0.16) * (1 - mono);
      const base = t * 255; const lift = Math.min(m, 1 + (m - 1) * 0.8);
      d[i] = base + (d[i] - v * 255) * lift * c + warm * 9; d[i + 1] = base + (d[i + 1] - v * 255) * lift * c + warm * 2; d[i + 2] = base + (d[i + 2] - v * 255) * lift * c - warm * 9;
    }
  }
  g.putImageData(img, 0, 0);
  return out;
}

/** Where the photo is cut so that the face sits as in a passport photo: { x, y, h } of the middle and the height, in photo pixels. */
export function frameFace(photo, person, ratio) {
  const { w, h, k, raw } = person;
  const row = []; // [width, middle] of the person in every row
  for (let y = 0; y < h; y += 1) { let n = 0; let s = 0; for (let x = 0; x < w; x += 1) if (raw[y * w + x] > 0.5) { n += 1; s += x; } row.push([n, n ? s / n : 0]); }
  const top = row.findIndex(([n], y) => n > w * 0.03 && row[Math.min(h - 1, y + 3)][0] > w * 0.03);
  if (top < 0) return null;
  let most = 0; let chin = 0;
  for (let y = top; y < h; y += 1) {
    const n = row[y][0];
    if (most && y - top > most * 0.8 && n < most * 0.86) { // the neck: narrower than the head
      let low = y; for (let j = y; j < h && row[j][0] < most * 1.05; j += 1) if (row[j][0] < row[low][0]) low = j;
      chin = Math.min(low, y + most * 0.18); break;
    }
    if (most && y - top > most * 0.9 && n > most * 1.35) { chin = y - most * 0.12; break; } // shoulders, the neck hidden by hair
    if (y - top < Math.max(most, w * 0.1) * 1.25) most = Math.max(most, n);
  }
  if (!chin) chin = Math.min(h - 1, top + most * 1.3);
  const face = chin - top; let s = 0; let c = 0;
  for (let y = Math.round(top + face * 0.2); y < top + face * 0.8; y += 1) if (row[y]?.[0]) { s += row[y][1]; c += 1; }
  const H = face / 0.63;
  return { x: (c ? s / c : w / 2) / k, y: (top - H * 0.1 + H / 2) / k, h: Math.min(H / k, photo.height * 1.6, (photo.width * 1.6) / ratio) };
}

/** Cuts the framed part out at its final size. Outside the photo is filled with colour. */
export function cutFrame(photo, at, w, h, colour = '#FFFFFF') {
  const c = newCanvas(w, h); const g = c.getContext('2d');
  g.fillStyle = colour; g.fillRect(0, 0, w, h);
  const k = h / at.h; g.imageSmoothingQuality = 'high';
  let src = photo; let z = 1;
  while (k / z < 0.5 && src.width > 64) { const half = newCanvas(src.width / 2, src.height / 2); const q = half.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, half.width, half.height); src = half; z /= 2; }
  g.drawImage(src, w / 2 - at.x * k, h / 2 - at.y * k, photo.width * k, photo.height * k);
  return c;
}

/** The box around the ink of a signature on white. */
export function frameInk(photo, ratio) {
  const k = Math.min(1, 500 / Math.max(photo.width, photo.height)); const s = newCanvas(photo.width * k, photo.height * k); const g = ctx(s);
  g.drawImage(photo, 0, 0, s.width, s.height);
  const d = g.getImageData(0, 0, s.width, s.height).data; const cols = new Uint16Array(s.width); const rows = new Uint16Array(s.height);
  for (let y = 0; y < s.height; y += 1) for (let x = 0; x < s.width; x += 1) if (d[(y * s.width + x) * 4 + 1] < 150) { cols[x] += 1; rows[y] += 1; }
  const ends = (l) => { let a = 0; let b = l.length - 1; while (a < b && l[a] < 2) a += 1; while (b > a && l[b] < 2) b -= 1; return [a, b]; };
  const [x0, x1] = ends(cols); const [y0, y1] = ends(rows);
  if (x1 - x0 < 8 || y1 - y0 < 4) return null;
  return { x: (x0 + x1) / 2 / k, y: (y0 + y1) / 2 / k, h: Math.max((y1 - y0) * 1.2, ((x1 - x0) * 1.12) / ratio) / k };
}

const jpg = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), 'image/jpeg', q));
/** A JPEG between min and max KB: the best quality that fits. Too small a file is filled up with an empty note inside it, which changes nothing in the picture. */
export async function fitJpeg(canvas, min, max) {
  let best = null; let lo = 0.05; let hi = 0.98; const most = max * 1024 - 100;
  const full = await jpg(canvas, hi);
  if (full.size <= most) best = full; else for (let i = 0; i < 8; i += 1) { const q = (lo + hi) / 2; const b = await jpg(canvas, q); if (b.size <= most) { best = b; lo = q; } else hi = q; }
  if (!best) return null;
  let lack = Math.ceil(min * 1024 + 200 - best.size);
  if (lack > 0 && best.size + lack <= max * 1024) {
    const old = new Uint8Array(await best.arrayBuffer()); const parts = [old.slice(0, 2)];
    while (lack > 0) { const n = Math.min(60000, Math.max(lack, 8)); const note = new Uint8Array(n + 4).fill(32); note.set([0xff, 0xfe, (n + 2) >> 8, (n + 2) & 255]); parts.push(note); lack -= n + 4; }
    best = new Blob([...parts, old.slice(2)], { type: 'image/jpeg' });
  }
  return best;
}

export async function photoCanvas(file, most = 1800) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight)); const c = newCanvas(img.naturalWidth * k, img.naturalHeight * k); const g = ctx(c);
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
