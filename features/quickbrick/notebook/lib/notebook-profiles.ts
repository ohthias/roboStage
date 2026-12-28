import type { QuickbrickProfile } from "@/features/stagebook/lib/league-features";
import type { DiagramKind } from "./notebook";

/** Diagramas de cada perfil, na ordem em que aparecem em "Novo diagrama". */
export const PROFILE_DIAGRAMS: Record<QuickbrickProfile, readonly DiagramKind[]> = {
  fll: ["estrategia", "tabela-missoes", "swot-missoes", "heatmap", "matriz-risco", "swot"],
  "obr-resgate": ["arena-resgate", "mapa-falhas", "desafios-resgate", "plano-rodada", "nota-nacional", "matriz-risco", "swot"],
};

export const PROFILE_LABEL: Record<QuickbrickProfile, string> = {
  fll: "FLL Challenge",
  "obr-resgate": "OBR Resgate",
};

/** Temporadas de cada perfil. A primeira é a atual (padrão). */
export type NotebookSeason = { id: string; name: string };

export const PROFILE_SEASONS: Record<QuickbrickProfile, readonly NotebookSeason[]> = {
  fll: [
    { id: "bioglow", name: "Bioglow (2026/27)" },
    { id: "unearthed", name: "Unearthed (2025/26)" },
    { id: "submerged", name: "Submerged (2024/25)" },
  ],
  "obr-resgate": [
    { id: "obr-2026", name: "OBR 2026" },
    { id: "obr-2025", name: "OBR 2025" },
  ],
};

export const seasonsFor = (profile: QuickbrickProfile | null | undefined) => PROFILE_SEASONS[profile ?? "fll"];
export const defaultSeason = (profile: QuickbrickProfile | null | undefined) => seasonsFor(profile)[0].id;

/** O diagrama existe só neste perfil (aparece como "Exclusivo"). */
export function isExclusiveDiagram(kind: DiagramKind, profile: QuickbrickProfile) {
  return (
    PROFILE_DIAGRAMS[profile].includes(kind) &&
    (Object.keys(PROFILE_DIAGRAMS) as QuickbrickProfile[]).every((p) => p === profile || !PROFILE_DIAGRAMS[p].includes(kind))
  );
}

export function diagramAllowed(kind: DiagramKind, profile: QuickbrickProfile | null | undefined) {
  return Boolean(profile && PROFILE_DIAGRAMS[profile].includes(kind));
}

/** A temporada vale para o perfil? Senão, volta a atual do perfil. */
export function seasonForProfile(season: string | null | undefined, profile: QuickbrickProfile | null | undefined) {
  const list = seasonsFor(profile);
  return list.some((s) => s.id === season) ? (season as string) : list[0].id;
}
