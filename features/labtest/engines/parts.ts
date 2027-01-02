// ---------------------------------------------------------------------------
// Partes estruturadas de um registro (ciclos, cenas, eventos, itens,
// critérios, partida). Cada motor usa algumas delas; o protocolo diz qual
// lista da configuração define cada parte (`protocol.structure`).
// ---------------------------------------------------------------------------

import { ValidationError } from "@/features/stagebook/lib/validation";
import { LIMITS, asNumber, settingList } from "@/features/labtest/core/validation";
import {
  isValidChallengeAnswer,
  isValidFeValues,
  scoreSnapshotMission,
  snapshotMission,
  type CatalogSnapshot,
  type ChallengeMission,
} from "@/features/labtest/competitions/fll/catalog";
import type { FEMission } from "@/features/labtest/lib/future-edition";
import type {
  CycleItem,
  EventResult,
  EventStatus,
  MissionResult,
  ParticipantResult,
  ItemResult,
  MatchRecord,
  ProtocolDefinition,
  ProtocolSettings,
  RulesetDefinition,
  SceneResult,
} from "@/features/labtest/core/types";

export const MAX_CYCLES = 200;
/** Limite de segundos aceito em qualquer duração (uma hora). */
export const MAX_SECONDS = 3600;

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

function seconds(raw: unknown, label: string, allowNull = true): number | null {
  if (raw === null || raw === undefined || raw === "") {
    if (allowNull) return null;
    throw new ValidationError(`Informe ${label}.`);
  }
  const n = asNumber(typeof raw === "string" ? Number(raw.replace(",", ".")) : raw);
  if (n === null || n < 0 || n > MAX_SECONDS) {
    throw new ValidationError(`${label} precisa ficar entre 0 e ${MAX_SECONDS} s.`);
  }
  return Math.round(n * 1000) / 1000;
}

function count(raw: unknown, label: string): number {
  const n = asNumber(raw ?? 0);
  if (n === null || n < 0 || n > 999 || !Number.isInteger(n)) {
    throw new ValidationError(`${label} precisa ser um número inteiro entre 0 e 999.`);
  }
  return n;
}

export function parseCycles(
  raw: unknown,
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
): CycleItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new ValidationError("Registre ao menos um ciclo.");
  }
  if (raw.length > MAX_CYCLES) throw new ValidationError(`Uma tentativa aceita até ${MAX_CYCLES} ciclos.`);
  const stages = settingList(settings, protocol.structure?.stages?.list);
  const stageIds = new Set(stages.map((s) => s.id));
  const failureIds = new Set(protocol.failureTypes.map((f) => f.id));
  return raw.map((item, index) => {
    const c = isObj(item) ? item : {};
    const n = index + 1;
    const durationSec = seconds(c.durationSec, `a duração do ciclo ${n}`, false) as number;
    if (durationSec <= 0) throw new ValidationError(`A duração do ciclo ${n} precisa ser maior que zero.`);
    const failure = typeof c.failure === "string" && c.failure ? c.failure : null;
    if (failure && !failureIds.has(failure)) throw new ValidationError(`Tipo de falha inválido no ciclo ${n}.`);
    const stagesIn = isObj(c.stages) ? c.stages : {};
    if (Object.keys(stagesIn).some((k) => !stageIds.has(k))) {
      throw new ValidationError(`O ciclo ${n} tem uma etapa que não pertence ao teste.`);
    }
    const stageTimes = Object.fromEntries(
      stages.map((s) => [s.id, seconds(stagesIn[s.id], `a etapa "${String(s.name)}" do ciclo ${n}`)]),
    );
    return {
      durationSec,
      success: c.success === true,
      failure: c.success === true ? null : failure,
      ...(stages.length ? { stages: stageTimes } : {}),
    };
  });
}

export function parseScenes(
  raw: unknown,
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
): SceneResult[] {
  const spec = protocol.structure?.scenes;
  const scenes = settingList(settings, spec?.list);
  const ids = new Set(scenes.map((s) => s.id));
  const list = Array.isArray(raw) ? raw : [];
  if (list.length === 0) throw new ValidationError("Registre ao menos uma cena.");
  if (spec?.mode === "single" && list.length !== 1) {
    throw new ValidationError("Cada tentativa deste protocolo avalia uma cena.");
  }
  const seen = new Set<string>();
  return list.map((item) => {
    const s = isObj(item) ? item : {};
    const sceneId = String(s.sceneId ?? "");
    if (!ids.has(sceneId) || seen.has(sceneId)) throw new ValidationError("Cena inválida ou repetida na tentativa.");
    seen.add(sceneId);
    const name = String(scenes.find((x) => x.id === sceneId)?.name ?? sceneId);
    return {
      sceneId,
      actualSec: seconds(s.actualSec, `a duração real de "${name}"`),
      actionsDone: s.actionsDone === null || s.actionsDone === undefined || s.actionsDone === ""
        ? null
        : count(s.actionsDone, `Ações realizadas em "${name}"`),
      completed: s.completed === true,
      failures: count(s.failures, `Falhas em "${name}"`),
      interventions: count(s.interventions, `Intervenções em "${name}"`),
    };
  });
}

