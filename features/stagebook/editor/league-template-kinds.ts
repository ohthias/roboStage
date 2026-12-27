/**
 * Tipo de liga dos modelos de documento e os ids dos modelos de cada tipo.
 * Separado de `league-templates.ts` de propósito: aquele arquivo monta o
 * conteúdo Lexical (nós do editor, que são componentes do navegador), e quem
 * só precisa saber QUANTOS modelos uma liga tem (a Bancada, no servidor) não
 * pode puxar o editor junto.
 */
import { resolveProfileKey } from "@/features/stagebook/lib/league-features";

export type LeagueTemplateKind =
  | "fll"
  | "fll-future"
  | "ftc"
  | "obr"
  | "obr-resgate"
  | "obr-artistica"
  | "generic";

export function templateKindOf(league: { code: string; name: string }): LeagueTemplateKind {
  const profile = resolveProfileKey({ code: league.code.trim(), name: league.name.trim() });
  if (profile === "obr" || profile === "obr-resgate" || profile === "obr-artistica") {
    const text = `${league.code} ${league.name}`.toLowerCase();
    if (/art[ií]stic/.test(text)) return "obr-artistica";
    return profile;
  }
  return profile;
}

/** Modelos de cada tipo de liga, na ordem em que aparecem. */
export const KIND_TEMPLATES: Record<LeagueTemplateKind, string[]> = {
  fll: ["fll-projeto-inovacao", "fll-design-robo", "fll-robot-game", "fll-sala-avaliacao"],
  "fll-future": ["fe-projeto", "fe-design-engenharia", "fe-plano-partida"],
  ftc: ["ftc-portfolio", "ftc-registro-mecanismo", "ftc-estrategia-partida", "ftc-scouting"],
  "obr-resgate": ["obr-registro-rodada", "obr-calibracao-sensores", "obr-ficha-robo", "obr-estudo-teorica"],
  "obr-artistica": ["obr-artistica-roteiro", "obr-artistica-recursos", "obr-artistica-entrevista", "obr-estudo-teorica"],
  // OBR sem modalidade no nome: as duas práticas e a teórica.
  obr: ["obr-registro-rodada", "obr-artistica-roteiro", "obr-artistica-recursos", "obr-estudo-teorica"],
  generic: ["liga-plano-competicao", "liga-registro-treino"],
};
