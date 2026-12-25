// The scanner's picture work, all on the phone: find the paper, make it straight, make it clean, write a PDF.
// Images are ImageData-like: { data: Uint8ClampedArray (RGBA), width, height }. Corners go top left, top right,
// bottom right, bottom left, as parts of the width and height (0 to 1).

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const WHOLE = [[0, 0], [1, 0], [1, 1], [0, 1]];

/* ---------- finding the paper ---------- */

function small(img, side) {
  const k = Math.max(1, Math.max(img.width, img.height) / side);
  const w = Math.max(8, Math.round(img.width / k));
  const h = Math.max(8, Math.round(img.height / k));
  const out = [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)];
  const n = new Float32Array(w * h);
  const step = Math.max(1, Math.floor(k / 3));
  for (let y = 0; y < img.height; y += step) {
    const row = Math.min(h - 1, Math.floor(y / k)) * w;
    for (let x = 0; x < img.width; x += step) {
      const to = row + Math.min(w - 1, Math.floor(x / k));
      const at = (y * img.width + x) * 4;
      out[0][to] += img.data[at]; out[1][to] += img.data[at + 1]; out[2][to] += img.data[at + 2]; n[to] += 1;
    }
  }
  for (let i = 0; i < n.length; i += 1) for (let c = 0; c < 3; c += 1) out[c][i] /= n[i] || 1;
  return { w, h, ch: out };
}

function blur(a, w, h, times) {
  let from = a;
  for (let t = 0; t < times; t += 1) {
    const mid = new Float32Array(w * h);
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = y * w + x; mid[i] = (from[x ? i - 1 : i] + 2 * from[i] + from[x < w - 1 ? i + 1 : i]) / 4; }
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = y * w + x; out[i] = (mid[y ? i - w : i] + 2 * mid[i] + mid[y < h - 1 ? i + w : i]) / 4; }
    from = out;
  }
  return from;
}

// Bright spreads, then shrinks back: writing, table lines and tile joints go, the paper's own edge stays.
function spread(a, w, h, by, up) { // up: 1 spreads the bright parts, -1 the dark ones
  const mid = new Float32Array(w * h); const out = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const row = y * w; const end = row + Math.min(w - 1, x + by);
    let v = -1e9;
    for (let i = row + Math.max(0, x - by); i <= end; i += 1) { const t = a[i] * up; if (t > v) v = t; }
    mid[row + x] = v;
  }
  for (let y = 0; y < h; y += 1) {
    const from = Math.max(0, y - by); const to = Math.min(h - 1, y + by);
    for (let x = 0; x < w; x += 1) {
      let v = -1e9;
      for (let i = from * w + x; i <= to * w + x; i += w) if (mid[i] > v) v = mid[i];
      out[y * w + x] = v * up;
    }
  }
  return out;
}

// Where two lines (x cos t + y sin t = r) meet.
function meet(a, b) {
  const d = a.c * b.s - a.s * b.c;
  return Math.abs(d) < 1e-6 ? null : [(a.r * b.s - b.r * a.s) / d, (b.r * a.c - a.r * b.c) / d];
}