export function parseEvents(
  raw: unknown,
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
): EventResult[] {
  const events = settingList(settings, protocol.structure?.events?.list);
  const input = Array.isArray(raw) ? raw : [];
  const byId = new Map(input.filter(isObj).map((e) => [String(e.eventId), e]));
  if ([...byId.keys()].some((id) => !events.some((e) => e.id === id))) {
    throw new ValidationError("A tentativa tem um evento que não pertence ao teste.");
  }
  const allowStatus = protocol.structure?.events?.statuses === true;
  return events.map((event) => {
    const raw = byId.get(event.id);
    const status = raw?.status;
    if (status !== undefined && status !== null && (!allowStatus || !EVENT_STATUSES.includes(status as EventStatus))) {
      throw new ValidationError(`Marcação inválida em "${String(event.name)}".`);
    }
    return {
      eventId: event.id,
      actualSec: seconds(raw?.actualSec, `o instante de "${String(event.name)}"`),
      ...(allowStatus ? { status: (status as EventStatus | undefined) ?? null } : {}),
    };
  });
}

export const EVENT_STATUSES: EventStatus[] = ["ok", "early", "late", "missed", "wrong"];

const MISSION_STATUSES = ["success", "partial", "failure", "skipped"] as const;

/**
 * Missões da tentativa, conferidas contra o snapshot do teste. Os pontos são
 * sempre recalculados aqui pelo pontuador da modalidade (nunca do cliente).
 * Cada missão aparece uma vez: uma condição de pontuação não conta duas vezes.
 */
export function parseMissions(
  raw: unknown,
  protocol: ProtocolDefinition,
  catalog: CatalogSnapshot | null | undefined,
): MissionResult[] {
  if (!catalog) throw new ValidationError("Este teste não tem as missões do catálogo.");
  const list = Array.isArray(raw) ? raw.filter(isObj) : [];
  const byId = new Map(list.map((m) => [String(m.missionId), m]));
  if ([...byId.keys()].some((id) => !snapshotMission(catalog, id))) {
    throw new ValidationError("A tentativa tem uma missão que não pertence ao teste.");
  }
  if (byId.size !== list.length) throw new ValidationError("A mesma missão foi registrada duas vezes.");
  const failureIds = new Set(protocol.failureTypes.map((f) => f.id));

  return catalog.missions.map((def) => {
    const m = byId.get(def.id) ?? {};
    const status = MISSION_STATUSES.includes(m.status as (typeof MISSION_STATUSES)[number])
      ? (m.status as MissionResult["status"])
      : null;
    const failure = typeof m.failure === "string" && m.failure ? m.failure : null;
    if (failure && !failureIds.has(failure)) throw new ValidationError("Motivo de falha inválido.");

    let answer: MissionResult["answer"] = null;
    let objectives: MissionResult["objectives"] = null;
    if (catalog.source === "fll-challenge" && isObj(m.answer)) {
      const value = Number(m.answer.value ?? 0);
      const subRaw = isObj(m.answer.subAnswers) ? m.answer.subAnswers : {};
      const subAnswers = Object.fromEntries(Object.entries(subRaw).map(([k, v]) => [k, Number(v)]));
      const a = { value, subAnswers };
      if (!isValidChallengeAnswer(def as ChallengeMission, a)) {
        throw new ValidationError(`Critérios inválidos em ${def.id}.`);
      }
      answer = a;
    }
    if (catalog.source === "fll-future-edition" && isObj(m.objectives)) {
      if (!isValidFeValues(def as FEMission, m.objectives)) {
        throw new ValidationError(`Objetivos inválidos em ${(def as FEMission).code}.`);
      }
      objectives = m.objectives as Record<string, number | boolean | string>;
    }
    const points = answer || objectives ? scoreSnapshotMission(catalog, def.id, { answer, objectives }) : null;
    return { missionId: def.id, status, answer, objectives, points, failure };
  });
}

