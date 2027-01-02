import { COMPETICOES } from "@/features/leagues/shared/lib/competicoes";
import { resolveLeagueBrandKey, type LeagueBrandKey } from "@/features/leagues/shared/lib/league-branding";

/**
 * Ligas que já têm implementação no RoboStage (as competições registradas em
 * `COMPETICOES`: FLL, FTC, OBR, WRO e FRC). O catálogo do banco pode ter outras linhas
 * (VEX…); elas ficam fora de "Ligas e competições" até ganharem
 * página, ferramentas e perfil próprios.
 */
export type CompetitionKey = keyof typeof COMPETICOES;

const BRAND_TO_COMPETITION: Partial<Record<LeagueBrandKey, CompetitionKey>> = {
  fll: "fll",
  "fll-future": "fll",
  ftc: "ftc",
  obr: "obr",
  "obr-resgate": "obr",
  "obr-artistica": "obr",
  wro: "wro",
  frc: "frc",
};

/** Competição implementada a que a liga pertence, ou `null` se ainda não existe no RoboStage. */
export function competitionOf(league: { code: string; name: string }): CompetitionKey | null {
  const key = BRAND_TO_COMPETITION[resolveLeagueBrandKey(league)];
  return key && Object.prototype.hasOwnProperty.call(COMPETICOES, key) ? key : null;
}

/** Página pública da competição (`/fll`, `/ftc`, `/obr`, `/wro`, `/frc`). */
export const competitionHref = (key: CompetitionKey) => `/${key}`;

/** Termos que marcam uma notícia do NECTA como sendo da competição (tags e categoria). */
export function competitionNewsTerms(key: CompetitionKey): string[] {
  const { nome, full } = COMPETICOES[key];
  return [key, nome.toLowerCase(), full.toLowerCase()];
}
