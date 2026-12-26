/**
 * Lista de palavras que o Torque aceita como tentativa, a partir do dicionário
 * VERO (pacote npm `dictionary-pt`, LGPL-3.0 ou MPL-2.0).
 *
 *   npm pack dictionary-pt@4.0.0 && tar xzf dictionary-pt-4.0.0.tgz
 *   node scripts/gerar-dicionario-torque.mjs package
 *
 * Expande as flexões (prefixos e sufixos do Hunspell), tira acentos, nomes
 * próprios e o que não tem de 5 a 10 letras. Grava data/torque/palavras-pt.txt.gz.
 */
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const dir = process.argv[2];
if (!dir) throw new Error("Passe a pasta com index.aff e index.dic.");
const read = (f) => fs.readFileSync(path.join(dir, f), "utf8").split(/\r?\n/);

/** marca → { prefix, cross, rules: [{ strip, add, cond }] } */
const affixes = new Map();
for (const line of read("index.aff")) {
  const p = line.split(/\s+/);
  if (p[0] !== "SFX" && p[0] !== "PFX") continue;
  const prefix = p[0] === "PFX";
  if (p.length >= 4 && (p[2] === "Y" || p[2] === "N") && /^\d+$/.test(p[3])) {
    affixes.set(p[1], { prefix, cross: p[2] === "Y", rules: [] });
    continue;
  }
  const cond = !p[4] || p[4] === "." ? null : new RegExp(prefix ? `^(?:${p[4]})` : `(?:${p[4]})$`);
  affixes.get(p[1])?.rules.push({ strip: p[2] === "0" ? "" : p[2], add: p[3].split("/")[0].replace(/^0$/, ""), cond });
}

const apply = (word, a) => {
  const out = [];
  for (const { strip, add, cond } of a.rules) {
    if (cond && !cond.test(word)) continue;
    if (a.prefix ? !word.startsWith(strip) : !word.endsWith(strip)) continue;
    out.push(a.prefix ? add + word.slice(strip.length) : word.slice(0, word.length - strip.length) + add);
  }
  return out;
};

const words = new Set();
const keep = (w) => {
  if (!/^[a-zà-ü]+$/.test(w)) return;
  const plain = w.normalize("NFD").replace(/\p{M}/gu, "");
  if (/^[a-z]{5,10}$/.test(plain)) words.add(plain);
};
for (const line of read("index.dic").slice(1)) {
  const [word, flags = ""] = line.split(/\s/)[0].split("/");
  if (!word) continue;
  keep(word);
  const list = [...flags].map((f) => affixes.get(f)).filter(Boolean);
  const suffixed = [];
  for (const a of list) {
    if (a.prefix) apply(word, a).forEach(keep);
    else for (const w of apply(word, a)) {
      keep(w);
      if (a.cross) suffixed.push(w);
    }
  }
  for (const a of list) if (a.prefix && a.cross) for (const w of suffixed) apply(w, a).forEach(keep);
}

const out = path.join("data", "torque", "palavras-pt.txt.gz");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, gzipSync([...words].sort().join("\n"), { level: 9 }));
console.log(`${words.size} palavras, ${Math.round(fs.statSync(out).size / 1024)} KB em ${out}`);
