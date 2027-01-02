// ---------------------------------------------------------------------------
// Registry de competições do LabTest (modo Competitivo).
//
// Fonte única de competições, modalidades, protocolos e regulamentos. Telas,
// actions e análises consultam este arquivo — não espalhe `if (competição ===
// …)` pelo código.
//
// Nova competição (FRC, WRO…): crie `competitions/<id>/` com os protocolos,
// acrescente a entrada em COMPETITIONS e, se houver partida, o regulamento em
// RULESETS. Nada no LabTest Core precisa mudar. Não registre competição sem
// protocolo funcional (o registry não mostra cartões vazios).
// ---------------------------------------------------------------------------

import type { ProtocolDefinition, RulesetDefinition } from "@/features/labtest/core/types";
import { FLL_CHALLENGE_PROTOCOLS } from "./fll/challenge";
import { FLL_FUTURE_EDITION_PROTOCOLS } from "./fll/future-edition";
import { OBR_RESCUE_PROTOCOLS } from "./obr/rescue";
import { OBR_ARTISTIC_PROTOCOLS } from "./obr/artistic";
import { FTC_PROTOCOLS, FTC_RULESETS } from "./ftc/main";

export type CompetitionIcon = "trophy" | "lego" | "rescue" | "palette" | "gear";
export type CompetitionTone = "primary" | "secondary" | "accent" | "info";

export interface ModalityDefinition {
  /** Id estável dentro da competição. */
  id: string;
  name: string;
  description: string;
  /** "new" = disponível e destacada como novidade. */
  availability: "available" | "new";
  icon: CompetitionIcon;
  tone: CompetitionTone;
  /** Reconhece a liga do usuário (tabela `leagues`) desta modalidade. */
  leaguePattern: RegExp;
  /** Exclui ligas que casam com o padrão mas são de outra modalidade. */
  leagueExclude?: RegExp;
  /** Temporadas conhecidas (rótulos), quando aplicável. */
  seasons?: string[];
  protocols: ProtocolDefinition[];
}

export interface CompetitionDefinition {
  id: string;
  name: string;
  shortName: string;
  description: string;
  icon: CompetitionIcon;
  tone: CompetitionTone;
  modalities: ModalityDefinition[];
}

export const COMPETITIONS: CompetitionDefinition[] = [
  {
    id: "fll",
    name: "FIRST LEGO League",
    shortName: "FLL",
    description: "Missões na mesa, rounds de 2:30 e confiabilidade de acessórios.",
    icon: "lego",
    tone: "primary",
    modalities: [
      {
        id: "challenge",
        name: "FLL Challenge",
        description: "Missões, saídas e rounds da temporada, com a pontuação oficial.",
        availability: "available",
        icon: "lego",
        tone: "primary",
        leaguePattern: /\bfll\b|lego league|\bchallenge\b/i,
        leagueExclude: /future|tech challenge|\bftc\b/i,
        seasons: ["Masterpiece", "Submerged", "Unearthed"],
        protocols: FLL_CHALLENGE_PROTOCOLS,
      },
      {
        id: "future-edition",
        name: "FLL Future Edition",
        description: "Missões, sequências, cooperação e partidas, com o catálogo próprio da Future Edition.",
        availability: "available",
        icon: "lego",
        tone: "secondary",
        leaguePattern: /future/i,
        protocols: FLL_FUTURE_EDITION_PROTOCOLS,
      },
    ],
  },
  {
    id: "obr",
    name: "Olimpíada Brasileira de Robótica",
    shortName: "OBR",
    description: "Resgate na arena e apresentações da Robótica Artística.",
    icon: "rescue",
    tone: "info",
    modalities: [
      {
        id: "rescue",
        name: "OBR Resgate",
        description: "Rodadas completas na mesa, com cada falha ligada ao elemento da pista (gap, rampa, vítimas…).",
        availability: "available",
        icon: "rescue",
        tone: "info",
        leaguePattern: /\bobr\b|olimp[ií]ada brasileira de rob[oó]tica/i,
        leagueExclude: /art[ií]stica/i,
        protocols: OBR_RESCUE_PROTOCOLS,
      },
      {
        id: "artistic",
        name: "OBR Artística",
        description: "Ensaios de cena, sincronização, transições, palco e simulação da apresentação.",
        availability: "new",
        icon: "palette",
        tone: "accent",
        leaguePattern: /\bobr\b|olimp[ií]ada brasileira de rob[oó]tica/i,
        // Liga só do Resgate não libera a Artística (e vice-versa, acima).
        leagueExclude: /resgate|rescue/i,
        protocols: OBR_ARTISTIC_PROTOCOLS,
      },
    ],
  },
  {
    id: "ftc",
    name: "FIRST Tech Challenge",
    shortName: "FTC",
    description: "Autônomo, TeleOp, ciclos, partidas e treino com a aliança.",
    icon: "gear",
    tone: "secondary",
    modalities: [
      {
        id: "main",
        name: "FTC",
        description: "Autônomo, TeleOp, ciclos, objetivos e partidas da temporada, com a aliança.",
        availability: "new",
        icon: "gear",
        tone: "secondary",
        leaguePattern: /\bftc\b|tech challenge/i,
        seasons: ["BIOBUZZ"],
        protocols: FTC_PROTOCOLS,
      },
    ],
  },
];

export const RULESETS: RulesetDefinition[] = [...FTC_RULESETS];

/* ------------------------------------------------------------- consultas */

const PROTOCOLS = new Map<string, ProtocolDefinition>(
  COMPETITIONS.flatMap((c) => c.modalities.flatMap((m) => m.protocols.map((p) => [p.id, p] as const))),
);

export function getCompetition(id: string | null | undefined): CompetitionDefinition | null {
  return COMPETITIONS.find((c) => c.id === id) ?? null;
}

export function getModality(
  competitionId: string | null | undefined,
  modalityId: string | null | undefined,
): ModalityDefinition | null {
  return getCompetition(competitionId)?.modalities.find((m) => m.id === modalityId) ?? null;
}

/** Protocolo pelo id estável (inclui os de expansão posterior). */
export function getProtocol(id: string | null | undefined): ProtocolDefinition | null {
  return (id && PROTOCOLS.get(id)) || null;
}

/** Protocolos que a interface pode oferecer (sem os de expansão posterior). */
export function availableProtocols(modality: ModalityDefinition): ProtocolDefinition[] {
  return modality.protocols.filter((p) => p.status === "available");
}

export function getRuleset(id: string | null | undefined): RulesetDefinition | null {
  return RULESETS.find((r) => r.id === id) ?? null;
}

/** Modalidades que correspondem a uma liga cadastrada (código + nome). */
export function modalitiesForLeague(league: { code: string; name: string }): { competition: CompetitionDefinition; modality: ModalityDefinition }[] {
  // Códigos e nomes vêm do cadastro e podem ter espaços/tabulações sobrando.
  const text = `${league.code ?? ""} ${league.name ?? ""}`.replace(/\s+/g, " ").trim();
  return COMPETITIONS.flatMap((competition) =>
    competition.modalities
      .filter((m) => m.leaguePattern.test(text) && !(m.leagueExclude?.test(text) ?? false))
      .map((modality) => ({ competition, modality })),
  );
}

/** Todas as modalidades, em ordem, com a competição de cada uma. */
export function allModalities() {
  return COMPETITIONS.flatMap((competition) =>
    competition.modalities.map((modality) => ({ competition, modality })),
  );
}
