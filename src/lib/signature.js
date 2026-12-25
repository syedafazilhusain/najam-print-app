// Checks the digital signature inside a PDF (Aadhaar, PAN, DigiLocker, eSign) by the same rules as Adobe:
// 1. nothing in the file has changed since it was signed, 2. the signature fits the signer's certificate,
// 3. that certificate leads step by step to the Government of India's root (CCA India). The roots and the licensed
// certifying authorities come from cca.gov.in and are kept in ./seg/cca.json. Nothing is sent anywhere.
const latin = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/* ---------- reading DER ---------- */
function der(b, at = 0) {
  if (at + 2 > b.length) throw new Error('der');
  let p = at + 1; let n = b[p]; p += 1;
  if ((b[at] & 31) === 31 || n === 128) throw new Error('der');
  if (n > 128) { let c = n - 128; if (c > 4) throw new Error('der'); n = 0; while (c) { n = n * 256 + b[p]; p += 1; c -= 1; } }
  if (p + n > b.length) throw new Error('der');
  return { tag: b[at], body: b.subarray(p, p + n), all: b.subarray(at, p + n), end: p + n };
}
function kids(node) { const out = []; let at = 0; while (at < node.body.length) { const k = der(node.body, at); out.push(k); at = k.end; } return out; }
function oid(node) { const b = node.body; const out = [Math.min(2, Math.floor(b[0] / 40))]; out.push(b[0] - out[0] * 40); let v = 0; for (let i = 1; i < b.length; i += 1) { v = v * 128 + (b[i] & 127); if (b[i] < 128) { out.push(v); v = 0; } } return out.join('.'); }
const time = (node) => { const s = latin(node.body); const y = node.tag === 0x17 ? (Number(s.slice(0, 2)) < 50 ? '20' : '19') + s : s; return Date.UTC(+y.slice(0, 4), +y.slice(4, 6) - 1, +y.slice(6, 8), +y.slice(8, 10), +y.slice(10, 12), +y.slice(12, 14) || 0); };
const HASH = { '2.16.840.1.101.3.4.2.1': 'SHA-256', '2.16.840.1.101.3.4.2.2': 'SHA-384', '2.16.840.1.101.3.4.2.3': 'SHA-512' };
const SIGN = { '1.2.840.113549.1.1.11': 'SHA-256', '1.2.840.113549.1.1.12': 'SHA-384', '1.2.840.113549.1.1.13': 'SHA-512' };
const NAMES = { '2.5.4.3': 'cn', '2.5.4.10': 'o', '2.5.4.11': 'ou' };

function cert(bytes) {
  const [tbs, alg, sig] = kids(der(bytes));
  const f = kids(tbs); if (f[0].tag === 0xa0) f.shift();
  const [serial, , issuer, valid, subject, key] = f;
  const who = {};
  kids(subject).forEach((set) => kids(set).forEach((pair) => { const [k, v] = kids(pair); const n = NAMES[oid(k)]; if (n) who[n] = new TextDecoder(v.tag === 0x1e ? 'utf-16be' : 'utf-8').decode(v.body); }));
  let ca = false;
  f.slice(6).filter((x) => x.tag === 0xa3).forEach((x) => kids(kids(x)[0]).forEach((e) => { const p = kids(e); if (oid(p[0]) === '2.5.29.19') { const c = kids(der(p[p.length - 1].body)); ca = c[0]?.tag === 1 && c[0].body[0] !== 0; } }));
  const [from, to] = kids(valid).map(time);
  let above = ''; kids(issuer).forEach((set) => kids(set).forEach((pair) => { const [k, v] = kids(pair); if (oid(k) === '2.5.4.3') above = new TextDecoder(v.tag === 0x1e ? 'utf-16be' : 'utf-8').decode(v.body); }));
  return { by: above, all: der(bytes).all, tbs: tbs.all, alg: oid(kids(alg)[0]), sig: sig.body.subarray(1), serial: serial.body, issuer: issuer.all, subject: subject.all, key: key.all, who, ca, from, to };
}
async function fits(keyBytes, hash, sig, data) {
  try {
    if (oid(kids(kids(der(keyBytes))[0])[0]) !== '1.2.840.113549.1.1.1') return false; // India's authorities sign with RSA
    const key = await crypto.subtle.importKey('spki', keyBytes, { name: 'RSASSA-PKCS1-v1_5', hash }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, data);
  } catch { return false; }
}