/** Participantes de uma tentativa cooperativa (responsabilidades da configuração). */
export function parseParticipants(
  raw: unknown,
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
): ParticipantResult[] {
  const spec = protocol.structure?.participants;
  const people = settingList(settings, spec?.list);
  const duties = settingList(settings, spec?.duties);
  const dutyIds = new Set(duties.map((d) => d.id));
  const list = Array.isArray(raw) ? raw.filter(isObj) : [];
  const byId = new Map(list.map((p) => [String(p.participantId), p]));
  if ([...byId.keys()].some((id) => !people.some((p) => p.id === id))) {
    throw new ValidationError("A tentativa tem um participante que não pertence ao teste.");
  }
  return people.map((person) => {
    const r = byId.get(person.id) ?? {};
    const done = Array.isArray(r.done) ? r.done.map(String) : [];
    if (done.some((d) => !dutyIds.has(d))) throw new ValidationError("Responsabilidade inválida.");
    const pts = r.points === null || r.points === undefined || r.points === "" ? null : asNumber(Number(r.points));
    if (pts !== null && (pts < 0 || pts > 10_000)) throw new ValidationError("Pontos inválidos.");
    return {
      participantId: person.id,
      done: [...new Set(done)],
      waitSec: seconds(r.waitSec, `a espera de "${String(person.name)}"`),
      points: pts,
      failure: r.failure === true,
    };
  });
}

/** Contadores do treino (ações, ciclos, erros…) definidos na configuração. */
export function parseCounters(
  raw: unknown,
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
): Record<string, number> {
  const list = settingList(settings, protocol.structure?.counters?.list);
  const input = isObj(raw) ? raw : {};
  if (Object.keys(input).some((k) => !list.some((c) => c.id === k))) {
    throw new ValidationError("A tentativa tem um contador que não pertence ao teste.");
  }
  return Object.fromEntries(list.map((c) => [c.id, count(input[c.id], `"${String(c.name)}"`)]));
}

export function parseItems(
  raw: unknown,
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
): ItemResult[] {
  const items = settingList(settings, protocol.structure?.items?.list);
  const input = Array.isArray(raw) ? raw : [];
  const byId = new Map(input.filter(isObj).map((e) => [String(e.itemId), e]));
  if ([...byId.keys()].some((id) => !items.some((e) => e.id === id))) {
    throw new ValidationError("A tentativa tem um item que não pertence ao teste.");
  }
  return items.map((item) => {
    const r = byId.get(item.id) ?? {};
    const error = asNumber(r.error);
    if (error !== null && (error < 0 || error > LIMITS.number)) {
      throw new ValidationError(`Erro inválido em "${String(item.name)}".`);
    }
    return {
      itemId: item.id,
      done: r.done === true,
      error,
      delaySec: seconds(r.delaySec, `o atraso de "${String(item.name)}"`),
      failure: r.failure === true,
    };
  });
}

export function parseScores(
  raw: unknown,
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
): Record<string, number | null> {
  const criteria = settingList(settings, protocol.structure?.criteria?.list);
  const input = isObj(raw) ? raw : {};
  if (Object.keys(input).some((k) => !criteria.some((c) => c.id === k))) {
    throw new ValidationError("A avaliação tem um critério que não pertence ao teste.");
  }
  const out: Record<string, number | null> = {};
  let filled = 0;
  for (const c of criteria) {
    const maxScore = asNumber(c.max) ?? 5;
    const v = input[c.id];
    if (v === null || v === undefined || v === "") {
      out[c.id] = null;
      continue;
    }
    const n = asNumber(v);
    if (n === null || n < 0 || n > maxScore) {
      throw new ValidationError(`A nota de "${String(c.name)}" precisa ficar entre 0 e ${maxScore}.`);
    }
    out[c.id] = n;
    filled++;
  }
  if (criteria.length && filled === 0 && !protocol.structure?.criteria?.optional) {
    throw new ValidationError("Dê nota a ao menos um critério.");
  }
  return out;
}

export function parseMatch(raw: unknown, ruleset: RulesetDefinition | null): MatchRecord {
  if (!ruleset) throw new ValidationError("Regulamento da partida indisponível.");
  const input = isObj(raw) && isObj(raw.elements) ? raw.elements : {};
  const known = new Set(ruleset.elements.map((e) => e.key));
  if (Object.keys(input).some((k) => !known.has(k))) {
    throw new ValidationError("A partida tem um elemento que não pertence ao regulamento.");
  }
  const elements: Record<string, number | boolean> = {};
  for (const el of ruleset.elements) {
    const v = input[el.key];
    if (el.type === "boolean") {
      elements[el.key] = v === true;
      continue;
    }
    const n = asNumber(v ?? 0);
    if (n === null || !Number.isInteger(n) || n < 0 || n > el.max) {
      throw new ValidationError(`"${el.label}" precisa ficar entre 0 e ${el.max}.`);
    }
    elements[el.key] = n;
  }
  // O placar é sempre recalculado aqui, nunca confiado ao cliente.
  return { ruleset: ruleset.id, elements, score: ruleset.score(elements) };
}
