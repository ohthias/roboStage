"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  CheckCircle2,
  Copy,
  Flag,
  GripVertical,
  Link2,
  Link2Off,
  Maximize2,
  Minimize2,
  Pause,
  PencilLine,
  Play,
  Repeat,
  RotateCcw,
  Settings2,
  Timer as TimerIcon,
  Hourglass,
  Trash2,
  Coffee,
} from "lucide-react";

import { cn, useReducedMotion } from "@/components/stage";
import { CardMenu, type CardMenuItem } from "@/features/timers/components/multi/CardMenu";
import { COLOR_META } from "@/features/timers/lib/multi/colors";
import { COLORS, KIND_SHORT, formatCountdown, formatStopwatch, type Derived } from "@/features/timers/lib/multi/engine";
import type { MultiColor, MultiTimer } from "@/features/timers/lib/multi/types";

export type CardSize = "hero" | "large" | "auto" | "compact";

const KIND_ICON = { stopwatch: TimerIcon, countdown: Hourglass, interval: Repeat } as const;

const TIME_SIZE: Record<CardSize, string> = {
  hero: "text-[clamp(4.5rem,17vw,11rem)]",
  large: "text-[clamp(3.5rem,7.5vw,7rem)]",
  auto: "text-[clamp(3rem,7vw,4.25rem)]",
  compact: "text-[clamp(2.1rem,5vw,2.75rem)]",
};

type Props = {
  timer: MultiTimer;
  d: Derived;
  size: CardSize;
  index: number;
  total: number;
  justDone: boolean;
  globalMuted: boolean;
  onToggle: (id: string) => void;
  onReset: (id: string) => void;
  onLap: (id: string) => void;
  onEdit: (id: string) => void;
  onRename: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, to: number) => void;
  onPatch: (id: string, patch: Partial<Pick<MultiTimer, "inGroup" | "expanded" | "color">>) => void;
  onSound: (id: string, enabled: boolean) => void;
  canDuplicate: boolean;
  /** Arrastar e soltar (a alça recebe estes props). */
  dragHandle?: React.HTMLAttributes<HTMLButtonElement> & { draggable?: boolean };
};

function statusOf(t: MultiTimer, d: Derived) {
  if (t.status === "done") return { label: "Concluído", Icon: CheckCircle2, dot: "bg-success" };
  if (t.status === "running") {
    if (t.kind === "interval" && d.phase === "rest") return { label: "Descanso", Icon: Coffee, dot: "bg-info animate-pulse" };
    return { label: "Rodando", Icon: Play, dot: "bg-success animate-pulse" };
  }
  if (t.status === "paused") return { label: "Pausado", Icon: Pause, dot: "bg-warning" };
  return { label: "Pronto", Icon: TimerIcon, dot: "bg-base-content/30" };
}