let trust = null;
const known = () => { trust = trust || fetch('./seg/cca.json').then((r) => { if (!r.ok) throw new Error('trust'); return r.json(); }).then((j) => { const open = (l) => l.map((x) => cert(Uint8Array.from(atob(x), (c) => c.charCodeAt(0)))); return { roots: open(j.roots), cas: open(j.cas) }; }).catch((e) => { trust = null; throw e; }); return trust; };

async function toRoot(first, given, when) {
  const { roots, cas } = await known();
  let c = first;
  for (let i = 0; i < 6; i += 1) {
    if (when < c.from || when > c.to) return null;
    const above = [...roots, ...cas, ...given.filter((x) => x.ca)].filter((x) => same(x.subject, c.issuer) && !same(x.all, c.all));
    let next = null;
    for (const x of above) if (SIGN[c.alg] && await fits(x.key, SIGN[c.alg], c.sig, c.tbs)) { next = x; break; } // eslint-disable-line no-await-in-loop
    if (!next) return null;
    if (roots.some((r) => same(r.all, next.all))) return when >= next.from && when <= next.to ? next : null;
    if (!next.ca) return null;
    c = next;
  }
  return null;
}

async function one(bytes, range, hexText) {
  const out = { state: 'unknown', by: '', at: null };
  const cms = Uint8Array.from(hexText.match(/../g) || [], (x) => parseInt(x, 16));
  const signed = kids(kids(der(cms))[1])[0]; const parts = kids(signed);
  const content = kids(parts[2]);
  const given = parts.filter((x) => x.tag === 0xa0).flatMap(kids).filter((x) => x.tag === 0x30).map((x) => { try { return cert(x.all); } catch { return null; } }).filter(Boolean);
  const info = kids(kids(parts[parts.length - 1])[0]);
  const [, sid, digest] = info; const hash = HASH[oid(kids(digest)[0])];
  const attrs = info.find((x) => x.tag === 0xa0); const sig = info.find((x, i) => i > 2 && x.tag === 4);
  if (sid.tag !== 0x30 || !sig) return out;
  const [issuer, serial] = kids(sid);
  const signer = given.find((c) => same(c.issuer, issuer.all) && same(c.serial, serial.body));
  if (!signer) return out;
  out.by = signer.who.cn || signer.who.o || ''; out.org = signer.who.o || ''; out.issuer = signer.by;
  if (!hash || !attrs || content[1]) return out; // an old kind of signature that this check does not cover
  const [a, b, c, d] = range; const data = new Uint8Array(b + d); data.set(bytes.subarray(a, a + b)); data.set(bytes.subarray(c, c + d), b);
  const sum = new Uint8Array(await crypto.subtle.digest(hash, data));
  const list = kids(attrs).map((x) => { const [k, v] = kids(x); return [oid(k), kids(v)[0]]; });
  const said = list.find(([k]) => k === '1.2.840.113549.1.9.4')?.[1]; const when = list.find(([k]) => k === '1.2.840.113549.1.9.5')?.[1];
  if (!said || !same(said.body, sum)) return { ...out, state: 'changed' };
  const set = attrs.all.slice(); set[0] = 0x31;
  if (!await fits(signer.key, hash, sig.body, set)) return { ...out, state: 'changed' };
  out.at = when ? time(when) : null;
  const root = await toRoot(signer, given, out.at || Date.now());
  return { ...out, state: root ? 'valid' : 'unknown', root: root?.who.cn };
}

/** null when the PDF is not signed. Else { state: 'valid' | 'changed' | 'unknown', by, org, at, root, count }. bytes: the file as it came, still locked if it was. */
export async function checkSignature(bytes) {
  const text = latin(bytes); const found = [];
  for (const m of text.matchAll(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g)) found.push(m.slice(1).map(Number));
  const real = found.filter(([a, b, c, d]) => a === 0 && b > 0 && c > b && d >= 0 && c + d <= bytes.length);
  if (!real.length) return null;
  const all = [];
  for (const r of real) {
    const gap = /^<([0-9A-Fa-f\s]*)>$/.exec(text.slice(r[1], r[2]).trim());
    try { all.push(gap ? await one(bytes, r, gap[1].replace(/\s/g, '')) : { state: 'changed', by: '' }); } catch (e) { if (e.message === 'trust') throw e; all.push({ state: 'unknown', by: '' }); } // eslint-disable-line no-await-in-loop
  }
  // The last signature has to cover the whole file, or something was added after it.
  const reach = Math.max(...real.map(([, , c, d]) => c + d));
  const last = all[real.findIndex(([, , c, d]) => c + d === reach)];
  const rest = text.slice(reach).trim();
  const state = rest ? 'changed' : all.find((x) => x.state !== 'valid')?.state || 'valid';
  return { ...last, state, count: all.length };
}

