// "1-5, 8" for a file of 10 pages gives 6 pages. null when it makes no sense.
export function countRange(text, last) {
  const pages = new Set();
  const parts = text.split(/[,\s]+/).filter(Boolean);
  if (!parts.length) return null;
  for (const p of parts) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(p);
    const from = Number(m?.[1]);
    const to = Number(m?.[2] ?? m?.[1]);
    if (!m || from < 1 || to < from || to > last) return null;
    for (let i = from; i <= to; i += 1) pages.add(i);
  }
  return pages.size;
}

// Word and PowerPoint write their page count inside the file (docProps/app.xml in a zip).
// It can be old, so it is only the first guess. null when it is not there.
export async function officePages(file) {
  try {
    const buf = new DataView(await file.arrayBuffer());
    let end = buf.byteLength - 22;
    while (end >= 0 && buf.getUint32(end, true) !== 0x06054b50) end -= 1;
    if (end < 0) return null;
    let at = buf.getUint32(end + 16, true);
    for (let n = buf.getUint16(end + 10, true); n > 0; n -= 1) {
      const size = buf.getUint32(at + 20, true);
      const name = buf.getUint16(at + 28, true);
      if (new TextDecoder().decode(new Uint8Array(buf.buffer, at + 46, name)) === 'docProps/app.xml') {
        const head = buf.getUint32(at + 42, true);
        const start = head + 30 + buf.getUint16(head + 26, true) + buf.getUint16(head + 28, true);
        const raw = new Blob([new Uint8Array(buf.buffer, start, size)]);
        const text = await (buf.getUint16(at + 10, true) === 0 ? raw : new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw')))).text();
        const found = Number(/<(?:Pages|Slides)>(\d+)</.exec(text)?.[1]);
        return found > 0 && found < 2000 ? found : null;
      }
      at += 46 + name + buf.getUint16(at + 30, true) + buf.getUint16(at + 32, true);
    }
  } catch { /* old .doc files are not zips */ }
  return null;
}
