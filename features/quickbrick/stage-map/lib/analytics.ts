/**
 * Painel analítico: métricas objetivas do planejamento.
 * Não é pontuação artística nem avaliação oficial da OBR.
 */
import { sampleTrack, trackStats } from "@/features/quickbrick/stage-map/lib/interp";
import { isActor, isRobot, sceneStart, showDuration } from "@/features/quickbrick/stage-map/lib/model";
import type { SpatialAlert } from "@/features/quickbrick/stage-map/lib/collision";
import type { ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";

export interface ParticipantMetrics {
  id: string;
  name: string;
  kind: string;
  onStage: number;
  distance: number;
  avgSpeed: number;
  maxSpeed: number;
  moves: number;
  actions: number;
  idle: number;
  alerts: number;
}

export interface SceneMetrics {
  id: string;
  title: string;
  duration: number;
  observedAvg: number | null;
  participants: number;
  actions: number;
  cues: number;
  alerts: number;
}

export interface ShowMetrics {
  total: number;
  scenes: SceneMetrics[];
  participants: ParticipantMetrics[];
  actorsTime: number;
  robotsTime: number;
  actions: number;
  cues: number;
  moves: number;
  alertsByClass: Record<string, number>;
  heatmap: Heatmap;
  rehearsalDelta: { sceneId: string; title: string; planned: number; observed: number; delta: number }[];
}

export interface Heatmap {
  cols: number;
  rows: number;
  cell: number;
  /** segundos de ocupação por célula (linha a linha) */
  values: number[];
  max: number;
  /** fração do palco com pouco uso (< 2% do máximo) */
  unusedRatio: number;
  /** células com mais participantes ao mesmo tempo */
  crowd: number[];
  crowdMax: number;
}

export function computeHeatmap(doc: ShowDoc, cell = 150, dt = 0.25): Heatmap {
  const W = doc.stage.snapshot.stage.width;
  const D = doc.stage.snapshot.stage.depth;
  const cols = Math.max(1, Math.ceil(W / cell));
  const rows = Math.max(1, Math.ceil(D / cell));
  const values = new Array(cols * rows).fill(0);
  const crowd = new Array(cols * rows).fill(0);
  for (const scene of doc.scenes) {
    for (let t = 0; t <= scene.duration; t += dt) {
      const counts = new Map<number, number>();
      for (const p of doc.participants) {
        if (p.kind === "zone" || p.kind === "set-static") continue;
        const s = sampleTrack(scene.tracks[p.id]?.keyframes, t);
        if (!s || s.opacity < 0.5) continue;
        // marca as células sob a pegada (aproximada por círculo)
        const r = Math.max(p.w, p.d) / 2;
        const c0 = Math.max(0, Math.floor((s.x - r) / cell));
        const c1 = Math.min(cols - 1, Math.floor((s.x + r) / cell));
        const r0 = Math.max(0, Math.floor((s.y - r) / cell));
        const r1 = Math.min(rows - 1, Math.floor((s.y + r) / cell));
        for (let cy = r0; cy <= r1; cy++)
          for (let cx = c0; cx <= c1; cx++) {
            const px = (cx + 0.5) * cell;
            const py = (cy + 0.5) * cell;
            if (Math.hypot(px - s.x, py - s.y) > r + cell * 0.5) continue;
            const idx = cy * cols + cx;
            values[idx] += dt;
            counts.set(idx, (counts.get(idx) ?? 0) + 1);
          }
      }
      for (const [idx, n] of counts) if (n > crowd[idx]) crowd[idx] = n;
    }
  }
  const max = Math.max(0, ...values);
  const unused = values.filter((v) => v < max * 0.02).length;
  return { cols, rows, cell, values, max, unusedRatio: values.length ? unused / values.length : 0, crowd, crowdMax: Math.max(0, ...crowd) };
}

export function computeMetrics(doc: ShowDoc, alerts: SpatialAlert[]): ShowMetrics {
  const participants: ParticipantMetrics[] = doc.participants.map((p) => {
    let onStage = 0;
    let distance = 0;
    let maxSpeed = 0;
    let moves = 0;
    let idle = 0;
    let movingTime = 0;
    for (const scene of doc.scenes) {
      const kfs = scene.tracks[p.id]?.keyframes;
      if (!kfs?.length) continue;
      const st = trackStats(kfs);
      distance += st.length;
      moves += st.moves;
      if (st.maxSpeed > maxSpeed) maxSpeed = st.maxSpeed;
      const dt = 0.1;
      for (let t = 0; t < scene.duration; t += dt) {
        const s = sampleTrack(kfs, t);
        if (!s || s.opacity < 0.5) continue;
        onStage += dt;
        if (s.speed < 5) idle += dt;
        else movingTime += dt;
      }
    }
    const actions = doc.scenes.reduce((a, s) => a + s.actions.filter((x) => x.participantId === p.id).length, 0);
    return {
      id: p.id,
      name: p.name,
      kind: p.kind,
      onStage,
      distance,
      avgSpeed: movingTime > 0 ? distance / movingTime : 0,
      maxSpeed,
      moves,
      actions,
      idle,
      alerts: alerts.filter((a) => a.participants.includes(p.id) && a.cls !== "interaction").length,
    };
  });

  const scenes: SceneMetrics[] = doc.scenes.map((s) => {
    const obs = doc.rehearsals.map((r) => r.sceneTimes[s.id]).filter((v): v is number => typeof v === "number" && v > 0);
    return {
      id: s.id,
      title: s.title,
      duration: s.duration,
      observedAvg: obs.length ? obs.reduce((a, b) => a + b, 0) / obs.length : null,
      participants: Object.values(s.tracks).filter((t) => t.keyframes.length).length,
      actions: s.actions.length,
      cues: doc.cues.filter((c) => c.sceneId === s.id).length,
      alerts: alerts.filter((a) => a.sceneId === s.id && a.cls !== "interaction").length,
    };
  });

  const alertsByClass: Record<string, number> = {};
  for (const a of alerts) alertsByClass[a.cls] = (alertsByClass[a.cls] ?? 0) + 1;

  return {
    total: showDuration(doc),
    scenes,
    participants,
    actorsTime: participants.filter((m) => isActor(doc.participants.find((p) => p.id === m.id)!)).reduce((a, m) => a + m.onStage, 0),
    robotsTime: participants.filter((m) => isRobot(doc.participants.find((p) => p.id === m.id)!)).reduce((a, m) => a + m.onStage, 0),
    actions: doc.scenes.reduce((a, s) => a + s.actions.length, 0),
    cues: doc.cues.length,
    moves: participants.reduce((a, m) => a + m.moves, 0),
    alertsByClass,
    heatmap: computeHeatmap(doc),
    rehearsalDelta: scenes
      .filter((s) => s.observedAvg !== null)
      .map((s) => ({ sceneId: s.id, title: s.title, planned: s.duration, observed: s.observedAvg!, delta: s.observedAvg! - s.duration })),
  };
}

/** progresso de uma cena (0..1) pelos ensaios: status + ensaios realizados */
export function sceneProgress(doc: ShowDoc, sceneId: string): number {
  const s = doc.scenes.find((x) => x.id === sceneId);
  if (!s) return 0;
  const statusScore = { planning: 0.1, developing: 0.35, ready: 0.6, validated: 1, review: 0.45 }[s.status];
  const runs = doc.rehearsals.filter((r) => r.status !== "cancelled" && r.status !== "planned" && r.sceneIds.includes(sceneId)).length;
  return Math.min(1, statusScore * 0.7 + Math.min(1, runs / 3) * 0.3);
}

export { sceneStart };
