/**
 * Sincronização do caderno (OBR Resgate) com o LabTest — parte leve, usada
 * no navegador: tipos, vínculos, mapeamento do Personalizado e a mescla dos
 * dados sincronizados nos diagramas. A leitura das execuções fica em
 * `labtest-extract.ts` (só no servidor).
 *
 * Regra de ouro: o que vem do LabTest nunca se mistura com o que a equipe
 * digitou. Cada teste vinculado tem a sua contribuição guardada à parte; uma
 * nova sincronização troca só a contribuição daquele teste, e desvincular
 * apaga só ela.
 */

import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { FailureElement } from "@/features/labtest/lib/obr";
import { CHALLENGE_BY_ID, type ChallengeRow } from "./challenges";
import type { ResgateFailure } from "./failures";

/** De onde vem o teste no LabTest. */
export type LabTestKind = "rodada" | "protocolo" | "calibrabot" | "personalizado";

export const KIND_META: Record<LabTestKind, { mode: string; label: string; feeds: string }> = {
  rodada: { mode: "Competitivo", label: "Percurso completo", feeds: "Falhas no ladrilho, perigos, chegada e vítimas" },
  protocolo: { mode: "Competitivo", label: "Protocolo por elemento", feeds: "Tipos de falha e acertos do elemento" },
  calibrabot: { mode: "CalibraBot", label: "Biblioteca OBR Resgate", feeds: "Acertos do desafio medido e as falhas" },
  personalizado: { mode: "Personalizado", label: "Parâmetros da equipe", feeds: "O desafio que você escolher" },
};

/** Campo de um teste Personalizado (para o mapeamento). */
export type CustomField = { key: string; label: string; type: "number" | "boolean" | "text" | "select" | "duration" };

/**
 * Como ler um teste Personalizado:
 *  - `boolean`: cada execução é uma tentativa; o campo sim/não diz se acertou;
 *  - `counts`: dois campos numéricos somados (tentativas e acertos).
 */
export type CustomMapping =
  | { challenge: string; read: "boolean"; field: string }
  | { challenge: string; read: "counts"; attemptsField: string; successesField: string };

/** Teste do LabTest como aparece na lista de vínculos. */
export type LabTestSummary = {
  id: string;
  name: string;
  kind: LabTestKind;
  /** protocolo, preset ou "Percurso completo" */
  detail: string;
  executions: number;
  updatedAt: string;
  /** campos do Personalizado (para mapear) */
  fields?: CustomField[];
  /** arena da rodada (Percurso completo), quando o teste tem uma */
  arena?: Project | null;
  /** o preset/protocolo não tem desafio equivalente (só falhas, ou nada) */
  noChallenge?: boolean;
};

/** Vínculo guardado no diagrama. */
export type LabTestLink = {
  testId: string;
  name: string;
  kind: LabTestKind;
  detail: string;
  mapping?: CustomMapping | null;
  syncedAt: string | null;
  executions: number;
};

export type Counts = { attempts: number; successes: number };
export type ChallengeCounts = Record<string, Counts>;

/** O que o servidor devolve para cada teste sincronizado. */
export type SyncPayload = {
  testId: string;
  name: string;
  kind: LabTestKind;
  detail: string;
  executions: number;
  syncedAt: string;
  challenges: ChallengeCounts;
  failures: ResgateFailure[];
  arena: Project | null;
  /** avisos (ex.: mapeamento incompleto, preset sem desafio) */
  notes: string[];
};

export const MAX_LINKS = 12;

/** Desafio da tabela → motivo do mapa de falhas (falhas sem ladrilho). */
export const CHALLENGE_ELEMENT: Record<string, FailureElement> = {
  intersecao: "intersecao",
  gap: "gap",
  obstaculo: "obstaculo",
  gangorra: "irregularidade",
  rampa: "rampa",
  lombada: "irregularidade",
  passagem: "irregularidade",
  chegada: "outro",
  "vitima-viva": "captura",
  "vitima-morta": "captura",
  surpresa: "outro",
};

// ---------------------------------------------------------------------------
// Leitura segura do que está salvo no diagrama
// ---------------------------------------------------------------------------

const KINDS = new Set<string>(Object.keys(KIND_META));
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const nat = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);

