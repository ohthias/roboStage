// Gera features/quickscout/data/cities.tsv.gz a partir do cities.pbf do pacote all-the-cities
// (MIT; dados GeoNames, CC-BY 4.0), lendo só os dados: o código do pacote não é executado.
// Uso: node scripts/generate-quickscout-cities.mjs <caminho/cities.pbf> features/quickscout/data/cities.tsv.gz
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const [src, out] = process.argv.slice(2);
const buf = readFileSync(src);
let pos = 0;
const varint = () => { let r = 0n, s = 0n, b; do { b = buf[pos++]; r |= BigInt(b & 0x7f) << s; s += 7n; } while (b & 0x80); return r; };
const svar = () => { const v = varint(); return Number((v >> 1n) ^ -(v & 1n)); };
const dec = new TextDecoder();
let lastLon = 0, lastLat = 0;
const rows = [];
while (pos < buf.length) {
  const len = Number(varint()); const end = pos + len;
  const c = { name: "", country: "", admin: "", pop: 0, lon: 0, lat: 0, feature: "" };
  while (pos < end) {
    const key = Number(varint()); const tag = key >> 3, wire = key & 7;
    if (wire === 2) { const l = Number(varint()); const s = dec.decode(buf.subarray(pos, pos + l)); pos += l;
      if (tag === 2) c.name = s; else if (tag === 3) c.country = s; else if (tag === 7) c.feature = s; else if (tag === 8) c.admin = s; }
    else if (wire === 0) {
      if (tag === 1) svar(); else if (tag === 9) c.pop = Number(varint());
      else if (tag === 10) { lastLon += svar(); c.lon = lastLon / 1e5; } else if (tag === 11) { lastLat += svar(); c.lat = lastLat / 1e5; } else varint(); }
    else if (wire === 1) pos += 8; else if (wire === 5) pos += 4; else throw new Error("wire " + wire);
  }
  if (c.name && c.country && Number.isFinite(c.lat) && Number.isFinite(c.lon)) rows.push(c);
}
rows.sort((a, b) => a.country.localeCompare(b.country) || b.pop - a.pop);
const clean = (s) => s.replace(/[\t\n\r]/g, " ");
const tsv = rows.map((c) => [c.country, clean(c.name), clean(c.admin), c.lat.toFixed(3), c.lon.toFixed(3)].join("\t")).join("\n");
writeFileSync(out, gzipSync(tsv, { level: 9 }));
const pick = (n, cc) => rows.find((r) => r.name === n && r.country === cc);
console.log("cidades", rows.length, "bytes gz", readFileSync(out).length);
console.log(JSON.stringify([pick("São Paulo", "BR"), pick("Houston", "US"), pick("Bucharest", "RO"), pick("Toronto", "CA"), pick("Shanghai", "CN")]));
