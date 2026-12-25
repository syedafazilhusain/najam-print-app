// Talks to the scanner's worker. Without one (very old phones) the same work runs here.
export const MOST = 2800; // pixels on the longer side of a kept photo

let worker = null; let here = null; let n = 0;
const waits = new Map();
function boot() {
  if (worker || here) return;
  try {
    worker = new Worker(new URL('./scan.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { const w = waits.get(data.n); waits.delete(data.n); if (data.bad) w?.no(new Error(data.bad)); else w?.ok(data.out); };
    worker.onerror = () => { const old = [...waits.values()]; waits.clear(); worker = null; here = import('./scan.worker.js'); old.forEach((w) => here.then((m) => m.work(w.op, w.args)).then(w.ok, w.no)); };
  } catch { here = import('./scan.worker.js'); }
}
function run(op, args, move = []) {
  boot();
  if (!worker) return here.then((m) => m.work(op, args));
  n += 1;
  const id = n;
  return new Promise((ok, no) => { waits.set(id, { ok, no, op, args }); worker.postMessage({ n: id, op, args }, move); });
}
export const warm = () => boot();
export const forget = () => { if (worker || here) run('drop', {}).catch(() => {}); };

export const jpeg = (canvas, q) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), 'image/jpeg', q));

async function toCanvas(blob, max) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
const send = (key, c) => {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  const img = { data: d.data, width: d.width, height: d.height };
  return run('put', { key, img }, [d.data.buffer]);
};

/** Takes a new photo in (a file or a camera frame): finds the paper and which way is up. src arrives a moment later. */
export async function develop(key, photo, card) {
  const c = photo instanceof Blob ? await toCanvas(photo, MOST) : photo;
  const src = jpeg(c, 0.9);
  await send(key, c);
  const quad = await run('find', { key, card });
  const up = quad ? await run('level', { key, quad, card }) : { turn: 0, tilt: 0 };
  return { src, w: c.width, h: c.height, quad, ...up };
}
// page.photo names the photo; the two pages of an open book share one.
const ready = async ({ photo, src }) => { if (!(await run('has', { key: photo })) && !(await run('open', { key: photo, blob: src, max: MOST }).catch(() => false))) await send(photo, await toCanvas(src, MOST)); };
export async function straighten(page, quad) { await ready(page); return run('level', { key: page.photo, quad, card: page.card }); }

/** The finished page as a JPEG: { blob, width, height }. */
export async function draw(page, max, q = 0.85) {
  await ready(page);
  const { quad, turn, tilt, filter, card, wipe } = page;
  const o = await run('draw', { key: page.photo, page: { quad, turn, tilt, filter, card, wipe }, max, q });
  if (o.blob) return o;
  const c = document.createElement('canvas');
  c.width = o.width; c.height = o.height;
  c.getContext('2d').putImageData(new ImageData(o.data, o.width, o.height), 0, 0);
  return { blob: await jpeg(c, q), width: o.width, height: o.height };
}
/** The paper in a small camera frame. */
export const spot = (img, card) => run('find', { img: { data: img.data, width: img.width, height: img.height }, card }, [img.data.buffer]);
