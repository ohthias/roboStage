/** Roteiro da Apresentação (OBR Artística): deixa por deixa, com os limites de tempo do manual. */
import { ART_SHOW_MAX_MS, ART_SHOW_MIN_MS, ART_STAGE_MS } from "@/features/timers/lib/artistica";
import { FEATURE_COUNT } from "@/features/leagues/obr/artistica/lib/rules";
import { clock, num, obj, plural, rows, text, type Issue } from "./shared";

export type Cue = { id: string; title: string; seconds: number; robots: string; people: string; media: string; /** 1 a 4; 0 = nenhum */ feature: number };
export type Script = { theme: string; features: string[]; setup: number; teardown: number; cues: Cue[]; plan: string };
export const MAX_CUES = 40;
export const SHOW_MIN = ART_SHOW_MIN_MS / 1000;
export const SHOW_MAX = ART_SHOW_MAX_MS / 1000;
export const STAGE_MAX = ART_STAGE_MS / 1000;

export function sanitizeScript(raw: unknown): Script {
  const d = obj(raw);
  const features = Array.isArray(d.features) ? d.features : [];
  return {
    theme: text(d.theme, 160),
    features: Array.from({ length: FEATURE_COUNT }, (_, i) => text(features[i], 120)),
    setup: num(d.setup, 0, STAGE_MAX, 60),
    teardown: num(d.teardown, 0, STAGE_MAX, 45),
    cues: rows(d.cues, MAX_CUES, (r, id) => ({ id, title: text(r.title, 80), seconds: num(r.seconds, 0, SHOW_MAX, 15), robots: text(r.robots, 200), people: text(r.people, 200), media: text(r.media, 200), feature: Math.round(num(r.feature, 0, FEATURE_COUNT)) })),
    plan: text(d.plan, 1000),
  };
}
export function scriptTimes(s: Script) {
  let at = 0;
  const cues = s.cues.map((cue) => {
    const start = at;
    at += cue.seconds;
    return { cue, start, end: at };
  });
  return { cues, show: at, stage: at + s.setup + s.teardown };
}
export function scriptIssues(s: Script): Issue[] {
  if (!s.cues.length) return [];
  const out: Issue[] = [];
  const { show, stage } = scriptTimes(s);
  if (show < SHOW_MIN) out.push({ id: "min", level: "error", text: `A apresentação tem ${clock(show)}. Abaixo de ${clock(SHOW_MIN)} a nota do palco é zero.` });
  if (show > SHOW_MAX) out.push({ id: "max", level: "error", text: `A apresentação passa ${clock(show - SHOW_MAX)} dos ${clock(SHOW_MAX)}. Cada 10 s completos a mais tiram 3 pontos.` });
  if (stage > STAGE_MAX) out.push({ id: "palco", level: "error", text: `Com montagem e desmontagem dá ${clock(stage)}, e o palco é de vocês por ${clock(STAGE_MAX)}.` });
  else if (show >= SHOW_MIN && show <= SHOW_MAX && STAGE_MAX - stage < show) out.push({ id: "folga", level: "warning", text: `Sobram ${clock(STAGE_MAX - stage)} no palco. Não dá para reiniciar do começo: ensaiem um ponto de retomada.` });
  const missing = s.features.flatMap((f, i) => (s.cues.some((c) => c.feature === i + 1) ? [] : [f.trim() || `recurso ${i + 1}`]));
  if (missing.length) out.push({ id: "recursos", level: "warning", text: `Ainda não aparece em nenhuma cena: ${missing.join(", ")}. Os juízes avaliam os ${FEATURE_COUNT}.` });
  const idle = s.cues.filter((c) => !c.robots.trim()).length;
  if (idle) out.push({ id: "robos", level: "warning", text: `${plural(idle, "cena não diz", "cenas não dizem")} o que o robô faz. O foco da avaliação é ele.` });
  return out;
}
export function summarizeScript(raw: unknown): string {
  const s = sanitizeScript(raw);
  return s.cues.length ? `${plural(s.cues.length, "cena", "cenas")}, ${clock(scriptTimes(s).show)} de apresentação` : "Nenhuma cena ainda";
}
export const starterScript = (): Script =>
  sanitizeScript({
    cues: [
      { id: "c1", title: "Abertura", seconds: 20, robots: "Entra pelo fundo do palco", people: "Paradas nas laterais", media: "Começa a música", feature: 0 },
      { id: "c2", title: "Primeiro recurso", seconds: 40, robots: "", people: "", media: "", feature: 1 },
      { id: "c3", title: "Encerramento", seconds: 30, robots: "Volta para o centro", people: "Todos à frente, agradecendo", media: "Música termina", feature: 0 },
    ],
  });
