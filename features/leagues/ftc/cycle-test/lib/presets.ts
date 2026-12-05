/**
 * Cycle Test — presets, modalidades, categorias de falha e formatação.
 * Os presets só identificam e organizam as sessões: não mudam o cálculo.
 */
import type { CycleConfig, CyclePrefs, TestMode, TestType } from "../types";

export const TEST_TYPES: readonly { value: TestType; label: string; hint: string }[] = [
  { value: "full-cycle", label: "Ciclo completo", hint: "Da coleta até a entrega, voltando ao ponto de partida." },
  { value: "intake", label: "Intake", hint: "Tempo para coletar e prender o elemento." },
  { value: "outtake", label: "Outtake", hint: "Tempo para posicionar e entregar o elemento." },
  { value: "drive", label: "Deslocamento", hint: "Trajetos entre pontos da arena." },
  { value: "mechanism", label: "Mecanismo", hint: "Um movimento isolado: braço, elevador, garra." },
  { value: "driver", label: "Piloto", hint: "Treino de pilotagem e repetição de comandos." },
  { value: "custom", label: "Personalizado", hint: "Qualquer outro teste da equipe." },
];

export const TEST_MODES: readonly { value: TestMode; label: string; hint: string }[] = [
  { value: "free", label: "Livre", hint: "Ciclos ilimitados até finalizar." },
  { value: "time", label: "Por tempo", hint: "Quantos ciclos cabem na janela de tempo." },
  { value: "reps", label: "Por repetição", hint: "Uma quantidade fixa de tentativas, falhas incluídas." },
];

export const DURATION_PRESETS_MS = [30_000, 60_000, 120_000] as const;
export const REPETITION_PRESETS = [5, 10, 15, 20] as const;

export const FAILURE_CATEGORIES: readonly { id: string; label: string }[] = [
  { id: "intake", label: "Falha na coleta" },
  { id: "delivery", label: "Falha na entrega" },
  { id: "lost", label: "Elemento perdido" },
  { id: "code", label: "Erro de programação" },
  { id: "drive", label: "Erro de movimentação" },
  { id: "mechanical", label: "Falha mecânica" },
  { id: "comms", label: "Falha de comunicação" },
  { id: "operator", label: "Erro de operação" },
  { id: "other", label: "Outro" },
];

/** Limites para os campos personalizados (evita valores absurdos). */
export const LIMITS = {
  minDurationMs: 5_000,
  maxDurationMs: 60 * 60_000,
  minReps: 1,
  maxReps: 500,
  minTargetMs: 100,
  maxTargetMs: 60 * 60_000,
  textMax: 120,
  notesMax: 2000,
} as const;

export const DEFAULT_CONFIG: CycleConfig = {
  name: "",
  type: "full-cycle",
  mode: "free",
  durationMs: 60_000,
  repetitions: 10,
  targetMs: null,
  pilot: "",
  robotVersion: "",
  notes: "",
};

export const DEFAULT_PREFS: CyclePrefs = {
  sound: true,
  wakeLock: true,
  customReasons: [],
  settingsOpen: false,
};

export function testTypeLabel(type: TestType): string {
  return TEST_TYPES.find((t) => t.value === type)?.label ?? "Teste";
}

export function modeLabel(mode: TestMode): string {
  return TEST_MODES.find((m) => m.value === mode)?.label ?? mode;
}

/** Nome legível de um motivo: categoria conhecida ou o próprio texto personalizado. */
export function reasonLabel(reason: string | undefined): string | null {
  if (!reason) return null;
  return FAILURE_CATEGORIES.find((c) => c.id === reason)?.label ?? reason;
}

/** Nome automático: "Ciclo completo · 05/12 14:32". */
export function autoSessionName(type: TestType, date: Date): string {
  const d = date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const t = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${testTypeLabel(type)} · ${d} ${t}`;
}

/** Resumo curto da modalidade: "Livre", "Por tempo · 1:00", "Por repetição · 10". */
export function modeSummary(config: Pick<CycleConfig, "mode" | "durationMs" | "repetitions">): string {
  if (config.mode === "time") return `Por tempo · ${formatClock(config.durationMs, false)}`;
  if (config.mode === "reps") return `Por repetição · ${config.repetitions}`;
  return "Livre";
}

/* ------------------------------------------------------------ formatação */

const pad = (n: number, size = 2) => String(n).padStart(size, "0");

/**
 * Relógio do cronômetro: "0:07.42", "1:05.30", "1:02:03.4". Arredonda para
 * baixo (um cronômetro nunca mostra um tempo que ainda não passou).
 */
export function formatClock(ms: number, withFraction = true): string {
  const safe = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(safe / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const cs = Math.floor((safe % 1000) / 10);
  const base = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  return withFraction ? `${base}.${pad(cs)}` : base;
}

/** Duração de uma tentativa para listas e indicadores: "7,42 s" ou "1:05,3". */
export function formatDuration(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "—";
  const safe = Math.max(0, ms);
  if (safe < 60_000) return `${(safe / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;
  const m = Math.floor(safe / 60_000);
  const s = (safe % 60_000) / 1000;
  return `${m}:${s.toLocaleString("pt-BR", { minimumIntegerDigits: 2, minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}

/** Diferença com sinal: "+0,35 s" / "−1,20 s". */
export function formatDelta(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "—";
  const sign = ms > 0 ? "+" : ms < 0 ? "−" : "±";
  return `${sign}${(Math.abs(ms) / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;
}

export function formatPercent(ratio: number | null | undefined, digits = 0): string {
  if (ratio == null || !Number.isFinite(ratio)) return "—";
  return `${(ratio * 100).toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`;
}

export function formatNumber(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

/** Lê "1:30", "90", "90s", "1,5" (segundos) e devolve ms; `null` se inválido. */
export function parseSecondsInput(text: string): number | null {
  const raw = text.trim().replace(/\s*s$/i, "");
  if (!raw) return null;
  const clock = /^(\d{1,3}):([0-5]?\d(?:[.,]\d+)?)$/.exec(raw);
  if (clock) {
    const ms = (Number(clock[1]) * 60 + Number(clock[2].replace(",", "."))) * 1000;
    return Number.isFinite(ms) ? Math.round(ms) : null;
  }
  const n = Number(raw.replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 1000);
}

/** Valor do campo de meta/duração a partir de ms: "12,5". */
export function secondsInputValue(ms: number | null): string {
  if (ms == null) return "";
  return (ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2, useGrouping: false });
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
