"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, Maximize2, Minimize2, Pause, Play, Plus, RotateCcw, StepForward, Users } from "lucide-react";

import { Button, ConfirmModal as StageConfirm, InputModal, cn, type ConfirmModalProps } from "@/components/stage";
import { ConfirmModal } from "@/features/timers/components/ConfirmModal";
import { TimerShell, TimerStatusPill, type TimerStatusTone } from "@/features/timers/components/TimerShell";
import { AddTimerModal } from "@/features/timers/components/multi/AddTimerModal";
import { GeneralSettings } from "@/features/timers/components/multi/GeneralSettings";
import { TimerCard, type CardSize } from "@/features/timers/components/multi/TimerCard";
import { TimerSettingsModal } from "@/features/timers/components/multi/TimerSettingsModal";
import { useMultiTimer } from "@/features/timers/hooks/useMultiTimer";
import { useWakeLock } from "@/features/timers/hooks/useWakeLock";
import { autoName, derive, formatCountdown, formatStopwatch } from "@/features/timers/lib/multi/engine";
import { MAX_TIMERS, type MultiView } from "@/features/timers/lib/multi/types";

/* ------------------------------------------------------------------ */
/*  MultiTimer — vários tempos, um só controle.                        */
/* ------------------------------------------------------------------ */

function gridClass(view: MultiView, n: number, bench: boolean) {
  if (view === "compact") return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6";
  if (view === "large") return n === 1 ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2";
  if (n === 1) return "grid-cols-1";
  if (n === 2) return "grid-cols-1 sm:grid-cols-2";
  if (n === 3) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  if (n === 4) return bench ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4";
  return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
}

function cardSize(view: MultiView, n: number, bench: boolean): CardSize {
  if (n === 1 && view !== "compact") return "hero";
  if (view === "compact") return "compact";
  if (view === "large" || bench) return "large";
  return "auto";
}

type ConfirmOpts = Pick<ConfirmModalProps, "title" | "message" | "intent" | "confirmLabel">;

/**
 * Confirmação local: o ConfirmProvider do layout fica fora do elemento em
 * tela cheia e não apareceria no modo bancada.
 */
