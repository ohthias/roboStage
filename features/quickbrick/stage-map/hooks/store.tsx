"use client";

/**
 * Estado central do StageMotion: um único documento (com desfazer/refazer) e um único
 * estado de interface, compartilhados por storyboard, palco, timeline, roteiro e
 * painel de propriedades — evita divergências entre as vistas.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useToolConfirm } from "@robostage/stageui";
import { useUndoable } from "@/lib/hooks/useUndoable";
import { analyzeShow, type SpatialAlert } from "@/features/quickbrick/stage-map/lib/collision";
import { locate, orderedParticipants, sceneStart, showDuration } from "@/features/quickbrick/stage-map/lib/model";
import type { Keyframe, Scene, ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";
import { AudioEngine } from "@/features/quickbrick/stage-map/lib/audio";
import { ScreenPlayer } from "@/features/quickbrick/stage-map/lib/screen-player";
import { ShowClock } from "@/features/quickbrick/stage-map/lib/clock";

export type WorkMode = "direction" | "choreo" | "sync" | "rehearsal" | "script";

export type SelKind = "participant" | "keyframe" | "action" | "script" | "cue" | "audio" | "scene" | "lightKey" | "camera" | "marker" | "screen" | "show";
export interface SelItem {
  kind: SelKind;
  id: string;
  /** participante/cena dono do item */
  owner?: string;
}

export interface ViewOptions {
  grid: boolean;
  trajectories: boolean;
  onion: boolean;
  labels: boolean;
  alerts: boolean;
  heatmap: boolean;
  snapTime: boolean;
  snapSpace: boolean;
  autoKey: boolean;
  collisionShapes: boolean;
}

interface Ctx {
  doc: ShowDoc;
  docRef: React.RefObject<ShowDoc>;
  commit: (d: ShowDoc) => void;
  live: (d: ShowDoc) => void;
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  mode: WorkMode;
  setMode: (m: WorkMode) => void;
  sceneIndex: number;
  setSceneIndex: (i: number) => void;
  selection: SelItem[];
  setSelection: (s: SelItem[]) => void;
  select: (s: SelItem, additive?: boolean) => void;
  scope: "scene" | "show";
  setScope: (s: "scene" | "show") => void;
  view: ViewOptions;
  setView: (v: ViewOptions) => void;
  clock: ShowClock;
  audio: AudioEngine;
  screen: ScreenPlayer;
  alerts: SpatialAlert[];
  alertsBusy: boolean;
  /** muta/oculta/bloqueia faixas da timeline */
  laneState: Record<string, { hidden?: boolean; locked?: boolean; muted?: boolean; solo?: boolean }>;
  setLaneState: (s: Ctx["laneState"]) => void;
  patchScene: (index: number, fn: (s: Scene) => Scene, mode?: "commit" | "live") => void;
  patchKeyframes: (sceneIndex: number, pid: string, fn: (k: Keyframe[]) => Keyframe[], mode?: "commit" | "live") => void;
  /** vai a um instante global, trocando a cena */
  seekGlobal: (t: number) => void;
  /** vai a um instante da cena */
  seekLocal: (sceneIndex: number, t: number) => void;
  /** confirmação da Stage UI (resolve true/false) */
  confirm: ReturnType<typeof useToolConfirm>["confirm"];
}

const StoreCtx = createContext<Ctx | null>(null);

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("StageMotion store ausente");
  return c;
}

/** assina o relógio (re-renderiza a cada quadro durante a reprodução) */
export function useClock() {
  const { clock } = useStore();
  return useSyncExternalStore(clock.subscribe, clock.getSnapshot, clock.getSnapshot);
}