/** The four corners of the paper, or null when it is not clear. card: look for the shape of an ID card. */
export function findPaper(img, card) {
  const { w, h, ch } = small(img, 300);
  const n = w * h;
  const gx = new Float32Array(n); const gy = new Float32Array(n); const mag = new Float32Array(n);
  // The strongest colour channel counts, so white paper on a pale table still has an edge.
  ch.map((c) => blur(spread(spread(blur(c, w, h, 1), w, h, 5, 1), w, h, 5, -1), w, h, 2)).forEach((c) => {
    for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
      const i = y * w + x;
      const dx = c[i - w + 1] + 2 * c[i + 1] + c[i + w + 1] - c[i - w - 1] - 2 * c[i - 1] - c[i + w - 1];
      const dy = c[i + w - 1] + 2 * c[i + w] + c[i + w + 1] - c[i - w - 1] - 2 * c[i - w] - c[i - w + 1];
      const m = Math.hypot(dx, dy);
      if (m > mag[i]) { mag[i] = m; gx[i] = dx; gy[i] = dy; }
    }
  });
  const sorted = Float32Array.from(mag).sort();
  const strong = Math.max(9, sorted[Math.floor(n * 0.86)]);
  const cap = Math.max(strong * 2, sorted[Math.floor(n * 0.97)]);

  // Straight lines: every edge point votes for the lines that run across its own slope.
  const T = 180; const R = Math.ceil(Math.hypot(w, h));
  const cos = []; const sin = [];
  for (let t = 0; t < T; t += 1) { cos[t] = Math.cos((t * Math.PI) / T); sin[t] = Math.sin((t * Math.PI) / T); }
  const votes = new Float32Array(T * (2 * R + 1));
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
    const i = y * w + x;
    if (mag[i] < strong) continue;
    const mid = Math.round((Math.atan2(gy[i], gx[i]) * T) / Math.PI);
    const v = Math.min(mag[i], cap) / cap;
    for (let d = -4; d <= 4; d += 1) {
      const t = (((mid + d) % T) + T) % T;
      votes[t * (2 * R + 1) + Math.round(x * cos[t] + y * sin[t]) + R] += v;
    }
  }
  const pick = (upright) => {
    const lines = [];
    const use = Float32Array.from(votes);
    for (let k = 0; k < 9; k += 1) {
      let best = 0; let at = -1;
      for (let t = 0; t < T; t += 1) {
        const side = t < 45 || t >= 135; // the line stands up when its normal lies flat
        if (side !== upright) continue;
        for (let r = 0; r <= 2 * R; r += 1) { const v = use[t * (2 * R + 1) + r]; if (v > best) { best = v; at = t * (2 * R + 1) + r; } }
      }
      if (at < 0 || best < Math.min(w, h) * 0.09) break;
      const t = Math.floor(at / (2 * R + 1)); const r = (at % (2 * R + 1)) - R;
      lines.push({ c: cos[t], s: sin[t], r, v: best });
      for (let d = -9; d <= 9; d += 1) for (let e = -7; e <= 7; e += 1) {
        const tt = t + d; const flip = tt < 0 || tt >= T; const t2 = ((tt % T) + T) % T;
        // the same line measured from its middle, so near-parallel copies go too
        const along = (w / 2) * cos[t2] + (h / 2) * sin[t2]; const was = (w / 2) * cos[t] + (h / 2) * sin[t];
        const r2 = Math.round(flip ? -(r - was) + along : r - was + along) + e + R;
        if (r2 >= 0 && r2 <= 2 * R) use[t2 * (2 * R + 1) + r2] = 0;
      }
    }
    // the edge of the photo itself, for a paper that runs out of it
    return lines.concat(upright ? [{ c: 1, s: 0, r: 0.5, rim: 1 }, { c: 1, s: 0, r: w - 1.5, rim: 1 }] : [{ c: 0, s: 1, r: 0.5, rim: 1 }, { c: 0, s: 1, r: h - 1.5, rim: 1 }]);
  };
  const up = pick(true); const flat = pick(false);
  const xAt = (l, y) => (l.r - y * l.s) / l.c; const yAt = (l, x) => (l.r - x * l.c) / l.s;
  const pairs = (list, at, min) => {
    const out = [];
    for (let a = 0; a < list.length; a += 1) for (let b = a + 1; b < list.length; b += 1) {
      const d = at(list[a]) - at(list[b]);
      if (Math.abs(d) > min) out.push(d < 0 ? [list[a], list[b]] : [list[b], list[a]]);
    }
    return out;
  };
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i += 1) lum[i] = 0.3 * ch[0][i] + 0.59 * ch[1][i] + 0.11 * ch[2][i];

  // How much of a side really has an edge under it, and whether the inside is the brighter side.
  const support = (a, b, line) => {
    if (line.rim) return { on: 0.42, lit: 0 };
    const len = dist(a, b); const steps = Math.max(12, Math.round(len / 4));
    const nx = -(b[1] - a[1]) / len; const ny = (b[0] - a[0]) / len; // points into the paper
    let on = 0; let lit = 0; let seen = 0;
    for (let k = 1; k < steps; k += 1) {
      const x = a[0] + ((b[0] - a[0]) * k) / steps; const y = a[1] + ((b[1] - a[1]) * k) / steps;
      if (x < 0 || y < 0 || x > w - 1 || y > h - 1) { on += 0.3; continue; }
      let best = 0;
      for (let d = -2; d <= 2; d += 1) {
        const px = Math.round(x + nx * d); const py = Math.round(y + ny * d);
        if (px < 1 || py < 1 || px > w - 2 || py > h - 2) continue;
        const i = py * w + px;
        if (mag[i] > strong * 0.55) best = Math.max(best, (Math.abs(gx[i] * nx + gy[i] * ny) / mag[i]) > 0.88 ? 1 : 0);
      }
      on += best;
      const at = (d) => { const px = Math.round(x + nx * d); const py = Math.round(y + ny * d); return px < 0 || py < 0 || px >= w || py >= h ? null : lum[py * w + px]; };
      const inn = at(5); const out = at(-5);
      if (inn !== null && out !== null) { lit += Math.sign(Math.round((inn - out) / 5)); seen += 1; }
    }
    return { on: on / (steps - 1), lit: seen ? lit / seen : 0 };
  };

  let top = null;
  const tall = pairs(up, (l) => xAt(l, h / 2), w * 0.18); const wide = pairs(flat, (l) => yAt(l, w / 2), h * 0.12);
  for (const [le, ri] of tall) for (const [to, bo] of wide) {
    const q = [meet(le, to), meet(ri, to), meet(ri, bo), meet(le, bo)];
    if (q.some((p) => !p || p[0] < -w * 0.06 || p[0] > w * 1.06 || p[1] < -h * 0.06 || p[1] > h * 1.06)) continue;
    let area = 0;
    for (let k = 0; k < 4; k += 1) { const a = q[k]; const b = q[(k + 1) % 4]; area += a[0] * b[1] - b[0] * a[1]; }
    area = area / 2 / n;
    if (area < 0.07) continue;
    const sides = [dist(q[0], q[1]), dist(q[1], q[2]), dist(q[2], q[3]), dist(q[3], q[0])];
    if (Math.min(sides[0], sides[2]) / Math.max(sides[0], sides[2]) < 0.45 || Math.min(sides[1], sides[3]) / Math.max(sides[1], sides[3]) < 0.45) continue;
    const rims = [le, ri, to, bo].filter((l) => l.rim).length;
    if (rims > 2) continue;
    const s = [support(q[0], q[1], to), support(q[1], q[2], ri), support(q[2], q[3], bo), support(q[3], q[0], le)];
    const on = s.map((x) => x.on);
    const low = Math.min(...on); const avg = on.reduce((a, b) => a + b) / 4;
    const lit = s.reduce((a, x) => a + x.lit, 0) / 4;
    const shape = card ? shapeOf(q, w, h) : 0;
    const score = (card ? 0.35 * (1 - Math.min(1, far(Math.max(shape, 1 / shape), 85.6 / 53.98) / 0.3)) : 0) + avg * 0.62 + low * 0.38 + 0.07 * lit + 0.42 * Math.sqrt(Math.min(area, 0.9)) - 0.05 * rims;
    if (!top || score > top.score) top = { score, q, low, avg };
  }
  if (!top || top.avg < 0.52 || top.low < 0.26) return null;
  const mx = top.q.reduce((a, c) => a + c[0], 0) / 4; const my = top.q.reduce((a, c) => a + c[1], 0) / 4;
  // a hair inside, so that no line of the table shows
  return top.q.map(([x, y]) => [Math.min(1, Math.max(0, (x + (mx - x) * 0.014 + 0.5) / w)), Math.min(1, Math.max(0, (y + (my - y) * 0.014 + 0.5) / h))]);
}

