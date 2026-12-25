// Takes a spot, a date or a thing out of a photo: the hole is filled with pieces of the photo around it
// (PatchMatch, from coarse to fine). Runs on the phone.
import { newCanvas } from './cutout';

const R = 3; // a piece is 7 x 7 points
const half = ({ px, hole, w, h }) => {
  const W = Math.max(8, w >> 1); const H = Math.max(8, h >> 1); const o = new Float32Array(W * H * 3); const m = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    let n = 0; let any = 0; const s = [0, 0, 0];
    for (let j = 0; j < 2; j += 1) for (let i = 0; i < 2; i += 1) { const q = Math.min(h - 1, y * 2 + j) * w + Math.min(w - 1, x * 2 + i); if (hole[q]) any = 1; else { n += 1; s[0] += px[q * 3]; s[1] += px[q * 3 + 1]; s[2] += px[q * 3 + 2]; } }
    const q = y * W + x; m[q] = any; if (n) { o[q * 3] = s[0] / n; o[q * 3 + 1] = s[1] / n; o[q * 3 + 2] = s[2] / n; }
  }
  return { px: o, hole: m, w: W, h: H };
};
function soak({ px, hole, w, h }) { // first guess: colours grow inwards from the edge
  const left = Uint8Array.from(hole);
  for (let go = true, n = 0; go && n < w + h; n += 1) {
    go = false; const now = [];
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const q = y * w + x; if (!left[q]) continue; let c = 0; const s = [0, 0, 0]; for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) { const a = x + i; const b = y + j; if (a < 0 || b < 0 || a >= w || b >= h) continue; const t = b * w + a; if (!left[t]) { c += 1; s[0] += px[t * 3]; s[1] += px[t * 3 + 1]; s[2] += px[t * 3 + 2]; } } if (c) now.push([q, s[0] / c, s[1] / c, s[2] / c]); }
    now.forEach(([q, a, b, c]) => { px[q * 3] = a; px[q * 3 + 1] = b; px[q * 3 + 2] = c; left[q] = 0; go = true; });
  }
}
function solve(lv, seed, rounds) {
  const { px, hole, w, h } = lv; const good = new Uint8Array(w * h); const from = []; const want = [];
  for (let y = R; y < h - R; y += 1) for (let x = R; x < w - R; x += 1) { let bad = 0; for (let j = -R; j <= R && !bad; j += 1) for (let i = -R; i <= R; i += 1) if (hole[(y + j) * w + x + i]) { bad = 1; break; } if (bad) want.push(y * w + x); else { good[y * w + x] = 1; from.push(y * w + x); } }
  if (from.length < 20 || !want.length) return null;
  const nn = new Int32Array(w * h).fill(-1); const cost = new Float32Array(w * h).fill(1e9); const any = () => from[(Math.random() * from.length) | 0];
  const dist = (a, b, most) => { let s = 0; for (let j = -R; j <= R; j += 1) { let p = (a + j * w - R) * 3; let q = (b + j * w - R) * 3; for (let i = 0; i < (2 * R + 1) * 3; i += 1) { const d = px[p] - px[q]; s += d * d; p += 1; q += 1; } if (s > most) return s; } return s; };
  want.forEach((a) => { const s = seed?.(a % w, (a / w) | 0); nn[a] = s >= 0 && good[s] ? s : any(); });
  const wide = Math.max(w, h);
  for (let r = 0; r < rounds; r += 1) {
    want.forEach((a) => { cost[a] = dist(a, nn[a], 1e12); });
    for (let k = 0; k < 3; k += 1) {
      const back = k % 2; const step = back ? 1 : -1;
      for (let z = 0; z < want.length; z += 1) {
        const a = want[back ? want.length - 1 - z : z]; let best = nn[a]; let c = cost[a];
        const test = (b) => { if (b < 0 || b >= w * h || !good[b] || b === best) return; const d = dist(a, b, c); if (d < c) { c = d; best = b; } };
        const l = a + step; if (nn[l] >= 0) test(nn[l] - step); const u = a + step * w; if (nn[u] >= 0) test(nn[u] - step * w);
        for (let rad = wide; rad > 1; rad >>= 1) { const x = (best % w) + (((Math.random() * 2 - 1) * rad) | 0); const y = ((best / w) | 0) + (((Math.random() * 2 - 1) * rad) | 0); if (x >= R && y >= R && x < w - R && y < h - R) test(y * w + x); }
        nn[a] = best; cost[a] = c;
      }
    }
    const sum = new Float32Array(w * h * 3); const num = new Float32Array(w * h); let mean = 0; want.forEach((a) => { mean += cost[a]; }); mean = mean / want.length + 1;
    want.forEach((a) => { const g = Math.exp(-cost[a] / mean) + 1e-4; const b = nn[a]; for (let j = -R; j <= R; j += 1) for (let i = -R; i <= R; i += 1) { const p = a + j * w + i; if (!hole[p]) continue; const q = (b + j * w + i) * 3; sum[p * 3] += px[q] * g; sum[p * 3 + 1] += px[q + 1] * g; sum[p * 3 + 2] += px[q + 2] * g; num[p] += g; } });
    for (let p = 0; p < w * h; p += 1) if (hole[p] && num[p]) for (let i = 0; i < 3; i += 1) px[p * 3 + i] = sum[p * 3 + i] / num[p];
  }
  return nn;
}

