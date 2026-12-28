"use client";

import { Copy, FlipHorizontal2, Gauge, Plus, Route, Trash2, Undo, Users } from "lucide-react";
import RobotPicker from "@/features/quickbrick/shared/components/stage/RobotPicker";
import { ColorField, NumField, Section, TextField } from "@/features/quickbrick/shared/components/stage/fields";
import { trackCenterlines } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { cloneKeyframes, circleKeyframes, convertSegment, snapSegmentToTrack, syncTimes } from "@/features/quickbrick/stage-map/lib/choreo";
import { fitToSpeed, mirrorKeyframes, reverseKeyframes, segmentLength, trackStats } from "@/features/quickbrick/stage-map/lib/interp";
import {
  ACTION_LABEL,
  ACTOR_ANIMATIONS,
  AVATAR_LABEL,
  CUE_KIND_LABEL,
  INTERP_LABEL,
  MOTION_MODE_LABEL,
  newCameraCut,
  newLightKey,
  PARTICIPANT_KIND_LABEL,
  ROBOT_MODEL_LABEL,
  robotPatch,
  SCRIPT_KIND_LABEL,
  sceneStart,
  STATUS_LABEL,
  TRANSITION_LABEL,
  uid,
} from "@/features/quickbrick/stage-map/lib/model";
import type { ActionKind, AvatarStyle, Cue, Interp, MotionMode, Participant, ParticipantKind, RobotModel, Scene, SceneStatus, ScriptKind, SegmentCurve, TransitionKind } from "@/features/quickbrick/stage-map/lib/show-types";
import { ScreenInspector } from "@/features/quickbrick/stage-map/components/ScreenPanel";
import { useStore } from "@/features/quickbrick/stage-map/hooks/store";
import { ToolCheckbox, ToolSelectBox } from "@/components/kit";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { textLink } from "@/components/kit/TextLink";