/** True when the four corners make a shape that can be straightened. */
export function goodShape(q, w = 1, h = 1) {
  let sign = 0;
  for (let i = 0; i < 4; i += 1) {
    const a = q[i]; const b = q[(i + 1) % 4]; const c = q[(i + 2) % 4];
    const z = (b[0] - a[0]) * w * (c[1] - b[1]) * h - (b[1] - a[1]) * h * (c[0] - b[0]) * w;
    if (Math.abs(z) < 1e-4 * w * h) return false;
    if (sign && Math.sign(z) !== sign) return false;
    sign = Math.sign(z);
  }
  return sign > 0;
}

/* ---------- making it straight ---------- */

// The unit square's way onto four points.
function square(p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2; const dx2 = x3 - x2; const dy1 = y1 - y2; const dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3; const sy = y0 - y1 + y2 - y3;
  const d = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / d; const k = (dx1 * sy - sx * dy1) / d;
  return [x1 - x0 + g * x1, x3 - x0 + k * x3, x0, y1 - y0 + g * y1, y3 - y0 + k * y3, y0, g, k];
}

// The paper's real width against its height. A photo taken at a slant makes the far side short, so side lengths
// alone give a wrong shape; the lens can be worked out from the four corners (Zhang and He).
function shapeOf(p, w, h) {
  const m = p.map(([x, y]) => [x - w / 2, y - h / 2]);
  const flat = (dist(p[0], p[1]) + dist(p[3], p[2])) / (dist(p[0], p[3]) + dist(p[1], p[2]));
  const [m1, m2, m4, m3] = m; // m1 tl, m2 tr, m3 bl, m4 br
  const det = (a, b, c) => a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]);
  const k2 = det(m1, m4, m3) / det(m2, m4, m3); const k3 = det(m1, m4, m2) / det(m3, m4, m2);
  const n2 = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 - 1]; const n3 = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 - 1];
  const f2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]);
  const side = Math.max(w, h);
  if (!Number.isFinite(f2) || f2 < (side * 0.45) ** 2 || f2 > (side * 3) ** 2) return flat; // seen from straight above
  const real = Math.sqrt(((n2[0] ** 2 + n2[1] ** 2) / f2 + n2[2] ** 2) / ((n3[0] ** 2 + n3[1] ** 2) / f2 + n3[2] ** 2));
  return Math.abs(Math.log(real / flat)) < 0.5 ? real : flat;
}
const KNOWN = [210 / 297, 85.6 / 53.98, 216 / 356, 216 / 279];
const far = (a, b) => Math.abs(Math.log(a / b));
const snap = (r) => { const s = KNOWN.flatMap((k) => [k, 1 / k]).sort((a, b) => far(a, r) - far(b, r))[0]; return far(s, r) < 0.045 ? s : r; };