export function StoreProvider({ initial, children }: { initial: ShowDoc; children: React.ReactNode }) {
  const { value: doc, ref: docRef, live, commit, checkpoint, undo, redo, canUndo, canRedo } = useUndoable<ShowDoc>(initial, 150);
  const [mode, setMode] = useState<WorkMode>("choreo");
  const [sceneIndex, setSceneIndexRaw] = useState(0);
  const [selection, setSelection] = useState<SelItem[]>([]);
  const [scope, setScope] = useState<"scene" | "show">("scene");
  const [laneState, setLaneState] = useState<Ctx["laneState"]>({});
  const [view, setView] = useState<ViewOptions>({
    grid: true,
    trajectories: true,
    onion: false,
    labels: true,
    alerts: true,
    heatmap: false,
    snapTime: true,
    snapSpace: true,
    autoKey: true,
    collisionShapes: false,
  });
  const { confirm, dialog } = useToolConfirm();
  const [clock] = useState(() => new ShowClock());
  const [audio] = useState(() => new AudioEngine(clock));
  const [screen] = useState(() => new ScreenPlayer(clock, audio));
  useEffect(() => {
    screen.start();
    return () => {
      screen.dispose();
      audio.dispose();
      clock.dispose();
    };
  }, [audio, clock, screen]);

  const idx = Math.min(sceneIndex, doc.scenes.length - 1);
  const sceneIndexRef = useRef(idx);
  useEffect(() => {
    sceneIndexRef.current = idx;
  }, [idx]);

  // região de reprodução: cena atual ou apresentação inteira
  useEffect(() => {
    const total = showDuration(doc);
    if (scope === "show") clock.setRange(0, total);
    else {
      const s0 = sceneStart(doc, idx);
      clock.setRange(s0, s0 + doc.scenes[idx].duration);
    }
  }, [doc, scope, idx, clock]);

  // acompanha a cena atual durante a reprodução da apresentação inteira
  useEffect(() => {
    const off = clock.subscribe(() => {
      const d = docRef.current;
      const { index } = locate(d, clock.time);
      if (index !== sceneIndexRef.current && clock.isPlaying) setSceneIndexRaw(index);
    });
    return () => {
      off();
    };
  }, [clock, docRef]);

  // áudio
  const mutedLanes = useMemo(() => new Set(Object.entries(laneState).filter(([k, v]) => k.startsWith("audio:") && (v.muted || v.hidden)).map(([k]) => k.slice(6))), [laneState]);
  useEffect(() => {
    audio.setClips(doc.audio, mutedLanes);
  }, [doc.audio, mutedLanes, audio]);

  // telão: esconder a faixa apaga a tela
  const screenOff = !!laneState.screen?.hidden;
  useEffect(() => {
    screen.setDoc(doc, screenOff);
  }, [doc, screenOff, screen]);

  const setSceneIndex = useCallback(
    (i: number) => {
      const d = docRef.current;
      const n = Math.max(0, Math.min(d.scenes.length - 1, i));
      setSceneIndexRaw(n);
      const s0 = sceneStart(d, n);
      const t = clock.time;
      if (t < s0 || t > s0 + d.scenes[n].duration) clock.seek(s0);
    },
    [clock, docRef],
  );

  const seekGlobal = useCallback(
    (t: number) => {
      const d = docRef.current;
      const { index } = locate(d, t);
      setSceneIndexRaw(index);
      clock.seek(Math.max(0, Math.min(showDuration(d), t)));
    },
    [clock, docRef],
  );

  const seekLocal = useCallback(
    (si: number, t: number) => {
      const d = docRef.current;
      const n = Math.max(0, Math.min(d.scenes.length - 1, si));
      setSceneIndexRaw(n);
      clock.seek(sceneStart(d, n) + Math.max(0, Math.min(d.scenes[n].duration, t)));
    },
    [clock, docRef],
  );

  const patchScene = useCallback(
    (index: number, fn: (s: Scene) => Scene, m: "commit" | "live" = "commit") => {
      const d = docRef.current;
      const next = { ...d, scenes: d.scenes.map((s, i) => (i === index ? fn(s) : s)) };
      if (m === "commit") commit(next);
      else live(next);
    },
    [commit, live, docRef],
  );

  const patchKeyframes = useCallback(
    (si: number, pid: string, fn: (k: Keyframe[]) => Keyframe[], m: "commit" | "live" = "commit") => {
      patchScene(
        si,
        (s) => ({ ...s, tracks: { ...s.tracks, [pid]: { keyframes: fn(s.tracks[pid]?.keyframes ?? []).sort((a, b) => a.t - b.t) } } }),
        m,
      );
    },
    [patchScene],
  );

  const select = useCallback((s: SelItem, additive = false) => {
    setSelection((cur) => (additive ? (cur.some((x) => x.kind === s.kind && x.id === s.id) ? cur.filter((x) => !(x.kind === s.kind && x.id === s.id)) : [...cur, s]) : [s]));
  }, []);

  // alertas: recalcula com atraso (é a parte mais pesada)
  const [alerts, setAlerts] = useState<SpatialAlert[]>([]);
  const [computedKey, setComputedKey] = useState("");
  const analysisKey = useMemo(
    () => JSON.stringify([doc.participants, doc.scenes.map((s) => [s.duration, s.tracks, s.actions.filter((a) => a.kind === "interact")]), doc.stage.snapshot.objects, doc.stage.snapshot.stage, doc.technical.safety, doc.intentional, doc.stage.snapshot.track.boards]),
    [doc],
  );
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        setAlerts(analyzeShow(docRef.current));
      } finally {
        setComputedKey(analysisKey);
      }
    }, 450);
    return () => clearTimeout(id);
  }, [analysisKey, docRef]);
  const alertsBusy = computedKey !== analysisKey;

  // ordem das faixas sempre válida
  useEffect(() => {
    const ordered = orderedParticipants(doc).map((p) => p.id);
    if (ordered.join() !== doc.laneOrder.join()) live({ ...doc, laneOrder: ordered });
  }, [doc, live]);

  const value: Ctx = {
    doc,
    docRef,
    commit,
    live,
    checkpoint,
    undo,
    redo,
    canUndo,
    canRedo,
    mode,
    setMode,
    sceneIndex: idx,
    setSceneIndex,
    selection,
    setSelection,
    select,
    scope,
    setScope,
    view,
    setView,
    clock,
    audio,
    screen,
    alerts,
    alertsBusy,
    laneState,
    setLaneState,
    patchScene,
    patchKeyframes,
    seekGlobal,
    seekLocal,
    confirm,
  };
  return (
    <StoreCtx.Provider value={value}>
      {children}
      {dialog}
    </StoreCtx.Provider>
  );
}

/** instante atual relativo à cena aberta */
export function useLocalTime() {
  const { doc, sceneIndex } = useStore();
  const { t } = useClock();
  const s0 = sceneStart(doc, sceneIndex);
  return Math.max(0, Math.min(doc.scenes[sceneIndex].duration, t - s0));
}
