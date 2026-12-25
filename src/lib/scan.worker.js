// The scanner's heavy work, away from the screen, so buttons and the camera never freeze.
import { clean, findPaper, flatten, level, wipe } from './scan';

const held = new Map(); // the last photos, as pixels: the next change to a page needs no new decoding
const HOLD = 3;
const hold = (key, img) => { held.delete(key); held.set(key, img); while (held.size > HOLD) held.delete(held.keys().next().value); return img; };
const get = (key) => { const i = held.get(key); if (i) hold(key, i); return i; };

const CARD = 85.6 / 53.98;
const job = {
  put: ({ key, img }) => { hold(key, img); return true; },
  has: ({ key }) => held.has(key),
  drop: () => { held.clear(); return true; },
  async open({ key, blob, max }) { // a photo that is not held any more
    if (held.has(key)) return true;
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return false;
    const b = await createImageBitmap(blob);
    const k = Math.min(1, max / Math.max(b.width, b.height));
    const c = new OffscreenCanvas(Math.round(b.width * k), Math.round(b.height * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(b, 0, 0, c.width, c.height);
    b.close();
    hold(key, g.getImageData(0, 0, c.width, c.height));
    return true;
  },
  find: ({ key, img, card }) => findPaper(img || get(key), card),
  level: ({ key, quad, card }) => { const l = level(flatten(get(key), quad, { max: 760, ratio: card ? CARD : 0 })); return card ? { turn: l.turn, tilt: 0 } : l; },
  async draw({ key, page, max, q }) {
    const img = get(key);
    const o = clean(flatten(img, page.quad, { max: Math.min(max, Math.max(img.width, img.height)), turn: page.turn, tilt: page.tilt || 0, ratio: page.card ? CARD : 0 }), page.filter, page.card);
    if (page.wipe?.length) wipe(o, page.wipe, page.filter !== 'photo');
    if (typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.convertToBlob) {
      const c = new OffscreenCanvas(o.width, o.height);
      c.getContext('2d').putImageData(new ImageData(o.data, o.width, o.height), 0, 0);
      return { blob: await c.convertToBlob({ type: 'image/jpeg', quality: q }), width: o.width, height: o.height };
    }
    return { data: o.data, width: o.width, height: o.height };
  },
};

export const work = (op, args) => job[op](args);
if (typeof WorkerGlobalScope !== 'undefined') {
  self.onmessage = async ({ data: { n, op, args } }) => {
    try { const out = await work(op, args); self.postMessage({ n, out }, out?.data ? [out.data.buffer] : []); } catch (e) { self.postMessage({ n, bad: String(e) }); }
  };
}