/** Cuts the paper out and lays it flat. turn: quarter turns to the right. tilt: a small turn in radians, for lines that run crooked on the paper. */
export function flatten(img, corners, { max = 2200, turn = 0, tilt = 0, ratio } = {}) {
  const p = corners.map(([x, y]) => [x * img.width, y * img.height]);
  const across = Math.max(dist(p[0], p[1]), dist(p[3], p[2])); const down = Math.max(dist(p[0], p[3]), dist(p[1], p[2]));
  const whole = corners.every(([x, y], i) => x === WHOLE[i][0] && y === WHOLE[i][1]);
  let r = whole ? across / down : snap(shapeOf(p, img.width, img.height));
  if (ratio) r = r >= 1 ? ratio : 1 / ratio;
  let w = Math.max(across, down * r); let h = w / r;
  const k = Math.min(1, max / Math.max(w, h));
  w = Math.max(8, Math.round(w * k)); h = Math.max(8, Math.round(h * k));
  const m = square(p);
  const odd = turn % 2; const W = odd ? h : w; const H = odd ? w : h;
  const out = new Uint8ClampedArray(W * H * 4).fill(255);
  const { data, width, height } = img;
  const cs = Math.cos(tilt); const sn = Math.sin(tilt);
  for (let y = 0; y < h; y += 1) {
    const yy = y + 0.5 - h / 2;
    for (let x = 0; x < w; x += 1) {
      const xx = x + 0.5 - w / 2;
      const u = tilt ? (xx * cs - yy * sn) / w + 0.5 : (x + 0.5) / w;
      const v = tilt ? (xx * sn + yy * cs) / h + 0.5 : (y + 0.5) / h;
      if (u < 0 || v < 0 || u > 1 || v > 1) continue; // stays white
      const z = m[6] * u + m[7] * v + 1;
      const sx = Math.min(width - 1.001, Math.max(0, (m[0] * u + m[1] * v + m[2]) / z - 0.5));
      const sy = Math.min(height - 1.001, Math.max(0, (m[3] * u + m[4] * v + m[5]) / z - 0.5));
      const ix = sx | 0; const iy = sy | 0; const fx = sx - ix; const fy = sy - iy;
      const a = (iy * width + ix) * 4; const b = a + 4; const c = a + width * 4; const d = c + 4;
      const wa = (1 - fx) * (1 - fy); const wb = fx * (1 - fy); const wc = (1 - fx) * fy; const wd = fx * fy;
      const to = (turn === 0 ? y * W + x : turn === 1 ? x * W + (W - 1 - y) : turn === 2 ? (H - 1 - y) * W + (W - 1 - x) : (H - 1 - x) * W + y) * 4;
      out[to] = data[a] * wa + data[b] * wb + data[c] * wc + data[d] * wd;
      out[to + 1] = data[a + 1] * wa + data[b + 1] * wb + data[c + 1] * wc + data[d + 1] * wd;
      out[to + 2] = data[a + 2] * wa + data[b + 2] * wb + data[c + 2] * wc + data[d + 2] * wd;
      out[to + 3] = 255;
    }
  }
  return { data: out, width: W, height: H };
}

