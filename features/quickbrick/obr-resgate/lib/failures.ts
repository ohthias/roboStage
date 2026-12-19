/**
 * Mapa de Falhas da OBR Resgate (diagrama exclusivo do caderno).
 *
 * Cada falha fica presa a um ladrilho da arena (tablado 1–3, célula 0–8) ou à
 * sala de resgate (`tile: null`), com o elemento da pista que causou a falha.
 * Os elementos e a chave do ladrilho são os mesmos das rodadas do LabTest,
 * para que os dois mapas falem a mesma língua.
 */

import {
  FAILURE_ELEMENTS,
  tileKey,
  type FailureElement,
  type TileRef,
} from "@/features/labtest/lib/obr";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";

export { FAILURE_ELEMENTS, tileKey };
export type { FailureElement, TileRef };

export type ResgateFailure = {
  id: string;
  /** ladrilho da arena; `null` = sala de resgate (ou sem local, ver `unplaced`) */
  tile: TileRef | null;
  /** falha sem local conhecido (vinda do LabTest sem ladrilho) */
  unplaced?: boolean;
  /** veio do LabTest: teste e execução de origem (some ao desvincular/ressincronizar) */
  source?: { testId: string; executionId: string };
  element: FailureElement;
  /** treino ou sessão em que aconteceu (texto livre, ex.: "Treino 15/12") */
  session: string | null;
  note: string | null;
  /** ISO */
  at: string;
};

export const MAX_FAILURES = 2000;
const ELEMENT_IDS = new Set<string>(FAILURE_ELEMENTS.map((e) => e.id));
export const ELEMENT_LABEL = Object.fromEntries(FAILURE_ELEMENTS.map((e) => [e.id, e.label])) as Record<FailureElement, string>;

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

function readTile(raw: unknown): TileRef | null {
  if (!raw || typeof raw !== "object") return null;
  const { board, cell } = raw as Record<string, unknown>;
  if (typeof board !== "number" || typeof cell !== "number") return null;
  if (!Number.isInteger(board) || board < 1 || board > 3 || !Number.isInteger(cell) || cell < 0 || cell > 8) return null;
  return { board, cell };
}

export function sanitizeFailures(raw: unknown): ResgateFailure[] {
  if (!Array.isArray(raw)) return [];
  const out: ResgateFailure[] = [];
  for (const r of raw.slice(-MAX_FAILURES)) {
    if (!r || typeof r !== "object") continue;
    const f = r as Record<string, unknown>;
    const at = typeof f.at === "string" && !Number.isNaN(Date.parse(f.at)) ? f.at : new Date(0).toISOString();
    const src = f.source as Record<string, unknown> | undefined;
    const tile = readTile(f.tile);
    out.push({
      id: typeof f.id === "string" ? f.id.slice(0, 80) : `f${out.length}`,
      tile,
      ...(f.unplaced === true && !tile ? { unplaced: true } : {}),
      ...(src && typeof src.testId === "string" && typeof src.executionId === "string"
        ? { source: { testId: src.testId.slice(0, 40), executionId: src.executionId.slice(0, 40) } }
        : {}),
      element: ELEMENT_IDS.has(f.element as string) ? (f.element as FailureElement) : "outro",
      session: text(f.session, 60),
      note: text(f.note, 300),
      at,
    });
  }
  return out;
}

/** Nome do ladrilho para listas ("Tablado 2 · L5"). */
export const tileLabel = (t: TileRef | null) => (t ? `Tablado ${t.board} · L${t.cell + 1}` : "Sala de resgate");

/** Onde a falha aconteceu, para listas (inclui "Sem local"). */
export const placeLabel = (f: Pick<ResgateFailure, "tile" | "unplaced">) => (f.unplaced ? "Sem local" : tileLabel(f.tile));

/** Chave do lugar para rankings: "1:4", "sala" ou "sem-local". */
export const placeKey = (f: Pick<ResgateFailure, "tile" | "unplaced">) =>
  f.tile ? tileKey(f.tile) : f.unplaced ? "sem-local" : "sala";

/** O ladrilho existe e não está vazio nesta arena? */
export function tileExists(arena: Project | null, t: TileRef): boolean {
  const board = arena?.boards.find((b) => b.id === t.board);
  return Boolean(board && board.tiles[t.cell] && board.tiles[t.cell].shape !== "empty");
}

export function heatByTile(failures: ResgateFailure[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const f of failures) if (f.tile) m.set(tileKey(f.tile), (m.get(tileKey(f.tile)) ?? 0) + 1);
  return m;
}

export function countBy<K extends string>(failures: ResgateFailure[], key: (f: ResgateFailure) => K | null) {
  const m = new Map<K, number>();
  for (const f of failures) {
    const k = key(f);
    if (k !== null) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

/** Ladrilhos com falha que não existem mais na arena (depois de trocar a arena). */
export const orphanFailures = (arena: Project | null, failures: ResgateFailure[]) =>
  failures.filter((f) => f.tile && !tileExists(arena, f.tile));

export function summarizeFailures(raw: unknown): string {
  const list = sanitizeFailures(raw);
  if (list.length === 0) return "Nenhuma falha registrada";
  const tiles = heatByTile(list).size;
  const [top] = countBy(list, (f) => f.element);
  const parts = [`${list.length} ${list.length === 1 ? "falha" : "falhas"}`, `${tiles} ${tiles === 1 ? "ladrilho" : "ladrilhos"}`];
  if (top) parts.push(`mais: ${ELEMENT_LABEL[top[0]]}`);
  return parts.join(" · ");
}
