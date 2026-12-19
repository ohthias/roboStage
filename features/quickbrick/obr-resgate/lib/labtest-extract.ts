/**
 * Sincronização com o LabTest — leitura das execuções (servidor e testes).
 *
 * Três modos do LabTest alimentam os diagramas da OBR Resgate:
 *
 *  - Competitivo · Percurso completo (`results.obrRound`): falhas presas ao
 *    ladrilho da arena do teste, tentativas e acertos de cada perigo, chegada
 *    e vítimas (2 vivas e 1 morta possíveis por rodada).
 *  - Competitivo · protocolos por elemento (`results.protocol`, descontinuados
 *    mas ainda abertos): acertos do elemento e os tipos de falha marcados.
 *  - CalibraBot · biblioteca OBR Resgate: cada teste pronto vira um desafio
 *    (gap, verde, obstáculo, rampa/gangorra, captura); as tentativas que não
 *    deram certo viram falhas sem local.
 *  - Personalizado: a equipe escolhe o desafio e os campos (sim/não por
 *    execução, ou tentativas + acertos).
 */

import { normalizeObrResult, getObrArena, isObrConfig, type FailureElement } from "@/features/labtest/lib/obr";
import { readProtocolConfig, readStoredRecord } from "@/features/labtest/protocols/runtime";
import { getProtocol } from "@/features/labtest/competitions/registry";
import { getObrPreset } from "@/features/labtest/lib/obr-presets";
import { normalizeResults } from "@/features/labtest/lib/view-data";
import {
  CHALLENGE_ELEMENT,
  addCounts,
  type ChallengeCounts,
  type CustomField,
  type CustomMapping,
  type LabTestKind,
  type SyncPayload,
} from "./labtest-sync";
import type { ResgateFailure } from "./failures";

export type TestRow = { id: string; name: string; mode: string; config: unknown };
export type ExecutionRow = { id: string; executionNumber: number; results: unknown; createdAt: Date | string };

const FULL_COURSE = "obr.rescue.full-course";
/** Teto de falhas derivadas por execução (CalibraBot/Personalizado). */
const MAX_DERIVED = 20;

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v.replace(",", ".")))) return Number(v.replace(",", "."));
  return null;
};
const bool = (v: unknown): boolean | null => {
  if (typeof v === "boolean") return v;
  if (v === 1 || v === "1" || v === "true" || v === "sim" || v === "Sim") return true;
  if (v === 0 || v === "0" || v === "false" || v === "nao" || v === "não" || v === "Não") return false;
  return null;
};
const iso = (d: Date | string) => new Date(d).toISOString();

// ---------------------------------------------------------------------------
// Classificação
// ---------------------------------------------------------------------------

export type Classified = { kind: LabTestKind; detail: string; preset?: string; protocolId?: string };

/** O teste é da OBR Resgate (ou Personalizado)? Que tipo de fonte ele é? */
export function classifyTest(test: Pick<TestRow, "mode" | "config">): Classified | null {
  const config = obj(test.config);
  if (test.mode === "runs") {
    if (isObrConfig(config)) return { kind: "rodada", detail: "Percurso completo" };
    const pc = readProtocolConfig(config);
    const id = pc?.protocol.id ?? "";
    if (id === FULL_COURSE) return { kind: "rodada", detail: "Percurso completo" };
    if (id.startsWith("obr.rescue.")) return { kind: "protocolo", detail: getProtocol(id)?.name ?? id, protocolId: id };
    return null;
  }
  if (test.mode === "calibrabot") {
    const isObr = config.tipo === "obr" || (config.tipo === "biblioteca" && config.biblioteca === "obr-resgate");
    if (!isObr) return null;
    const preset = typeof config.preset === "string" ? config.preset : "";
    const name = typeof config.presetNome === "string" ? config.presetNome : getObrPreset(preset)?.label;
    return { kind: "calibrabot", detail: name ?? "Teste da biblioteca", preset };
  }
  if (test.mode === "custom") {
    const n = customFields(config).length;
    return { kind: "personalizado", detail: `${n} ${n === 1 ? "parâmetro" : "parâmetros"}` };
  }
  return null;
}