/* ---------- making it clean ---------- */

// What a soft copy of the picture lacks: added back, it makes letters crisp. Weak grain is left out.
function edges(data, w, h) {
  const l = new Float32Array(w * h);
  for (let i = 0, k = 0; i < l.length; i += 1, k += 4) l[i] = 0.3 * data[k] + 0.59 * data[k + 1] + 0.11 * data[k + 2];
  const mid = new Float32Array(w * h); const out = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = y * w + x; const a = x > 1 ? i - 2 : i; const b = x < w - 2 ? i + 2 : i; mid[i] = (l[a] + 2 * l[x ? i - 1 : i] + 2 * l[i] + 2 * l[x < w - 1 ? i + 1 : i] + l[b]) / 8; }
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x; const s = (mid[y > 1 ? i - 2 * w : i] + 2 * mid[y ? i - w : i] + 2 * mid[i] + 2 * mid[y < h - 1 ? i + w : i] + mid[y < h - 2 ? i + 2 * w : i]) / 8;
    const d = l[i] - s; const a = Math.abs(d);
    out[i] = a < 3 ? 0 : (d - Math.sign(d) * 3) * 1.25;
  }
  return out;
}
const at = (v) => (Math.min(1, Math.max(0, v)) * 1024) | 0;

// The colour of the bare paper in every part of the page: shadows and yellow light show up here and go away.
function light(img, reach) {
  const { data, width, height } = img;
  const cell = Math.max(6, Math.round(Math.max(width, height) / 42));
  const w = Math.ceil(width / cell); const h = Math.ceil(height / cell);
  const map = [0, 1, 2].map(() => new Float32Array(w * h));
  const count = new Uint16Array(256);
  const step = Math.max(1, Math.floor(cell / 14));
  for (let cy = 0; cy < h; cy += 1) for (let cx = 0; cx < w; cx += 1) {
    const x1 = Math.min(width, (cx + 1) * cell); const y1 = Math.min(height, (cy + 1) * cell);
    for (let c = 0; c < 3; c += 1) {
      count.fill(0);
      let n = 0;
      for (let y = cy * cell; y < y1; y += step) for (let x = cx * cell; x < x1; x += step) { count[data[(y * width + x) * 4 + c]] += 1; n += 1; }
      let left = n * 0.12; let v = 255;
      while (v > 0 && (left -= count[v]) > 0) v -= 1;
      map[c][cy * w + cx] = v;
    }
  }
  return {
    cell, w, h,
    ch: map.map((a) => {
      // a dark picture or a thick heading is not shadow: such cells take the paper around them
      let m = a;
      for (let t = 0; t < reach; t += 1) {
        const o = Float32Array.from(m);
        for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
          let best = m[y * w + x];
          for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) if (y + j >= 0 && y + j < h && x + i >= 0 && x + i < w) best = Math.max(best, m[(y + j) * w + x + i] * 0.985);
          o[y * w + x] = best;
        }
        m = o;
      }
      return blur(m, w, h, 3);
    }),
  };
}