const TZ = 5.5 * 3600000;
export const signedAt = (ms) => { if (!ms) return ''; const d = new Date(ms + TZ); const p = (n) => String(n).padStart(2, '0'); return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} IST`; };

/** A copy for printing in which the place of the signature shows the right tick. Only for a signature that was found valid. doc: the open pdf.js file, bytes: the same file without a lock. */
export async function withTick(bytes, doc, check) {
  if (check?.state !== 'valid') throw new Error('not valid');
  const { PDFDocument, PDFName, PDFArray, rgb, StandardFonts, degrees } = await import('@cantoo/pdf-lib');
  const spots = [];
  for (let n = 1; n <= doc.numPages; n += 1) { const l = await (await doc.getPage(n)).getAnnotations(); l.filter((x) => x.fieldType === 'Sig' && x.rect[2] - x.rect[0] > 20 && x.rect[3] - x.rect[1] > 8).forEach((x) => spots.push({ page: n - 1, rect: x.rect })); } // eslint-disable-line no-await-in-loop
  if (!spots.length) throw new Error('no place');
  const d = await PDFDocument.load(bytes, { updateMetadata: false });
  const bold = await d.embedFont(StandardFonts.HelveticaBold); const plain = await d.embedFont(StandardFonts.Helvetica);
  spots.forEach(({ page, rect }) => {
    const p = d.getPage(page); const an = p.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
    if (an) for (let i = an.size() - 1; i >= 0; i -= 1) { const x = an.lookup(i); if (String(x.lookup?.(PDFName.of('FT'))) === '/Sig' || String(x.lookup?.(PDFName.of('Parent'))?.lookup?.(PDFName.of('FT'))) === '/Sig') an.remove(i); }
    const [x, y, x2, y2] = rect; const turn = p.getRotation().angle % 360; const side = turn % 180 !== 0;
    const W = side ? y2 - y : x2 - x; const H = side ? x2 - x : y2 - y;
    // u to the right and v up, as the reader sees them
    const at = (u, v) => ({ 0: [x + u, y + v], 90: [x2 - v, y + u], 180: [x2 - u, y2 - v], 270: [x + v, y2 - u] }[turn]);
    const [bx, by] = [x, y]; p.drawRectangle({ x: bx, y: by, width: x2 - x, height: y2 - y, color: rgb(1, 1, 1) });
    const s = Math.min(H * 0.98, W * 0.5); const ox = (W - s) / 2; const oy = (H - s) / 2;
    const pts = [[0.02, 0.42], [0.16, 0.56], [0.36, 0.34], [0.86, 0.98], [1, 0.86], [0.38, 0.04]].map(([u, v]) => at(ox + u * s, oy + v * s));
    p.drawSvgPath(`M${pts.map(([a, b]) => `${a.toFixed(2)},${(-b).toFixed(2)}`).join('L')}Z`, { x: 0, y: 0, color: rgb(0.2, 0.72, 0.2), opacity: 0.85 });
    const lines = [['Signature valid', bold], ['Digitally signed by', plain]];
    const wrap = (t, size) => { const out = ['']; t.split(' ').forEach((w) => { const n = out[out.length - 1] ? `${out[out.length - 1]} ${w}` : w; if (plain.widthOfTextAtSize(n, size) > W - 4 && out[out.length - 1]) out.push(w); else out[out.length - 1] = n; }); return out; };
    const clean = check.by.replace(/[^\x20-\x7e]/g, ''); let size = Math.min(9, H / 5.4); let all;
    for (;;) { all = [...lines, ...wrap(clean, size).map((t) => [t, plain]), ...(check.at ? [[`Date: ${signedAt(check.at)}`, plain]] : [])]; if (size < 3 || (all.length * size * 1.16 <= H - 1 && all.every(([t, f]) => f.widthOfTextAtSize(t, size) <= W - 2))) break; size -= 0.25; }
    const high = all.length * size * 1.16;
    all.forEach(([t, f], i) => { const [tx, ty] = at(2, H - (H - high) / 2 - (i + 0.82) * size * 1.16); p.drawText(t, { x: tx, y: ty, size, font: f, color: rgb(0, 0, 0), rotate: degrees(turn) }); });
  });
  return d.save({ addDefaultPage: false });
}
