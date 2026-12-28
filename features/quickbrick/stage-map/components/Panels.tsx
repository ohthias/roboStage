"use client";

import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Music, Plus, Sparkles, Timer, Trash2, Upload, XCircle } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useToast } from "@/components/providers/ToastContext";
import { putBlob } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { computeMetrics, sceneProgress } from "@/features/quickbrick/stage-map/lib/analytics";
import { ALERT_LABEL, SAFETY_DISCLAIMER, type AlertClass, type SpatialAlert } from "@/features/quickbrick/stage-map/lib/collision";
import { evaluateGlobal } from "@/features/quickbrick/stage-map/lib/evaluate";
import {
  CUE_KIND_LABEL,
  fmtClock,
  fmtTime,
  isRobot,
  newCue,
  newKeyframe,
  newMarker,
  newRehearsal,
  newScriptItem,
  PARTICIPANT_KIND_LABEL,
  PARTICIPANT_LIBRARY,
  participantFromRobot,
  addToCast,
  participantFromTemplate,
  placeInCast,
  REHEARSAL_STATUS_LABEL,
  SCRIPT_KIND_LABEL,
  sceneStart,
  showDuration,
  STATUS_LABEL,
  uid,
} from "@/features/quickbrick/stage-map/lib/model";
import { useRobotLibrary } from "@/features/quickbrick/shared/components/stage/RobotPicker";
import { robotBuilderUrl } from "@/features/quickbrick/shared/lib/robot-core/library";
import type { Participant, Rehearsal, RehearsalStatus, ScriptKind } from "@/features/quickbrick/stage-map/lib/show-types";
import { ParticipantTop } from "@/features/quickbrick/stage-map/components/Stage2D";
import { DRAG_TYPE, Thumb } from "@/features/quickbrick/shared/components/stage/EditorShell";
import { TextLink } from "@/components/kit/TextLink";
import { FEATURES } from "@/features/rubric/lib/obr-artistica";
import { useArtistica } from "@/features/leagues/obr/artistica/hooks/useArtistica";
import { OBR_DOCS } from "@/features/quickbrick/stage-map/lib/stage";
import { obrRules } from "@/features/quickbrick/stage-map/lib/rules";
import { computePeaks, decodeFile, detectBeats } from "@/features/quickbrick/stage-map/lib/audio";
import { useClock, useStore } from "@/features/quickbrick/stage-map/hooks/store";
import { ToolBadge, ToolButton, ToolInput, Segmented, InfoTile } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolProgress, ToolSelectBox, ToolSpinner, ToolTable, ToolTag, ToolTextarea, toolMenuPanel } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";
import { textLink } from "@/components/kit/TextLink";

/* ------------------------------------------------------------------ */
/*                           participantes                            */
/* ------------------------------------------------------------------ */

/** cores de tinta de cenário: a biblioteca lê como um conjunto */
const CAST_COLOR: Partial<Record<Participant["kind"], string>> = { actor: "#48697a", object: "#2d3b45", "robot-static": "#c08a3a" };
const flat = (look: Participant) => (
  <svg viewBox={`${-look.w * 0.75} ${-look.d * 0.75} ${look.w * 1.5} ${look.d * 1.5}`} className="h-14 w-full" aria-hidden>
    <ParticipantTop p={look} x={0} y={0} angle={0} labels={false} />
  </svg>
);

