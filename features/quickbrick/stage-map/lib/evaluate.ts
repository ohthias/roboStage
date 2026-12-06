/**
 * Estado completo da apresentação num instante: poses, partes articuladas
 * (braço, garra, giro, LED), animações de atores, luzes e câmera.
 * Função pura — a mesma usada pelo palco 2D, pelo 3D, pelas exportações e pelo ensaio.
 */
import { ease, sampleLight, sampleTrack, type PoseState } from "@/features/quickbrick/stage-map/lib/interp";
import { locate, sceneStart } from "@/features/quickbrick/stage-map/lib/model";
import type { CameraCut, Participant, RobotAction, Scene, ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";

export interface ActorState {
  p: Participant;
  s: PoseState;
  arm: number;
  claw: number;
  turret: number;
  led: string | null;
  anim: string | null;
  animPhase: number;
}

export interface ShowState {
  sceneIndex: number;
  scene: Scene;
  local: number;
  global: number;
  actors: ActorState[];
  lights: Map<string, { intensity: number; color: string }>;
  /** multiplicador de luz das transições (0 = blecaute) */
  lightLevel: number;
  camera: CameraCut | null;
  activeActions: RobotAction[];
}

function actionProgress(a: RobotAction, t: number) {
  return a.duration > 0 ? ease("easeInOut", (t - a.t) / a.duration) : t >= a.t ? 1 : 0;
}

/** estado das partes articuladas acumulando as ações até o instante t */
export function mechanicsAt(actions: RobotAction[], participantId: string, t: number) {
  const mine = actions.filter((a) => a.participantId === participantId && a.t <= t).sort((a, b) => a.t - b.t);
  let arm = 0;
  let claw = 0;
  let turret = 0;
  let led: string | null = null;
  let anim: string | null = null;
  let animPhase = 0;
  for (const a of mine) {
    const u = actionProgress(a, t);
    const active = t <= a.t + a.duration;
    if (a.kind === "arm") {
      const target = Math.max(0, Math.min(1, Number(a.params.angle ?? 90) / 180));
      arm = arm + (target - arm) * u;
    } else if (a.kind === "claw") {
      const target = a.params.open === false || a.params.open === "false" ? 0 : 1;
      claw = claw + (target - claw) * u;
    } else if (a.kind === "rotate") turret += Number(a.params.degrees ?? 90) * u;
    else if (a.kind === "light") led = String(a.params.color ?? "#22d3ee");
    else if ((a.kind === "animation" || a.kind === "interact") && active) {
      anim = a.kind === "interact" ? "interact" : String(a.params.anim ?? "wave");
      animPhase = t - a.t;
    }
  }
  return { arm, claw, turret, led, anim, animPhase };
}

export function evaluateScene(doc: ShowDoc, sceneIndex: number, local: number): ShowState {
  const scene = doc.scenes[sceneIndex];
  const actors: ActorState[] = [];
  for (const p of doc.participants) {
    if (!p.visible) continue;
    const s = sampleTrack(scene.tracks[p.id]?.keyframes, local);
    if (!s) continue;
    actors.push({ p, s, ...mechanicsAt(scene.actions, p.id, local) });
  }
  const lights = new Map<string, { intensity: number; color: string }>();
  // transição de entrada da cena
  const tr = scene.transition;
  let level = 1;
  if (tr.duration > 0 && local < tr.duration) {
    const u = local / tr.duration;
    if (tr.kind === "fade" || tr.kind === "crossfade") level = u;
    else if (tr.kind === "blackout") level = u < 0.5 ? 0 : (u - 0.5) * 2;
  }
  for (const l of doc.stage.snapshot.lights) {
    const anim = sampleLight(scene.lightKeys, l.id, local);
    const base = anim ?? { intensity: l.intensity, color: l.color };
    lights.set(l.id, { intensity: base.intensity * (l.kind === "ambient" ? Math.max(0.15, level) : level), color: base.color });
  }
  const cuts = [...scene.cameraCuts].sort((a, b) => a.t - b.t);
  let camera: CameraCut | null = null;
  for (const c of cuts) if (c.t <= local) camera = c;
  const activeActions = scene.actions.filter((a) => local >= a.t && local <= a.t + a.duration);
  return { sceneIndex, scene, local, global: sceneStart(doc, sceneIndex) + local, actors, lights, lightLevel: level, camera, activeActions };
}

export function evaluateGlobal(doc: ShowDoc, global: number): ShowState {
  const { index, local } = locate(doc, global);
  return evaluateScene(doc, index, local);
}