/* ---------- which way is up ---------- */

// Ink as 0 to 1 on a small copy, without the shadows.
function inkOf(img, side) {
  const { w, h, ch } = small(img, side);
  const grey = new Float32Array(w * h);
  for (let i = 0; i < grey.length; i += 1) grey[i] = Math.min(ch[0][i], ch[1][i], ch[2][i]);
  const paper = blur(spread(grey, w, h, Math.round(side / 50), 1), w, h, 4);
  const edge = Math.round(Math.min(w, h) * 0.03); // the cut edge of the paper is no writing
  const ink = new Float32Array(w * h);
  for (let y = edge; y < h - edge; y += 1) for (let x = edge; x < w - edge; x += 1) { const i = y * w + x; const d = 1 - grey[i] / Math.max(30, paper[i]); ink[i] = d > 0.16 ? Math.min(1, d * 1.8) : 0; }
  return { w, h, ink };
}
// Lines of writing give rows full of ink next to empty rows. How sharp that is, for a page turned by a.
function rows(p, a, across) {
  const { w, h, ink } = p;
  const W = across ? h : w; const H = across ? w : h;
  const t = Math.tan(a); const n = H + Math.ceil(Math.abs(t) * W) + 2; const off = t < 0 ? 0 : t * W;
  const sum = new Float32Array(n);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const v = ink[across ? x * w + y : y * w + x]; if (v) sum[Math.round(y - x * t + off)] += v; }
  let e = 0; let all = 0;
  for (let i = 1; i < n; i += 1) { e += (sum[i] - sum[i - 1]) ** 2; all += sum[i]; }
  return { e: all ? e / (all * all) : 0, sum, all };
}

/** { turn, tilt } that make the writing on a flat page level and upright. Changes nothing when it is not sure. */
export function level(img) {
  const p = inkOf(img, 560);
  const flat = rows(p, 0, false);
  if (flat.all < p.w * p.h * 0.004) return { turn: 0, tilt: 0 }; // hardly any writing
  const best = (across) => {
    let top = { e: 0, a: 0 };
    for (let d = -7; d <= 7; d += 0.5) { const a = (d * Math.PI) / 180; const r = rows(p, a, across); if (r.e > top.e) top = { e: r.e, a }; }
    for (let d = -4; d <= 4; d += 1) { const a = top.a + (d * 0.1 * Math.PI) / 180; const r = rows(p, a, across); if (r.e > top.e) top = { e: r.e, a }; }
    return top;
  };
  const lie = best(false); const stand = best(true);
  const wide = (r, n) => r.e * n; // a longer row collects more ink
  const sideways = wide(stand, p.w) > wide(lie, p.h) * 1.7;
  if (!sideways && wide(lie, p.h) < wide(stand, p.w) * 1.15) return { turn: 0, tilt: 0 };
  const pick = sideways ? stand : lie;

  // Upright or on its head: small letters fill the middle of a line, and more tall strokes rise above it than hang
  // below it. Hindi has its long line at the top of the letters.
  const { sum } = rows(p, pick.a, sideways);
  const peak = Float32Array.from(sum).sort()[Math.floor(sum.length * 0.93)];
  let above = 0; let below = 0; let bar = 0; let lines = 0;
  for (let i = 1; i < sum.length - 1; i += 1) {
    if (sum[i] < peak * 0.12) continue;
    let j = i; while (j < sum.length - 1 && sum[j] >= peak * 0.12) j += 1;
    const n = j - i;
    if (n >= 5 && n <= 34) {
      let hi = 0; let at = i; for (let k = i; k < j; k += 1) if (sum[k] > hi) { hi = sum[k]; at = k; }
      let a = i; while (sum[a] < hi * 0.5) a += 1;
      let b = j - 1; while (sum[b] < hi * 0.5) b -= 1;
      for (let k = i; k < a; k += 1) above += sum[k] / hi;
      for (let k = b + 1; k < j; k += 1) below += sum[k] / hi;
      if (b - a >= 2) bar += ((a + b) / 2 - at) / (b - a);
      lines += 1;
    }
    i = j;
  }
  const lean = lines >= 5 ? (above - below) / Math.max(0.5, above + below) + (bar / lines) * 1.1 : 0; // positive: the first rows are the top
  // turned on its side the first rows are the left edge: with the top there, one quarter turn to the right puts it up
  const tilt = lines >= 4 && Math.abs(pick.a) > 0.0035 ? pick.a : 0;
  if (sideways) return { turn: lean < -0.25 ? 3 : 1, tilt: -tilt };
  return { turn: lean < -0.3 ? 2 : 0, tilt };
}