export function ParticipantsPanel() {
  const st = useStore();
  const { doc, commit, select, selection, sceneIndex } = st;
  const [cat, setCat] = useState<"robotica" | "participantes" | "cenario">("robotica");
  const selId = selection.find((s) => s.kind === "participant")?.id;
  const robots = useRobotLibrary();
  const show = (next: { doc: typeof doc; id: string } | null) => {
    if (!next) return;
    commit(next.doc);
    select({ kind: "participant", id: next.id });
  };
  const add = (key: string) => show(addToCast(doc, sceneIndex, key));
  const put = (p: Participant) => show(placeInCast(doc, sceneIndex, p));
  return (
    <div className="flex flex-col gap-2 p-2">
      <div className="flex gap-1">
        {(
          [
            ["robotica", "Robótica"],
            ["participantes", "Pessoas"],
            ["cenario", "Cenário"],
          ] as const
        ).map(([k, l]) => (
          <ToolButton key={k} variant="ghost" size="xs" active={cat === k} className="flex-1" onClick={() => setCat(k)}>
            {l}
          </ToolButton>
        ))}
      </div>
      <p className="text-xs text-base-content/60">Arraste para o palco ou toque para colocar.</p>
      <div className="grid grid-cols-2 gap-1.5">
        {PARTICIPANT_LIBRARY.filter((t) => t.category === cat).map((t) => {
          const look = participantFromTemplate(doc, t);
          return (
            <button
              key={t.key}
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(DRAG_TYPE, t.key);
                e.dataTransfer.effectAllowed = "copy";
              }}
              onClick={() => add(t.key)}
              className="cursor-grab rounded-lg border border-transparent bg-base-200/70 p-1.5 text-center text-xs font-semibold hover:border-base-content/25 focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing"
            >
              {look.kind === "zone" || look.assetId ? flat(look) : (
                <Thumb id={`cast:${t.key}`} make={() => import("@/features/quickbrick/shared/lib/stage3d/procedural").then((m) => () => m.buildParticipant({ ...look, color: CAST_COLOR[look.kind] ?? "#a8432f", robot: null }).root)}>
                  {flat(look)}
                </Thumb>
              )}
              <span className="mt-1 block leading-tight">{t.label}</span>
            </button>
          );
        })}
      </div>
      {cat === "robotica" && (
        <div className="flex flex-col gap-1">
          <p className="px-1 pt-1 text-[11px] font-semibold text-base-content/60">Meus robôs</p>
          {robots.map((r) => (
            <ToolButton key={r.id} size="xs" className="justify-start text-left font-normal" onClick={() => put(participantFromRobot(doc, r))}>
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.appearance.body }} /> <span className="truncate">{r.name}</span>
            </ToolButton>
          ))}
          <a className={textLink("inline", "px-1 text-[11px]")} href={robotBuilderUrl()} target="_blank" rel="noreferrer">
            {robots.length ? "Abrir o Criador de Robôs" : "Monte o seu no Criador de Robôs"}
          </a>
        </div>
      )}
      <p className="border-b border-base-300 px-1 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Elenco ({doc.participants.length})</p>
      <ul className="flex flex-col">
        {doc.participants.map((p) => {
          const present = (doc.scenes[sceneIndex].tracks[p.id]?.keyframes.length ?? 0) > 0;
          return (
            <li key={p.id}>
              <div className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-base-200 ${selId === p.id ? "bg-primary/10 font-semibold" : ""}`}>
                <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => select({ kind: "participant", id: p.id })}>
                <span className="h-3 w-3 shrink-0 rounded-full border border-black/20" style={{ background: p.color }} />
                <span className="w-7 shrink-0 font-mono opacity-60">{p.code}</span>
                <span className="flex-1 truncate">{p.name}</span>
                <span className="text-[10px] opacity-50">{PARTICIPANT_KIND_LABEL[p.kind]}</span>
                </button>
                {!present && (
                  <ToolButton
                    type="button"
                    size="xs" className="h-5 px-1.5 text-[11px]"
                    title="Não está nesta cena: clique para colocar no centro"
                    onClick={(e) => {
                      e.stopPropagation();
                      const spec = doc.stage.snapshot;
                      st.patchKeyframes(sceneIndex, p.id, () => [newKeyframe(0, spec.stage.width / 2, spec.stage.depth / 2, 0)]);
                    }}
                  >
                    + cena
                  </ToolButton>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {doc.participants.length === 0 && <p className="px-2 text-xs opacity-60">Comece adicionando os robôs e os atores da equipe.</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                               roteiro                              */
/* ------------------------------------------------------------------ */

type ScriptView = "full" | "scene" | "character" | "technical" | "robots";

export function ScriptEditor() {
  const st = useStore();
  const { doc, sceneIndex, commit, live, checkpoint, select, selection } = st;
  const [mode, setMode] = useState<ScriptView>("full");
  const [who, setWho] = useState<string>(doc.participants[0]?.id ?? "");
  const technicalKinds: ScriptKind[] = ["stage-direction", "technical", "sfx", "movement", "entrance", "exit"];
  const items = doc.script
    .map((x) => ({ x, si: doc.scenes.findIndex((s) => s.id === x.sceneId) }))
    .filter(({ x, si }) => {
      if (si < 0) return false;
      if (mode === "scene") return si === sceneIndex;
      if (mode === "character") return x.participantId === who;
      if (mode === "technical") return technicalKinds.includes(x.kind);
      if (mode === "robots") return !!x.participantId && isRobot(doc.participants.find((p) => p.id === x.participantId)!);
      return true;
    })
    .sort((a, b) => a.si - b.si || a.x.t - b.x.t);
  const selId = selection.find((s) => s.kind === "script")?.id;

  function add(kind: ScriptKind) {
    const local = Math.max(0, Math.min(doc.scenes[sceneIndex].duration, st.clock.time - sceneStart(doc, sceneIndex)));
    const it = newScriptItem(doc.scenes[sceneIndex].id, kind, Math.round(local * 10) / 10, mode === "character" ? who || null : null);
    commit({ ...doc, script: [...doc.script, it] });
    select({ kind: "script", id: it.id });
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-base-300 p-2">
        <Segmented<ScriptView>
          size="xs"
          label="Filtro do roteiro"
          value={mode}
          onChange={setMode}
          options={[
            { value: "full", label: "Completo" },
            { value: "scene", label: "Por cena" },
            { value: "character", label: "Por personagem" },
            { value: "technical", label: "Técnico" },
            { value: "robots", label: "Robôs" },
          ]}
        />
        {mode === "character" && (
          <ToolSelectBox className="h-7 text-xs w-40" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Personagem">
            {doc.participants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </ToolSelectBox>
        )}
        <div className="flex-1" />
        <div className="dropdown dropdown-end">
          <ToolButton tabIndex={0} variant="primary" size="xs">
            <Plus size={12} /> Adicionar no cursor
          </ToolButton>
          <ul tabIndex={0} className={cn(toolMenuPanel, "dropdown-content z-40 w-48")}>
            {(Object.keys(SCRIPT_KIND_LABEL) as ScriptKind[]).map((k) => (
              <li key={k}>
                <button onClick={() => add(k)}>{SCRIPT_KIND_LABEL[k]}</button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {items.length === 0 && <p className="text-sm opacity-60">Nenhum item neste filtro. Use “Adicionar no cursor” para cadastrar falas, rubricas, entradas, saídas e orientações técnicas.</p>}
        <ol className="flex flex-col gap-1">
          {items.map(({ x, si }, idx) => {
            const p = doc.participants.find((q) => q.id === x.participantId);
            const header = idx === 0 || items[idx - 1].si !== si;
            const isLine = x.kind === "line" || x.kind === "narration";
            return (
              <li key={x.id}>
                {header && <div className="mb-1 mt-3 border-b border-base-300 pb-1 text-xs font-bold uppercase tracking-wide opacity-70">Cena {si + 1} · {doc.scenes[si].title}</div>}
                <div
                  className={`flex cursor-pointer gap-3 rounded-lg px-2 py-1.5 hover:bg-base-200 ${selId === x.id ? "bg-primary/10 ring-1 ring-primary/40" : ""}`}
                  onClick={() => {
                    select({ kind: "script", id: x.id });
                    st.seekLocal(si, x.t);
                  }}
                >
                  <button type="button" className="h-6 w-12 shrink-0 text-left font-mono text-[11px] opacity-70" aria-label={`Ir para ${fmtTime(x.t, 1)}`}>
                    {fmtTime(x.t, 1)}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: p?.color }}>
                      {p ? p.name : ""} {p ? "· " : ""}
                      <span className="opacity-60">{SCRIPT_KIND_LABEL[x.kind]}</span>
                    </div>
                    <ToolTextarea
                      className={cn("h-7 text-xs border-transparent bg-transparent w-full resize-none p-0 leading-snug", isLine ? "text-sm" : "text-xs italic opacity-80")}
                      rows={Math.max(1, Math.ceil(x.text.length / 70))}
                      value={x.text}
                      placeholder={isLine ? "Fala…" : "Instrução…"}
                      onFocus={checkpoint}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => live({ ...doc, script: doc.script.map((y) => (y.id === x.id ? { ...y, text: e.target.value } : y)) })}
                      aria-label="Texto do roteiro"
                    />
                  </div>
                  <ToolButton
                    variant="ghost" size="xs" className="self-start opacity-40 hover:text-error hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      commit({ ...doc, script: doc.script.filter((y) => y.id !== x.id) });
                    }}
                    aria-label="Excluir item"
                  >
                    <Trash2 size={12} />
                  </ToolButton>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                                 cues                               */
/* ------------------------------------------------------------------ */

export function CuesPanel() {
  const st = useStore();
  const { doc, sceneIndex, commit, select, selection } = st;
  const list = doc.cues.map((c) => ({ c, si: doc.scenes.findIndex((s) => s.id === c.sceneId) })).sort((a, b) => a.si - b.si || a.c.t - b.c.t);
  const missingDeps = (id: string) => {
    const c = doc.cues.find((x) => x.id === id)!;
    const g = (x: typeof c) => sceneStart(doc, doc.scenes.findIndex((s) => s.id === x.sceneId)) + x.t;
    return c.dependsOn.map((d) => doc.cues.find((x) => x.id === d)).filter((d) => d && g(d) > g(c));
  };
  return (
    <div className="flex flex-col gap-1 p-2">
      <ToolButton
        variant="primary" size="xs"
        onClick={() => {
          const local = Math.max(0, st.clock.time - sceneStart(doc, sceneIndex));
          const c = newCue(doc, doc.scenes[sceneIndex].id, Math.round(local * 10) / 10);
          commit({ ...doc, cues: [...doc.cues, c] });
          select({ kind: "cue", id: c.id });
        }}
      >
        <Plus size={12} /> Cue no cursor
      </ToolButton>
      {list.length === 0 && <p className="p-2 text-xs opacity-60">Cues marcam momentos-chave: início da música, entradas, rotinas, encontros, transições e o encerramento.</p>}
      {list.map(({ c, si }) => {
        const bad = missingDeps(c.id);
        return (
          <button key={c.id} className={`flex flex-col rounded-lg px-2 py-1 text-left text-xs hover:bg-base-200 ${selection.some((s) => s.id === c.id) ? "bg-primary/10" : ""}`} onClick={() => { select({ kind: "cue", id: c.id }); st.seekLocal(si, c.t); }}>
            <span className="flex items-center gap-2">
              <ToolTag tone={c.conditional ? "secondary" : "error"} className="h-4 px-1 text-[10px]">{c.code}</ToolTag>
              <span className="flex-1 truncate font-semibold">{c.description || CUE_KIND_LABEL[c.kind]}</span>
              <span className="font-mono opacity-60">
                {si + 1}·{fmtTime(c.t, 1)}
              </span>
            </span>
            <span className="opacity-60">
              {c.owner ? `${c.owner} · ` : ""}
              {c.conditional ? `condicional: ${c.condition || "?"}` : CUE_KIND_LABEL[c.kind]}
            </span>
            {bad.length > 0 && <span className="text-warning">Depende de {bad.map((b) => b!.code).join(", ")}, que acontece depois.</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                                 áudio                              */
/* ------------------------------------------------------------------ */

export function AudioPanel() {
  const st = useStore();
  const { doc, commit, select } = st;
  const { addToast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [lane, setLane] = useState<"music" | "sfx" | "narration">("music");
  const [busy, setBusy] = useState(false);
  const taps = useRef<number[]>([]);

  async function importAudio(files: FileList) {
    setBusy(true);
    try {
      let at = lane === "music" ? doc.audio.filter((a) => a.lane === "music").reduce((m, a) => Math.max(m, a.start + a.duration), 0) : Math.max(0, st.clock.time);
      const clips = [...doc.audio];
      for (const f of Array.from(files)) {
        if (f.size > 60 * 1024 * 1024) {
          addToast(`${f.name}: arquivo grande demais (máx. 60 MB).`);
          continue;
        }
        const buf = await decodeFile(f);
        const key = uid("aud-");
        await putBlob(key, f);
        clips.push({ id: uid("au-"), name: f.name.replace(/\.[^.]+$/, ""), lane, blobKey: key, fileDuration: buf.duration, start: at, offset: 0, duration: buf.duration, volume: 1, fadeIn: 0, fadeOut: 0, muted: false, peaks: computePeaks(buf), mime: f.type || "audio/mpeg" });
        if (lane === "music") at += buf.duration;
      }
      commit({ ...st.docRef.current, audio: clips });
      addToast("Áudio importado. Ele fica salvo neste navegador.");
    } catch {
      addToast("Não foi possível ler o áudio. Use MP3, WAV, OGG ou M4A.");
    } finally {
      setBusy(false);
    }
  }

  async function autoBeats() {
    const clip = doc.audio.find((a) => a.lane === "music");
    if (!clip) return addToast("Importe uma música primeiro.");
    setBusy(true);
    try {
      const buf = await st.audio.buffer(clip);
      if (!buf) throw new Error();
      const r = detectBeats(buf, clip.offset, clip.offset + clip.duration);
      const markers = r.beats.map((t) => newMarker(clip.start + (t - clip.offset), "beat"));
      commit({ ...st.docRef.current, markers: [...st.docRef.current.markers.filter((m) => m.kind !== "beat"), ...markers], technical: { ...st.docRef.current.technical, bpm: r.bpm ?? st.docRef.current.technical.bpm, beatOffset: markers[0]?.t ?? st.docRef.current.technical.beatOffset } });
      addToast(`${markers.length} batidas detectadas${r.bpm ? ` (~${r.bpm} BPM)` : ""}. Revise e corrija à mão se precisar.`);
    } catch {
      addToast("Não foi possível analisar a música.");
    } finally {
      setBusy(false);
    }
  }

  function tap() {
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now];
    if (taps.current.length >= 4) {
      const d = (taps.current[taps.current.length - 1] - taps.current[0]) / (taps.current.length - 1);
      commit({ ...doc, technical: { ...doc.technical, bpm: Math.round((60000 / d) * 10) / 10 } });
    }
  }

  return (
    <div className="flex flex-col gap-2 p-2 text-xs">
      <div className="flex gap-1">
        <ToolSelectBox className="h-7 text-xs flex-1" value={lane} onChange={(e) => setLane(e.target.value as typeof lane)} aria-label="Faixa de destino">
          <option value="music">Trilha musical</option>
          <option value="sfx">Efeitos sonoros</option>
          <option value="narration">Narração</option>
        </ToolSelectBox>
        <ToolButton variant="primary" size="xs" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <ToolSpinner size="xs" /> : <Upload size={12} />} Importar
        </ToolButton>
        <input ref={input} type="file" accept="audio/*" multiple className="hidden" onChange={(e) => e.target.files && importAudio(e.target.files).finally(() => (e.target.value = ""))} />
      </div>
      <ul className="flex flex-col">
        {doc.audio.map((a) => (
          <li key={a.id}>
            <button className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-base-200" onClick={() => select({ kind: "audio", id: a.id })}>
              <Music size={12} className="shrink-0 opacity-60" />
              <span className="flex-1 truncate">{a.name}</span>
              <span className="font-mono opacity-60">{fmtTime(a.start, 1)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="border-b border-base-300 px-1 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Ritmo</p>
      <div className="flex items-center gap-1">
        <span className="opacity-70">BPM {doc.technical.bpm}</span>
        <ToolButton size="xs" onClick={tap} title="Toque no ritmo (4+ toques)">
          Marcar no ritmo
        </ToolButton>
        <ToolButton size="xs" disabled={busy || !doc.audio.length} onClick={autoBeats} title="Recurso auxiliar: sempre revise">
          <Sparkles size={12} /> Detectar batidas
        </ToolButton>
      </div>
      <div className="flex gap-1">
        <ToolButton size="xs" className="flex-1" onClick={() => commit({ ...doc, markers: [...doc.markers, newMarker(st.clock.time, "beat")] })} title="Atalho: B">
          + Batida no cursor
        </ToolButton>
        <ToolButton size="xs" className="flex-1" onClick={() => commit({ ...doc, markers: [...doc.markers, newMarker(st.clock.time, "marker", "Marcador")] })} title="Atalho: M">
          + Marcador
        </ToolButton>
      </div>
      {doc.markers.some((m) => m.kind === "beat") && (
        <ToolButton variant="ghost" size="xs" className="text-error" onClick={() => commit({ ...doc, markers: doc.markers.filter((m) => m.kind !== "beat") })}>
          Limpar batidas
        </ToolButton>
      )}
      <p className="opacity-60">Com o ímã ligado, keyframes e ações grudam nas batidas e marcadores. Durante a reprodução, aperte B para marcar batidas à mão.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                                alertas                             */
/* ------------------------------------------------------------------ */

const ALERT_ICON: Record<AlertClass, React.ReactNode> = {
  collision: <XCircle size={14} className="text-error" />,
  motion: <AlertTriangle size={14} className="text-error" />,
  restricted: <AlertTriangle size={14} className="text-warning" />,
  "out-of-bounds": <AlertTriangle size={14} className="text-warning" />,
  attention: <AlertTriangle size={14} className="text-warning" />,
  proximity: <Info size={14} className="text-info" />,
  interaction: <CheckCircle2 size={14} className="text-success" />,
};

/** Ponte com a Central da Artística: recursos da equipe e ensaio com o relógio. */
function TeamLink() {
  const { doc, commit } = useStore();
  const { current: team } = useArtistica();
  if (!team)
    return (
      <p className="px-2 py-1 text-xs">
        <TextLink href="/obr/artistica">Criem a equipe na Central da Artística</TextLink> para usar os mesmos recursos aqui.
      </p>
    );
  const names = team.features.map((id) => FEATURES.find((f) => f.id === id)?.name ?? "");
  const synced = names.length > 0 && names.every((n) => doc.resources.some((r) => r.name === n));
  /** Mantém o recurso que já tem este nome (com robô e cenas) e troca só o que falta. */
  const fill = () => {
    const missing = names.filter((n) => !doc.resources.some((r) => r.name === n));
    const free = doc.resources.filter((r) => !names.includes(r.name));
    const swap = new Map(missing.map((n, i) => [free[i]?.id, n]));
    const extra = missing.slice(free.length).map((name) => ({ id: uid("res-"), name, participantId: null }));
    commit({ ...doc, resources: [...doc.resources.map((r) => (swap.has(r.id) ? { ...r, name: swap.get(r.id)! } : r)), ...extra] });
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-base-300 px-2 py-1.5 text-xs">
      <span className="min-w-0 flex-1 truncate font-semibold">{team.name || "Equipe sem nome"}</span>
      {names.length > 0 && (
        <ToolButton size="xs" disabled={synced} onClick={fill} title="Copia os recursos escolhidos na Central da Artística">
          {synced ? "Recursos em dia" : "Usar os recursos da equipe"}
        </ToolButton>
      )}
      <a href={`/obr/timers/artistica?equipe=${team.id}`} className={textLink()}>Ensaiar no cronômetro</a>
    </div>
  );
}

export function AlertsPanel() {
  const st = useStore();
  const { doc, alerts, alertsBusy, commit } = st;
  const [filter, setFilter] = useState<"all" | "scene" | "serious">("serious");
  const list = alerts.filter((a) => (filter === "scene" ? a.sceneIndex === st.sceneIndex : filter === "serious" ? a.cls !== "proximity" && a.cls !== "interaction" : true));
  const rules = useMemo(() => obrRules(doc), [doc]);
  function markIntentional(a: SpatialAlert) {
    if (a.participants.length < 2) return;
    commit({ ...doc, intentional: [...doc.intentional, { id: uid("ic-"), sceneId: a.sceneId, a: a.participants[0], b: a.participants[1], t0: a.t0, t1: a.t1, note: "" }] });
  }
  return (
    <div className="flex flex-col gap-1 p-2">
      <div className="flex items-center gap-1">
        <ToolSelectBox className="h-7 text-xs flex-1" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filtro de alertas">
          <option value="serious">Importantes</option>
          <option value="scene">Cena atual</option>
          <option value="all">Todos</option>
        </ToolSelectBox>
        {alertsBusy && <ToolSpinner size="xs" />}
      </div>
      <details className="rounded-lg border border-base-300" open={rules.some((r) => r.level !== "info")}>
        <summary className="cursor-pointer px-2 py-1 text-xs font-semibold">
          Regras OBR Artística 2026 · {rules.filter((r) => r.level === "error").length} erro(s), {rules.filter((r) => r.level === "warn").length} aviso(s)
        </summary>
        <div className="flex flex-col gap-0.5 pb-1">
          {rules.length === 0 && <p className="px-2 text-xs text-success">Tudo dentro das regras verificadas.</p>}
          {rules.map((r) => (
            <button
              key={r.id}
              className="flex gap-2 rounded px-2 py-1 text-left text-xs hover:bg-base-200"
              onClick={() => {
                if (r.globalT !== undefined) st.seekGlobal(r.globalT);
                if (r.participants.length) st.setSelection(r.participants.map((id) => ({ kind: "participant" as const, id })));
              }}
            >
              <span className="mt-0.5 shrink-0">{r.level === "error" ? <XCircle size={14} className="text-error" /> : r.level === "warn" ? <AlertTriangle size={14} className="text-warning" /> : <Info size={14} className="text-info" />}</span>
              <span>
                <span className="block font-semibold">{r.title}</span>
                <span className="block opacity-70">{r.detail}</span>
              </span>
            </button>
          ))}
          <div className="flex flex-wrap gap-2 px-2 text-[10px]">
            {OBR_DOCS.map((d) => (
              <a key={d.url} href={d.url} target="_blank" rel="noreferrer" className={textLink()}>
                {d.label}
              </a>
            ))}
          </div>
        </div>
      </details>
      <TeamLink />
      <p className="rounded bg-base-200 p-1.5 text-[10px] leading-snug opacity-70">{SAFETY_DISCLAIMER}</p>
      {list.length === 0 && <p className="p-2 text-xs text-success">Nenhum alerta neste filtro.</p>}
      {list.slice(0, 200).map((a) => (
        <div key={a.id} className="rounded-lg hover:bg-base-200">
          <button
            className="flex w-full gap-2 px-2 py-1 text-left text-xs"
            onClick={() => {
              st.seekGlobal(a.globalT);
              st.setSelection(a.participants.map((id) => ({ kind: "participant" as const, id })));
            }}
          >
            <span className="mt-0.5 shrink-0">{ALERT_ICON[a.cls]}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{a.title}</span>
              <span className="block opacity-70">{a.detail}</span>
              <span className="block opacity-50">
                {ALERT_LABEL[a.cls]} · cena {a.sceneIndex + 1} · {fmtTime(a.t, 1)} · ({Math.round(a.at.x)}, {Math.round(a.at.y)}) mm
              </span>
            </span>
          </button>
          {(a.cls === "collision" || a.cls === "attention" || a.cls === "proximity") && a.participants.length === 2 && (
            <ToolButton variant="ghost" size="xs" className="ml-7" onClick={() => markIntentional(a)} title="Registra como contato intencional (não é erro)">
              Marcar como interação intencional
            </ToolButton>
          )}
        </div>
      ))}
      {doc.intentional.length > 0 && (
        <>
          <p className="border-b border-base-300 px-1 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Interações intencionais</p>
          {doc.intentional.map((c) => (
            <div key={c.id} className="flex items-center gap-1 px-2 text-xs">
              <span className="flex-1 truncate">
                {doc.participants.find((p) => p.id === c.a)?.name} × {doc.participants.find((p) => p.id === c.b)?.name} · {c.t0.toFixed(1)}–{c.t1.toFixed(1)} s
              </span>
              <ToolButton variant="ghost" size="xs" onClick={() => commit({ ...doc, intentional: doc.intentional.filter((x) => x.id !== c.id) })} aria-label="Remover">
                <Trash2 size={11} />
              </ToolButton>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                        ensaio técnico e registro                   */
/* ------------------------------------------------------------------ */

export function TechDisplay() {
  const st = useStore();
  const { doc, alerts } = st;
  const { t, playing } = useClock();
  const state = useMemo(() => evaluateGlobal(doc, t), [doc, t]);
  const total = showDuration(doc);
  const si = state.sceneIndex;
  const local = state.local;
  const scene = state.scene;
  const nextAction = doc.scenes
    .flatMap((s, i) => s.actions.map((a) => ({ a, g: sceneStart(doc, i) + a.t })))
    .filter((x) => x.g > t + 0.01)
    .sort((a, b) => a.g - b.g)[0];
  const nextCue = doc.cues
    .map((c) => ({ c, g: sceneStart(doc, doc.scenes.findIndex((s) => s.id === c.sceneId)) + c.t }))
    .filter((x) => x.g > t + 0.01)
    .sort((a, b) => a.g - b.g)[0];
  const lineNow = doc.script.filter((x) => x.sceneId === scene.id && local >= x.t && local <= x.t + Math.max(1, x.duration));
  const activeAlerts = alerts.filter((a) => a.sceneIndex === si && t >= a.globalT - 1 && t <= a.globalT + 1 && a.cls !== "proximity" && a.cls !== "interaction");
  return (
    <div className="flex flex-col gap-2 p-3 text-sm">
      <div className="rounded-box bg-neutral p-3 text-neutral-content">
        <div className="text-[10px] uppercase tracking-widest opacity-70">Cronômetro</div>
        <div className="font-mono text-4xl font-bold tabular-nums">{fmtTime(t, 1)}</div>
        <div className="text-xs opacity-70">
          de {fmtClock(total)} · {playing ? "reproduzindo" : "pausado"}
        </div>
        <ToolProgress className="mt-1 h-1.5" value={t} max={Math.max(1, total)} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-base-200 p-2">
          <div className="text-[10px] uppercase opacity-60">Cena atual</div>
          <div className="font-semibold">
            {si + 1}. {scene.title}
          </div>
          <div className="font-mono text-xs opacity-70">
            {fmtTime(local, 1)} / {fmtTime(scene.duration, 1)}
          </div>
        </div>
        <div className="rounded-lg bg-base-200 p-2">
          <div className="text-[10px] uppercase opacity-60">Próxima cena</div>
          <div className="font-semibold">{doc.scenes[si + 1] ? `${si + 2}. ${doc.scenes[si + 1].title}` : "— fim —"}</div>
          {doc.scenes[si + 1] && <div className="font-mono text-xs opacity-70">em {(scene.duration - local).toFixed(1)} s</div>}
        </div>
        <div className="rounded-lg bg-base-200 p-2">
          <div className="text-[10px] uppercase opacity-60">Próxima ação</div>
          {nextAction ? (
            <>
              <div className="font-semibold">{nextAction.a.label}</div>
              <div className="text-xs opacity-70">
                {doc.participants.find((p) => p.id === nextAction.a.participantId)?.name} · em {(nextAction.g - t).toFixed(1)} s
              </div>
            </>
          ) : (
            <div className="opacity-50">—</div>
          )}
        </div>
        <div className="rounded-lg bg-base-200 p-2">
          <div className="text-[10px] uppercase opacity-60">Próximo cue</div>
          {nextCue ? (
            <>
              <div className="font-semibold">
                {nextCue.c.code} {nextCue.c.description}
              </div>
              <div className="text-xs opacity-70">
                {nextCue.c.owner || "—"} · em {(nextCue.g - t).toFixed(1)} s
              </div>
            </>
          ) : (
            <div className="opacity-50">—</div>
          )}
        </div>
      </div>
      {lineNow.length > 0 && (
        <div className="rounded-lg border border-info/40 bg-info/10 p-2 text-xs">
          {lineNow.map((x) => (
            <div key={x.id}>
              <b>{doc.participants.find((p) => p.id === x.participantId)?.name ?? SCRIPT_KIND_LABEL[x.kind]}:</b> {x.text}
            </div>
          ))}
        </div>
      )}
      <div>
        <div className="text-[10px] uppercase opacity-60">Participantes ativos ({state.actors.filter((a) => a.s.opacity > 0.5).length})</div>
        <div className="flex flex-wrap gap-1">
          {state.actors
            .filter((a) => a.s.opacity > 0.5)
            .map((a) => (
              <ToolTag key={a.p.id} style={{ borderColor: a.p.color, background: `${a.p.color}22` }}>
                {a.p.code} {a.s.speed > 5 ? `· ${Math.round(a.s.speed)} mm/s` : ""}
              </ToolTag>
            ))}
        </div>
      </div>
      {state.activeActions.length > 0 && (
        <div className="text-xs">
          <div className="text-[10px] uppercase opacity-60">Executando agora</div>
          {state.activeActions.map((a) => (
            <div key={a.id}>
              • {a.label} ({doc.participants.find((p) => p.id === a.participantId)?.code}){a.codeRef ? ` — ${a.codeRef}` : ""}
            </div>
          ))}
        </div>
      )}
      {activeAlerts.length > 0 && (
        <div className="rounded-lg border border-error/40 bg-error/10 p-2 text-xs">
          {activeAlerts.map((a) => (
            <div key={a.id}>⚠ {a.title}</div>
          ))}
        </div>
      )}
    </div>
  );
}

export function RehearsalLog() {
  const st = useStore();
  const { doc, commit, live, checkpoint } = st;
  const [open, setOpen] = useState<string | null>(null);
  const [run, setRun] = useState<{ id: string; sceneStart: number; scene: number; at: number } | null>(null);
  const patch = (id: string, q: Partial<Rehearsal>) => live({ ...doc, rehearsals: doc.rehearsals.map((r) => (r.id === id ? { ...r, ...q } : r)) });

  // cronometragem de ensaio real (cena a cena)
  function startRun() {
    const r = { ...newRehearsal(doc), status: "partial" as RehearsalStatus };
    commit({ ...doc, rehearsals: [r, ...doc.rehearsals] });
    setOpen(r.id);
    setRun({ id: r.id, sceneStart: performance.now(), scene: 0, at: performance.now() });
  }
  function lap() {
    if (!run) return;
    const now = performance.now();
    const sid = doc.scenes[run.scene].id;
    const r = doc.rehearsals.find((x) => x.id === run.id)!;
    const sceneTimes = { ...r.sceneTimes, [sid]: Math.round((now - run.sceneStart) / 100) / 10 };
    const last = run.scene >= doc.scenes.length - 1;
    commit({ ...doc, rehearsals: doc.rehearsals.map((x) => (x.id === run.id ? { ...x, sceneTimes, observedDuration: Math.round((now - run.at) / 100) / 10, status: last ? "done" : "partial" } : x)) });
    setRun(last ? null : { ...run, scene: run.scene + 1, sceneStart: now });
  }

  return (
    <div className="flex flex-col gap-2 p-2 text-xs">
      <div className="flex gap-1">
        {!run ? (
          <ToolButton variant="primary" size="xs" className="flex-1" onClick={startRun} title="Cronometre um ensaio real, cena a cena">
            <Timer size={12} /> Cronometrar ensaio
          </ToolButton>
        ) : (
          <ToolButton size="xs" className="border-warning/60 bg-warning/15 hover:border-warning hover:bg-warning/25 flex-1" onClick={lap}>
            Fim da cena {run.scene + 1}: {doc.scenes[run.scene].title} →
          </ToolButton>
        )}
        <ToolButton size="xs" onClick={() => commit({ ...doc, rehearsals: [newRehearsal(doc), ...doc.rehearsals] })}>
          <Plus size={12} /> Planejar
        </ToolButton>
      </div>
      {doc.rehearsals.length === 0 && <p className="opacity-60">Registre ensaios para comparar o tempo planejado com o observado e acompanhar o progresso de cada cena. Para testes dos robôs e mecanismos, use o LabTest e anote aqui as referências.</p>}
      {doc.rehearsals.map((r) => {
        const delta = r.observedDuration ? r.observedDuration - r.plannedDuration : null;
        return (
          <div key={r.id} className="rounded-lg border border-base-300">
            <button className="flex w-full items-center gap-2 px-2 py-1.5 text-left" onClick={() => setOpen(open === r.id ? null : r.id)}>
              <span className="font-semibold">{new Date(r.date + "T12:00").toLocaleDateString("pt-BR")}</span>
              <ToolBadge className="h-4 px-1 text-[10px]">{REHEARSAL_STATUS_LABEL[r.status]}</ToolBadge>
              <span className="flex-1" />
              <span className="font-mono">
                {fmtClock(r.observedDuration)} / {fmtClock(r.plannedDuration)}
              </span>
              {delta !== null && <span className={`font-mono ${Math.abs(delta) > 5 ? "text-warning" : "text-success"}`}>{delta > 0 ? "+" : ""}{delta.toFixed(1)}s</span>}
            </button>
            {open === r.id && (
              <div className="flex flex-col gap-1.5 border-t border-base-300 p-2">
                <div className="grid grid-cols-3 gap-1">
                  <label className="flex flex-col">
                    <span className="opacity-60">Data</span>
                    <ToolInput type="date" className="h-7 text-xs max-w-xs" value={r.date} onChange={(e) => commit({ ...doc, rehearsals: doc.rehearsals.map((x) => (x.id === r.id ? { ...x, date: e.target.value } : x)) })} />
                  </label>
                  <label className="flex flex-col">
                    <span className="opacity-60">Observado (s)</span>
                    <ToolInput type="number" className="h-7 text-xs max-w-xs" value={r.observedDuration} onFocus={checkpoint} onChange={(e) => patch(r.id, { observedDuration: Number(e.target.value) || 0 })} />
                  </label>
                  <label className="flex flex-col">
                    <span className="opacity-60">Status</span>
                    <ToolSelectBox className="h-7 text-xs max-w-xs" value={r.status} onChange={(e) => commit({ ...doc, rehearsals: doc.rehearsals.map((x) => (x.id === r.id ? { ...x, status: e.target.value as RehearsalStatus } : x)) })}>
                      {(Object.keys(REHEARSAL_STATUS_LABEL) as RehearsalStatus[]).map((k) => (
                        <option key={k} value={k}>
                          {REHEARSAL_STATUS_LABEL[k]}
                        </option>
                      ))}
                    </ToolSelectBox>
                  </label>
                </div>
                <ToolTable dense>
                  <thead>
                    <tr>
                      <th>Cena</th>
                      <th>Ensaiada</th>
                      <th>Planejado</th>
                      <th>Observado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doc.scenes.map((s) => (
                      <tr key={s.id}>
                        <td className="max-w-24 truncate">{s.title}</td>
                        <td>
                          <ToolCheckbox aria-label={`Ensaiar ${s.title}`} size="xs" checked={r.sceneIds.includes(s.id)} onChange={(e) => commit({ ...doc, rehearsals: doc.rehearsals.map((x) => (x.id === r.id ? { ...x, sceneIds: e.target.checked ? [...x.sceneIds, s.id] : x.sceneIds.filter((y) => y !== s.id) } : x)) })} />
                        </td>
                        <td className="font-mono">{s.duration.toFixed(1)}</td>
                        <td>
                          <ToolInput aria-label={`Tempo medido em ${s.title}, em segundos`} type="number" className="h-7 text-xs w-16" value={r.sceneTimes[s.id] ?? ""} placeholder="—" onFocus={checkpoint} onChange={(e) => patch(r.id, { sceneTimes: { ...r.sceneTimes, [s.id]: Number(e.target.value) || 0 } })} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </ToolTable>
                {(["problems", "adjustments", "notes"] as const).map((k) => (
                  <label key={k} className="flex flex-col">
                    <span className="opacity-60">{k === "problems" ? "Problemas identificados" : k === "adjustments" ? "Ajustes necessários" : "Observações"}</span>
                    <ToolTextarea className="h-7 text-xs max-w-xs" rows={2} value={r[k]} onFocus={checkpoint} onChange={(e) => patch(r.id, { [k]: e.target.value })} />
                  </label>
                ))}
                <label className="flex flex-col">
                  <span className="opacity-60">Referências do LabTest (uma por linha)</span>
                  <ToolTextarea className="h-7 text-xs max-w-xs" rows={2} value={r.labTestRefs.join("\n")} onFocus={checkpoint} onChange={(e) => patch(r.id, { labTestRefs: e.target.value.split("\n").filter(Boolean) })} />
                </label>
                <ToolButton variant="ghost" size="xs" className="self-start text-error" onClick={() => commit({ ...doc, rehearsals: doc.rehearsals.filter((x) => x.id !== r.id) })}>
                  <Trash2 size={11} /> Excluir registro
                </ToolButton>
              </div>
            )}
          </div>
        );
      })}
      {doc.scenes.length > 0 && (
        <div>
          <p className="border-b border-base-300 px-1 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Progresso por cena</p>
          {doc.scenes.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <span className="w-24 truncate">{s.title}</span>
              <ToolProgress className="h-1.5 flex-1" value={sceneProgress(doc, s.id) * 100} max={100} />
              <span className="w-24 truncate text-[10px] opacity-60">{STATUS_LABEL[s.status]}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                                análise                             */
/* ------------------------------------------------------------------ */

export function AnalyticsPanel() {
  const st = useStore();
  const { doc, alerts } = st;
  const m = useMemo(() => computeMetrics(doc, alerts), [doc, alerts]);
  const h = m.heatmap;
  return (
    <div className="flex flex-col gap-3 p-3 text-xs">
      <p className="rounded bg-base-200 p-2 text-[11px] opacity-70">Métricas objetivas do planejamento para apoiar a equipe. Não são pontuação artística nem avaliação oficial da OBR.</p>
      <div className="grid grid-cols-2 gap-2">
        <InfoTile label="Duração total" value={fmtClock(m.total)} />
        <InfoTile label="Movimentos" value={m.moves} />
        <InfoTile label="Ações mecânicas" value={m.actions} />
        <InfoTile label="Cues" value={m.cues} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded bg-base-200 p-2">
          Tempo dos atores em cena: <b>{fmtClock(m.actorsTime)}</b>
        </div>
        <div className="rounded bg-base-200 p-2">
          Tempo dos robôs em cena: <b>{fmtClock(m.robotsTime)}</b>
        </div>
      </div>
      <div>
        <div className="mb-1 font-semibold">Duração por cena (planejado × observado)</div>
        <div className="h-44">
          <ResponsiveContainer>
            <BarChart data={m.scenes.map((s, i) => ({ name: `${i + 1}`, planejado: Math.round(s.duration * 10) / 10, observado: s.observedAvg ? Math.round(s.observedAvg * 10) / 10 : null }))}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="name" fontSize={10} />
              <YAxis fontSize={10} unit="s" />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="planejado" fill="#6366f1" />
              <Bar dataKey="observado" fill="#f59e0b" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="overflow-x-auto">
        <ToolTable dense>
          <thead>
            <tr>
              <th>Participante</th>
              <th>Em cena</th>
              <th>Distância</th>
              <th>Vel. média</th>
              <th>Vel. máx.</th>
              <th>Inativo</th>
              <th>Ações</th>
              <th>Alertas</th>
            </tr>
          </thead>
          <tbody>
            {m.participants.map((p) => (
              <tr key={p.id}>
                <td className="max-w-28 truncate">{p.name}</td>
                <td className="font-mono">{fmtClock(p.onStage)}</td>
                <td className="font-mono">{(p.distance / 1000).toFixed(1)} m</td>
                <td className="font-mono">{Math.round(p.avgSpeed)}</td>
                <td className="font-mono">{Math.round(p.maxSpeed)}</td>
                <td className="font-mono">{fmtClock(p.idle)}</td>
                <td>{p.actions}</td>
                <td className={p.alerts ? "text-warning" : ""}>{p.alerts}</td>
              </tr>
            ))}
          </tbody>
        </ToolTable>
      </div>
      <div>
        <div className="mb-1 font-semibold">Alertas por tipo</div>
        <div className="flex flex-wrap gap-1">
          {Object.entries(m.alertsByClass).map(([k, v]) => (
            <ToolBadge key={k}>
              {ALERT_LABEL[k as AlertClass]}: {v}
            </ToolBadge>
          ))}
          {!Object.keys(m.alertsByClass).length && <span className="opacity-60">nenhum</span>}
        </div>
      </div>
      <div>
        <div className="mb-1 font-semibold">Mapa de calor da ocupação do palco</div>
        <svg viewBox={`0 0 ${h.cols} ${h.rows}`} className="w-full max-w-xs rounded border border-base-300" style={{ aspectRatio: `${h.cols}/${h.rows}` }}>
          <rect width={h.cols} height={h.rows} fill="#f1f5f9" />
          {h.values.map((v, i) => (v > 0 ? <rect key={i} x={i % h.cols} y={Math.floor(i / h.cols)} width="1" height="1" fill={`hsl(${Math.round(240 - (v / Math.max(h.max, 1e-6)) * 240)} 90% 50%)`} opacity={0.25 + (v / Math.max(h.max, 1e-6)) * 0.75} /> : null))}
          <text x={h.cols / 2} y={h.rows - 0.4} textAnchor="middle" fontSize="0.9" fill="#334155">
            plateia ▼
          </text>
        </svg>
        <p className="mt-1 opacity-70">
          {Math.round(h.unusedRatio * 100)}% do palco quase sem uso · até {h.crowdMax} participantes na mesma região de {h.cell} mm. Ligue “Mapa de calor” no palco 2D para ver sobre a planta.
        </p>
      </div>
      {m.rehearsalDelta.length > 0 && (
        <div>
          <div className="mb-1 font-semibold">Diferenças planejado × observado</div>
          {m.rehearsalDelta.map((d) => (
            <div key={d.sceneId} className="flex justify-between">
              <span>{d.title}</span>
              <span className={`font-mono ${Math.abs(d.delta) > 3 ? "text-warning" : ""}`}>
                {d.delta > 0 ? "+" : ""}
                {d.delta.toFixed(1)} s
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