/** Campos de um teste Personalizado (`config.parametros`). */
export function customFields(config: unknown): CustomField[] {
  const params = obj(config).parametros;
  if (!Array.isArray(params)) return [];
  return params.flatMap((p) => {
    const item = obj(p);
    if (typeof item.nome !== "string" || !item.nome) return [];
    const type = ["number", "boolean", "text", "select", "duration"].includes(item.tipo as string)
      ? (item.tipo as CustomField["type"])
      : "number";
    return [{ key: item.nome, label: typeof item.rotulo === "string" && item.rotulo ? item.rotulo : item.nome, type }];
  });
}

/** Presets do CalibraBot que não têm desafio na tabela (mas podem gerar falhas). */
const PRESET_CHALLENGE: Record<string, string | null> = {
  "obr-gap": "gap",
  "obr-verde": "intersecao",
  "obr-obstaculo": "obstaculo",
  "obr-rampa": "rampa",
  "obr-captura": "vitima-viva",
  "obr-seguidor": null,
  "obr-vitimas": null,
  "obr-cor": null,
};
const PROTOCOL_CHALLENGE: Record<string, string> = {
  "obr.rescue.obstacles": "obstaculo",
  "obr.rescue.ramps": "rampa",
  "obr.rescue.intersections": "intersecao",
  "obr.rescue.victims": "vitima-viva",
};

/** O teste alimenta a Tabela de Desafios? (Personalizado depende do mapeamento.) */
export function feedsChallenges(c: Classified): boolean {
  if (c.kind === "calibrabot") return Boolean(PRESET_CHALLENGE[c.preset ?? ""]);
  if (c.kind === "protocolo") return Boolean(PROTOCOL_CHALLENGE[c.protocolId ?? ""]);
  return true;
}

// ---------------------------------------------------------------------------
// Extração
// ---------------------------------------------------------------------------

/** Tipo de falha dos protocolos (competitions/obr/rescue.ts) → motivo do mapa. */
const PROTOCOL_FAILURE_ELEMENT: Record<string, FailureElement> = {
  "saida-linha": "perda-linha",
  "perdeu-linha": "gap",
  colisao: "obstaculo",
  travou: "outro",
  "leitura-cor": "intersecao",
  "vitima-derrubada": "captura",
  "nao-subiu": "rampa",
  "decisao-errada": "intersecao",
  mecanica: "outro",
  programacao: "outro",
};

const HAZARD_CHALLENGE = {
  intersecoes: "intersecao",
  gangorras: "gangorra",
  obstaculos: "obstaculo",
  gaps: "gap",
  rampas: "rampa",
  lombadas: "lombada",
  passagens: "passagem",
} as const;

type Ctx = {
  test: TestRow;
  exec: ExecutionRow;
  failures: ResgateFailure[];
};

const sessionOf = (ctx: Ctx) => `LabTest · ${ctx.test.name.slice(0, 40)} #${ctx.exec.executionNumber}`;

function pushFailure(ctx: Ctx, element: FailureElement, extra: Partial<ResgateFailure> = {}) {
  const i = ctx.failures.filter((f) => f.source?.executionId === ctx.exec.id).length;
  ctx.failures.push({
    id: `lt:${ctx.exec.id.slice(0, 36)}:${i}`,
    tile: null,
    unplaced: true,
    element,
    session: sessionOf(ctx),
    note: null,
    at: iso(ctx.exec.createdAt),
    source: { testId: ctx.test.id, executionId: ctx.exec.id },
    ...extra,
  });
}

