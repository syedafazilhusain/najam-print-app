// Draws A4 pages (resume, biodata, letters) on canvases, so any language comes out right, and makes the PDF from them.
// English lines are also laid under the picture as real text: a job website can then read and copy them.
export const PW = 794; export const PH = 1123; // A4 at 96 dots an inch
const REST = "'Noto Nastaliq Urdu', 'Noto Sans Devanagari'";
const FACES = { plain: `Poppins, ${REST}, sans-serif`, serif: `Lora, Poppins, ${REST}, serif`, deco: `'Yatra One', Poppins, ${REST}, sans-serif` };
const URDU = /[\u0600-\u06ff]/;
const DEVA = /[\u0900-\u097f]/;
export const inkOn = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 > 150 ? '#15132B' : '#FFFFFF'; };

export async function fontsFor(text, fancy) {
  if (fancy) await import('./fancyFonts');
  const say = text.slice(0, 4000) || 'A';
  if (fancy) await Promise.all([...[400, 600, 700].map((w) => document.fonts?.load(`${w} 20px Lora`, `A${say}`)), document.fonts?.load("400 20px 'Yatra One'", `A${say}`)]).catch(() => {});
  await Promise.all([400, 500, 600, 700].flatMap((w) => [document.fonts?.load(`${w} 20px Poppins`, `A${say}`), URDU.test(say) && w < 700 && w !== 500 && document.fonts?.load(`${w} 20px 'Noto Nastaliq Urdu'`, say)])).catch(() => {});
}

export class Paper {
  constructor(k = 2.6, z = 1) { this.k = k; this.z = z; // z: all letters a little smaller, to fit one page
    this.pages = []; this.n = -1; this.left = 60; this.wide = PW - 120; this.top = 60; this.foot = 60; this.back = null; this.next(); }

  next() {
    this.n += 1;
    if (!this.pages[this.n]) {
      const c = document.createElement('canvas');
      c.width = Math.round(PW * this.k); c.height = Math.round(PH * this.k);
      const g = c.getContext('2d');
      g.scale(this.k, this.k); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH);
      this.pages.push({ canvas: c, g, words: [] });
      this.back?.(g, this.n);
    }
    this.y = this.top;
  }
  setBack(f) { this.back = f; this.pages.forEach((p, i) => f(p.g, i)); }
  get g() { return this.pages[this.n].g; }
  go(n, y) { this.n = n; this.y = y; }
  need(h) { if (this.y + h > PH - this.foot && this.y > this.top + 1) this.next(); }

  font({ size = 14, weight = 400, face = this.face }) { return `${face === 'deco' ? 400 : weight} ${size * this.z}px ${FACES[face] || FACES.plain}`; }
  high(text, { size = 14 }) { return size * this.z * (URDU.test(text) ? 2.15 : DEVA.test(text) ? 1.65 : 1.5); }
  split(text, w, o) {
    const g = this.g; g.font = this.font(o);
    const out = [];
    String(text).split('\n').forEach((para) => {
      let line = '';
      para.split(/ +/).forEach((word) => {
        let rest = word;
        const both = line ? `${line} ${rest}` : rest;
        if (g.measureText(both).width <= w) { line = both; return; }
        if (line) out.push(line);
        while (g.measureText(rest).width > w && rest.length > 1) { // one very long word, like a web address
          let n = rest.length - 1;
          while (n > 1 && g.measureText(rest.slice(0, n)).width > w) n -= 1;
          out.push(rest.slice(0, n)); rest = rest.slice(n);
        }
        line = rest;
      });
      out.push(line);
    });
    return out;
  }
  tall(text, w, o = {}) { return this.split(text, w, o).reduce((s, l) => s + this.high(l || text, o), 0); }
  /** Writes text at the current height and moves down. */
  text(text, o = {}) {
    if (!text) return;
    const { x = this.left, w = this.wide, colour = '#1B1930', size = 14, align = 'start', keep = false, after = 0 } = o;
    const lines = this.split(text, w, o);
    if (keep) this.need(lines.reduce((s, l) => s + this.high(l || text, o), 0));
    lines.forEach((l) => {
      const h = this.high(l || text, o);
      this.need(h);
      if (l) {
        const g = this.g; const rtl = URDU.test(l);
        g.font = this.font(o); g.fillStyle = colour; g.textBaseline = 'middle'; g.direction = rtl ? 'rtl' : 'ltr';
        const at = align === 'center' ? 'center' : (align === 'end') !== Boolean(rtl || o.rtl) ? 'right' : 'left';
        g.textAlign = at;
        const px = at === 'center' ? x + w / 2 : at === 'right' ? x + w : x;
        g.fillText(l, px, this.y + h / 2);
        if (/^[\x20-\x7e]+$/.test(l)) { const m = g.measureText(l).width; this.pages[this.n].words.push({ t: l, x: at === 'center' ? px - m / 2 : at === 'right' ? px - m : px, y: this.y + h / 2 + size * this.z * 0.34, size: size * this.z, w: m }); }
      }
      this.y += h;
    });
    this.y += after;
  }
  box(x, y, w, h, colour, r = 0) { const g = this.g; g.fillStyle = colour; g.beginPath(); if (r && g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); }
  line(colour = '#D8D5E8', x = this.left, w = this.wide, thick = 1) { this.box(x, this.y, w, thick, colour); }
  /** A photo that fills its place. */
  photo(img, x, y, w, h, r = 0) {
    const g = this.g; const k = Math.max(w / img.width, h / img.height);
    g.save(); g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.clip();
    g.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k); g.restore();
  }
}

const blobOf = (c, type, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), type, q));
export async function paperPdf(paper, title) {
  const { PDFDocument, StandardFonts } = await import('@cantoo/pdf-lib');
  const d = await PDFDocument.create();
  d.setTitle(title); d.setCreator('Najam Print');
  const f = await d.embedFont(StandardFonts.Helvetica);
  const u = 595.28 / PW;
  for (const { canvas, words } of paper.pages) {
    const p = d.addPage([595.28, 841.89]);
    words.forEach((t) => { const size = Math.max(1, t.size * (t.w / Math.max(1, f.widthOfTextAtSize(t.t, t.size)))); p.drawText(t.t, { x: t.x * u, y: 841.89 - t.y * u, size: size * u, font: f, opacity: 0 }); });
    const img = await d.embedJpg(await (await blobOf(canvas, 'image/jpeg', 0.93)).arrayBuffer());
    p.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }
  return new Blob([await d.save()], { type: 'application/pdf' });
}
export async function smallPicture(canvas, w = 260) {
  const c = document.createElement('canvas');
  c.width = w; c.height = Math.round(canvas.height * (w / canvas.width));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, c.width, c.height);
  return blobOf(c, 'image/jpeg', 0.85);
}

/** Draws again with smaller letters while it runs over to a second page by a little. */
export function fitted(draw, k, zoom = 1) { // zoom: bigger or smaller letters, as asked for
  let p;
  for (const z of [zoom, 1, 0.94, 0.88, 0.82, 0.76, 0.72].filter((x) => x <= zoom)) { p = draw(new Paper(k, z)); if (p.pages.length === 1) return p; }
  return draw(new Paper(k, zoom)); // it really needs more pages
}
