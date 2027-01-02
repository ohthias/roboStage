/**
 * Plano de Rodada da OBR Resgate (diagrama exclusivo do caderno): quem entra, o
 * que conferir, o procedimento de Falha de Progresso, como usar o tempo e o que
 * fazer na sala de resgate. Vira uma ficha impressa para o capitão.
 *
 * Páginas do Manual Presencial/Nacional 2026 v1.0.
 */
import { SPECS } from "@/features/leagues/obr/bug/desafios/lib/rules-2026";

export const TOTAL_SECONDS = SPECS.routine.seconds;

export const CHECKS = [
  { id: "alca", text: "Alça para pegar o robô", page: 15, must: true },
  { id: "botao", text: "Um botão de início visível e, no máximo, uma chave de energia", page: 15, must: true },
  { id: "radio", text: "Wi-Fi e outras comunicações sem fio desativadas", page: 13, must: true },
  { id: "laser", text: "Ficha técnica do laser à mão, se o robô usa laser", page: 14, must: false },
  { id: "bateria", text: "Bateria carregada e outra reserva", page: null, must: false },
  { id: "calibrar", text: "Calibração com o robô parado: ele não pode andar sozinho", page: 58, must: true },
  { id: "aviso", text: "Procedimento de falha avisado ao árbitro", page: 59, must: true },
  { id: "surpresa", text: "Capitão no sorteio do Desafio Surpresa 30 min antes", page: 48, must: false },
] as const;
export type CheckId = (typeof CHECKS)[number]["id"];

export const SLOTS = [
  { id: "calibracao", label: "Calibração" },
  { id: "ida", label: "Percurso até a sala" },
  { id: "sala", label: "Sala de resgate" },
  { id: "volta", label: "Saída até a chegada" },
] as const;
export type SlotId = (typeof SLOTS)[number]["id"];

export const SEARCHES = [
  { id: "faixas", label: "Varrer em faixas", hint: "Vai e volta de parede a parede. Cobre a sala toda, inclusive perto das paredes." },
  { id: "parede", label: "Contornar a parede", hint: "Bom para achar as áreas de resgate e a saída. Pode deixar o centro para trás." },
  { id: "giro", label: "Girar no centro", hint: "Mede a distância em volta e vai na vítima mais perto. Depende de um sensor que veja a bola." },
  { id: "camera", label: "Câmera", hint: "O tratamento da imagem precisa ser da equipe (p. 14). Teste com fotos de vítimas falsas." },
] as const;
export type SearchId = (typeof SEARCHES)[number]["id"];

export type VictimKind = "viva" | "morta";

export type RoundPlan = {
  captain: string;
  cocaptain: string;
  checks: CheckId[];
  /** o que o capitão faz depois de uma falha, em ordem */
  recovery: string[];
  seconds: Record<SlotId, number>;
  search: SearchId;
  order: [VictimKind, VictimKind, VictimKind];
  /** com quantos segundos no relógio o robô larga a sala e vai para a chegada */
  leaveAt: number;
  /** falhas no mesmo trecho antes de pedir o próximo checkpoint */
  skipAfter: number;
  fallback: string;
  notes: string;
};

export const MAX_RECOVERY = 6;
const DEFAULT_SECONDS: Record<SlotId, number> = { calibracao: 60, ida: 150, sala: 150, volta: 90 };
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const text = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.slice(0, max) : fallback);
const int = (v: unknown, min: number, max: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback);

export function sanitizePlan(raw: unknown): RoundPlan {
  const d = obj(raw);
  const checks = Array.isArray(d.checks) ? d.checks : [];
  const order = Array.isArray(d.order) && d.order.length === 3 && d.order.filter((v) => v === "viva").length === 2 && d.order.includes("morta") ? (d.order as RoundPlan["order"]) : (["viva", "viva", "morta"] as RoundPlan["order"]);
  const recovery = Array.isArray(d.recovery) ? d.recovery.filter((s): s is string => typeof s === "string").slice(0, MAX_RECOVERY).map((s) => s.slice(0, 160)) : ["Desligar a chave de energia", "Pôr o robô atrás da linha do último checkpoint", "Ligar e apertar o botão de início"];
  return {
    captain: text(d.captain, 80),
    cocaptain: text(d.cocaptain, 80),
    checks: CHECKS.filter((c) => checks.includes(c.id)).map((c) => c.id),
    recovery,
    seconds: Object.fromEntries(SLOTS.map((s) => [s.id, int(obj(d.seconds)[s.id], 0, TOTAL_SECONDS, DEFAULT_SECONDS[s.id])])) as RoundPlan["seconds"],
    search: SEARCHES.some((s) => s.id === d.search) ? (d.search as SearchId) : "faixas",
    order,
    leaveAt: int(d.leaveAt, 0, TOTAL_SECONDS, 90),
    skipAfter: int(d.skipAfter, 3, 9, 3),
    fallback: text(d.fallback, 600),
    notes: text(d.notes, 4000),
  };
}

export const plannedSeconds = (p: RoundPlan) => SLOTS.reduce((n, s) => n + p.seconds[s.id], 0);

export type PlanIssue = { id: string; level: "error" | "warning"; text: string };
/** o que no plano contraria o manual ou não cabe nos 8 minutos */
export function planIssues(p: RoundPlan): PlanIssue[] {
  const out: PlanIssue[] = [];
  const total = plannedSeconds(p);
  if (total > TOTAL_SECONDS) out.push({ id: "tempo", level: "error", text: `O plano soma ${clock(total)} e a rodada tem ${clock(TOTAL_SECONDS)}, já com a calibração (p. 58).` });
  if (p.order[2] !== "morta") out.push({ id: "ordem", level: "error", text: "A vítima morta só multiplica depois das duas vivas (p. 43). Nesta ordem ela não vale nada." });
  if (p.leaveAt < p.seconds.volta) out.push({ id: "saida", level: "warning", text: `Sair da sala com ${clock(p.leaveAt)} no relógio não cobre os ${clock(p.seconds.volta)} previstos até a chegada, que vale até 60 pontos antes dos multiplicadores.` });
  if (!p.recovery.some((s) => s.trim())) out.push({ id: "falha", level: "error", text: "Descreva o procedimento de falha: o árbitro precisa ouvir antes da rodada, e só ele pode ser usado (p. 15)." });
  const must = CHECKS.filter((c) => c.must && !p.checks.includes(c.id));
  if (must.length) out.push({ id: "vistoria", level: "warning", text: `Falta conferir: ${must.map((c) => c.text.charAt(0).toLowerCase() + c.text.slice(1)).join("; ")}.` });
  if (!p.captain.trim() || !p.cocaptain.trim()) out.push({ id: "capitao", level: "warning", text: "Só o capitão e o co-capitão entram na área oficial (p. 57). Escreva quem são." });
  return out;
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

export function summarizePlan(raw: unknown): string {
  const p = sanitizePlan(raw);
  const errors = planIssues(p).filter((i) => i.level === "error").length;
  return `${p.checks.length} de ${CHECKS.length} conferidos · ${clock(plannedSeconds(p))} de ${clock(TOTAL_SECONDS)}${errors ? ` · ${errors} ${errors === 1 ? "erro" : "erros"}` : ""}`;
}