/** Falhas derivadas: tentativas − acertos de cada desafio da execução, sem local. */
function deriveFailures(ctx: Ctx, counts: ChallengeCounts, element?: FailureElement) {
  for (const [cid, c] of Object.entries(counts)) {
    const n = Math.min(MAX_DERIVED, Math.max(0, c.attempts - c.successes));
    for (let k = 0; k < n; k++) pushFailure(ctx, element ?? CHALLENGE_ELEMENT[cid] ?? "outro");
  }
}

function fromRound(ctx: Ctx, out: ChallengeCounts) {
  const r = normalizeObrResult(obj(ctx.exec.results).obrRound);
  if (!r) return false;
  for (const [key, cid] of Object.entries(HAZARD_CHALLENGE)) {
    const k = key as keyof typeof HAZARD_CHALLENGE;
    const ok = r.round.hazards[k] ?? 0;
    addCounts(out, cid, Math.max(r.attempts[k] ?? 0, ok), ok);
  }
  addCounts(out, "chegada", 1, r.round.chegada ? 1 : 0);
  addCounts(out, "vitima-viva", 2, Math.min(2, r.round.vivasVerde));
  addCounts(out, "vitima-morta", 1, Math.min(1, r.round.mortasVermelha));
  r.failures.forEach((f, i) => {
    const note = [f.kind === "desistencia" ? "Desistência" : null, f.checkpoint ? `checkpoint ${f.checkpoint}` : null]
      .filter(Boolean)
      .join(" · ");
    ctx.failures.push({
      id: `lt:${ctx.exec.id.slice(0, 36)}:${i}`,
      tile: f.tile,
      ...(f.tile ? {} : { unplaced: true }),
      element: f.element ?? "outro",
      session: sessionOf(ctx),
      note: note || null,
      at: iso(ctx.exec.createdAt),
      source: { testId: ctx.test.id, executionId: ctx.exec.id },
    });
  });
  return true;
}

function fromProtocol(ctx: Ctx, out: ChallengeCounts, protocolId: string, settings: Record<string, unknown>) {
  const rec = readStoredRecord(obj(ctx.exec.results).protocol);
  if (!rec || !rec.valid) return false;
  const v = rec.values;
  const cid = PROTOCOL_CHALLENGE[protocolId];
  const success = rec.outcome === "success" ? 1 : 0;
  const ratio = (total: unknown, done: unknown) => {
    const t = num(total);
    const d = num(done);
    if (t !== null && t > 0 && d !== null) addCounts(out, cid, t, Math.min(t, d));
    else addCounts(out, cid, 1, success);
  };
  if (protocolId === "obr.rescue.obstacles") ratio(settings.obstaculos, v.superados);
  else if (protocolId === "obr.rescue.intersections") ratio(settings.intersecoes, v.corretas);
  else if (protocolId === "obr.rescue.victims") ratio(settings.vitimas, v.entregues);
  else if (cid) addCounts(out, cid, 1, success);
  for (const type of rec.failures) pushFailure(ctx, PROTOCOL_FAILURE_ELEMENT[type] ?? "outro");
  return true;
}

