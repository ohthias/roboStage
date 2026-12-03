import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";

export type ChangeKind = "added" | "removed" | "changed";

export interface SpecChange {
  kind: ChangeKind;
  /** grupo do elemento */
  area: "palco" | "objeto" | "marcação" | "desenho" | "pista" | "luz" | "posição inicial" | "câmera" | "modelo";
  id: string;
  name: string;
  /** campos alterados (para "changed") */
  fields: string[];
}

function byId<T extends { id: string }>(list: T[]) {
  return new Map(list.map((x) => [x.id, x]));
}

function changedFields(a: Record<string, unknown>, b: Record<string, unknown>, ignore: string[] = []) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => !ignore.includes(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

function diffList<T extends { id: string }>(
  area: SpecChange["area"],
  oldList: T[],
  newList: T[],
  name: (x: T) => string,
  out: SpecChange[],
) {
  const o = byId(oldList);
  const n = byId(newList);
  for (const [id, x] of n) {
    const prev = o.get(id);
    if (!prev) out.push({ kind: "added", area, id, name: name(x), fields: [] });
    else {
      const fields = changedFields(prev as unknown as Record<string, unknown>, x as unknown as Record<string, unknown>);
      if (fields.length) out.push({ kind: "changed", area, id, name: name(x), fields });
    }
  }
  for (const [id, x] of o) if (!n.has(id)) out.push({ kind: "removed", area, id, name: name(x), fields: [] });
}

/** diferenças entre duas versões do mesmo palco (por identificador estável) */
export function diffSpecs(oldSpec: StageSpec, newSpec: StageSpec): SpecChange[] {
  const out: SpecChange[] = [];
  const st = changedFields(oldSpec.stage, newSpec.stage);
  if (st.length) out.push({ kind: "changed", area: "palco", id: "stage", name: "Dimensões do palco", fields: st });
  const fl = changedFields(oldSpec.floor, newSpec.floor);
  if (fl.length) out.push({ kind: "changed", area: "palco", id: "floor", name: "Piso", fields: fl });
  diffList("objeto", oldSpec.objects, newSpec.objects, (x) => x.name, out);
  diffList("marcação", oldSpec.markings, newSpec.markings, (x) => x.label || x.kind, out);
  diffList("desenho", oldSpec.drawings, newSpec.drawings, () => "Desenho livre", out);
  diffList("luz", oldSpec.lights, newSpec.lights, (x) => x.name, out);
  diffList("posição inicial", oldSpec.startPositions, newSpec.startPositions, (x) => x.label, out);
  diffList("câmera", oldSpec.cameras, newSpec.cameras, (x) => x.name, out);
  diffList("modelo", oldSpec.assets, newSpec.assets, (x) => x.name, out);
  if (JSON.stringify(oldSpec.track.boards) !== JSON.stringify(newSpec.track.boards) || oldSpec.trackVisible !== newSpec.trackVisible)
    out.push({ kind: "changed", area: "pista", id: "track", name: "Pista de seguidor de linha", fields: ["boards"] });
  return out;
}

export const CHANGE_LABEL: Record<ChangeKind, string> = { added: "Adicionado", removed: "Removido", changed: "Alterado" };
