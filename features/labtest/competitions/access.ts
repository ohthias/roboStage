// ---------------------------------------------------------------------------
// Acesso do Competitivo pelas ligas da conta (Ligas e Competições):
//
// - Só aparecem as competições/modalidades das ligas ativas do usuário.
// - Quem PARTICIPA da liga vê todos os protocolos.
// - Quem só ACOMPANHA (interessado) vê os protocolos de entrada, para
//   conhecer a competição; os demais aparecem bloqueados, com o convite para
//   marcar participação.
//
// Testes que já existem continuam abrindo e recebendo execuções: o limite vale
// para criar testes novos. Puro (sem React nem banco): servidor e cliente usam.
// ---------------------------------------------------------------------------

import type { ProtocolDefinition } from "@/features/labtest/core/types";
import { COMPETITIONS, availableProtocols, modalitiesForLeague, type ModalityDefinition } from "./registry";

export type LeagueAccess = "participant" | "follower";

/** Acesso por modalidade ("competição/modalidade"). Ausente = liga não ativa. */
export type CompetitiveAccess = Record<string, LeagueAccess>;

/** Protocolos liberados para quem acompanha a liga (o primeiro contato com ela). */
export const FOLLOWER_PROTOCOLS = new Set([
  "fll.challenge.single-mission",
  "fll.challenge.full-round",
  "fll.future-edition.single-mission",
  "fll.future-edition.match",
  "obr.rescue.full-course",
  "obr.artistic.scene",
  "obr.artistic.full-rehearsal",
  "ftc.main.autonomous",
  "ftc.main.teleop",
]);

export const ACCESS_LABEL: Record<LeagueAccess, string> = {
  participant: "Participando",
  follower: "Acompanhando",
};

export type LeagueRelationRow = { code: string | null; name: string | null; relationType: string };

/** Ligas da conta → acesso por modalidade. Participar vale mais que acompanhar. */
export function accessFromLeagues(rows: LeagueRelationRow[]): CompetitiveAccess {
  const out: CompetitiveAccess = {};
  for (const row of rows) {
    const level: LeagueAccess = row.relationType === "participante" ? "participant" : "follower";
    for (const m of modalitiesForLeague({ code: row.code ?? "", name: row.name ?? "" })) {
      const key = `${m.competition.id}/${m.modality.id}`;
      if (out[key] !== "participant") out[key] = level;
    }
  }
  return out;
}

export function protocolAllowed(protocol: ProtocolDefinition, access: LeagueAccess | undefined): boolean {
  if (!access) return false;
  return access === "participant" || FOLLOWER_PROTOCOLS.has(protocol.id);
}

/** Protocolos da modalidade separados em liberados e bloqueados (só para quem acompanha). */
export function protocolsFor(modality: ModalityDefinition, access: LeagueAccess | undefined) {
  const all = availableProtocols(modality);
  return {
    allowed: all.filter((p) => protocolAllowed(p, access)),
    locked: access ? all.filter((p) => !protocolAllowed(p, access)) : [],
  };
}

/** Modalidades ativas na conta, na ordem do registry. */
export function activeModalities(access: CompetitiveAccess) {
  return COMPETITIONS.flatMap((competition) =>
    competition.modalities
      .filter((modality) => access[`${competition.id}/${modality.id}`])
      .map((modality) => ({
        competition,
        modality,
        key: `${competition.id}/${modality.id}`,
        access: access[`${competition.id}/${modality.id}`],
      })),
  );
}