export function sanitizeMapping(raw: unknown): CustomMapping | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  const challenge = str(m.challenge, 40);
  if (!CHALLENGE_BY_ID.has(challenge)) return null;
  if (m.read === "boolean" && typeof m.field === "string" && m.field) {
    return { challenge, read: "boolean", field: str(m.field, 80) };
  }
  if (m.read === "counts" && typeof m.attemptsField === "string" && typeof m.successesField === "string") {
    return { challenge, read: "counts", attemptsField: str(m.attemptsField, 80), successesField: str(m.successesField, 80) };
  }
  return null;
}

export function sanitizeLinks(raw: unknown): LabTestLink[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: LabTestLink[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const l = r as Record<string, unknown>;
    const testId = str(l.testId, 40);
    if (!testId || seen.has(testId) || !KINDS.has(l.kind as string)) continue;
    seen.add(testId);
    out.push({
      testId,
      name: str(l.name, 120) || "Teste",
      kind: l.kind as LabTestKind,
      detail: str(l.detail, 120),
      mapping: sanitizeMapping(l.mapping),
      syncedAt: typeof l.syncedAt === "string" && !Number.isNaN(Date.parse(l.syncedAt)) ? l.syncedAt : null,
      executions: nat(l.executions),
    });
    if (out.length >= MAX_LINKS) break;
  }
  return out;
}

export function sanitizeContributions(raw: unknown, links: LabTestLink[]): Record<string, ChallengeCounts> {
  const out: Record<string, ChallengeCounts> = {};
  if (!raw || typeof raw !== "object") return out;
  const linked = new Set(links.map((l) => l.testId));
  for (const [testId, counts] of Object.entries(raw as Record<string, unknown>)) {
    if (!linked.has(testId) || !counts || typeof counts !== "object") continue;
    const c: ChallengeCounts = {};
    for (const [cid, v] of Object.entries(counts as Record<string, unknown>)) {
      if (!CHALLENGE_BY_ID.has(cid) || !v || typeof v !== "object") continue;
      const attempts = nat((v as Counts).attempts);
      c[cid] = { attempts, successes: Math.min(attempts, nat((v as Counts).successes)) };
    }
    out[testId] = c;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Mescla nos diagramas
// ---------------------------------------------------------------------------

export function addCounts(into: ChallengeCounts, cid: string, attempts: number, successes: number) {
  if (attempts <= 0 && successes <= 0) return;
  const cur = into[cid] ?? { attempts: 0, successes: 0 };
  const a = cur.attempts + Math.max(0, attempts);
  into[cid] = { attempts: a, successes: Math.min(a, cur.successes + Math.max(0, successes)) };
}

/** Soma das contribuições de todos os testes vinculados, por desafio. */
export function totalContributions(contributions: Record<string, ChallengeCounts>): ChallengeCounts {
  const total: ChallengeCounts = {};
  for (const counts of Object.values(contributions)) {
    for (const [cid, c] of Object.entries(counts)) addCounts(total, cid, c.attempts, c.successes);
  }
  return total;
}

/** Linhas com o manual + LabTest (o que vale para taxa, status e estimativa). */
export function withSynced(rows: ChallengeRow[], synced: ChallengeCounts): ChallengeRow[] {
  return rows.map((r) => {
    const s = synced[r.id];
    return s ? { ...r, attempts: r.attempts + s.attempts, successes: r.successes + s.successes } : r;
  });
}

/** Vínculo atualizado a partir do que o servidor devolveu. */
export const linkFromPayload = (p: SyncPayload, mapping?: CustomMapping | null): LabTestLink => ({
  testId: p.testId,
  name: p.name,
  kind: p.kind,
  detail: p.detail,
  mapping: mapping ?? null,
  syncedAt: p.syncedAt,
  executions: p.executions,
});

/** Troca as falhas vindas dos testes sincronizados, mantendo as manuais e as dos outros testes. */
export function mergeFailures(current: ResgateFailure[], payloads: SyncPayload[]): ResgateFailure[] {
  const replaced = new Set(payloads.map((p) => p.testId));
  const kept = current.filter((f) => !f.source || !replaced.has(f.source.testId));
  return [...kept, ...payloads.flatMap((p) => p.failures)];
}

/** Tira do diagrama tudo o que veio de um teste. */
export const dropFailuresOf = (failures: ResgateFailure[], testId: string) =>
  failures.filter((f) => f.source?.testId !== testId);

/** Mesmo conteúdo? (evita salvar o diagrama quando a sincronização não trouxe nada novo) */
export const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Link do teste no LabTest. */
export const labTestHref = (testId: string) => `/dashboard/labtest/${testId}`;
