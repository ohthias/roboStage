/**
 * Atualização do palco de uma apresentação: mostra o que mudou e quais cenas,
 * trajetórias e posicionamentos podem ser afetados, antes de confirmar.
 * A coreografia nunca é alterada automaticamente.
 */
import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { diffSpecs, type SpecChange } from "@/features/quickbrick/shared/lib/stage-core/diff";
import { inflate, objectFootprint, pointInShape, type Shape2D } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { sampleTrack } from "@/features/quickbrick/stage-map/lib/interp";
import type { ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";

export interface ImpactItem {
  sceneId: string;
  sceneTitle: string;
  participantId: string;
  participantName: string;
  reason: string;
}

export interface StageImpact {
  changes: SpecChange[];
  affected: ImpactItem[];
  /** participantes ligados a objetos/posições que deixaram de existir */
  orphans: { participantId: string; name: string }[];
}

export function stageImpact(doc: ShowDoc, next: StageSpec): StageImpact {
  const prev = doc.stage.snapshot;
  const changes = diffSpecs(prev, next);
  const regions: { shape: Shape2D; why: string }[] = [];
  const prevObj = new Map(prev.objects.map((o) => [o.id, o]));
  const nextObj = new Map(next.objects.map((o) => [o.id, o]));
  for (const c of changes) {
    if (c.area !== "objeto") continue;
    const a = prevObj.get(c.id);
    const b = nextObj.get(c.id);
    if (b && (c.kind === "added" || c.kind === "changed")) regions.push({ shape: inflate(objectFootprint(b), 150), why: `${c.kind === "added" ? "novo" : "alterado"}: ${b.name}` });
    if (a && (c.kind === "removed" || c.kind === "changed")) regions.push({ shape: inflate(objectFootprint(a), 150), why: `${c.kind === "removed" ? "removido" : "posição anterior"}: ${a.name}` });
  }
  const trackChanged = changes.some((c) => c.area === "pista");
  const W = next.stage.width;
  const D = next.stage.depth;
  const affected: ImpactItem[] = [];
  const seen = new Set<string>();

  for (const scene of doc.scenes) {
    for (const p of doc.participants) {
      const kfs = scene.tracks[p.id]?.keyframes;
      if (!kfs?.length) continue;
      const push = (reason: string) => {
        const key = `${scene.id}|${p.id}|${reason}`;
        if (seen.has(key)) return;
        seen.add(key);
        affected.push({ sceneId: scene.id, sceneTitle: scene.title, participantId: p.id, participantName: p.name, reason });
      };
      if (trackChanged && p.motion.mode === "line") push("a pista de seguidor de linha mudou");
      const t0 = kfs[0].t;
      const t1 = Math.max(t0, kfs[kfs.length - 1].t);
      const steps = Math.max(1, Math.ceil((t1 - t0) / 0.2));
      for (let k = 0; k <= steps; k++) {
        const s = sampleTrack(kfs, t0 + ((t1 - t0) * k) / steps);
        if (!s || !s.visible) continue;
        if (s.x < 0 || s.y < 0 || s.x > W || s.y > D) push("trajetória fica fora das novas dimensões do palco");
        for (const r of regions) if (pointInShape(s, r.shape)) push(`passa por cenário ${r.why}`);
      }
    }
  }
  const alive = new Set([...next.objects.map((o) => o.id), ...next.startPositions.map((s) => s.id)]);
  const orphans = doc.participants.filter((p) => p.sourceObjectId && !alive.has(p.sourceObjectId)).map((p) => ({ participantId: p.id, name: p.name }));
  return { changes, affected, orphans };
}

/** aplica o novo palco mantendo a coreografia; participantes órfãos ficam como estão */
export function applyStage(doc: ShowDoc, next: StageSpec): ShowDoc {
  return { ...doc, stage: { snapshot: next, sourceId: next.id, sourceRevision: next.revision } };
}
