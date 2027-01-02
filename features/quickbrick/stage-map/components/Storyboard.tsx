"use client";

import { memo, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, GripVertical, Layers, Plus, Trash2 } from "lucide-react";
import { SvgDefs } from "@/features/quickbrick/arena-builder/components/TileSvg";
import { pathD, PlanFloor } from "@/features/quickbrick/shared/components/stage/PlanArt";
import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { sceneProgress } from "@/features/quickbrick/stage-map/lib/analytics";
import { sampleTrack, trackPath } from "@/features/quickbrick/stage-map/lib/interp";
import { cloneKeyframes } from "@/features/quickbrick/stage-map/lib/choreo";
import { fmtClock, isActor, isRobot, newAct, newScene, sceneStart, showDuration, STATUS_TONE, STATUS_LABEL, uid } from "@/features/quickbrick/stage-map/lib/model";
import type { Participant, Scene, ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";
import { ParticipantTop } from "@/features/quickbrick/stage-map/components/Stage2D";
import { useStore } from "@/features/quickbrick/stage-map/hooks/store";
import { ToolBadge, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { ToolProgress, ToolTag } from "@/components/kit";

export const SceneThumb = memo(function SceneThumb({ spec, scene, participants, t = 0, svgRef }: { spec: StageSpec; scene: Scene; participants: Participant[]; t?: number; svgRef?: (el: SVGSVGElement | null) => void }) {
  const W = spec.stage.width;
  const D = spec.stage.depth;
  return (
    <svg ref={svgRef} viewBox={`-60 -60 ${W + 120} ${D + 120}`} className="block h-full w-full" role="img" aria-label={`Miniatura de ${scene.title}`}>
      <SvgDefs />
      <rect x={-60} y={-60} width={W + 120} height={D + 120} fill="#e2e8f0" />
      <PlanFloor spec={spec} />
      {participants.map((p) => {
        const kfs = scene.tracks[p.id]?.keyframes;
        if (!kfs || kfs.length < 2) return null;
        return <path key={`t${p.id}`} d={pathD(trackPath(kfs))} fill="none" stroke={p.color} strokeWidth="18" strokeDasharray="40 25" opacity=".8" />;
      })}
      {participants.map((p) => {
        const s = sampleTrack(scene.tracks[p.id]?.keyframes, t);
        if (!s || s.opacity < 0.1) return null;
        return <ParticipantTop key={p.id} p={p} x={s.x} y={s.y} angle={s.angle} labels={false} />;
      })}
    </svg>
  );
});

export function addSceneAfter(doc: ShowDoc, index: number): { doc: ShowDoc; index: number } {
  const prev = doc.scenes[index];
  const s = newScene(doc.scenes.length + 1, { actId: prev?.actId ?? null });
  // continua da pose final da cena anterior
  if (prev)
    for (const [pid, tr] of Object.entries(prev.tracks)) {
      const last = sampleTrack(tr.keyframes, prev.duration);
      if (last) s.tracks[pid] = { keyframes: [{ ...tr.keyframes[tr.keyframes.length - 1], id: uid("k-"), t: 0, x: last.x, y: last.y, angle: last.angle, visible: last.visible, curve: { kind: "line" } }] };
    }
  const scenes = [...doc.scenes];
  scenes.splice(index + 1, 0, s);
  return { doc: { ...doc, scenes }, index: index + 1 };
}

export function duplicateScene(doc: ShowDoc, index: number): ShowDoc {
  const s = doc.scenes[index];
  const tracks: Scene["tracks"] = {};
  for (const [pid, tr] of Object.entries(s.tracks)) tracks[pid] = { keyframes: cloneKeyframes(tr.keyframes) };
  const copy: Scene = {
    ...s,
    id: uid("s-"),
    title: `${s.title} (cópia)`,
    tracks,
    actions: s.actions.map((a) => ({ ...a, id: uid("a-") })),
    lightKeys: s.lightKeys.map((k) => ({ ...k, id: uid("lk-") })),
    cameraCuts: s.cameraCuts.map((k) => ({ ...k, id: uid("cc-") })),
  };
  const scenes = [...doc.scenes];
  scenes.splice(index + 1, 0, copy);
  return {
    ...doc,
    scenes,
    script: [...doc.script, ...doc.script.filter((x) => x.sceneId === s.id).map((x) => ({ ...x, id: uid("sc-"), sceneId: copy.id }))],
    screen: [...doc.screen, ...doc.screen.filter((x) => x.sceneId === s.id).map((x) => ({ ...x, id: uid("tl-"), sceneId: copy.id }))],
    cues: [...doc.cues, ...doc.cues.filter((x) => x.sceneId === s.id).map((x, i) => ({ ...x, id: uid("q-"), sceneId: copy.id, code: `${x.code}.${i + 1}` }))],
  };
}

export function deleteScene(doc: ShowDoc, index: number): ShowDoc {
  const s = doc.scenes[index];
  return { ...doc, scenes: doc.scenes.filter((_, i) => i !== index), script: doc.script.filter((x) => x.sceneId !== s.id), cues: doc.cues.filter((x) => x.sceneId !== s.id), screen: doc.screen.filter((x) => x.sceneId !== s.id) };
}

/** storyboard em grade (modo Direção) ou lista compacta (painel lateral) */
export default function Storyboard({ compact = false }: { compact?: boolean }) {
  const st = useStore();
  const { doc, sceneIndex, setSceneIndex, commit } = st;
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const total = showDuration(doc);

  function move(from: number, to: number) {
    if (from === to) return;
    const scenes = [...doc.scenes];
    const [x] = scenes.splice(from, 1);
    scenes.splice(to, 0, x);
    commit({ ...doc, scenes });
    setSceneIndex(to);
  }

  const card = (s: Scene, i: number) => {
    const ps = doc.participants.filter((p) => (s.tracks[p.id]?.keyframes.length ?? 0) > 0);
    const actors = ps.filter(isActor);
    const robots = ps.filter(isRobot);
    const act = doc.acts.find((a) => a.id === s.actId);
    const prog = sceneProgress(doc, s.id);
    return (
      <div
        key={s.id}
        draggable
        onDragStart={(e) => {
          setDragFrom(i);
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(i);
        }}
        onDragLeave={() => setOver(null)}
        onDrop={() => {
          if (dragFrom !== null) move(dragFrom, i);
          setDragFrom(null);
          setOver(null);
        }}
        onClick={() => {
          setSceneIndex(i);
          st.setSelection([{ kind: "scene", id: s.id }]);
        }}
        className={`group cursor-pointer rounded-box border bg-base-100 transition ${i === sceneIndex ? "border-primary ring-2 ring-primary/30" : "border-base-300 hover:border-primary/50"} ${over === i && dragFrom !== i ? "outline-dashed outline-2 outline-primary" : ""} ${compact ? "flex gap-2 p-1.5" : "flex flex-col"}`}
      >
        <div className={`${compact ? "h-14 w-14 shrink-0" : "aspect-square w-full"} overflow-hidden rounded-t-box bg-slate-200`}>
          <SceneThumb spec={doc.stage.snapshot} scene={s} participants={doc.participants} />
        </div>
        <div className={`flex min-w-0 flex-1 flex-col gap-1 ${compact ? "" : "p-2.5"}`}>
          <div className="flex items-center gap-1">
            <GripVertical size={12} className="shrink-0 cursor-grab opacity-40" />
            <span className="text-xs font-bold opacity-60">{i + 1}</span>
            <button type="button" aria-current={i === sceneIndex ? "true" : undefined} className="min-w-0 flex-1 truncate text-left text-sm font-semibold">
              {s.title}
            </button>
            <span className="font-mono text-xs opacity-70">{fmtClock(s.duration)}</span>
          </div>
          {act && !compact && <span className="text-[10px] uppercase tracking-wide opacity-50">{act.title}</span>}
          <ToolTag tone={STATUS_TONE[s.status]} className="h-4 px-1 text-[10px]">{STATUS_LABEL[s.status]}</ToolTag>
          {!compact && (
            <>
              <p className="line-clamp-2 min-h-8 text-xs opacity-70">{s.description || "Sem descrição."}</p>
              <div className="flex flex-wrap gap-1">
                {actors.map((p) => (
                  <ToolTag key={p.id} className="h-4 px-1 text-[10px]" style={{ background: `${p.color}22`, borderColor: p.color }} title={p.name}>
                    🎭 {p.code}
                  </ToolTag>
                ))}
                {robots.map((p) => (
                  <ToolTag key={p.id} className="h-4 px-1 text-[10px]" style={{ background: `${p.color}22`, borderColor: p.color }} title={p.name}>
                    🤖 {p.code}
                  </ToolTag>
                ))}
              </div>
              <ToolProgress className="h-1" value={prog * 100} max={100} title={`Progresso estimado ${Math.round(prog * 100)}%`} />
              <div className="flex gap-1 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100">
                <ToolButton
                  type="button"
                  variant="ghost" size="xs"
                  disabled={i === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    move(i, i - 1);
                  }}
                  aria-label={`Mover ${s.title} para antes`}
                >
                  <ChevronLeft size={12} />
                </ToolButton>
                <ToolButton
                  type="button"
                  variant="ghost" size="xs"
                  disabled={i === doc.scenes.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    move(i, i + 1);
                  }}
                  aria-label={`Mover ${s.title} para depois`}
                >
                  <ChevronRight size={12} />
                </ToolButton>
                <ToolButton
                  variant="ghost" size="xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    commit(duplicateScene(doc, i));
                  }}
                  title="Duplicar cena"
                >
                  <Copy size={12} />
                </ToolButton>
                <ToolButton
                  variant="ghost" size="xs" className="text-error"
                  disabled={doc.scenes.length <= 1}
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (!(await st.confirm({ title: `Excluir “${s.title}”?`, message: "Saem também as falas e cues da cena. Dá para desfazer com Ctrl+Z.", confirmLabel: "Excluir", intent: "danger" }))) return;
                    commit(deleteScene(doc, i));
                    setSceneIndex(Math.max(0, i - 1));
                  }}
                  title="Excluir cena"
                >
                  <Trash2 size={12} />
                </ToolButton>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  const addBtn = (
    <button
      className={`flex items-center justify-center gap-1 rounded-box border-2 border-dashed border-base-300 text-sm opacity-70 hover:border-primary hover:opacity-100 ${compact ? "p-2" : "min-h-40"}`}
      onClick={() => {
        const r = addSceneAfter(doc, doc.scenes.length - 1);
        commit(r.doc);
        setSceneIndex(r.index);
      }}
    >
      <Plus size={14} /> Nova cena
    </button>
  );

  if (compact)
    return (
      <div className="flex flex-col gap-1.5 p-2">
        <div className="flex items-center justify-between px-1 text-[11px] opacity-70">
          <span>
            {doc.scenes.length} cenas · {fmtClock(total)}
          </span>
        </div>
        {doc.scenes.map(card)}
        {addBtn}
      </div>
    );

  // agrupado por atos (opcional)
  const groups: { actId: string | null; title: string; scenes: { s: Scene; i: number }[] }[] = [];
  doc.scenes.forEach((s, i) => {
    const last = groups[groups.length - 1];
    if (last && last.actId === s.actId) last.scenes.push({ s, i });
    else groups.push({ actId: s.actId, title: doc.acts.find((a) => a.id === s.actId)?.title ?? "", scenes: [{ s, i }] });
  });

  return (
    <div className="flex h-full flex-col gap-3 overflow-auto p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold">{doc.title}</h2>
        <ToolBadge tone="paper">
          {doc.scenes.length} cenas · {fmtClock(total)}
        </ToolBadge>
        <div className="flex-1" />
        <ToolButton
          onClick={() => {
            const a = newAct(doc.acts.length + 1);
            commit({ ...doc, acts: [...doc.acts, a], scenes: doc.scenes.map((s, i) => (i === sceneIndex ? { ...s, actId: a.id } : s)) });
          }}
          title="Cria um ato e coloca a cena selecionada nele (atos são opcionais)"
        >
          <Layers size={14} /> Novo ato
        </ToolButton>
      </div>
      {doc.synopsis && <p className="max-w-3xl text-sm opacity-70">{doc.synopsis}</p>}
      {groups.map((g, gi) => (
        <section key={gi} className="flex flex-col gap-2">
          {g.actId && (
            <div className="flex items-center gap-2">
              <ToolInput
                className="max-w-xs border-transparent bg-transparent font-bold"
                value={g.title}
                onFocus={st.checkpoint}
                onChange={(e) => st.live({ ...doc, acts: doc.acts.map((a) => (a.id === g.actId ? { ...a, title: e.target.value } : a)) })}
                aria-label="Nome do ato"
              />
              <span className="text-xs opacity-60">{fmtClock(g.scenes.reduce((a, x) => a + x.s.duration, 0))}</span>
              <ToolButton variant="ghost" size="xs" onClick={() => commit({ ...doc, acts: doc.acts.filter((a) => a.id !== g.actId), scenes: doc.scenes.map((s) => (s.actId === g.actId ? { ...s, actId: null } : s)) })}>
                desfazer ato
              </ToolButton>
            </div>
          )}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3">
            {g.scenes.map(({ s, i }) => card(s, i))}
            {gi === groups.length - 1 && addBtn}
          </div>
        </section>
      ))}
      <p className="text-xs opacity-60">Arraste os cartões para reordenar. A duração total é a soma das cenas (início da cena {sceneIndex + 1}: {fmtClock(sceneStart(doc, sceneIndex))}).</p>
    </div>
  );
}
