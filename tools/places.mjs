// Names of places around the shop, for the address search. Data © OpenStreetMap contributors (ODbL).
// Run again to refresh: node tools/places.mjs   ->  public/places.json = [[name, area or kind, lat, lng], ...]
import { writeFileSync } from 'node:fs';
const [LAT, LNG, R] = [20.9432558, 77.740937, 14000];
const query = `[out:json][timeout:120];(nwr(around:${R},${LAT},${LNG})[name];nwr(around:${R},${LAT},${LNG})["name:en"];);out center tags;`;
let list;
for (const host of ['overpass-api.de', 'overpass.kumi.systems', 'overpass.private.coffee']) {
  try {
    const r = await fetch(`https://${host}/api/interpreter`, { method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'NajamPrint/1.0 (github.com/syedafazilhusain/najam-print-app)' }, signal: AbortSignal.timeout(150000) });
    list = JSON.parse(await r.text()).elements;
    if (list?.length > 50) break;
  } catch (e) { console.log(host, e.message); }
}
if (!(list?.length > 50)) { console.log('No list came; the old one stays.'); process.exit(1); }
const SKIP = ['route', 'waterway', 'power', 'boundary', 'barrier', 'natural'];
const seen = new Set(); const out = [];
for (const e of list) {
  const t = e.tags; const p = e.center || e;
  if (!p.lat || SKIP.some((k) => t[k])) continue;
  const names = [...new Set([t['name:en'], t.name, t.alt_name, t.old_name].filter(Boolean))];
  const kind = ['place', 'amenity', 'shop', 'office', 'leisure', 'tourism', 'railway', 'building', 'highway', 'landuse'].find((k) => t[k]);
  const about = [t['addr:street'], t['addr:suburb'], kind === 'highway' && 'road', kind && t[kind] !== 'yes' && kind !== 'highway' && String(t[kind]).replace(/_/g, ' ')].filter(Boolean).slice(0, 2).join(', ');
  const key = `${names[0].toLowerCase()}|${p.lat.toFixed(2)}|${p.lon.toFixed(2)}`; // a road is many pieces: keep one
  if (seen.has(key)) continue;
  seen.add(key);
  out.push([names.join(' / '), about, +p.lat.toFixed(5), +p.lon.toFixed(5)]);
}
out.sort((a, b) => a[0].localeCompare(b[0]));
writeFileSync('public/places.json', `[\n${out.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`);
console.log(out.length, 'places');
