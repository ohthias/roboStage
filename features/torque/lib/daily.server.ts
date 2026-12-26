import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { ATTEMPTS, MAX_LETTERS, MIN_LETTERS, dayKey, dayNumber, markGuess, plain, previousDay, type TorqueReply, type TorqueToday } from "./game";
import { wordFor } from "./schedule";
import { BATCHES } from "./words";

/** troque a semente no ambiente para que a ordem não saia do código aberto */
const seed = () => process.env.TORQUE_SEED || "torque";

const answerOf = (day: string) => wordFor(BATCHES, dayNumber(day), seed());

export function today(now = Date.now()): TorqueToday {
  const day = dayKey(now);
  return { day, number: dayNumber(day), length: plain(answerOf(day)[0]).length };
}

/* ------------------------- palavras aceitas ------------------------- */

/** termos de robótica que o dicionário não traz */
const EXTRA = ["arduinos", "drones", "encoders", "protoboards", "firmwares", "firsts", "gearbox", "joystick", "joysticks", "gamepad", "gamepads", "bluetooth", "robotico", "robotica", "roboticos", "roboticas", "servomotor"];

/**
 * 876 mil palavras: em vez de um Set (dezenas de MB), um texto por tamanho, em
 * ordem alfabética e com largura fixa, para busca binária.
 */
let tables: Map<number, Buffer> | null = null;
function table(length: number): Buffer {
  if (!tables) {
    const parts = new Map<number, string[]>();
    const raw = gunzipSync(readFileSync(path.join(process.cwd(), "data", "torque", "palavras-pt.txt.gz"))).toString("latin1");
    for (const w of raw.split("\n")) {
      const list = parts.get(w.length);
      if (list) list.push(w);
      else parts.set(w.length, [w]);
    }
    tables = new Map([...parts].map(([n, list]) => [n, Buffer.from(list.join(""), "latin1")]));
  }
  return tables.get(length) ?? Buffer.alloc(0);
}
const extra = new Set([...EXTRA, ...BATCHES.flat().map(([w]) => plain(w))]);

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

/* ------------------------------ tentativas ------------------------------ */

export type PlayError = "invalid" | "day" | "unknown";
/**
 * Refaz o jogo inteiro a cada tentativa: o servidor não guarda nada de quem
 * joga, e a resposta só sai com a palavra certa ou com as seis tentativas.
 */
export function play(body: unknown, now = Date.now()): { ok: true; reply: TorqueReply } | { ok: false; error: PlayError } {
  const { day, guesses } = (body && typeof body === "object" ? body : {}) as { day?: unknown; guesses?: unknown };
  const current = dayKey(now);
  // quem começou antes da meia-noite pode terminar
  if (day !== current && day !== previousDay(current)) return { ok: false, error: "day" };
  if (dayNumber(day) < 1) return { ok: false, error: "day" };
  const [word, definition] = answerOf(day);
  const answer = plain(word);
  if (!Array.isArray(guesses) || guesses.length < 1 || guesses.length > ATTEMPTS) return { ok: false, error: "invalid" };
  if (answer.length < MIN_LETTERS || answer.length > MAX_LETTERS) return { ok: false, error: "invalid" };
  for (const g of guesses) if (typeof g !== "string" || g.length !== answer.length || !/^[a-z]+$/.test(g)) return { ok: false, error: "invalid" };
  const list = guesses as string[];
  // nada depois do acerto
  if (list.slice(0, -1).includes(answer)) return { ok: false, error: "invalid" };
  if (!list.every(isWord)) return { ok: false, error: "unknown" };
  const won = list.at(-1) === answer;
  const done = won || list.length === ATTEMPTS;
  return { ok: true, reply: { day, marks: list.map((g) => markGuess(g, answer)), won, done, ...(done ? { answer: { word, definition } } : {}) } };
}