export const FILTERS = ['enhance', 'clean', 'grey', 'bw', 'photo'];
/** enhance: like clean, with sharper letters and fuller colours. clean: colours on white paper. grey, bw: the same without colour. photo: as the camera saw it. */
export function clean(img, how, card) {
  if (how === 'photo') return img;
  const { data, width, height } = img;
  const bg = light(img, card ? 9 : 3); // the photo and the coloured bands of a card are no shadow
  const out = new Uint8ClampedArray(data.length);
  const lo = how === 'bw' ? 0.5 : how === 'enhance' ? 0.16 : 0.1; const hi = how === 'bw' ? 0.8 : 0.87;
  const curve = new Uint8Array(1025);
  for (let i = 0; i <= 1024; i += 1) { const t = Math.min(1, Math.max(0, (i / 1024 - lo) / (hi - lo))); curve[i] = 255 * (how === 'bw' ? t * t * (3 - 2 * t) : t ** (how === 'enhance' ? 1.5 : 1.3)); }
  const line = [0, 1, 2].map(() => new Float32Array(width));
  const sharp = how === 'enhance' ? edges(data, width, height) : null;
  for (let y = 0; y < height; y += 1) {
    const gy = Math.min(bg.h - 1, Math.max(0, (y + 0.5) / bg.cell - 0.5)); const y0 = gy | 0; const y1 = Math.min(bg.h - 1, y0 + 1); const fy = gy - y0;
    for (let c = 0; c < 3; c += 1) for (let x = 0; x < width; x += 1) {
      const px = Math.min(bg.w - 1, Math.max(0, (x + 0.5) / bg.cell - 0.5)); const x0 = px | 0; const x1 = Math.min(bg.w - 1, x0 + 1); const fx = px - x0;
      const m = bg.ch[c];
      line[c][x] = (m[y0 * bg.w + x0] * (1 - fx) + m[y0 * bg.w + x1] * fx) * (1 - fy) + (m[y1 * bg.w + x0] * (1 - fx) + m[y1 * bg.w + x1] * fx) * fy;
    }
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const r = Math.min(1, data[i] / Math.max(40, line[0][x])); const g = Math.min(1, data[i + 1] / Math.max(40, line[1][x])); const b = Math.min(1, data[i + 2] / Math.max(40, line[2][x]));
      if (sharp) {
        const s = sharp[y * width + x] / Math.max(60, line[1][x]); const m = 0.3 * r + 0.59 * g + 0.11 * b; const q = 1.22;
        out[i] = curve[at(m + (r - m) * q + s)]; out[i + 1] = curve[at(m + (g - m) * q + s)]; out[i + 2] = curve[at(m + (b - m) * q + s)];
      } else if (how === 'clean') { out[i] = curve[(r * 1024) | 0]; out[i + 1] = curve[(g * 1024) | 0]; out[i + 2] = curve[(b * 1024) | 0]; } else {
        const v = curve[((0.3 * r + 0.59 * g + 0.11 * b) * 1024) | 0];
        out[i] = v; out[i + 1] = v; out[i + 2] = v;
      }
      out[i + 3] = 255;
    }
  }
  return { data: out, width, height };
}

