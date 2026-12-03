/**
 * Detecção de colisões e análise espacial contínua.
 *
 * - Participantes viram formas simplificadas: elipse aproximada por círculo (atores) ou
 *   retângulo orientado (robôs, objetos e cenários), independentemente do modelo visual.
 * - O tempo é amostrado de forma adaptativa: o passo é escolhido para que nenhum par se
 *   aproxime mais que uma fração do menor raio entre duas amostras; perto de contatos o
 *   intervalo é refinado por bisseção para achar o instante de menor folga.
 * - É uma estimativa. Não substitui ensaios físicos nem procedimentos de segurança.
 */
import type { StageObject, Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { isZone } from "@/features/quickbrick/shared/lib/stage-core/library";
import { obb, objectFootprint, outsideAmount, shapeCenter, shapeGap, type Shape2D } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { objectSize } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { sampleTrack, type PoseState } from "@/features/quickbrick/stage-map/lib/interp";
import { analyzeKinematics, KINEMATIC_LABEL } from "@/features/quickbrick/stage-map/lib/kinematics";
import { sceneStart } from "@/features/quickbrick/stage-map/lib/model";
import type { Participant, Scene, ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";

export type AlertClass = "proximity" | "attention" | "collision" | "out-of-bounds" | "motion" | "interaction" | "restricted";

export const ALERT_LABEL: Record<AlertClass, string> = {
  proximity: "Proximidade",
  attention: "Atenção",
  collision: "Possível colisão",
  "out-of-bounds": "Saída dos limites do palco",
  motion: "Incompatibilidade de movimento",
  interaction: "Interação planejada",
  restricted: "Área restrita",
};

export const ALERT_RANK: Record<AlertClass, number> = {
  collision: 0,
  motion: 1,
  restricted: 2,
  "out-of-bounds": 3,
  attention: 4,
  proximity: 5,
  interaction: 6,
};

export interface SpatialAlert {
  id: string;
  cls: AlertClass;
  sceneId: string;
  sceneIndex: number;
  /** tempo na cena e tempo global (s) */
  t: number;
  globalT: number;
  t0: number;
  t1: number;
  participants: string[];
  /** objeto do palco envolvido (se houver) */
  objectId: string | null;
  at: Vec2;
  /** folga mínima em mm (negativa = sobreposição) */
  gap: number;
  title: string;
  detail: string;
}

export function participantShape(p: Participant, s: Pick<PoseState, "x" | "y" | "angle" | "scale">): Shape2D {
  const w = p.w * s.scale;
  const d = p.d * s.scale;
  if (p.kind === "actor") return { type: "circle", c: { x: s.x, y: s.y }, r: Math.max(w, d) / 2 };
  return { type: "poly", pts: obb(s.x, s.y, w, d, s.angle) };
}

/** objetos do palco que bloqueiam passagem (com altura e sem ser piso caminhável) */
export function blockingObjects(objects: StageObject[], movedIds: Set<string>) {
  return objects.filter((o) => o.visible && !movedIds.has(o.id) && !isZone(o.kind) && o.collision !== "none" && !o.walkable && objectSize(o).h > 5);
}

interface Body {
  p: Participant;
  s: PoseState;
  shape: Shape2D;
}

function bodiesAt(doc: ShowDoc, scene: Scene, t: number): Body[] {
  const out: Body[] = [];
  for (const p of doc.participants) {
    if (!p.visible || p.kind === "zone") continue;
    const s = sampleTrack(scene.tracks[p.id]?.keyframes, t);
    if (!s || s.opacity < 0.5) continue;
    out.push({ p, s, shape: participantShape(p, s) });
  }
  return out;
}

/** maior velocidade relativa possível na cena (para escolher o passo da amostragem) */
function sceneMaxSpeed(doc: ShowDoc, scene: Scene): number {
  let v = 0;
  const n = 60;
  for (let k = 0; k <= n; k++) {
    const t = (scene.duration * k) / n;
    for (const p of doc.participants) {
      const s = sampleTrack(scene.tracks[p.id]?.keyframes, t);
      if (s && s.speed > v) v = s.speed;
    }
  }
  return v;
}

function interactionCovers(doc: ShowDoc, scene: Scene, a: string, b: string, t: number) {
  const pair = (x: string, y: string) => (x === a && y === b) || (x === b && y === a);
  if (doc.intentional.some((c) => c.sceneId === scene.id && pair(c.a, c.b) && t >= c.t0 - 0.25 && t <= c.t1 + 0.25)) return true;
  return scene.actions.some((ac) => ac.kind === "interact" && ac.withId && pair(ac.participantId, ac.withId) && t >= ac.t - 0.25 && t <= ac.t + ac.duration + 0.25);
}

interface OpenPair {
  t0: number;
  t1: number;
  min: number;
  tMin: number;
  at: Vec2;
}

export interface CollisionOptions {
  /** inclui a análise cinemática (perfis de movimento) */
  kinematics?: boolean;
  /** limite de amostras por cena (desempenho) */
  maxSamples?: number;
}

export function analyzeScene(doc: ShowDoc, sceneIndex: number, opts: CollisionOptions = {}): SpatialAlert[] {
  const scene = doc.scenes[sceneIndex];
  const spec = doc.stage.snapshot;
  const W = spec.stage.width;
  const D = spec.stage.depth;
  const safety = doc.technical.safety;
  const moved = new Set(doc.participants.map((p) => p.sourceObjectId).filter((x): x is string => !!x));
  const statics = blockingObjects(spec.objects, moved).map((o) => ({ o, shape: objectFootprint(o), top: o.z + objectSize(o).h, base: o.z }));
  const restricted = spec.objects.filter((o) => o.visible && o.kind === "zone-restricted").map((o) => ({ o, shape: objectFootprint(o) }));
  const start = sceneStart(doc, sceneIndex);
  const alerts: SpatialAlert[] = [];

  // passo adaptativo: menor dimensão / (2 × velocidade relativa máxima)
  const minDim = Math.max(40, Math.min(...doc.participants.filter((p) => p.kind !== "zone").map((p) => Math.min(p.w, p.d)), 400));
  const vmax = sceneMaxSpeed(doc, scene) * 2;
  const maxSamples = opts.maxSamples ?? 4000;
  let dt = vmax > 0 ? minDim / 2 / vmax : 0.25;
  dt = Math.max(scene.duration / maxSamples, Math.min(0.1, dt));

  const pairs = new Map<string, OpenPair>();
  const objs = new Map<string, OpenPair>();
  const outs = new Map<string, OpenPair>();
  const zones = new Map<string, OpenPair>();
  const byId = new Map(doc.participants.map((p) => [p.id, p]));

  const gapOf = (a: Body, b: Body) => shapeGap(a.shape, b.shape) - a.p.safety - b.p.safety;

  /** refina o instante de menor folga entre t-dt e t+dt (busca ternária) */
  const refine = (aId: string, bId: string, t: number) => {
    let lo = Math.max(0, t - dt);
    let hi = Math.min(scene.duration, t + dt);
    const g = (tt: number) => {
      const A = byId.get(aId)!;
      const B = byId.get(bId)!;
      const sa = sampleTrack(scene.tracks[aId]?.keyframes, tt);
      const sb = sampleTrack(scene.tracks[bId]?.keyframes, tt);
      if (!sa || !sb) return Infinity;
      return shapeGap(participantShape(A, sa), participantShape(B, sb)) - A.safety - B.safety;
    };
    for (let k = 0; k < 18; k++) {
      const m1 = lo + (hi - lo) / 3;
      const m2 = hi - (hi - lo) / 3;
      if (g(m1) < g(m2)) hi = m2;
      else lo = m1;
    }
    const tt = (lo + hi) / 2;
    return { t: tt, gap: g(tt) };
  };

  const close = (map: Map<string, OpenPair>, key: string, emit: (c: OpenPair, key: string) => void) => {
    const c = map.get(key);
    if (!c) return;
    map.delete(key);
    emit(c, key);
  };

  const emitPair = (c: OpenPair, key: string) => {
    const [a, b] = key.split("|");
    const A = byId.get(a)!;
    const B = byId.get(b)!;
    const r = refine(a, b, c.tMin);
    const gap = Math.min(c.min, r.gap);
    const tMin = r.gap < c.min ? r.t : c.tMin;
    const planned = interactionCovers(doc, scene, a, b, tMin);
    const cls: AlertClass = planned ? "interaction" : gap < 0 ? "collision" : gap < safety ? "attention" : "proximity";
    alerts.push({
      id: `${scene.id}:${key}:${c.t0.toFixed(2)}`,
      cls,
      sceneId: scene.id,
      sceneIndex,
      t: tMin,
      globalT: start + tMin,
      t0: c.t0,
      t1: c.t1,
      participants: [a, b],
      objectId: null,
      at: c.at,
      gap,
      title:
        cls === "interaction"
          ? `Interação: ${A.name} × ${B.name}`
          : cls === "collision"
            ? `Possível colisão: ${A.name} × ${B.name}`
            : cls === "attention"
              ? `Atenção: ${A.name} e ${B.name} muito próximos`
              : `Proximidade: ${A.name} e ${B.name}`,
      detail:
        gap < 0
          ? `Sobreposição estimada de ${Math.round(-gap)} mm entre ${c.t0.toFixed(1)} s e ${c.t1.toFixed(1)} s.`
          : `Folga mínima de ${Math.round(gap)} mm (pedida: ${safety} mm) entre ${c.t0.toFixed(1)} s e ${c.t1.toFixed(1)} s.`,
    });
  };

  for (let t = 0; t <= scene.duration + 1e-9; t += dt) {
    const bodies = bodiesAt(doc, scene, t);
    const seenPairs = new Set<string>();
    const seenObj = new Set<string>();
    const seenOut = new Set<string>();
    const seenZone = new Set<string>();

    for (let i = 0; i < bodies.length; i++) {
      const A = bodies[i];
      // limites do palco
      const out = outsideAmount(A.shape, W, D);
      if (out > 1) {
        seenOut.add(A.p.id);
        const c = outs.get(A.p.id);
        if (!c) outs.set(A.p.id, { t0: t, t1: t, min: -out, tMin: t, at: { x: A.s.x, y: A.s.y } });
        else {
          c.t1 = t;
          if (-out < c.min) Object.assign(c, { min: -out, tMin: t, at: { x: A.s.x, y: A.s.y } });
        }
      }
      // cenário fixo (considera a altura: passa por baixo de objetos suspensos)
      for (const st of statics) {
        if (st.base > A.p.h * A.s.scale) continue;
        const g = shapeGap(A.shape, st.shape) - A.p.safety;
        if (g >= safety) continue;
        const key = `${A.p.id}|${st.o.id}`;
        seenObj.add(key);
        const c = objs.get(key);
        const at = { x: (A.s.x + shapeCenter(st.shape).x) / 2, y: (A.s.y + shapeCenter(st.shape).y) / 2 };
        if (!c) objs.set(key, { t0: t, t1: t, min: g, tMin: t, at });
        else {
          c.t1 = t;
          if (g < c.min) Object.assign(c, { min: g, tMin: t, at });
        }
      }
      // áreas restritas
      for (const z of restricted) {
        if (shapeGap(A.shape, z.shape) >= 0) continue;
        const key = `${A.p.id}|${z.o.id}`;
        seenZone.add(key);
        const c = zones.get(key);
        if (!c) zones.set(key, { t0: t, t1: t, min: 0, tMin: t, at: { x: A.s.x, y: A.s.y } });
        else c.t1 = t;
      }
      // outros participantes
      for (let j = i + 1; j < bodies.length; j++) {
        const B = bodies[j];
        const g = gapOf(A, B);
        if (g >= safety * 2) continue;
        const key = [A.p.id, B.p.id].sort().join("|");
        seenPairs.add(key);
        const at = { x: (A.s.x + B.s.x) / 2, y: (A.s.y + B.s.y) / 2 };
        const c = pairs.get(key);
        if (!c) pairs.set(key, { t0: t, t1: t, min: g, tMin: t, at });
        else {
          c.t1 = t;
          if (g < c.min) Object.assign(c, { min: g, tMin: t, at });
        }
      }
    }
    for (const k of [...pairs.keys()]) if (!seenPairs.has(k)) close(pairs, k, emitPair);
    for (const k of [...objs.keys()]) if (!seenObj.has(k)) close(objs, k, emitObj);
    for (const k of [...outs.keys()]) if (!seenOut.has(k)) close(outs, k, emitOut);
    for (const k of [...zones.keys()]) if (!seenZone.has(k)) close(zones, k, emitZone);
  }
  for (const k of [...pairs.keys()]) close(pairs, k, emitPair);
  for (const k of [...objs.keys()]) close(objs, k, emitObj);
  for (const k of [...outs.keys()]) close(outs, k, emitOut);
  for (const k of [...zones.keys()]) close(zones, k, emitZone);

  function emitObj(c: OpenPair, key: string) {
    const [pid, oid] = key.split("|");
    const P = byId.get(pid)!;
    const O = spec.objects.find((o) => o.id === oid)!;
    const cls: AlertClass = c.min < 0 ? "collision" : "attention";
    alerts.push({
      id: `${scene.id}:${key}:${c.t0.toFixed(2)}`,
      cls,
      sceneId: scene.id,
      sceneIndex,
      t: c.tMin,
      globalT: start + c.tMin,
      t0: c.t0,
      t1: c.t1,
      participants: [pid],
      objectId: oid,
      at: c.at,
      gap: c.min,
      title: cls === "collision" ? `Possível colisão: ${P.name} × ${O.name}` : `Atenção: ${P.name} perto de ${O.name}`,
      detail: c.min < 0 ? `Atravessa o cenário em ~${Math.round(-c.min)} mm.` : `Folga mínima de ${Math.round(c.min)} mm do cenário.`,
    });
  }
  function emitOut(c: OpenPair, pid: string) {
    const P = byId.get(pid)!;
    alerts.push({
      id: `${scene.id}:out:${pid}:${c.t0.toFixed(2)}`,
      cls: "out-of-bounds",
      sceneId: scene.id,
      sceneIndex,
      t: c.tMin,
      globalT: start + c.tMin,
      t0: c.t0,
      t1: c.t1,
      participants: [pid],
      objectId: null,
      at: c.at,
      gap: c.min,
      title: `${P.name} sai do palco`,
      detail: `Até ${Math.round(-c.min)} mm além do limite entre ${c.t0.toFixed(1)} s e ${c.t1.toFixed(1)} s.`,
    });
  }
  function emitZone(c: OpenPair, key: string) {
    const [pid, oid] = key.split("|");
    const P = byId.get(pid)!;
    const O = spec.objects.find((o) => o.id === oid)!;
    alerts.push({
      id: `${scene.id}:zone:${key}:${c.t0.toFixed(2)}`,
      cls: "restricted",
      sceneId: scene.id,
      sceneIndex,
      t: c.tMin,
      globalT: start + c.tMin,
      t0: c.t0,
      t1: c.t1,
      participants: [pid],
      objectId: oid,
      at: c.at,
      gap: 0,
      title: `${P.name} entra em “${O.name}”`,
      detail: `Dentro da área restrita entre ${c.t0.toFixed(1)} s e ${c.t1.toFixed(1)} s.`,
    });
  }

  return alerts;
}

/** todos os alertas espaciais e cinemáticos da apresentação, ordenados por gravidade e tempo */
export function analyzeShow(doc: ShowDoc, opts: CollisionOptions = { kinematics: true }): SpatialAlert[] {
  const out: SpatialAlert[] = [];
  doc.scenes.forEach((_, i) => out.push(...analyzeScene(doc, i, opts)));
  if (opts.kinematics !== false) {
    const sceneIdx = new Map(doc.scenes.map((s, i) => [s.id, i]));
    const names = new Map(doc.participants.map((p) => [p.id, p.name]));
    for (const k of analyzeKinematics(doc)) {
      const si = sceneIdx.get(k.sceneId)!;
      out.push({
        id: `kin:${k.sceneId}:${k.participantId}:${k.kind}:${k.t.toFixed(2)}`,
        cls: "motion",
        sceneId: k.sceneId,
        sceneIndex: si,
        t: k.t,
        globalT: sceneStart(doc, si) + k.t,
        t0: k.t,
        t1: k.t,
        participants: [k.participantId],
        objectId: null,
        at: k.at,
        gap: 0,
        title: `${names.get(k.participantId)}: ${KINEMATIC_LABEL[k.kind].toLowerCase()}`,
        detail: k.message,
      });
    }
  }
  return out.sort((a, b) => ALERT_RANK[a.cls] - ALERT_RANK[b.cls] || a.globalT - b.globalT);
}

export const SAFETY_DISCLAIMER =
  "A análise é uma estimativa geométrica feita a partir do planejamento. Ela não substitui ensaios físicos, a verificação dos robôs reais nem os procedimentos de segurança da equipe.";
