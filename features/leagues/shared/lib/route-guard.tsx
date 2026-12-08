import "server-only";

import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { isCompetitionRouteAllowed, type CompetitionRoutePattern } from "./routes";

type GuardProps = {
  children: ReactNode;
  params: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Layout de servidor que devolve 404 (status 404, não página vazia com 200)
 * quando a rota não existe para a competição ou o parâmetro não é válido.
 *
 * Fica em `layout.tsx` porque boa parte das páginas é "use client" e não
 * pode chamar `notFound()` antes de renderizar. Uso:
 *
 * ```ts
 * // app/(public)/[competicao]/quickbrick/heatmap/layout.tsx
 * export default competitionRouteLayout("quickbrick/heatmap");
 * ```
 */
export function competitionRouteLayout(pattern: CompetitionRoutePattern) {
  async function CompetitionRouteGuard({ children, params }: GuardProps) {
    const { competicao, ...rest } = await params;
    if (!isCompetitionRouteAllowed(String(competicao ?? ""), pattern, rest)) notFound();
    return children;
  }
  CompetitionRouteGuard.displayName = `CompetitionRouteGuard(${pattern || "home"})`;
  return CompetitionRouteGuard;
}

/** Guarda das pastas de uma liga só (`(fll)`, `(ftc)`, `(obr)`). */
export function leagueOnlyLayout(league: string) {
  async function LeagueOnlyGuard({ children, params }: GuardProps) {
    const { competicao } = await params;
    if (competicao !== league) notFound();
    return children;
  }
  LeagueOnlyGuard.displayName = `LeagueOnlyGuard(${league})`;
  return LeagueOnlyGuard;
}
