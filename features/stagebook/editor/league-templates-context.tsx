"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { leagueTemplateGroups, type LeagueTemplateGroup, type TemplateLeague } from "./league-templates";
import type { DocTemplate } from "./templates";

type Value = { groups: LeagueTemplateGroup[]; templates: DocTemplate[]; hasLeagues: boolean };

const EMPTY: Value = { groups: [], templates: [], hasLeagues: false };
const LeagueTemplatesContext = createContext<Value>(EMPTY);

/**
 * Entrega os modelos das ligas ativas para a home de Documentos, a galeria da
 * página vazia e o menu "/". Fora do provider (editor usado em outro lugar),
 * só os modelos gerais aparecem.
 */
export function LeagueTemplatesProvider({ leagues, children }: { leagues: TemplateLeague[]; children: ReactNode }) {
  const value = useMemo<Value>(() => {
    const groups = leagueTemplateGroups(leagues);
    return { groups, templates: groups.flatMap((g) => g.templates), hasLeagues: leagues.length > 0 };
  }, [leagues]);
  return <LeagueTemplatesContext.Provider value={value}>{children}</LeagueTemplatesContext.Provider>;
}

export function useLeagueTemplates() {
  return useContext(LeagueTemplatesContext);
}