/** Rubs things out: every stroke is filled with the colour of the paper around it. strokes: [{ pts: [[x, y]], width }], in parts of the width (y too). */
export function wipe(img, strokes, white) {
  const { data, width, height } = img;
  const bg = white ? null : light(img, 3);
  const disc = (cx, cy, r) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(height - 1, Math.ceil(cy + r)); y += 1) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(width - 1, Math.ceil(cx + r)); x += 1) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      const i = (y * width + x) * 4; const m = bg ? Math.min(bg.h - 1, (y / bg.cell) | 0) * bg.w + Math.min(bg.w - 1, (x / bg.cell) | 0) : 0;
      for (let c = 0; c < 3; c += 1) data[i + c] = bg ? bg.ch[c][m] : 255;
    }
  };
  strokes.forEach(({ pts, width: w }) => {
    const r = Math.max(1, (w * width) / 2);
    pts.forEach((p, i) => {
      const a = i ? pts[i - 1] : p; const n = Math.max(1, Math.ceil((dist(a, p) * width) / (r * 0.4)));
      for (let k = 1; k <= n; k += 1) disc((a[0] + ((p[0] - a[0]) * k) / n) * width, (a[1] + ((p[1] - a[1]) * k) / n) * width, r);
    });
  });
  return img;
}
/** The same strokes after the page got a quarter turn to the right. ratio: height by width before the turn. */
export const turnStrokes = (strokes, ratio) => strokes.map((s) => ({ pts: s.pts.map(([x, y]) => [(ratio - y) / ratio, x / ratio]), width: s.width / ratio }));
/** An open book: the left and the right page of one photo. */
export function halves(q) {
  const m = square(q); const on = (u, v) => { const z = m[6] * u + m[7] * v + 1; return [(m[0] * u + m[1] * v + m[2]) / z, (m[3] * u + m[4] * v + m[5]) / z]; };
  const top = on(0.5, 0); const low = on(0.5, 1);
  return [[q[0], top, low, q[3]], [top, q[1], q[2], low]];
}

/* ---------- the PDF ---------- */

const A4 = [595.28, 841.89];
const MM = 72 / 25.4;
/** pages: [[{ jpeg: Uint8Array, width, height }, ...]]. One picture fills its A4 page; two (an ID card) stand below each other in card size. */
export function makePdf(pages) {
  const parts = []; const at = []; let size = 0;
  const text = new TextEncoder();
  const put = (x) => { const b = typeof x === 'string' ? text.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, head, body) => { at[n] = size; put(`${n} 0 obj\n${head}`); if (body) { put(`\nstream\n`); put(body); put('\nendstream'); } put('\nendobj\n'); };
  put('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  let next = 3; const kids = [];
  pages.forEach((pics) => {
    const card = pics.length > 1 || pics[0].card;
    const [W, H] = !card && pics[0].width > pics[0].height ? [A4[1], A4[0]] : A4;
    const edge = 14;
    const ids = pics.map((p) => { const n = next; next += 1; obj(n, `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>`, p.jpeg); return n; });
    const draw = pics.map((p, i) => {
      let w; let h; let x; let y;
      if (card) { // the real size of a card
        const lie = p.width >= p.height; w = (lie ? 85.6 : 54) * MM; h = (w * p.height) / p.width;
        const slot = H * 0.42; x = (W - w) / 2; y = H - 60 - slot * i - slot / 2 - h / 2;
        if (pics.length === 1) y = (H - h) / 2;
      } else { const k = Math.min((W - 2 * edge) / p.width, (H - 2 * edge) / p.height); w = p.width * k; h = p.height * k; x = (W - w) / 2; y = (H - h) / 2; }
      return `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /I${i} Do Q`;
    }).join('\n');
    const c = next; obj(c, `<< /Length ${draw.length} >>`, text.encode(draw));
    const page = next + 1; next += 2;
    obj(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${c} 0 R /Resources << /XObject << ${ids.map((n, i) => `/I${i} ${n} 0 R`).join(' ')} >> >> >>`);
    kids.push(page);
  });
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] >>`);
  const xref = size;
  put(`xref\n0 ${next}\n0000000000 65535 f \n${at.slice(1).map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${next} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
