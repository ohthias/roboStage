/**
 * Verificações espaciais do StageMap (Design de Palcos): sobreposição de objetos,
 * objetos fora dos limites, elementos suspensos sem apoio, obstáculos em áreas
 * de circulação, pontas soltas de pista e posições iniciais bloqueadas.
 */
import { officialStage } from "@/features/quickbrick/shared/lib/stage-core/spec";
import type { StageSpec, Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { objectFootprint, outsideAmount, shapeCenter, shapeGap, trackCenterlines, trackLooseEnds } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { isZone } from "@/features/quickbrick/shared/lib/stage-core/library";
import { objectSize } from "@/features/quickbrick/shared/lib/stage-core/spec";

export type CheckLevel = "error" | "warn" | "info";

export interface StageCheck {
  id: string;
  level: CheckLevel;
  title: string;
  detail: string;
  ids: string[];
  at?: Vec2;
}

export function verifyStage(spec: StageSpec): StageCheck[] {
  const out: StageCheck[] = [];
  const W = spec.stage.width;
  const D = spec.stage.depth;
  const solids = spec.objects.filter((o) => o.visible && !isZone(o.kind) && o.collision !== "none");
  const shapes = new Map(solids.map((o) => [o.id, objectFootprint(o)]));

  for (const o of spec.objects.filter((x) => x.visible)) {
    const out_ = outsideAmount(objectFootprint(o), W, D);
    if (out_ > 5)
      out.push({ id: `out-${o.id}`, level: "warn", title: `${o.name} fora do palco`, detail: `Passa ${Math.round(out_)} mm dos limites.`, ids: [o.id], at: { x: o.x, y: o.y } });
  }

  for (let i = 0; i < solids.length; i++)
    for (let j = i + 1; j < solids.length; j++) {
      const a = solids[i];
      const b = solids[j];
      if (a.groupId && a.groupId === b.groupId) continue;
      const az = [a.z, a.z + objectSize(a).h];
      const bz = [b.z, b.z + objectSize(b).h];
      // empilhados (um apoiado no outro) não contam como sobreposição
      if (az[1] <= bz[0] + 2 || bz[1] <= az[0] + 2) continue;
      const g = shapeGap(shapes.get(a.id)!, shapes.get(b.id)!);
      if (g < -5) {
        const ca = shapeCenter(shapes.get(a.id)!);
        const cb = shapeCenter(shapes.get(b.id)!);
        out.push({
          id: `ov-${a.id}-${b.id}`,
          level: a.walkable || b.walkable ? "info" : "warn",
          title: `${a.name} sobrepõe ${b.name}`,
          detail: `Interpenetração estimada de ${Math.round(-g)} mm.`,
          ids: [a.id, b.id],
          at: { x: (ca.x + cb.x) / 2, y: (ca.y + cb.y) / 2 },
        });
      }
    }

  // suspensos: z > 0 sem nada embaixo com topo na altura da base
  for (const o of solids) {
    if (o.z < 10) continue;
    const s = shapes.get(o.id)!;
    const supported = solids.some((b) => b.id !== o.id && Math.abs(b.z + objectSize(b).h - o.z) < 15 && shapeGap(s, shapes.get(b.id)!) < 0);
    if (!supported)
      out.push({
        id: `float-${o.id}`,
        level: "warn",
        title: `${o.name} está suspenso`,
        detail: `Base a ${Math.round(o.z)} mm do piso sem apoio embaixo. Confira se é intencional (pendurado) ou ajuste a altura.`,
        ids: [o.id],
        at: { x: o.x, y: o.y },
      });
  }

  // obstáculos em áreas de circulação, entrada e saída
  const flowZones = spec.objects.filter((o) => o.visible && (o.kind === "zone-circulation" || o.kind === "zone-entry" || o.kind === "zone-exit"));
  for (const z of flowZones) {
    const zs = objectFootprint(z);
    for (const o of solids) {
      if (o.walkable) continue;
      if (shapeGap(zs, shapes.get(o.id)!) < -5)
        out.push({ id: `flow-${z.id}-${o.id}`, level: "warn", title: `${o.name} bloqueia “${z.name}”`, detail: "Obstáculo dentro de uma área de circulação, entrada ou saída.", ids: [o.id, z.id], at: { x: o.x, y: o.y } });
    }
  }

  // posições iniciais
  for (const sp of spec.startPositions) {
    const s = { type: "circle" as const, c: { x: sp.x, y: sp.y }, r: sp.size / 2 };
    if (outsideAmount(s, W, D) > 0) out.push({ id: `start-out-${sp.id}`, level: "error", title: `Posição “${sp.label}” fora do palco`, detail: "Robôs que começam fora da área de apresentação não são avaliados.", ids: [sp.id], at: s.c });
    for (const o of solids)
      if (!o.walkable && shapeGap(s, shapes.get(o.id)!) < 0)
        out.push({ id: `start-${sp.id}-${o.id}`, level: "warn", title: `Posição “${sp.label}” sobre ${o.name}`, detail: "A posição inicial fica em cima de um objeto do cenário.", ids: [sp.id, o.id], at: s.c });
  }

  // pista
  if (spec.trackVisible) {
    const lines = trackCenterlines(spec.track);
    const loose = trackLooseEnds(lines);
    if (loose.length)
      out.push({ id: "track-loose", level: "info", title: `${loose.length} ponta(s) solta(s) na pista`, detail: "Linhas que terminam sem continuação (sem ladrilho de início/fim).", ids: [], at: loose[0] });
    const outside = lines.flat().some((p) => p.x < 0 || p.y < 0 || p.x > W || p.y > D);
    if (outside) out.push({ id: "track-out", level: "warn", title: "Pista fora do palco", detail: "Parte da pista fica fora dos limites do palco.", ids: [] });
  }

  const marksOut = spec.markings.filter((m) => m.points.some((p) => p.x < 0 || p.y < 0 || p.x > W || p.y > D));
  if (marksOut.length) out.push({ id: "marks-out", level: "warn", title: `${marksOut.length} marcação(ões) fora do palco`, detail: "Marcadores precisam ficar dentro dos limites.", ids: marksOut.map((m) => m.id), at: marksOut[0].points[0] });

  if (!officialStage(W, D))
    out.push({ id: "size", level: "info", title: `Palco de ${W} × ${D} mm`, detail: "O palco da OBR Artística tem 2700 × 2700 mm na Estadual e 5000 × 4000 mm na Nacional. Use outra medida para ensaios.", ids: [] });

  const rank: Record<CheckLevel, number> = { error: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}
