"use client";

import { useMemo } from "react";
import Viewport3D, { type CameraRequest } from "@/features/quickbrick/shared/components/stage/Viewport3D";
import type { DynamicActor, Overlay, StageEngine, ViewPreset } from "@/features/quickbrick/shared/lib/stage3d/engine";
import { pieceSources } from "@/features/quickbrick/stage-map/lib/model";
import { evaluateScene } from "@/features/quickbrick/stage-map/lib/evaluate";
import { trackPath } from "@/features/quickbrick/stage-map/lib/interp";
import { useLocalTime, useStore } from "@/features/quickbrick/stage-map/hooks/store";

export default function Stage3DView({ onEngine, bare, hideHint, initialView = "audience", followCuts = true }: { onEngine?: (e: StageEngine | null) => void; bare?: boolean; hideHint?: boolean; initialView?: ViewPreset; followCuts?: boolean }) {
  const st = useStore();
  const { doc, sceneIndex, view, selection, alerts } = st;
  const local = useLocalTime();
  const scene = doc.scenes[sceneIndex];
  const state = useMemo(() => evaluateScene(doc, sceneIndex, local), [doc, sceneIndex, local]);
  const selP = selection.find((s) => s.kind === "participant")?.id ?? selection.find((s) => s.kind === "keyframe")?.owner ?? null;
  const alertNow = useMemo(() => new Set(alerts.filter((a) => a.sceneId === scene.id && a.cls === "collision" && local >= a.t0 - 0.2 && local <= a.t1 + 0.2).flatMap((a) => a.participants)), [alerts, scene.id, local]);

  // quem veio do palco continua com o desenho da peça original
  const objects = doc.stage.snapshot.objects;
  const sources = useMemo(() => new Map(pieceSources(objects)), [objects]);
  const actors: DynamicActor[] = useMemo(
    () =>
      state.actors
        .filter((a) => !st.laneState[a.p.id]?.hidden)
        .map(({ p, s, arm, claw, turret, led, anim, animPhase }) => ({
          id: p.id,
          name: p.name,
          kind: p.kind,
          robotModel: p.robotModel,
          avatar: p.avatar,
          color: p.color,
          w: p.w,
          d: p.d,
          h: p.h,
          x: s.x,
          y: s.y,
          z: s.z,
          angle: s.angle,
          scale: s.scale,
          opacity: s.opacity,
          assetId: p.assetId,
          robot: p.robot,
          piece: sources.get(p.sourceObjectId ?? "") ?? null,
          alert: alertNow.has(p.id),
          pose: { anim, phase: anim ? animPhase : local, speed: s.speed, arm, claw, turret, led },
        })),
    [state, alertNow, local, st.laneState, sources],
  );

  const overlay: Overlay = useMemo(() => {
    if (bare) return { trajectories: [], keyPoints: [], alerts: [], ghosts: [] };
    const trajectories = view.trajectories
      ? doc.participants.filter((p) => (scene.tracks[p.id]?.keyframes.length ?? 0) > 1 && !st.laneState[p.id]?.hidden).map((p) => ({ id: p.id, color: p.color, pts: trackPath(scene.tracks[p.id].keyframes), selected: p.id === selP }))
      : [];
    const keyPoints = view.trajectories ? doc.participants.flatMap((p) => (scene.tracks[p.id]?.keyframes ?? []).map((k) => ({ color: p.color, x: k.x, y: k.y }))) : [];
    const al = view.alerts ? alerts.filter((a) => a.sceneId === scene.id && (a.cls === "collision" || a.cls === "attention") && local >= a.t0 - 0.3 && local <= a.t1 + 0.3).map((a) => ({ x: a.at.x, y: a.at.y, severe: a.cls === "collision" })) : [];
    return { trajectories, keyPoints, alerts: al, ghosts: [] };
  }, [bare, view.trajectories, view.alerts, doc.participants, scene, selP, alerts, local, st.laneState]);

  const hidden = useMemo(() => new Set(doc.participants.map((p) => p.sourceObjectId).filter((x): x is string => !!x)), [doc.participants]);

  // cortes de câmera planejados: um pedido novo só quando o corte ativo muda
  const cut = followCuts ? state.camera : null;
  const cutKey = cut ? `${scene.id}:${cut.id}:${cut.camera}` : "";
  const cameras = doc.stage.snapshot.cameras;
  const camReq: CameraRequest | null = useMemo(() => {
    if (!cut) return null;
    const nonce = Array.from(cutKey).reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
    if (cut.camera.startsWith("follow:")) return { nonce, follow: cut.camera.slice(7) };
    if (["audience", "top", "side", "front", "back", "iso"].includes(cut.camera)) return { nonce, preset: cut.camera as ViewPreset, follow: null };
    const c = cameras.find((x) => x.id === cut.camera);
    return c ? { nonce, pose: c, follow: null } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cutKey, cameras]);

  const { playing } = { playing: st.clock.isPlaying };

  return (
    <Viewport3D
      spec={doc.stage.snapshot}
      actors={actors}
      studio
      screen={st.screen}
      overlay={overlay}
      lightOverrides={state.lights}
      selection={selP ? [selP] : []}
      hiddenObjects={hidden}
      continuous={playing}
      bare={bare}
      hideHint={hideHint}
      initialView={initialView}
      cameraRequest={camReq}
      onPick={(id, kind, add) => {
        if (kind === "participant" && id) st.select({ kind: "participant", id }, add);
        else if (!id) st.setSelection([]);
      }}
      onEngine={onEngine}
    />
  );
}
