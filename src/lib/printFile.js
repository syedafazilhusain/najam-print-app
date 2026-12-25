import { printPage } from './native';

// A page that lies on its side is turned, so it fills the A4 in every printer without changing the paper there.
async function upright(b) {
  const u = URL.createObjectURL(b);
  try { const i = new Image(); i.src = u; await i.decode(); if (i.naturalWidth <= i.naturalHeight) return b; const c = document.createElement('canvas'); c.width = i.naturalHeight; c.height = i.naturalWidth; const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(i, 0, 0); return await new Promise((ok) => { c.toBlob((x) => ok(x || b), 'image/jpeg', 0.93); }); } finally { URL.revokeObjectURL(u); }
}

/** Prints pictures or a PDF on this phone's or computer's printer. exact: the paper has its own margins, so it keeps its real size. */
export async function printFile(file, { name = file.name, width, exact } = {}) {
  let pics;
  if (/pdf$/.test(file.type) || /\.pdf$/i.test(file.name)) {
    const { openDoc, photoOf } = await import('./pdf');
    const { doc, close } = await openDoc(new Uint8Array(await file.arrayBuffer())); pics = [];
    for (let n = 1; n <= doc.numPages; n += 1) { const { width: a, height: b } = (await doc.getPage(n)).getViewport({ scale: 1 }); pics.push((await photoOf(doc, n, a > b ? 2806 : 1984, 0.93)).blob); } // 240 dots an inch
    close();
  } else pics = [file];
  if (exact) pics = await Promise.all(pics.map(upright));
  document.querySelector('.print-image')?.remove(); document.getElementById('print-size')?.remove();
  const box = document.createElement('div'); box.className = `print-area print-image ${exact ? 'print-exact' : ''}`;
  const urls = pics.map((b) => (typeof b === 'string' ? b : URL.createObjectURL(b)));
  await Promise.all(urls.map((src) => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = src; if (width) i.style.width = width; box.append(i); })));
  if (exact) { const s = document.createElement('style'); s.id = 'print-size'; s.textContent = '@page { size: A4; margin: 0; }'; document.head.append(s); }
  document.body.append(box);
  // Kept until the next print: Android reads the page after print() returns.
  window.addEventListener('afterprint', () => { box.remove(); document.getElementById('print-size')?.remove(); }, { once: true });
  setTimeout(() => printPage(name), 80);
}
