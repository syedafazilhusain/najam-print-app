// Small files written by hand: a zip, a Word file, a JPEG's print size, what a photo says about itself.
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i += 1) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** files: [[name, Uint8Array | text | Blob]]. Nothing is squeezed: photos are small already. */
export async function zip(files, type = 'application/zip') {
  const parts = []; const list = []; let at = 0; const enc = new TextEncoder(); const now = new Date(); const time = (now.getHours() << 11) | (now.getMinutes() << 5); const day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const [name, what] of files) {
    const b = typeof what === 'string' ? enc.encode(what) : what instanceof Blob ? new Uint8Array(await what.arrayBuffer()) : what; const n = enc.encode(name);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(10, time, true); h.setUint16(12, day, true); h.setUint32(14, crc(b), true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, n.length, true);
    const e = new Uint8Array(46); const v = new DataView(e.buffer); v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); e.set(new Uint8Array(h.buffer, 4, 26), 6); v.setUint32(42, at, true);
    parts.push(h.buffer, n, b); list.push(e, n); at += 30 + n.length + b.length;
  }
  const size = list.reduce((s, x) => s + x.length, 0); const z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, size, true); z.setUint32(16, at, true);
  return new Blob([...parts, ...list, z.buffer], { type });
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
/** A Word file. lines: [{ t, size, bold, colour, align, line, dot, after }] */
export function word(lines) {
  const p = ({ t = '', size = 11, bold, colour, align, line, dot, after = 4 }) => {
    const rtl = /[\u0600-\u06ff]/.test(t); const run = `<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Nirmala UI"/>${bold ? '<w:b/><w:bCs/>' : ''}${colour ? `<w:color w:val="${colour.replace('#', '')}"/>` : ''}<w:sz w:val="${Math.round(size * 2)}"/><w:szCs w:val="${Math.round(size * 2)}"/>${rtl ? '<w:rtl/>' : ''}</w:rPr>`;
    return `<w:p><w:pPr>${line ? `<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="1" w:color="${(colour || '#444444').replace('#', '')}"/></w:pBdr>` : ''}${rtl ? '<w:bidi/>' : ''}<w:spacing w:before="0" w:after="${after * 20}"/>${dot ? '<w:ind w:left="284" w:hanging="200"/>' : ''}${align ? `<w:jc w:val="${align}"/>` : ''}</w:pPr>${(dot ? `\u2022 ${t}` : t).split('\n').map((x, i) => `<w:r>${run}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(x)}</w:t></w:r>`).join('')}</w:p>`;
  };
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  return zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}"><w:body>${lines.map(p).join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="700" w:footer="700" w:gutter="0"/></w:sectPr></w:body></w:document>`],
  ], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

/** Writes dots per inch into a JPEG. The picture itself is not touched. */
export async function withDpi(blob, dpi) {
  const b = new Uint8Array(await blob.arrayBuffer()); if (b[0] !== 0xff || b[1] !== 0xd8) return blob;
  if (b[2] === 0xff && b[3] === 0xe0 && b[6] === 0x4a && b[7] === 0x46) { b[13] = 1; b[14] = dpi >> 8; b[15] = dpi & 255; b[16] = dpi >> 8; b[17] = dpi & 255; return new Blob([b], { type: 'image/jpeg' }); }
  const j = new Uint8Array([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0]); return new Blob([b.slice(0, 2), j, b.slice(2)], { type: 'image/jpeg' });
}

/** What is hidden in a photo: camera, date, place, print size. */
export async function about(file) {
  const out = {}; const v = new DataView(await file.slice(0, 400000).arrayBuffer()); if (v.byteLength < 12) return out;
  if (v.getUint32(0) === 0x89504e47) { for (let at = 8; at + 12 < v.byteLength;) { const n = v.getUint32(at); if (v.getUint32(at + 4) === 0x70485973 && v.getUint8(at + 16) === 1) out.dpi = Math.round(v.getUint32(at + 8) * 0.0254); at += 12 + n; } return out; }
  if (v.getUint16(0) !== 0xffd8) return out;
  for (let at = 2; at + 4 < v.byteLength && v.getUint8(at) === 0xff && v.getUint8(at + 1) !== 0xda;) {
    const kind = v.getUint8(at + 1); const n = v.getUint16(at + 2);
    if (kind === 0xe0 && v.getUint8(at + 11) && !out.dpi) out.dpi = Math.round(v.getUint16(at + 12) * (v.getUint8(at + 11) === 2 ? 2.54 : 1));
    if (kind === 0xe1 && v.getUint32(at + 4) === 0x45786966) try {
      const t = at + 10; const le = v.getUint16(t) === 0x4949; const u16 = (o) => v.getUint16(o, le); const u32 = (o) => v.getUint32(o, le); const ratio = (o) => u32(o) / (u32(o + 4) || 1);
      const read = (o) => { const r = {}; const c = u16(t + o); for (let i = 0; i < c; i += 1) { const e = t + o + 2 + i * 12; const type = u16(e + 2); const m = u32(e + 4); const size = (type === 5 || type === 10 ? 8 : type === 3 ? 2 : type === 4 ? 4 : 1) * m; const p = size > 4 ? t + u32(e + 8) : e + 8; r[u16(e)] = type === 2 ? String.fromCharCode(...new Uint8Array(v.buffer, p, Math.min(m, 80))).replace(/\0.*$/, '').trim() : type === 5 ? Array.from({ length: Math.min(m, 3) }, (_, k) => ratio(p + k * 8)) : type === 3 ? u16(p) : u32(p); } return r; };
      const a = read(u32(t + 4)); out.camera = [a[0x10f], a[0x110]].filter(Boolean).join(' '); if (a[0x11a]) out.dpi = Math.round(a[0x11a][0]); out.program = a[0x131]; out.date = a[0x132]; if (a[0x8769]) out.date = read(a[0x8769])[0x9003] || out.date;
      if (a[0x8825]) { const g = read(a[0x8825]); const deg = (x) => x[0] + (x[1] || 0) / 60 + (x[2] || 0) / 3600; if (g[2] && g[4]) out.place = [deg(g[2]) * (g[1] === 'S' ? -1 : 1), deg(g[4]) * (g[3] === 'W' ? -1 : 1)]; }
    } catch { /* broken notes */ }
    at += 2 + n;
  }
  return out;
}