/** photo: a canvas. mask: a canvas of the same size, painted where something must go. Gives a new canvas. */
export function fillHole(photo, mask) {
  const W = photo.width; const H = photo.height; const small = newCanvas(W / Math.max(1, Math.max(W, H) / 500), H / Math.max(1, Math.max(W, H) / 500)); const z = small.width / W;
  const sg = small.getContext('2d', { willReadFrequently: true }); sg.drawImage(mask, 0, 0, small.width, small.height); const md = sg.getImageData(0, 0, small.width, small.height).data;
  let x0 = 1e9; let y0 = 1e9; let x1 = -1; let y1 = -1; for (let y = 0; y < small.height; y += 1) for (let x = 0; x < small.width; x += 1) if (md[(y * small.width + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return photo;
  const pad = Math.max(28, Math.max(x1 - x0, y1 - y0) * 0.9); const bx = Math.max(0, x0 - pad) / z; const by = Math.max(0, y0 - pad) / z; const bw = Math.min(W, (x1 + pad) / z) - bx; const bh = Math.min(H, (y1 + pad) / z) - by;
  const k = Math.min(1, 340 / Math.max(bw, bh)); const a = newCanvas(bw * k, bh * k); const w = a.width; const h = a.height; const g = a.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  g.drawImage(mask, bx, by, bw, bh, 0, 0, w, h); const m = g.getImageData(0, 0, w, h).data; g.clearRect(0, 0, w, h); g.drawImage(photo, bx, by, bw, bh, 0, 0, w, h); const d = g.getImageData(0, 0, w, h);
  const px = new Float32Array(w * h * 3); const hole = new Uint8Array(w * h); for (let i = 0; i < w * h; i += 1) { px[i * 3] = d.data[i * 4]; px[i * 3 + 1] = d.data[i * 4 + 1]; px[i * 3 + 2] = d.data[i * 4 + 2]; if (m[i * 4 + 3] > 20) { const x = i % w; const y = (i / w) | 0; for (let j = -1; j <= 1; j += 1) for (let q = -1; q <= 1; q += 1) if (x + q >= 0 && y + j >= 0 && x + q < w && y + j < h) hole[(y + j) * w + x + q] = 1; } }
  const levels = [{ px, hole, w, h }]; while (Math.min(levels[0].w, levels[0].h) > 44 && levels.length < 5) levels.unshift(half(levels[0]));
  soak(levels[0]); let last = null;
  levels.forEach((lv, n) => {
    if (n) { const b = levels[n - 1]; for (let y = 0; y < lv.h; y += 1) for (let x = 0; x < lv.w; x += 1) { const q = y * lv.w + x; if (lv.hole[q]) { const p = Math.min(b.h - 1, y >> 1) * b.w + Math.min(b.w - 1, x >> 1); for (let i = 0; i < 3; i += 1) lv.px[q * 3 + i] = b.px[p * 3 + i]; } } }
    const b = levels[n - 1]; const old = last;
    last = solve(lv, old && ((x, y) => { const s = old[Math.min(b.h - 1, y >> 1) * b.w + Math.min(b.w - 1, x >> 1)]; return s < 0 ? -1 : (((s / b.w) | 0) * 2 + (y & 1)) * lv.w + (s % b.w) * 2 + (x & 1); }), n === levels.length - 1 ? 3 : 7);
  });
  for (let i = 0; i < w * h; i += 1) { d.data[i * 4] = px[i * 3]; d.data[i * 4 + 1] = px[i * 3 + 1]; d.data[i * 4 + 2] = px[i * 3 + 2]; } g.putImageData(d, 0, 0);
  // Only the hole is changed, with a soft edge.
  const top = newCanvas(bw, bh); const t = top.getContext('2d'); t.filter = `blur(${Math.max(1, 1.2 / k)}px)`; t.drawImage(mask, bx, by, bw, bh, 0, 0, bw, bh); t.drawImage(mask, bx, by, bw, bh, 0, 0, bw, bh); t.filter = 'none'; t.globalCompositeOperation = 'source-in'; t.imageSmoothingQuality = 'high'; t.drawImage(a, 0, 0, bw, bh);
  const out = newCanvas(W, H); const o = out.getContext('2d'); o.drawImage(photo, 0, 0); o.drawImage(top, bx, by); return out;
}
