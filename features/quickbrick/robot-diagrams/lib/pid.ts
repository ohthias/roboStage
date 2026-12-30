/** Ajuste do PID: cada tentativa na linha com os números usados e o que o robô fez. */
import type { Entry, Evolution } from "./evolution";
import { fmt, num, obj, oneOf, plural, rows, text, type Issue } from "./shared";

/** O que se vê na pista → o próximo ajuste. Mexer em um número por vez. */
export const BEHAVIORS = {
  bom: { label: "Seguiu bem", next: "Suba a velocidade um pouco e repita." },
  oscila: { label: "Balança na reta", next: "Diminua o Kp. Se já estiver baixo, aumente o Kd." },
  curva: { label: "Escapa na curva", next: "Aumente o Kp aos poucos ou entre na curva mais devagar." },
  tremor: { label: "Treme rápido", next: "Diminua o Kd: ele está amplificando o ruído dos sensores." },
  desvia: { label: "Anda sempre para um lado", next: "Confira a calibração dos sensores e as rodas. Só depois ponha um Ki bem pequeno." },
  passa: { label: "Demora a voltar para a linha", next: "Se tem Ki, diminua: ele acumulou erro demais." },
} as const;
export type Behavior = keyof typeof BEHAVIORS;
export type Trial = { id: string; kp: number; ki: number; kd: number; /** velocidade base, na unidade do programa */ speed: number; /** s por volta; ausente = não terminou */ seconds?: number; /** vezes que perdeu a linha */ lost: number; behavior: Behavior; note: string };
export type PidLog = { track: string; trials: Trial[] };
export const MAX_TRIALS = 60;

export function sanitizePid(raw: unknown): PidLog {
  const d = obj(raw);
  return {
    track: text(d.track, 120),
    trials: rows(d.trials, MAX_TRIALS, (r, id) => ({
      id,
      kp: num(r.kp, 0, 100_000),
      ki: num(r.ki, 0, 100_000),
      kd: num(r.kd, 0, 100_000),
      speed: num(r.speed, 0, 100_000),
      ...(typeof r.seconds === "number" && r.seconds > 0 ? { seconds: num(r.seconds, 0, 3600) } : {}),
      lost: Math.round(num(r.lost, 0, 99)),
      behavior: oneOf(r.behavior, Object.keys(BEHAVIORS) as Behavior[], "bom"),
      note: text(r.note, 200),
    })),
  };
}
/** Primeiro não perder a linha, depois o tempo. */
export const bestTrial = (p: PidLog): Trial | null => p.trials.filter((t) => t.seconds !== undefined).sort((a, b) => a.lost - b.lost || a.seconds! - b.seconds!)[0] ?? null;
export function pidIssues(p: PidLog): Issue[] {
  const last = p.trials.at(-1);
  if (!last) return [];
  const out: Issue[] = [{ id: "proximo", level: "warning", text: BEHAVIORS[last.behavior].next }];
  const prev = p.trials.at(-2);
  const changed = prev ? (["kp", "ki", "kd", "speed"] as const).filter((k) => prev[k] !== last[k]).length : 0;
  if (changed > 1) out.push({ id: "varios", level: "warning", text: `A última tentativa mudou ${changed} números de uma vez. Mude um só para saber qual fez efeito.` });
  return out;
}
/** Tempo por tentativa no mesmo gráfico da Evolução. */
export const pidChart = (p: PidLog): Evolution => ({ metrics: [{ id: "s", name: "Tempo por volta", unit: "s", better: "menor" }], entries: p.trials.map((t, i): Entry => ({ id: t.id, label: `${i + 1}ª`, date: "", change: "", values: (t.seconds === undefined ? {} : { s: t.seconds }) as Record<string, number> })) });
export const pidCode = (t: Trial) => `float Kp = ${dot(t.kp)};\nfloat Ki = ${dot(t.ki)};\nfloat Kd = ${dot(t.kd)};\nint velocidade = ${Math.round(t.speed)};`;
const dot = (v: number) => (Number.isInteger(v) ? `${v}.0` : String(v));
export function summarizePid(raw: unknown): string {
  const p = sanitizePid(raw);
  const best = bestTrial(p);
  return p.trials.length ? `${plural(p.trials.length, "tentativa", "tentativas")}${best ? `, melhor volta em ${fmt(best.seconds!, 2)} s` : ""}` : "Nenhuma tentativa ainda";
}