function fromCalibra(ctx: Ctx, out: ChallengeCounts, preset: string) {
  const v = normalizeResults(ctx.exec.results);
  const counts: ChallengeCounts = {};
  if (preset === "obr-gap") {
    addCounts(counts, "gap", num(v.tentativas) ?? 0, num(v.reencontrou) ?? 0);
  } else if (preset === "obr-verde") {
    for (const t of ["t", "cruz", "sem", "beco"]) addCounts(counts, "intersecao", num(v[`tent_${t}`]) ?? 0, num(v[`acerto_${t}`]) ?? 0);
  } else if (preset === "obr-obstaculo") {
    const c = bool(v.contornou);
    const back = bool(v.voltou_linha);
    if (c !== null || back !== null) addCounts(counts, "obstaculo", 1, c !== false && back !== false ? 1 : 0);
  } else if (preset === "obr-rampa") {
    const passed = bool(v.passou);
    const cid = String(v.obstaculo ?? "").toLowerCase().includes("gangorra") ? "gangorra" : "rampa";
    if (passed !== null) addCounts(counts, cid, 1, passed ? 1 : 0);
  } else if (preset === "obr-captura") {
    addCounts(counts, "vitima-viva", num(v.tentativas) ?? 0, num(v.depositos) ?? num(v.capturas) ?? 0);
  } else if (preset === "obr-seguidor") {
    const n = Math.min(MAX_DERIVED, Math.max(0, Math.round(num(v.saidas_linha) ?? 0)));
    for (let k = 0; k < n; k++) pushFailure(ctx, "perda-linha");
  } else if (preset === "obr-vitimas") {
    const t = num(v.tentativas) ?? 0;
    const d = num(v.deteccoes) ?? 0;
    deriveFailures(ctx, { x: { attempts: t, successes: Math.min(t, d) } }, "deteccao-vitima");
  }
  for (const [cid, c] of Object.entries(counts)) addCounts(out, cid, c.attempts, c.successes);
  deriveFailures(ctx, counts);
  return Object.keys(v).length > 0;
}

function fromCustom(ctx: Ctx, out: ChallengeCounts, mapping: CustomMapping) {
  const v = normalizeResults(ctx.exec.results);
  const counts: ChallengeCounts = {};
  if (mapping.read === "boolean") {
    const b = bool(v[mapping.field]);
    if (b === null) return false;
    addCounts(counts, mapping.challenge, 1, b ? 1 : 0);
  } else {
    const a = num(v[mapping.attemptsField]);
    const s = num(v[mapping.successesField]);
    if (a === null) return false;
    addCounts(counts, mapping.challenge, a, Math.min(a, s ?? 0));
  }
  for (const [cid, c] of Object.entries(counts)) addCounts(out, cid, c.attempts, c.successes);
  deriveFailures(ctx, counts);
  return true;
}

/**
 * Lê todas as execuções de um teste e devolve o que entra nos diagramas.
 * `now` é injetável para os testes.
 */
export function extractSync(
  test: TestRow,
  executions: ExecutionRow[],
  mapping: CustomMapping | null = null,
  now: Date = new Date(),
): SyncPayload | null {
  const c = classifyTest(test);
  if (!c) return null;
  const config = obj(test.config);
  const challenges: ChallengeCounts = {};
  const failures: ResgateFailure[] = [];
  const notes: string[] = [];
  let used = 0;

  if (c.kind === "personalizado" && !mapping) {
    notes.push("Escolha o desafio e os campos deste teste Personalizado para sincronizar.");
  }
  if (!feedsChallenges(c)) notes.push(`“${c.detail}” não tem desafio equivalente na tabela; entram só as falhas.`);

  const settings = obj(readProtocolConfig(config)?.settings);
  const sorted = [...executions].sort((a, b) => a.executionNumber - b.executionNumber);
  for (const exec of sorted) {
    const ctx: Ctx = { test, exec, failures };
    let ok = false;
    if (c.kind === "rodada") ok = fromRound(ctx, challenges);
    else if (c.kind === "protocolo") ok = fromProtocol(ctx, challenges, c.protocolId!, settings);
    else if (c.kind === "calibrabot") ok = fromCalibra(ctx, challenges, c.preset ?? "");
    else if (mapping) ok = fromCustom(ctx, challenges, mapping);
    if (ok) used++;
  }
  if (sorted.length && !used && !(c.kind === "personalizado" && !mapping)) {
    notes.push("Nenhuma execução tinha os dados esperados.");
  }

  return {
    testId: test.id,
    name: test.name,
    kind: c.kind,
    detail: c.detail,
    executions: sorted.length,
    syncedAt: now.toISOString(),
    challenges,
    failures,
    arena: c.kind === "rodada" ? getObrArena(config) : null,
    notes,
  };
}
