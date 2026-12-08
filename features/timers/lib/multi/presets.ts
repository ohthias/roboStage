import type { LucideIcon } from "lucide-react";
import { ClipboardCheck, Cog, Grid2x2, Swords, Timer, Bot } from "lucide-react";
import type { TimerTemplate } from "./types";

/* Modelos de painel: só configuração inicial, tudo editável depois. */

const S = 1000;
const M = 60 * S;

const cd = (name: string, durationMs: number, color: TimerTemplate["color"], warnAtMs = 10 * S): TimerTemplate => ({
  name,
  color,
  kind: "countdown",
  durationMs,
  repeat: { count: 1, restMs: 0 },
  sound: { enabled: true, warnAtMs },
});

const sw = (name: string, color: TimerTemplate["color"]): TimerTemplate => ({
  name,
  color,
  kind: "stopwatch",
  durationMs: 0,
  repeat: { count: 1, restMs: 0 },
  sound: { enabled: true, warnAtMs: 0 },
});

export type MultiPreset = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  timers: TimerTemplate[];
};

export const MULTI_PRESETS: MultiPreset[] = [
  {
    id: "duelo",
    title: "Duelo de pilotos",
    description: "Dois timers independentes de 2 minutos.",
    icon: Swords,
    timers: [cd("Piloto 1", 2 * M, "primary", 30 * S), cd("Piloto 2", 2 * M, "info", 30 * S)],
  },
  {
    id: "mecanismos",
    title: "Treino de mecanismos",
    description: "Três cronômetros: Intake, Outtake e Ciclo completo.",
    icon: Cog,
    timers: [sw("Intake", "success"), sw("Outtake", "accent"), sw("Ciclo completo", "primary")],
  },
  {
    id: "estacoes",
    title: "Estações de treinamento",
    description: "Quatro contagens regressivas de 5 minutos.",
    icon: Grid2x2,
    timers: [
      cd("Estação 1", 5 * M, "primary", M),
      cd("Estação 2", 5 * M, "info", M),
      cd("Estação 3", 5 * M, "success", M),
      cd("Estação 4", 5 * M, "accent", M),
    ],
  },
  {
    id: "preparacao",
    title: "Preparação de partida",
    description: "Revisão, preparação e organização da equipe.",
    icon: ClipboardCheck,
    timers: [cd("Revisão do robô", 5 * M, "info", M), cd("Preparação", 3 * M, "warning", 30 * S), cd("Organização da equipe", 2 * M, "secondary", 30 * S)],
  },
  {
    id: "autonomous",
    title: "Autonomous",
    description: "Dois timers de 30 segundos.",
    icon: Bot,
    timers: [cd("Autonomous 1", 30 * S, "primary", 5 * S), cd("Autonomous 2", 30 * S, "info", 5 * S)],
  },
  {
    id: "livre",
    title: "Painel livre",
    description: "Um cronômetro para começar do zero.",
    icon: Timer,
    timers: [sw("Timer 01", "primary")],
  },
];

/** Atalhos de duração. */
export const DURATION_SHORTCUTS = [30 * S, M, 2 * M, 5 * M];

/** Atalhos para criar repetições sem digitar. */
export const INTERVAL_SHORTCUTS: { label: string; durationMs: number; count: number; restMs: number }[] = [
  { label: "30 s × 5", durationMs: 30 * S, count: 5, restMs: 0 },
  { label: "1 min × 3 · 15 s descanso", durationMs: M, count: 3, restMs: 15 * S },
  { label: "2 min × 4 · 30 s descanso", durationMs: 2 * M, count: 4, restMs: 30 * S },
  { label: "1 min contínuo", durationMs: M, count: 0, restMs: 0 },
];

export const REST_SHORTCUTS = [0, 10 * S, 15 * S, 30 * S, M];
export const WARN_SHORTCUTS = [0, 5 * S, 10 * S, 30 * S, M];
