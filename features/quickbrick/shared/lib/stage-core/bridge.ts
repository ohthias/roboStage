/**
 * Ponte entre o StageMap (Design de Palcos) e o StageMotion (Criador de Cenas).
 * As duas ferramentas leem o mesmo IndexedDB; a navegação leva só o identificador.
 */
import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { sanitizeStageSpec } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { idbAll, idbDelete, idbGet, idbPut } from "@/features/quickbrick/shared/lib/stage-core/storage";

export const STAGE_DESIGN_PATH = "/obr/quickbrick/design-de-palcos";
export const STAGE_MOTION_PATH = "/obr/quickbrick/mapa-de-palco";

export const designUrl = (stageId?: string) => (stageId ? `${STAGE_DESIGN_PATH}?stage=${encodeURIComponent(stageId)}` : STAGE_DESIGN_PATH);
/** abre o Criador de Cenas e cria (ou reaproveita) uma apresentação para o palco */
export const motionUrl = (stageId: string, showId?: string) =>
  `${STAGE_MOTION_PATH}?stage=${encodeURIComponent(stageId)}${showId ? `&show=${encodeURIComponent(showId)}` : ""}`;

export async function saveStage(spec: StageSpec) {
  await idbPut("stages", spec.id, spec);
  await idbPut("kv", "stagemap:last", spec.id);
}

export async function loadStage(id: string): Promise<StageSpec | null> {
  const raw = await idbGet<unknown>("stages", id);
  return raw ? sanitizeStageSpec(raw) : null;
}

export async function listStages(): Promise<StageSpec[]> {
  const all = await idbAll<unknown>("stages");
  return all
    .map((e) => sanitizeStageSpec(e.value))
    .filter((s): s is StageSpec => !!s)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export const deleteStage = (id: string) => idbDelete("stages", id);

export const lastStageId = () => idbGet<string>("kv", "stagemap:last");

/** navegação com recarga completa (as ferramentas reabrem o projeto a partir do IndexedDB) */
export function hardNavigate(path: string) {
  window.location.assign(new URL(path, window.location.href).href);
}