function useLocalConfirm() {
  const [opts, setOpts] = useState<ConfirmOpts | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const confirm = useCallback((o: ConfirmOpts) => {
    resolver.current?.(false);
    setOpts(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);
  const settle = (v: boolean) => {
    resolver.current?.(v);
    resolver.current = null;
    setOpts(null);
  };
  const dialog = (
    <StageConfirm
      open={!!opts}
      title={opts?.title ?? ""}
      message={opts?.message}
      intent={opts?.intent ?? "warning"}
      confirmLabel={opts?.confirmLabel}
      onConfirm={() => settle(true)}
      onClose={() => settle(false)}
    />
  );
  return { confirm, dialog };
}

export function MultiTimer({ backHref = "/ftc/timers" }: { backHref?: string }) {
  const { state, now, summary, justDone, actions, panels, savePanel, deletePanel, anyRunning } = useMultiTimer();
  const { confirm, dialog: confirmDialog } = useLocalConfirm();

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [showExit, setShowExit] = useState(false);
  const [bench, setBench] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const wasFullscreen = useRef(false);

  const { timers, prefs } = state;
  const n = timers.length;
  const full = n >= MAX_TIMERS;
  const muted = prefs.muted;

  useWakeLock(anyRunning || bench);

  /* ================= TÍTULO ================= */
  useEffect(() => {
    const original = document.title;
    return () => {
      document.title = original;
    };
  }, []);

  const lead = timers.find((t) => t.status === "running");
  const leadText = lead ? (lead.kind === "stopwatch" ? formatStopwatch(derive(lead, now).displayMs, false) : formatCountdown(derive(lead, now).displayMs)) : null;
  useEffect(() => {
    document.title = summary.running > 0 && leadText ? `${leadText} · ${summary.running} rodando | MultiTimer` : "MultiTimer | RoboStage";
  }, [summary.running, leadText]);

  /* ================= MODO BANCADA ================= */
  const exitBench = useCallback(() => {
    setBench(false);
    if (typeof document !== "undefined" && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);

  const enterBench = useCallback(() => {
    setBench(true);
    const el = rootRef.current;
    if (el?.requestFullscreen && document.fullscreenEnabled) {
      void el.requestFullscreen().catch(() => {
        /* sem tela cheia: fica a visualização expandida */
      });
    }
  }, []);

  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenElement) wasFullscreen.current = true;
      else if (wasFullscreen.current) {
        wasFullscreen.current = false;
        setBench(false); // Esc do navegador sai do modo bancada
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (!bench) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement && !document.querySelector('[role="dialog"]')) exitBench();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bench, exitBench]);

  /* ================= AÇÕES COM CONFIRMAÇÃO ================= */
  const goBack = useCallback(() => {
    window.location.href = backHref;
  }, [backHref]);

  const handleBack = () => (anyRunning ? setShowExit(true) : goBack());

  const handleResetAll = async () => {
    if (summary.canPause && !(await confirm({ title: "Reiniciar todos?", message: "Os timers do grupo que estão rodando vão voltar ao início.", intent: "warning", confirmLabel: "Reiniciar" }))) return;
    actions.resetAll();
  };

  const handleRemove = useCallback(
    async (id: string) => {
      const t = state.timers.find((x) => x.id === id);
      if (!t) return;
      if (t.status === "running" && !(await confirm({ title: `Remover ${t.name}?`, message: "Este timer está rodando. Os outros continuam normalmente.", intent: "danger", confirmLabel: "Remover" }))) return;
      actions.remove(id);
    },
    [state.timers, confirm, actions],
  );

  const loadPanel = async (templates: Parameters<typeof actions.load>[0], name: string) => {
    if (anyRunning && !(await confirm({ title: `Carregar “${name}”?`, message: "Há timers rodando. O painel atual será substituído.", intent: "warning", confirmLabel: "Substituir" }))) return;
    actions.load(templates);
  };

  const clearPanel = async () => {
    if (anyRunning && !(await confirm({ title: "Recomeçar o painel?", message: "Há timers rodando. Todos serão substituídos por um cronômetro novo.", intent: "warning", confirmLabel: "Recomeçar" }))) return;
    actions.load([{ kind: "stopwatch", name: autoName(1), color: "primary", durationMs: 0, repeat: { count: 1, restMs: 0 }, sound: { enabled: true, warnAtMs: 0 } }]);
  };

  /* ================= REORDENAR ================= */
  const focusHandle = (id: string) => requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>(`[data-handle="${id}"]`)?.focus());

  const handleProps = (id: string, index: number) => ({
    draggable: true,
    "data-handle": id,
    onDragStart: (e: React.DragEvent<HTMLButtonElement>) => {
      setDragId(id);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", id);
      const card = (e.currentTarget as HTMLElement).closest("[data-card]");
      if (card) e.dataTransfer.setDragImage(card, 24, 24);
    },
    onDragEnd: () => {
      setDragId(null);
      setOverId(null);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        actions.move(id, index - 1);
        focusHandle(id);
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        actions.move(id, index + 1);
        focusHandle(id);
      }
    },
  });

  /* ================= STATUS ================= */
  const tone: TimerStatusTone = summary.running ? "running" : summary.done ? "finished" : summary.paused ? "paused" : "idle";
  const statusLabel =
    [summary.running && `${summary.running} rodando`, summary.paused && `${summary.paused} pausado${summary.paused > 1 ? "s" : ""}`, summary.done && `${summary.done} concluído${summary.done > 1 ? "s" : ""}`]
      .filter(Boolean)
      .join(" · ") || `${n} ${n === 1 ? "timer" : "timers"} · pronto`;

  const size = cardSize(prefs.view, n, bench);
  const editingTimer = editing ? timers.find((t) => t.id === editing) : undefined;
  const renamingTimer = renaming ? timers.find((t) => t.id === renaming) : undefined;

  /* ================= TOOLBAR COLETIVA ================= */
  const toolbar = (
    <div role="toolbar" aria-label="Controles coletivos" className="flex flex-wrap items-center gap-2">
      <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" iconLeft={<Play size={15} fill="currentColor" />} onClick={actions.startAll} disabled={!summary.canStart}>
        Iniciar todos
      </Button>
      <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="ink" iconLeft={<Pause size={15} fill="currentColor" />} onClick={actions.pauseAll} disabled={!summary.canPause}>
        Pausar todos
      </Button>
      <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="secondary" iconLeft={<StepForward size={15} />} onClick={actions.resumeAll} disabled={!summary.canResume}>
        Retomar todos
      </Button>
      <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="outline" iconLeft={<RotateCcw size={15} />} onClick={handleResetAll} disabled={!summary.canReset}>
        Reiniciar todos
      </Button>
      <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="outline" iconLeft={muted ? <BellOff size={15} /> : <Bell size={15} />} onClick={() => actions.setPrefs({ muted: !muted })} aria-pressed={muted}>
        {muted ? "Som desligado" : "Silenciar todos"}
      </Button>
      <span className="mx-1 hidden h-6 w-px bg-base-300 sm:block" aria-hidden />
      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-base-content/55" title="Timers que seguem os controles coletivos">
        <Users size={13} aria-hidden /> Grupo {summary.group}/{n}
      </span>
      <span className="flex-1" aria-hidden />
      <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="accent" iconLeft={<Plus size={15} />} onClick={() => setAdding(true)} disabled={full} title={full ? `Limite de ${MAX_TIMERS} timers` : undefined}>
        Adicionar timer
      </Button>
      <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="ghost" iconLeft={bench ? <Minimize2 size={15} /> : <Maximize2 size={15} />} onClick={bench ? exitBench : enterBench}>
        {bench ? "Sair da bancada" : "Modo bancada"}
      </Button>
    </div>
  );

  /* ================= GRADE ================= */
  const grid = (
    <ul aria-label="Timers" className={cn("grid gap-3 sm:gap-4", gridClass(prefs.view, n, bench), n === 1 && prefs.view !== "compact" && "mx-auto w-full max-w-3xl")}>
      {timers.map((t, i) => (
        <li
          key={t.id}
          data-card
          className={cn(
            "min-w-0 transition-opacity",
            t.expanded && n > 1 && "col-span-full",
            dragId === t.id && "opacity-40",
            overId === t.id && dragId !== t.id && "rounded-tl-[1.75rem] rounded-br-[1.75rem] outline-2 outline-offset-4 outline-dashed outline-primary",
          )}
          onDragOver={(e) => {
            if (!dragId) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (overId !== t.id) setOverId(t.id);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (dragId && dragId !== t.id) actions.move(dragId, i);
            setDragId(null);
            setOverId(null);
          }}
        >
          <TimerCard
            timer={t}
            d={derive(t, now)}
            size={size}
            index={i}
            total={n}
            justDone={!!justDone[t.id]}
            globalMuted={muted}
            onToggle={actions.toggle}
            onReset={actions.reset}
            onLap={actions.lap}
            onEdit={setEditing}
            onRename={setRenaming}
            onDuplicate={actions.duplicate}
            onRemove={handleRemove}
            onMove={actions.move}
            onPatch={actions.patch}
            onSound={(id, enabled) => actions.update(id, { sound: { ...t.sound, enabled } })}
            canDuplicate={!full}
            dragHandle={n > 1 ? handleProps(t.id, i) : undefined}
          />
        </li>
      ))}
      {!full && n > 0 && prefs.view !== "compact" && n !== 1 && (
        <li className={cn("min-w-0", bench && "hidden")}>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-tl-[1.75rem] rounded-br-[1.75rem] rounded-tr-lg rounded-bl-lg border-2 border-dashed border-base-content/20 text-base-content/55 transition-colors hover:border-base-content/50 hover:text-base-content focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Plus size={26} aria-hidden />
            <span className="text-sm font-bold">Adicionar timer</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.12em]">
              {n}/{MAX_TIMERS}
            </span>
          </button>
        </li>
      )}
    </ul>
  );

  const modals = (
    <>
      {confirmDialog}
      <AddTimerModal open={adding} onClose={() => setAdding(false)} onAdd={actions.add} remaining={MAX_TIMERS - n} />
      {editingTimer && (
        <TimerSettingsModal key={editingTimer.id} timer={editingTimer} onClose={() => setEditing(null)} onSave={(patch, reset) => actions.update(editingTimer.id, patch, reset)} />
      )}
      <InputModal
        open={!!renamingTimer}
        onClose={() => setRenaming(null)}
        onSubmit={(name) => {
          if (renamingTimer) actions.patch(renamingTimer.id, { name: name.slice(0, 40) });
        }}
        title="Renomear timer"
        label="Nome"
        defaultValue={renamingTimer?.name ?? ""}
        validate={(v) => (!v.trim() ? "Dê um nome ao timer." : v.trim().length > 40 ? "Use até 40 caracteres." : undefined)}
      />
      <ConfirmModal
        isOpen={showExit}
        onCancel={() => setShowExit(false)}
        onConfirm={() => {
          setShowExit(false);
          goBack();
        }}
        title="Sair do MultiTimer?"
        message="Há timers rodando. O painel fica salvo, mas os timers voltam pausados."
      />
    </>
  );

  /* ================= MODO BANCADA ================= */
  // A mesma <div> raiz nos dois modos: trocar o elemento derrubaria a tela cheia.
  return (
    <div ref={rootRef} className={bench ? "fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-base-200" : undefined}>
      {bench ? (
        <>
        <div className="stage-dots pointer-events-none fixed inset-0 opacity-40" aria-hidden />
        <div className="sticky top-(--stage-nav-h) z-20 border-b border-base-300 bg-base-200/95 px-3 py-2 backdrop-blur sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <TimerStatusPill tone={tone}>{statusLabel}</TimerStatusPill>
            <span className="flex-1" />
            <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" iconLeft={<Play size={15} fill="currentColor" />} onClick={actions.startAll} disabled={!summary.canStart}>
              Iniciar todos
            </Button>
            <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="ink" iconLeft={<Pause size={15} fill="currentColor" />} onClick={actions.pauseAll} disabled={!summary.canPause}>
              Pausar
            </Button>
            <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="secondary" iconLeft={<StepForward size={15} />} onClick={actions.resumeAll} disabled={!summary.canResume}>
              Retomar
            </Button>
            <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="outline" iconLeft={<RotateCcw size={15} />} onClick={handleResetAll} disabled={!summary.canReset}>
              Reiniciar
            </Button>
            <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="ghost" shape="circle" onClick={() => actions.setPrefs({ muted: !muted })} aria-pressed={muted} aria-label={muted ? "Ativar som" : "Silenciar todos"} title={muted ? "Ativar som" : "Silenciar todos"}>
              {muted ? <BellOff size={16} /> : <Bell size={16} />}
            </Button>
            <Button className="disabled:opacity-40 disabled:shadow-none" size="sm" tone="outline" iconLeft={<Minimize2 size={15} />} onClick={exitBench}>
              Sair
            </Button>
          </div>
        </div>
        <div className="relative z-10 flex flex-1 flex-col justify-center p-3 sm:p-5">{grid}</div>
        {modals}
        </>
      ) : (
      <TimerShell kicker="MultiTimer" status={{ tone, label: statusLabel }} onBack={handleBack} muted={muted} onToggleMute={() => actions.setPrefs({ muted: !muted })} onFullscreen={enterBench}>
        {modals}
        <div className="border-y border-base-300 bg-base-200/80">
          <div className="mx-auto w-full max-w-6xl px-3 py-2.5 sm:px-6">{toolbar}</div>
        </div>

        <div className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6">{grid}</div>

        <div className="pb-10">
          <GeneralSettings
            prefs={prefs}
            onPrefs={actions.setPrefs}
            onLoad={loadPanel}
            panels={panels}
            onSavePanel={savePanel}
            onDeletePanel={deletePanel}
            onClear={clearPanel}
          />
        </div>
      </TimerShell>
      )}
    </div>
  );
}
