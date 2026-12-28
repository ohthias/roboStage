import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { plain } from "./game";
import { BATCHES } from "./words";

/** Termos de robótica que o dicionário não traz. Toda resposta já é aceita. */
const EXTRA = ["arduinos", "drones", "encoders", "protoboards", "firmwares", "firsts", "gearbox", "joystick", "joysticks", "gamepads", "bluetooth", "robotico", "robotica", "roboticos", "roboticas", "servomotor"];
const extra = new Set([...EXTRA, ...BATCHES.flatMap((b) => b.words.map(([w]) => plain(w)))]);

/**
 * 876 mil palavras. Um Set ocuparia dezenas de MB; aqui é um texto por
 * tamanho, em ordem alfabética e largura fixa, para busca binária.
 */
let tables: Map<number, Buffer> | null = null;
function table(length: number): Buffer {
  if (!tables) {
    const byLength = new Map<number, string[]>();
    const text = gunzipSync(readFileSync(path.join(process.cwd(), "data", "torque", "palavras-pt.txt.gz"))).toString("latin1");
    for (const w of text.split("\n")) {
      const list = byLength.get(w.length);
      if (list) list.push(w);
      else byLength.set(w.length, [w]);
    }
    tables = new Map([...byLength].map(([n, list]) => [n, Buffer.from(list.join(""), "latin1")]));
  }
  return tables.get(length) ?? Buffer.alloc(0);
}

export function isWord(word: string): boolean {
  if (extra.has(word)) return true;
  const n = word.length;
  const t = table(n);
  let lo = 0;
  let hi = t.length / n - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const w = t.toString("latin1", mid * n, mid * n + n);
    if (w === word) return true;
    if (w < word) lo = mid + 1;
    else hi = mid - 1;
  }
  return false;
}
