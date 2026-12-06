"use client";

import { createContext, useContext } from "react";
import type { EventAnalytics, EventBundle } from "@/features/quickscout/lib/types";

export type SectionKey = "visao" | "equipe" | "partidas" | "ranking" | "equipes" | "analises" | "aliancas" | "playoffs" | "premiacoes";

export type HubContext = {
  bundle: EventBundle;
  analytics: EventAnalytics | null;
  analyticsLoading: boolean;
  /** Equipe escolhida (se estiver inscrita neste evento). */
  team?: number;
  /** Equipe escolhida nas preferências (pode não estar neste evento). */
  prefTeam?: number;
  setTeam: (n: number | undefined, name?: string) => void;
  openTeam: (n: number) => void;
  goto: (s: SectionKey, extra?: Record<string, string | undefined>) => void;
  compare: number[];
  toggleCompare: (n: number) => void;
  teamName: (n: number) => string | undefined;
  now: number;
};

export const Hub = createContext<HubContext | null>(null);

export function useHub() {
  const ctx = useContext(Hub);
  if (!ctx) throw new Error("useHub fora da central da competição");
  return ctx;
}