function TimerCardBase({
  timer: t,
  d,
  size,
  index,
  total,
  justDone,
  globalMuted,
  onToggle,
  onReset,
  onLap,
  onEdit,
  onRename,
  onDuplicate,
  onRemove,
  onMove,
  onPatch,
  onSound,
  canDuplicate,
  dragHandle,
}: Props) {
  const reduce = useReducedMotion();
  const c = COLOR_META[t.color];
  const KindIcon = KIND_ICON[t.kind];
  const st = statusOf(t, d);
  const running = t.status === "running";
  const done = t.status === "done";
  const sizeEff: CardSize = t.expanded && size !== "hero" ? "large" : size;
  const compact = sizeEff === "compact";
  const time = t.kind === "stopwatch" ? formatStopwatch(d.displayMs, !compact || d.displayMs < 60_000) : formatCountdown(d.displayMs);
  const lastLap = t.laps.length ? t.laps[t.laps.length - 1] - (t.laps[t.laps.length - 2] ?? 0) : null;
  const repLabel = t.kind === "interval" ? (t.repeat.count > 0 ? `${Math.min(d.rep, t.repeat.count)}/${t.repeat.count}` : `${d.rep} · ∞`) : null;
  const soundOn = t.sound.enabled;

  const colorRow = (
    <div className="px-2.5 py-2" role="group" aria-label="Cor de identificação">
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-base-content/45">Cor</p>
      <div className="flex flex-wrap gap-1.5">
        {COLORS.map((col: MultiColor) => (
          <button
            key={col}
            type="button"
            role="menuitemradio"
            aria-checked={t.color === col}
            aria-label={COLOR_META[col].label}
            title={COLOR_META[col].label}
            onClick={() => onPatch(t.id, { color: col })}
            className={cn(
              "size-7 rounded-full border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              COLOR_META[col].dot,
              t.color === col ? "scale-110 border-base-content" : "border-transparent hover:scale-110",
            )}
          />
        ))}
      </div>
    </div>
  );

  const menu: CardMenuItem[] = [
    { label: "Renomear", icon: <PencilLine />, onSelect: () => onRename(t.id) },
    { label: "Editar configurações", icon: <Settings2 />, onSelect: () => onEdit(t.id) },
    { custom: colorRow },
    "divider",
    { label: "Duplicar", icon: <Copy />, disabled: !canDuplicate, onSelect: () => onDuplicate(t.id) },
    { label: soundOn ? "Desativar sons" : "Ativar sons", icon: soundOn ? <BellOff /> : <Bell />, onSelect: () => onSound(t.id, !soundOn) },
    { label: t.expanded ? "Recolher" : "Expandir", icon: t.expanded ? <Minimize2 /> : <Maximize2 />, onSelect: () => onPatch(t.id, { expanded: !t.expanded }) },
    { label: t.inGroup ? "Tirar dos controles coletivos" : "Incluir nos controles coletivos", icon: t.inGroup ? <Link2Off /> : <Link2 />, onSelect: () => onPatch(t.id, { inGroup: !t.inGroup }) },
    "divider",
    { label: "Mover para antes", icon: <ArrowLeft />, disabled: index === 0, onSelect: () => onMove(t.id, index - 1) },
    { label: "Mover para depois", icon: <ArrowRight />, disabled: index === total - 1, onSelect: () => onMove(t.id, index + 1) },
    "divider",
    { label: "Remover", icon: <Trash2 />, danger: true, onSelect: () => onRemove(t.id) },
  ];

  return (
    <motion.article
      aria-label={`${t.name}: ${KIND_SHORT[t.kind]}, ${st.label.toLowerCase()}`}
      animate={justDone && !reduce ? { scale: [1, 1.025, 1] } : { scale: 1 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className={cn(
        "stage-paper relative flex h-full flex-col rounded-tl-[1.75rem] rounded-br-[1.75rem] rounded-tr-lg rounded-bl-lg border-2 bg-base-100 transition-[box-shadow,border-color] duration-300",
        done ? cn("border-base-content ring-4 ring-offset-2 ring-offset-base-200", c.ring) : running ? "stage-shadow border-base-content" : "border-base-300",
      )}
    >
      {/* faixa de cor */}
      <span aria-hidden className={cn("h-2 w-full shrink-0 rounded-tl-[1.6rem] rounded-tr-[0.4rem]", c.bar)} />

      <header className={cn("flex items-center gap-1.5", compact ? "px-2 pt-1.5" : "px-3 pt-2 sm:px-4")}>
        {dragHandle && (
          <button
            type="button"
            {...dragHandle}
            aria-label={`Reordenar ${t.name} (setas esquerda e direita)`}
            title="Arraste para reordenar"
            className="hidden size-8 shrink-0 cursor-grab touch-none place-items-center rounded-md text-base-content/35 hover:bg-base-content/5 hover:text-base-content active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-primary sm:grid"
          >
            <GripVertical size={16} />
          </button>
        )}
        <span aria-hidden className={cn("size-3 shrink-0 rounded-full", c.dot)} />
        <h3 className={cn("min-w-0 flex-1 truncate font-black tracking-tight", compact ? "text-sm" : "text-base sm:text-lg")} title={t.name}>
          {t.name}
        </h3>
        <button
          type="button"
          onClick={() => onPatch(t.id, { inGroup: !t.inGroup })}
          aria-pressed={t.inGroup}
          aria-label={t.inGroup ? `${t.name} participa dos controles coletivos` : `${t.name} fora dos controles coletivos`}
          title={t.inGroup ? "No grupo: segue os controles coletivos" : "Fora do grupo: só controle individual"}
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-primary",
            t.inGroup ? "text-base-content/70 hover:bg-base-content/10" : "bg-base-200 text-base-content/35 hover:text-base-content",
          )}
        >
          {t.inGroup ? <Link2 size={16} /> : <Link2Off size={16} />}
        </button>
        <CardMenu label={`Opções de ${t.name}`} items={menu} />
      </header>

      <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-base-content/55", compact ? "px-2.5" : "px-3 sm:px-4")}>
        <span className="inline-flex items-center gap-1">
          <KindIcon size={12} aria-hidden /> {KIND_SHORT[t.kind]}
        </span>
        <span aria-hidden>·</span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2 rounded-full", st.dot)} />
          {st.label}
        </span>
        {repLabel && (
          <>
            <span aria-hidden>·</span>
            <span>Rep {repLabel}</span>
          </>
        )}
        {(!soundOn || globalMuted) && <BellOff size={12} aria-label="Sem som" className="ml-auto text-base-content/40" />}
      </div>

      {/* tempo: o elemento principal */}
      <div className={cn("flex flex-1 flex-col items-center justify-center", compact ? "px-2 py-2" : sizeEff === "hero" ? "px-4 py-8 sm:py-12" : "px-3 py-4 sm:py-6")}>
        <span
          className={cn(
            "stage-display block whitespace-nowrap leading-none tabular-nums",
            TIME_SIZE[sizeEff],
            done ? c.text : t.kind === "interval" && d.phase === "rest" ? "text-info" : "text-base-content",
          )}
        >
          {time}
        </span>
        {done && (
          <span role="status" className={cn("mt-2 inline-flex items-center gap-1.5 rounded-tl-md rounded-br-md border-2 border-base-content bg-base-100 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em]", justDone && "stage-shadow-sm")}>
            <CheckCircle2 size={13} className="text-success" aria-hidden /> Tempo concluído
          </span>
        )}
        {t.kind === "stopwatch" && t.laps.length > 0 && !done && (
          <span className="mt-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-base-content/55">
            {t.laps.length} {t.laps.length === 1 ? "volta" : "voltas"} · última {formatStopwatch(lastLap ?? 0)}
          </span>
        )}
      </div>

      {/* progresso */}
      {d.progress != null && (
        <div className={cn(compact ? "px-2.5" : "px-3 sm:px-4")}>
          <div
            role="progressbar"
            aria-label={t.kind === "interval" && d.phase === "rest" ? "Progresso do descanso" : "Progresso"}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(d.progress * 100)}
            className="h-2.5 overflow-hidden rounded-full border border-base-content/15 bg-base-200"
          >
            <div className={cn("h-full rounded-full", d.phase === "rest" ? "bg-info" : c.bar)} style={{ width: `${d.progress * 100}%` }} />
          </div>
        </div>
      )}

      {/* voltas, quando expandido */}
      {t.expanded && t.kind === "stopwatch" && t.laps.length > 0 && (
        <ol className="mx-3 mt-3 max-h-40 overflow-y-auto rounded-lg border border-base-300 bg-base-200/50 p-2 font-mono text-xs tabular-nums sm:mx-4">
          {t.laps
            .map((v, i) => ({ v, i, split: v - (t.laps[i - 1] ?? 0) }))
            .reverse()
            .map(({ v, i, split }) => (
              <li key={i} className="flex justify-between gap-3 py-0.5">
                <span className="text-base-content/50">Volta {i + 1}</span>
                <span>{formatStopwatch(split)}</span>
                <span className="text-base-content/50">{formatStopwatch(v)}</span>
              </li>
            ))}
        </ol>
      )}

      {/* controles */}
      <div className={cn("flex items-center justify-center", compact ? "gap-2 p-2" : "gap-3 p-3 sm:gap-4 sm:p-4")}>
        <button
          type="button"
          onClick={() => onReset(t.id)}
          disabled={t.status === "idle"}
          aria-label={`Reiniciar ${t.name}`}
          title="Reiniciar"
          className={cn(
            "grid shrink-0 place-items-center rounded-full text-base-content/70 transition-colors hover:bg-base-content/10 hover:text-base-content focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-30",
            compact ? "size-10" : "size-12",
            done && "bg-base-content text-base-100 hover:bg-base-content/85 hover:text-base-100",
          )}
        >
          <RotateCcw size={compact ? 18 : 20} />
        </button>

        <button
          type="button"
          onClick={() => onToggle(t.id)}
          disabled={done}
          aria-label={running ? `Pausar ${t.name}` : t.status === "paused" ? `Retomar ${t.name}` : `Iniciar ${t.name}`}
          title={done ? "Reinicie para usar de novo" : running ? "Pausar" : t.status === "paused" ? "Retomar" : "Iniciar"}
          className={cn(
            "stage-shadow stage-press grid shrink-0 place-items-center rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border-2 border-base-content disabled:opacity-30 disabled:shadow-none",
            compact ? "h-12 w-16" : sizeEff === "hero" ? "h-20 w-28" : "h-16 w-20",
            running ? "bg-accent text-accent-content" : "bg-primary text-primary-content",
          )}
        >
          {running ? (
            <Pause size={compact ? 22 : 30} strokeWidth={2.5} fill="currentColor" />
          ) : (
            <Play size={compact ? 22 : 30} strokeWidth={2.5} fill="currentColor" className="translate-x-0.5" />
          )}
        </button>

        {t.kind === "stopwatch" ? (
          <button
            type="button"
            onClick={() => onLap(t.id)}
            disabled={!running}
            aria-label={`Registrar volta em ${t.name}`}
            title="Registrar volta"
            className={cn(
              "grid shrink-0 place-items-center rounded-full text-base-content/70 transition-colors hover:bg-base-content/10 hover:text-base-content focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-30",
              compact ? "size-10" : "size-12",
            )}
          >
            <Flag size={compact ? 18 : 20} />
          </button>
        ) : (
          <span aria-hidden className={compact ? "size-10" : "size-12"} />
        )}
      </div>
    </motion.article>
  );
}

export const TimerCard = memo(TimerCardBase);