const Sel = ({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) => (
  <label className="flex min-w-0 flex-col gap-0.5">
    <span className="truncate text-[10px] font-medium uppercase tracking-wide opacity-60">{label}</span>
    <ToolSelectBox className="h-7 text-xs w-full" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      {children}
    </ToolSelectBox>
  </label>
);

const Check = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex cursor-pointer items-center gap-2 text-xs">
    <ToolCheckbox size="xs" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

export default function Inspector() {
  const st = useStore();
  const { doc, selection } = st;
  const first = selection[0];
  if (!first || first.kind === "scene") return <SceneInspector />;
  if (first.kind === "show") return <ShowInspector />;
  if (first.kind === "participant") return <ParticipantInspector id={first.id} />;
  if (first.kind === "keyframe") return <KeyframeInspector id={first.id} owner={first.owner!} />;
  if (first.kind === "action") return <ActionInspector id={first.id} />;
  if (first.kind === "script") return <ScriptInspector id={first.id} />;
  if (first.kind === "cue") return <CueInspector id={first.id} />;
  if (first.kind === "screen") return <ScreenInspector id={first.id} />;
  if (first.kind === "audio") return <AudioInspector id={first.id} />;
  if (first.kind === "lightKey") return <LightKeyInspector id={first.id} />;
  if (first.kind === "camera") return <CameraInspector id={first.id} />;
  if (first.kind === "marker") {
    const m = doc.markers.find((x) => x.id === first.id);
    if (!m) return null;
    const patch = (q: Partial<typeof m>) => st.live({ ...doc, markers: doc.markers.map((x) => (x.id === m.id ? { ...x, ...q } : x)) });
    return (
      <Section title="Marcador musical">
        <TextField label="Rótulo" value={m.label} onFocus={st.checkpoint} onChange={(v) => patch({ label: v })} />
        <div className="grid grid-cols-2 gap-1.5">
          <NumField label="Tempo" unit="s" digits={3} step={0.01} value={m.t} onFocus={st.checkpoint} onChange={(v) => patch({ t: Math.max(0, v) })} />
          <Sel label="Tipo" value={m.kind} onChange={(v) => st.commit({ ...doc, markers: doc.markers.map((x) => (x.id === m.id ? { ...x, kind: v as typeof m.kind } : x)) })}>
            <option value="beat">Batida</option>
            <option value="marker">Marcador</option>
            <option value="section">Seção</option>
          </Sel>
        </div>
        <DeleteBtn onClick={() => st.commit({ ...doc, markers: doc.markers.filter((x) => x.id !== m.id) })} />
      </Section>
    );
  }
  return null;
}

function DeleteBtn({ onClick, label = "Excluir" }: { onClick: () => void | boolean | Promise<void | boolean>; label?: string }) {
  const { setSelection } = useStore();
  return (
    <ToolButton
      variant="ghost" size="xs" className="text-error"
      onClick={async () => {
        if ((await onClick()) !== false) setSelection([]);
      }}
    >
      <Trash2 size={12} /> {label}
    </ToolButton>
  );
}

/* ------------------------------------------------------------------ */

function ParticipantInspector({ id }: { id: string }) {
  const st = useStore();
  const { doc, sceneIndex, live, commit, checkpoint } = st;
  const p = doc.participants.find((x) => x.id === id);
  if (!p) return null;
  const scene = doc.scenes[sceneIndex];
  const kfs = scene.tracks[p.id]?.keyframes ?? [];
  const stats = trackStats(kfs);
  const patch = (q: Partial<Participant>, mode: "live" | "commit" = "live") => {
    const next = { ...doc, participants: doc.participants.map((x) => (x.id === p.id ? { ...x, ...q } : x)) };
    if (mode === "live") live(next);
    else commit(next);
  };
  const patchMotion = (q: Partial<Participant["motion"]>, mode: "live" | "commit" = "live") => patch({ motion: { ...p.motion, ...q } }, mode);
  const isRobot = p.kind === "robot-mobile" || p.kind === "robot-static";
  const others = doc.participants.filter((x) => x.id !== p.id);
  const cx = doc.stage.snapshot.stage.width / 2;

  return (
    <div className="flex flex-col">
      <Section title={PARTICIPANT_KIND_LABEL[p.kind]}>
        <div className="grid grid-cols-[1fr_70px] gap-1.5">
          <TextField label="Nome" value={p.name} onFocus={checkpoint} onChange={(v) => patch({ name: v })} />
          <TextField label="ID" value={p.code} onFocus={checkpoint} onChange={(v) => patch({ code: v.slice(0, 12) })} />
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <Sel label="Tipo" value={p.kind} onChange={(v) => patch({ kind: v as ParticipantKind }, "commit")}>
            {(Object.keys(PARTICIPANT_KIND_LABEL) as ParticipantKind[]).map((k) => (
              <option key={k} value={k}>
                {PARTICIPANT_KIND_LABEL[k]}
              </option>
            ))}
          </Sel>
          {isRobot && p.robot ? (
            <span className="self-end pb-1 text-[11px] leading-tight opacity-60">Desenho e medidas do robô escolhido</span>
          ) : isRobot ? (
            <Sel label="Representação" value={p.robotModel} onChange={(v) => patch({ robotModel: v as RobotModel }, "commit")}>
              {(Object.keys(ROBOT_MODEL_LABEL) as RobotModel[]).map((k) => (
                <option key={k} value={k}>
                  {ROBOT_MODEL_LABEL[k]}
                </option>
              ))}
            </Sel>
          ) : p.kind === "actor" ? (
            <Sel label="Avatar" value={p.avatar} onChange={(v) => patch({ avatar: v as AvatarStyle }, "commit")}>
              {(Object.keys(AVATAR_LABEL) as AvatarStyle[]).map((k) => (
                <option key={k} value={k}>
                  {AVATAR_LABEL[k]}
                </option>
              ))}
            </Sel>
          ) : (
            <span />
          )}
        </div>
        {isRobot && <RobotPicker value={p.robot ?? null} onChange={(r) => patch(r ? robotPatch(r) : { robot: null }, "commit")} />}
        <div className="grid grid-cols-3 gap-1.5">
          <ColorField label="Cor" value={p.color} onFocus={checkpoint} onChange={(v) => patch({ color: v })} />
          {/* com um robô do Criador, as medidas vêm dele */}
          {!(isRobot && p.robot) && (
            <>
              <NumField label="Largura" unit="mm" value={p.w} min={1} onFocus={checkpoint} onChange={(v) => patch({ w: v })} />
              <NumField label="Compr." unit="mm" value={p.d} min={1} onFocus={checkpoint} onChange={(v) => patch({ d: v })} />
              <NumField label="Altura" unit="mm" value={p.h} min={0} onFocus={checkpoint} onChange={(v) => patch({ h: v })} />
            </>
          )}
          <NumField label="Raio seg." unit="mm" value={p.safety} min={0} onFocus={checkpoint} onChange={(v) => patch({ safety: v })} />
          <div className="flex items-end pb-1">
            <Check label="Visível" checked={p.visible} onChange={(v) => patch({ visible: v }, "commit")} />
          </div>
        </div>
        {doc.stage.snapshot.assets.length > 0 && !p.robot && (
          <Sel label="Modelo 3D (visual)" value={p.assetId ?? ""} onChange={(v) => patch({ assetId: v || null }, "commit")}>
            <option value="">Procedural</option>
            {doc.stage.snapshot.assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Sel>
        )}
        {doc.groups.length > 0 && (
          <Sel label="Grupo" value={p.groupId ?? ""} onChange={(v) => patch({ groupId: v || null }, "commit")}>
            <option value="">Sem grupo</option>
            {doc.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Sel>
        )}
        <TextField label="Observações" multiline value={p.notes} onFocus={checkpoint} onChange={(v) => patch({ notes: v })} />
      </Section>

      <Section title="Perfil de movimento">
        <Sel label="Modo" value={p.motion.mode} onChange={(v) => patchMotion({ mode: v as MotionMode }, "commit")}>
          {(Object.keys(MOTION_MODE_LABEL) as MotionMode[]).map((k) => (
            <option key={k} value={k}>
              {MOTION_MODE_LABEL[k]}
            </option>
          ))}
        </Sel>
        <div className="grid grid-cols-2 gap-1.5">
          <NumField label="Vel. máx." unit="mm/s" value={p.motion.maxSpeed} min={0} onFocus={checkpoint} onChange={(v) => patchMotion({ maxSpeed: v })} />
          <NumField label="Giro máx." unit="°/s" value={p.motion.maxTurnRate} min={0} onFocus={checkpoint} onChange={(v) => patchMotion({ maxTurnRate: v })} />
          {(p.motion.mode === "differential" || p.motion.mode === "custom" || p.motion.mode === "line") && (
            <NumField label="Raio mín. curva" unit="mm" value={p.motion.minTurnRadius} min={0} onFocus={checkpoint} onChange={(v) => patchMotion({ minTurnRadius: v })} />
          )}
          <NumField label="Aceleração" unit="mm/s²" value={p.motion.maxAccel} min={0} onFocus={checkpoint} onChange={(v) => patchMotion({ maxAccel: v })} />
          {p.motion.mode === "line" && <NumField label="Tolerância linha" unit="mm" value={p.motion.lineTolerance} min={1} onFocus={checkpoint} onChange={(v) => patchMotion({ lineTolerance: v })} />}
        </div>
        {(p.motion.mode === "differential" || p.motion.mode === "line" || p.motion.mode === "custom") && <Check label="Gira no próprio eixo" checked={p.motion.spinInPlace} onChange={(v) => patchMotion({ spinInPlace: v }, "commit")} />}
        <p className="text-[11px] leading-snug opacity-60">Estimativas cinemáticas para conferir o planejamento. Não simulam motores, atrito, sensores nem o controle do robô. 0 = sem limite.</p>
      </Section>

      <Section title={`Trajetória em “${scene.title}”`}>
        <div className="grid grid-cols-2 gap-x-3 text-xs">
          <span className="opacity-60">Comprimento</span>
          <span className="text-right font-mono">{(stats.length / 1000).toFixed(2)} m</span>
          <span className="opacity-60">Duração</span>
          <span className="text-right font-mono">{stats.duration.toFixed(1)} s</span>
          <span className="opacity-60">Vel. média</span>
          <span className="text-right font-mono">{Math.round(stats.avgSpeed)} mm/s</span>
          <span className="opacity-60">Vel. máxima</span>
          <span className={`text-right font-mono ${p.motion.maxSpeed && stats.maxSpeed > p.motion.maxSpeed ? "text-error" : ""}`}>{Math.round(stats.maxSpeed)} mm/s</span>
          <span className="opacity-60">Keyframes</span>
          <span className="text-right font-mono">{kfs.length}</span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <ToolButton size="xs" disabled={kfs.length < 2} onClick={() => st.patchKeyframes(sceneIndex, p.id, (k) => reverseKeyframes(k))}>
            <Undo size={12} /> Inverter
          </ToolButton>
          <ToolButton size="xs" disabled={!kfs.length} onClick={() => st.patchKeyframes(sceneIndex, p.id, (k) => mirrorKeyframes(k, cx))}>
            <FlipHorizontal2 size={12} /> Espelhar
          </ToolButton>
          <ToolButton size="xs" disabled={kfs.length < 2 || !p.motion.maxSpeed} onClick={() => st.patchKeyframes(sceneIndex, p.id, (k) => fitToSpeed(k, p.motion.maxSpeed))} title="Estica os tempos para não passar da velocidade máxima">
            <Gauge size={12} /> Ajustar à vel.
          </ToolButton>
          <ToolButton
            size="xs"
            onClick={() => {
              const t0 = Math.max(0, st.clock.time - sceneStart(doc, sceneIndex));
              const last = kfs[kfs.length - 1];
              const c = last ? { x: last.x, y: last.y - 400 } : { x: cx, y: doc.stage.snapshot.stage.depth / 2 };
              const circle = circleKeyframes(c, 400, t0, Math.min(8, Math.max(2, scene.duration - t0)), 1, 90, p.motion.mode !== "omni");
              st.patchKeyframes(sceneIndex, p.id, (k) => [...k.filter((x) => x.t < t0 - 0.05 || x.t > circle[circle.length - 1].t + 0.05), ...circle]);
            }}
            title="Movimento circular (raio 400 mm) a partir do cursor"
          >
            ◯ Círculo
          </ToolButton>
        </div>
        {others.length > 0 && (
          <div className="grid grid-cols-2 gap-1">
            <Sel label="Duplicar trajetória para" value="" onChange={(v) => v && st.patchKeyframes(sceneIndex, v, () => cloneKeyframes(kfs, 0, 300, 0))}>
              <option value="">Escolher…</option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Sel>
            <Sel label="Sincronizar tempos com" value="" onChange={(v) => v && st.patchKeyframes(sceneIndex, p.id, (k) => syncTimes(k, scene.tracks[v]?.keyframes ?? []))}>
              <option value="">Escolher…</option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Sel>
          </div>
        )}
        {kfs.length > 0 && <DeleteBtn label="Limpar trajetória desta cena" onClick={() => st.patchKeyframes(sceneIndex, p.id, () => [])} />}
      </Section>
      <div className="flex gap-1 p-3">
        <ToolButton
          size="xs" className="flex-1"
          onClick={() => {
            const c = { ...p, id: uid("p-"), name: `${p.name} (cópia)`, code: `${p.code}′` };
            commit({ ...doc, participants: [...doc.participants, c], scenes: doc.scenes.map((s) => (s.tracks[p.id] ? { ...s, tracks: { ...s.tracks, [c.id]: { keyframes: cloneKeyframes(s.tracks[p.id].keyframes, 0, 300, 0) } } } : s)) });
            st.select({ kind: "participant", id: c.id });
          }}
        >
          <Copy size={12} /> Duplicar
        </ToolButton>
        <DeleteBtn
          label="Remover"
          onClick={async () => {
            if (!(await st.confirm({ title: `Remover ${p.name}?`, message: "Saem também as trajetórias e ações dele em todas as cenas. Dá para desfazer com Ctrl+Z.", confirmLabel: "Remover", intent: "danger" }))) return false;
            commit({
              ...doc,
              participants: doc.participants.filter((x) => x.id !== p.id),
              scenes: doc.scenes.map((s) => {
                const tracks = { ...s.tracks };
                delete tracks[p.id];
                return { ...s, tracks, actions: s.actions.filter((a) => a.participantId !== p.id) };
              }),
              script: doc.script.map((x) => (x.participantId === p.id ? { ...x, participantId: null } : x)),
            });
          }}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function KeyframeInspector({ id, owner }: { id: string; owner: string }) {
  const st = useStore();
  const { doc, checkpoint } = st;
  const si = doc.scenes.findIndex((s) => s.tracks[owner]?.keyframes.some((k) => k.id === id));
  if (si < 0) return null;
  const kfs = doc.scenes[si].tracks[owner].keyframes;
  const i = kfs.findIndex((k) => k.id === id);
  const k = kfs[i];
  const p = doc.participants.find((x) => x.id === owner)!;
  const patch = (q: Partial<typeof k>, mode: "live" | "commit" = "live") => st.patchKeyframes(si, owner, (ks) => ks.map((x) => (x.id === id ? { ...x, ...q } : x)), mode);
  const next = kfs[i + 1];
  const segLen = next ? segmentLength(kfs, i) : 0;
  const span = next ? next.t - k.t : 0;
  const lines = doc.stage.snapshot.trackVisible ? trackCenterlines(doc.stage.snapshot.track) : [];
  return (
    <div className="flex flex-col">
      <Section title={`Keyframe ${i + 1} · ${p.name}`}>
        <div className="grid grid-cols-3 gap-1.5">
          <NumField label="Tempo" unit="s" digits={2} step={0.1} min={0} max={doc.scenes[si].duration} value={k.t} onFocus={checkpoint} onChange={(v) => patch({ t: v })} />
          <NumField label="X" unit="mm" value={k.x} onFocus={checkpoint} onChange={(v) => patch({ x: v })} />
          <NumField label="Y" unit="mm" value={k.y} onFocus={checkpoint} onChange={(v) => patch({ y: v })} />
          <NumField label="Z" unit="mm" value={k.z} onFocus={checkpoint} onChange={(v) => patch({ z: v })} />
          <NumField label="Orientação" unit="°" value={k.angle} onFocus={checkpoint} onChange={(v) => patch({ angle: v })} />
          <NumField label="Escala" digits={2} step={0.05} min={0.01} value={k.scale} onFocus={checkpoint} onChange={(v) => patch({ scale: v })} />
        </div>
        <div className="flex flex-wrap gap-3">
          <Check label="Visível (entra/sai de cena)" checked={k.visible} onChange={(v) => patch({ visible: v }, "commit")} />
          <Check label="Ponto de parada" checked={k.stop} onChange={(v) => patch({ stop: v }, "commit")} />
        </div>
        <TextField label="Estado da ação (ex.: garra aberta)" value={k.state} onFocus={checkpoint} onChange={(v) => patch({ state: v })} />
      </Section>
      {next && (
        <Section title={`Trecho até o keyframe ${i + 2}`}>
          <div className="grid grid-cols-2 gap-1.5">
            <Sel label="Interpolação" value={k.interp} onChange={(v) => patch({ interp: v as Interp }, "commit")}>
              {(Object.keys(INTERP_LABEL) as Interp[]).map((x) => (
                <option key={x} value={x}>
                  {INTERP_LABEL[x]}
                </option>
              ))}
            </Sel>
            <Sel label="Forma" value={k.curve.kind} onChange={(v) => st.patchKeyframes(si, owner, (ks) => convertSegment(ks, id, v as SegmentCurve["kind"]))}>
              <option value="line">Reta (ou suave)</option>
              <option value="bezier">Curva Bézier</option>
              <option value="arc">Arco circular</option>
              <option value="free">Livre</option>
            </Sel>
            <Sel label="Orientação no trajeto" value={k.facing} onChange={(v) => patch({ facing: v as "keyframe" | "path" }, "commit")}>
              <option value="keyframe">Interpolar ângulos</option>
              <option value="path">Seguir o caminho</option>
            </Sel>
            {k.curve.kind === "arc" && <NumField label="Curvatura" unit="mm" value={k.curve.bulge} onFocus={checkpoint} onChange={(v) => patch({ curve: { kind: "arc", bulge: v } })} />}
          </div>
          <div className="grid grid-cols-3 gap-x-2 text-xs">
            <span className="opacity-60">Distância</span>
            <span className="opacity-60">Tempo</span>
            <span className="opacity-60">Vel. média</span>
            <span className="font-mono">{Math.round(segLen)} mm</span>
            <span className="font-mono">{span.toFixed(2)} s</span>
            <span className={`font-mono ${p.motion.maxSpeed && span > 0 && segLen / span > p.motion.maxSpeed ? "text-error" : ""}`}>{span > 0 ? Math.round(segLen / span) : 0} mm/s</span>
          </div>
          {lines.length > 0 && (
            <ToolButton
              size="xs"
              onClick={() => {
                const r = snapSegmentToTrack(kfs, id, lines);
                if (r) st.patchKeyframes(si, owner, () => r);
              }}
              title="Refaz o trecho pelo caminho mais curto sobre a pista do palco"
            >
              <Route size={12} /> Seguir a pista entre os keyframes
            </ToolButton>
          )}
        </Section>
      )}
      <div className="flex gap-1 p-3">
        <ToolButton size="xs" onClick={() => st.seekLocal(si, k.t)}>
          Ir para o instante
        </ToolButton>
        <DeleteBtn onClick={() => st.patchKeyframes(si, owner, (ks) => ks.filter((x) => x.id !== id))} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ActionInspector({ id }: { id: string }) {
  const st = useStore();
  const { doc, checkpoint } = st;
  const si = doc.scenes.findIndex((s) => s.actions.some((a) => a.id === id));
  if (si < 0) return null;
  const a = doc.scenes[si].actions.find((x) => x.id === id)!;
  const patch = (q: Partial<typeof a>, mode: "live" | "commit" = "live") => st.patchScene(si, (s) => ({ ...s, actions: s.actions.map((x) => (x.id === id ? { ...x, ...q } : x)) }), mode);
  const setParam = (k: string, v: string | number | boolean) => patch({ params: { ...a.params, [k]: v } });
  return (
    <div className="flex flex-col">
      <Section title="Ação planejada">
        <div className="grid grid-cols-2 gap-1.5">
          <Sel label="Tipo" value={a.kind} onChange={(v) => patch({ kind: v as ActionKind, label: ACTION_LABEL[v as ActionKind] }, "commit")}>
            {(Object.keys(ACTION_LABEL) as ActionKind[]).map((k) => (
              <option key={k} value={k}>
                {ACTION_LABEL[k]}
              </option>
            ))}
          </Sel>
          <Sel label="Responsável" value={a.participantId} onChange={(v) => patch({ participantId: v }, "commit")}>
            {doc.participants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Sel>
        </div>
        <TextField label="Rótulo" value={a.label} onFocus={checkpoint} onChange={(v) => patch({ label: v })} />
        <div className="grid grid-cols-2 gap-1.5">
          <NumField label="Início" unit="s" digits={2} step={0.1} min={0} value={a.t} onFocus={checkpoint} onChange={(v) => patch({ t: v })} />
          <NumField label="Duração" unit="s" digits={2} step={0.1} min={0.05} value={a.duration} onFocus={checkpoint} onChange={(v) => patch({ duration: v })} />
          {a.kind === "arm" && <NumField label="Ângulo do braço" unit="°" min={0} max={180} value={Number(a.params.angle ?? 90)} onFocus={checkpoint} onChange={(v) => setParam("angle", v)} />}
          {a.kind === "rotate" && <NumField label="Giro" unit="°" value={Number(a.params.degrees ?? 90)} onFocus={checkpoint} onChange={(v) => setParam("degrees", v)} />}
          {a.kind === "light" && <ColorField label="Cor do LED" value={String(a.params.color ?? "#22d3ee")} onFocus={checkpoint} onChange={(v) => setParam("color", v)} />}
          {a.kind === "claw" && (
            <Sel label="Garra" value={a.params.open === false ? "close" : "open"} onChange={(v) => patch({ params: { ...a.params, open: v === "open" } }, "commit")}>
              <option value="open">Abrir</option>
              <option value="close">Fechar</option>
            </Sel>
          )}
          {a.kind === "animation" && (
            <Sel label="Animação" value={String(a.params.anim ?? "wave")} onChange={(v) => patch({ params: { ...a.params, anim: v } }, "commit")}>
              {ACTOR_ANIMATIONS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </Sel>
          )}
          {a.kind === "sound" && <TextField label="Som" value={String(a.params.sound ?? "")} onFocus={checkpoint} onChange={(v) => setParam("sound", v)} />}
          {a.kind === "wait-event" && <TextField label="Evento esperado" value={String(a.params.event ?? "")} onFocus={checkpoint} onChange={(v) => setParam("event", v)} />}
          {(a.kind === "interact" || a.kind === "move-set") && (
            <Sel label={a.kind === "interact" ? "Com quem" : "Cenário"} value={a.withId ?? ""} onChange={(v) => patch({ withId: v || null }, "commit")}>
              <option value="">—</option>
              {doc.participants
                .filter((p) => p.id !== a.participantId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </Sel>
          )}
          {doc.cues.length > 0 && (
            <Sel label="Disparada pelo cue" value={a.cueId ?? ""} onChange={(v) => patch({ cueId: v || null }, "commit")}>
              <option value="">—</option>
              {doc.cues.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} {c.description}
                </option>
              ))}
            </Sel>
          )}
        </div>
        {a.kind === "interact" && <p className="text-[11px] opacity-60">Contatos entre os dois participantes durante esta ação aparecem como “interação planejada”, não como colisão.</p>}
        <TextField label="Descrição" multiline value={a.description} onFocus={checkpoint} onChange={(v) => patch({ description: v })} />
      </Section>
      <Section title="Programação (referência)" defaultOpen={false}>
        <TextField label="Observações de programação" multiline value={a.programmingNotes} onFocus={checkpoint} onChange={(v) => patch({ programmingNotes: v })} />
        <TextField label="Sensores utilizados" value={a.sensors} onFocus={checkpoint} onChange={(v) => patch({ sensors: v })} />
        <TextField label="Referência no código" value={a.codeRef} placeholder="ex.: rotina_danca() em main.py" onFocus={checkpoint} onChange={(v) => patch({ codeRef: v })} />
        <p className="text-[11px] opacity-60">Isto é planejamento: o código não é executado nem emulado aqui.</p>
      </Section>
      <div className="flex gap-1 p-3">
        <ToolButton
          size="xs"
          onClick={() => {
            const c = { ...a, id: uid("a-"), t: a.t + a.duration };
            st.patchScene(si, (s) => ({ ...s, actions: [...s.actions, c] }));
            st.select({ kind: "action", id: c.id, owner: a.participantId });
          }}
        >
          <Copy size={12} /> Duplicar
        </ToolButton>
        <DeleteBtn onClick={() => st.patchScene(si, (s) => ({ ...s, actions: s.actions.filter((x) => x.id !== id) }))} />
      </div>
    </div>
  );
}

function ScriptInspector({ id }: { id: string }) {
  const st = useStore();
  const { doc, checkpoint } = st;
  const x = doc.script.find((y) => y.id === id);
  if (!x) return null;
  const patch = (q: Partial<typeof x>, mode: "live" | "commit" = "live") => {
    const next = { ...doc, script: doc.script.map((y) => (y.id === id ? { ...y, ...q } : y)) };
    if (mode === "live") st.live(next);
    else st.commit(next);
  };
  return (
    <Section title="Item do roteiro">
      <div className="grid grid-cols-2 gap-1.5">
        <Sel label="Tipo" value={x.kind} onChange={(v) => patch({ kind: v as ScriptKind }, "commit")}>
          {(Object.keys(SCRIPT_KIND_LABEL) as ScriptKind[]).map((k) => (
            <option key={k} value={k}>
              {SCRIPT_KIND_LABEL[k]}
            </option>
          ))}
        </Sel>
        <Sel label="Personagem" value={x.participantId ?? ""} onChange={(v) => patch({ participantId: v || null }, "commit")}>
          <option value="">—</option>
          {doc.participants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Sel>
        <Sel label="Cena" value={x.sceneId} onChange={(v) => patch({ sceneId: v }, "commit")}>
          {doc.scenes.map((s, i) => (
            <option key={s.id} value={s.id}>
              {i + 1}. {s.title}
            </option>
          ))}
        </Sel>
        <span />
        <NumField label="Início" unit="s" digits={2} step={0.1} min={0} value={x.t} onFocus={checkpoint} onChange={(v) => patch({ t: v })} />
        <NumField label="Duração" unit="s" digits={2} step={0.1} min={0} value={x.duration} onFocus={checkpoint} onChange={(v) => patch({ duration: v })} />
      </div>
      <TextField label="Texto" multiline rows={4} value={x.text} onFocus={checkpoint} onChange={(v) => patch({ text: v })} />
      <DeleteBtn onClick={() => st.commit({ ...doc, script: doc.script.filter((y) => y.id !== id) })} />
    </Section>
  );
}

function CueInspector({ id }: { id: string }) {
  const st = useStore();
  const { doc, checkpoint } = st;
  const c = doc.cues.find((y) => y.id === id);
  if (!c) return null;
  const patch = (q: Partial<Cue>, mode: "live" | "commit" = "live") => {
    const next = { ...doc, cues: doc.cues.map((y) => (y.id === id ? { ...y, ...q } : y)) };
    if (mode === "live") st.live(next);
    else st.commit(next);
  };
  return (
    <Section title={`Cue ${c.code}`}>
      <div className="grid grid-cols-2 gap-1.5">
        <TextField label="Identificador" value={c.code} onFocus={checkpoint} onChange={(v) => patch({ code: v })} />
        <Sel label="Tipo" value={c.kind} onChange={(v) => patch({ kind: v as Cue["kind"] }, "commit")}>
          {(Object.keys(CUE_KIND_LABEL) as Cue["kind"][]).map((k) => (
            <option key={k} value={k}>
              {CUE_KIND_LABEL[k]}
            </option>
          ))}
        </Sel>
        <Sel label="Cena" value={c.sceneId} onChange={(v) => patch({ sceneId: v }, "commit")}>
          {doc.scenes.map((s, i) => (
            <option key={s.id} value={s.id}>
              {i + 1}. {s.title}
            </option>
          ))}
        </Sel>
        <NumField label="Tempo planejado" unit="s" digits={2} step={0.1} min={0} value={c.t} onFocus={checkpoint} onChange={(v) => patch({ t: v })} />
      </div>
      <TextField label="Descrição" value={c.description} onFocus={checkpoint} onChange={(v) => patch({ description: v })} />
      <TextField label="Responsável" value={c.owner} placeholder="quem dispara (ex.: Ana, operador do som)" onFocus={checkpoint} onChange={(v) => patch({ owner: v })} />
      <Check label="Evento condicional (planejamento, não sinal de hardware)" checked={c.conditional} onChange={(v) => patch({ conditional: v }, "commit")} />
      {c.conditional && <TextField label="Condição" value={c.condition} placeholder="ex.: quando o robô chegar à marca X" onFocus={checkpoint} onChange={(v) => patch({ condition: v })} />}
      {doc.cues.length > 1 && (
        <div>
          <div className="text-[10px] font-medium uppercase tracking-wide opacity-60">Depende de</div>
          <div className="flex flex-wrap gap-1">
            {doc.cues
              .filter((y) => y.id !== c.id)
              .map((y) => (
                <label key={y.id} className="flex items-center gap-1 text-xs">
                  <ToolCheckbox size="xs" checked={c.dependsOn.includes(y.id)} onChange={(e) => patch({ dependsOn: e.target.checked ? [...c.dependsOn, y.id] : c.dependsOn.filter((z) => z !== y.id) }, "commit")} />
                  {y.code}
                </label>
              ))}
          </div>
        </div>
      )}
      <DeleteBtn onClick={() => st.commit({ ...doc, cues: doc.cues.filter((y) => y.id !== id).map((y) => ({ ...y, dependsOn: y.dependsOn.filter((z) => z !== id) })) })} />
    </Section>
  );
}

function AudioInspector({ id }: { id: string }) {
  const st = useStore();
  const { doc, checkpoint } = st;
  const a = doc.audio.find((y) => y.id === id);
  if (!a) return null;
  const patch = (q: Partial<typeof a>, mode: "live" | "commit" = "live") => {
    const next = { ...doc, audio: doc.audio.map((y) => (y.id === id ? { ...y, ...q } : y)) };
    if (mode === "live") st.live(next);
    else st.commit(next);
  };
  return (
    <Section title="Clipe de áudio">
      <TextField label="Nome" value={a.name} onFocus={checkpoint} onChange={(v) => patch({ name: v })} />
      <div className="grid grid-cols-2 gap-1.5">
        <Sel label="Faixa" value={a.lane} onChange={(v) => patch({ lane: v as typeof a.lane }, "commit")}>
          <option value="music">Música</option>
          <option value="sfx">Efeitos sonoros</option>
          <option value="narration">Narração</option>
        </Sel>
        <NumField label="Volume" digits={2} step={0.05} min={0} max={2} value={a.volume} onFocus={checkpoint} onChange={(v) => patch({ volume: v })} />
        <NumField label="Início na apresentação" unit="s" digits={2} step={0.1} min={0} value={a.start} onFocus={checkpoint} onChange={(v) => patch({ start: v })} />
        <NumField label="Corte inicial" unit="s" digits={2} step={0.1} min={0} max={a.fileDuration} value={a.offset} onFocus={checkpoint} onChange={(v) => patch({ offset: v, duration: Math.min(a.duration, a.fileDuration - v) })} />
        <NumField label="Duração tocada" unit="s" digits={2} step={0.1} min={0.1} max={a.fileDuration - a.offset} value={a.duration} onFocus={checkpoint} onChange={(v) => patch({ duration: v })} />
        <span className="self-end pb-1 text-[11px] opacity-60">arquivo: {a.fileDuration.toFixed(1)} s</span>
        <NumField label="Fade in" unit="s" digits={1} step={0.1} min={0} value={a.fadeIn} onFocus={checkpoint} onChange={(v) => patch({ fadeIn: v })} />
        <NumField label="Fade out" unit="s" digits={1} step={0.1} min={0} value={a.fadeOut} onFocus={checkpoint} onChange={(v) => patch({ fadeOut: v })} />
      </div>
      <Check label="Silenciado" checked={a.muted} onChange={(v) => patch({ muted: v }, "commit")} />
      <p className="text-[11px] opacity-60">Os cortes não alteram o arquivo original (recorte não destrutivo). Use fade out + fade in sobrepostos para transições entre músicas.</p>
      <DeleteBtn onClick={() => st.commit({ ...doc, audio: doc.audio.filter((y) => y.id !== id) })} />
    </Section>
  );
}

function LightKeyInspector({ id }: { id: string }) {
  const st = useStore();
  const { doc, checkpoint } = st;
  const si = doc.scenes.findIndex((s) => s.lightKeys.some((k) => k.id === id));
  if (si < 0) return null;
  const k = doc.scenes[si].lightKeys.find((x) => x.id === id)!;
  const patch = (q: Partial<typeof k>, mode: "live" | "commit" = "live") => st.patchScene(si, (s) => ({ ...s, lightKeys: s.lightKeys.map((x) => (x.id === id ? { ...x, ...q } : x)) }), mode);
  return (
    <Section title="Keyframe de luz">
      <Sel label="Luz" value={k.lightId} onChange={(v) => patch({ lightId: v }, "commit")}>
        {doc.stage.snapshot.lights.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </Sel>
      <div className="grid grid-cols-2 gap-1.5">
        <NumField label="Tempo" unit="s" digits={2} step={0.1} min={0} value={k.t} onFocus={checkpoint} onChange={(v) => patch({ t: v })} />
        <NumField label="Intensidade" digits={1} step={0.1} min={0} max={10} value={k.intensity} onFocus={checkpoint} onChange={(v) => patch({ intensity: v })} />
        <ColorField label="Cor" value={k.color} onFocus={checkpoint} onChange={(v) => patch({ color: v })} />
        <Sel label="Interpolação" value={k.interp} onChange={(v) => patch({ interp: v as Interp }, "commit")}>
          {(["linear", "smooth", "easeIn", "easeOut", "easeInOut", "constant"] as Interp[]).map((x) => (
            <option key={x} value={x}>
              {INTERP_LABEL[x]}
            </option>
          ))}
        </Sel>
      </div>
      <DeleteBtn onClick={() => st.patchScene(si, (s) => ({ ...s, lightKeys: s.lightKeys.filter((x) => x.id !== id) }))} />
    </Section>
  );
}

function CameraInspector({ id }: { id: string }) {
  const st = useStore();
  const { doc, checkpoint } = st;
  const si = doc.scenes.findIndex((s) => s.cameraCuts.some((k) => k.id === id));
  if (si < 0) return null;
  const c = doc.scenes[si].cameraCuts.find((x) => x.id === id)!;
  const patch = (q: Partial<typeof c>, mode: "live" | "commit" = "live") => st.patchScene(si, (s) => ({ ...s, cameraCuts: s.cameraCuts.map((x) => (x.id === id ? { ...x, ...q } : x)) }), mode);
  return (
    <Section title="Corte de câmera">
      <NumField label="Tempo" unit="s" digits={2} step={0.1} min={0} value={c.t} onFocus={checkpoint} onChange={(v) => patch({ t: v })} />
      <Sel label="Câmera" value={c.camera} onChange={(v) => patch({ camera: v }, "commit")}>
        <optgroup label="Vistas">
          <option value="audience">Plateia</option>
          <option value="top">Superior</option>
          <option value="side">Lateral</option>
          <option value="front">Frontal</option>
          <option value="iso">Isométrica</option>
        </optgroup>
        {doc.stage.snapshot.cameras.length > 0 && (
          <optgroup label="Câmeras do palco">
            {doc.stage.snapshot.cameras.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="Acompanhar">
          {doc.participants.map((p) => (
            <option key={p.id} value={`follow:${p.id}`}>
              {p.name}
            </option>
          ))}
        </optgroup>
      </Sel>
      <DeleteBtn onClick={() => st.patchScene(si, (s) => ({ ...s, cameraCuts: s.cameraCuts.filter((x) => x.id !== id) }))} />
    </Section>
  );
}

/* ------------------------------------------------------------------ */

export function SceneInspector() {
  const st = useStore();
  const { doc, sceneIndex, checkpoint } = st;
  const s = doc.scenes[sceneIndex];
  const patch = (q: Partial<Scene>, mode: "live" | "commit" = "live") => st.patchScene(sceneIndex, (x) => ({ ...x, ...q }), mode);
  const local = Math.max(0, st.clock.time - sceneStart(doc, sceneIndex));
  return (
    <div className="flex flex-col">
      <Section title={`Cena ${sceneIndex + 1}`}>
        <TextField label="Título" value={s.title} onFocus={checkpoint} onChange={(v) => patch({ title: v })} />
        <div className="grid grid-cols-2 gap-1.5">
          <NumField label="Duração" unit="s" digits={1} step={0.5} min={0.1} value={s.duration} onFocus={checkpoint} onChange={(v) => patch({ duration: v })} />
          <Sel label="Status" value={s.status} onChange={(v) => patch({ status: v as SceneStatus }, "commit")}>
            {(Object.keys(STATUS_LABEL) as SceneStatus[]).map((k) => (
              <option key={k} value={k}>
                {STATUS_LABEL[k]}
              </option>
            ))}
          </Sel>
          {doc.acts.length > 0 && (
            <Sel label="Ato" value={s.actId ?? ""} onChange={(v) => patch({ actId: v || null }, "commit")}>
              <option value="">Sem ato</option>
              {doc.acts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </Sel>
          )}
          <Sel label="Transição de entrada" value={s.transition.kind} onChange={(v) => patch({ transition: { ...s.transition, kind: v as TransitionKind } }, "commit")}>
            {(Object.keys(TRANSITION_LABEL) as TransitionKind[]).map((k) => (
              <option key={k} value={k}>
                {TRANSITION_LABEL[k]}
              </option>
            ))}
          </Sel>
          {s.transition.kind !== "cut" && <NumField label="Duração da transição" unit="s" digits={1} step={0.1} min={0} value={s.transition.duration} onFocus={checkpoint} onChange={(v) => patch({ transition: { ...s.transition, duration: v } })} />}
        </div>
        <TextField label="Descrição narrativa" multiline value={s.description} onFocus={checkpoint} onChange={(v) => patch({ description: v })} />
        <TextField label="Objetivo artístico" multiline rows={2} value={s.artisticGoal} onFocus={checkpoint} onChange={(v) => patch({ artisticGoal: v })} />
      </Section>
      <Section title="Notas e referências" defaultOpen={false}>
        <TextField label="Observações técnicas" multiline value={s.technicalNotes} onFocus={checkpoint} onChange={(v) => patch({ technicalNotes: v })} />
        <TextField label="Anotações" multiline value={s.annotations} onFocus={checkpoint} onChange={(v) => patch({ annotations: v })} />
        <TextField label="Referências visuais (uma URL por linha)" multiline value={s.references.join("\n")} onFocus={checkpoint} onChange={(v) => patch({ references: v.split("\n").map((x) => x.trim()).filter(Boolean) })} />
        <div className="flex flex-wrap gap-1">
          {s.references
            .filter((r) => /^https?:\/\//.test(r))
            .map((r) => (
              <a key={r} href={r} target="_blank" rel="noreferrer" className={textLink("inline", "max-w-full truncate text-xs")}>
                {r}
              </a>
            ))}
        </div>
      </Section>
      {doc.resources.some((r) => r.name.trim()) && (
        <Section title="Recursos OBR demonstrados" defaultOpen={false}>
          {doc.resources
            .filter((r) => r.name.trim())
            .map((r) => (
              <Check key={r.id} label={r.name} checked={s.resources.includes(r.id)} onChange={(v) => patch({ resources: v ? [...s.resources, r.id] : s.resources.filter((x) => x !== r.id) }, "commit")} />
            ))}
        </Section>
      )}
      <Section title="Luz e câmera da cena" defaultOpen={false}>
        <p className="text-[11px] opacity-60">Adiciona no instante do cursor ({local.toFixed(1)} s). Edite tempos na timeline.</p>
        {doc.stage.snapshot.lights.map((l) => (
          <ToolButton key={l.id} size="xs" className="justify-start" onClick={() => patch({ lightKeys: [...s.lightKeys, newLightKey(l.id, local, l.intensity, l.color)] }, "commit")}>
            <Plus size={12} /> Keyframe de “{l.name}”
          </ToolButton>
        ))}
        <ToolButton size="xs" className="justify-start" onClick={() => patch({ cameraCuts: [...s.cameraCuts, newCameraCut(local, "audience")] }, "commit")}>
          <Plus size={12} /> Corte de câmera
        </ToolButton>
      </Section>
    </div>
  );
}

function ShowInspector() {
  const st = useStore();
  const { doc, live, commit, checkpoint } = st;
  const tech = (q: Partial<typeof doc.technical>) => live({ ...doc, technical: { ...doc.technical, ...q } });
  return (
    <div className="flex flex-col">
      <Section title="Apresentação">
        <TextField label="Título" value={doc.title} onFocus={checkpoint} onChange={(v) => live({ ...doc, title: v })} />
        <TextField label="Sinopse" multiline rows={4} value={doc.synopsis} onFocus={checkpoint} onChange={(v) => live({ ...doc, synopsis: v })} />
        <TextField label="Observações da equipe" multiline value={doc.teamNotes} onFocus={checkpoint} onChange={(v) => live({ ...doc, teamNotes: v })} />
      </Section>
      <Section title="Informações técnicas">
        <div className="grid grid-cols-2 gap-1.5">
          <NumField label="Folga mínima" unit="mm" min={0} value={doc.technical.safety} onFocus={checkpoint} onChange={(v) => tech({ safety: v })} />
          <NumField label="Quadros/s (passo)" min={1} max={120} value={doc.technical.fps} onFocus={checkpoint} onChange={(v) => tech({ fps: v })} />
          <NumField label="Montagem" unit="s" min={0} value={doc.technical.setupTime} onFocus={checkpoint} onChange={(v) => tech({ setupTime: v })} />
          <NumField label="Desmontagem" unit="s" min={0} value={doc.technical.teardownTime} onFocus={checkpoint} onChange={(v) => tech({ teardownTime: v })} />
          <NumField label="BPM" min={20} max={400} digits={1} value={doc.technical.bpm} onFocus={checkpoint} onChange={(v) => tech({ bpm: v })} />
          <NumField label="1ª batida" unit="s" digits={3} step={0.01} value={doc.technical.beatOffset} onFocus={checkpoint} onChange={(v) => tech({ beatOffset: v })} />
        </div>
        <TextField label="Notas técnicas" multiline value={doc.technical.notes} onFocus={checkpoint} onChange={(v) => tech({ notes: v })} />
      </Section>
      <Section title="Os 4 recursos (OBR)" defaultOpen={false}>
        {doc.resources.map((r, i) => (
          <div key={r.id} className="grid grid-cols-[1fr_110px] gap-1">
            <ToolInput className="h-7 text-xs max-w-xs" placeholder={`Recurso ${i + 1}`} value={r.name} onFocus={checkpoint} onChange={(e) => live({ ...doc, resources: doc.resources.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)) })} aria-label={`Recurso ${i + 1}`} />
            <ToolSelectBox className="h-7 text-xs max-w-xs" value={r.participantId ?? ""} onChange={(e) => commit({ ...doc, resources: doc.resources.map((x) => (x.id === r.id ? { ...x, participantId: e.target.value || null } : x)) })} aria-label="Robô do recurso">
              <option value="">Robô…</option>
              {doc.participants
                .filter((p) => p.kind.startsWith("robot"))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </ToolSelectBox>
          </div>
        ))}
      </Section>
      <Section title="Grupos de participantes" defaultOpen={false}>
        {doc.groups.map((g) => (
          <div key={g.id} className="flex gap-1">
            <ToolInput className="h-7 text-xs flex-1" value={g.name} onFocus={checkpoint} onChange={(e) => live({ ...doc, groups: doc.groups.map((x) => (x.id === g.id ? { ...x, name: e.target.value } : x)) })} aria-label="Nome do grupo" />
            <ToolButton variant="ghost" size="xs" className="text-error" onClick={() => commit({ ...doc, groups: doc.groups.filter((x) => x.id !== g.id), participants: doc.participants.map((p) => (p.groupId === g.id ? { ...p, groupId: null } : p)) })} aria-label="Remover grupo">
              <Trash2 size={12} />
            </ToolButton>
          </div>
        ))}
        <ToolButton size="xs" onClick={() => commit({ ...doc, groups: [...doc.groups, { id: uid("g-"), name: `Grupo ${doc.groups.length + 1}`, collapsed: false }] })}>
          <Users size={12} /> Novo grupo
        </ToolButton>
      </Section>
    </div>
  );
}
