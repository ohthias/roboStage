import type { LeagueKey } from "@/features/thinklab/types";

/**
 * Ligas do perfil → coleções do ThinkLab. "OBR" sem modalidade libera as duas.
 * `resolveProfileKey` não serve aqui: ele trata do acesso ao LabTest e não conhece WRO nem FRC.
 */
export function leagueKeys(leagues: { code: string; name: string }[]): LeagueKey[] {
  const out = new Set<LeagueKey>();
  for (const l of leagues) {
    const s = `${l.code} ${l.name}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/\bftc\b|tech challenge/.test(s)) out.add("ftc");
    else if (/\bfrc\b|robotics competition/.test(s)) out.add("frc");
    else if (/\bwro\b|world robot olympiad/.test(s)) out.add("wro");
    else if (/\bfll|lego league/.test(s)) out.add("fll");
    else if (/\bobr\b|olimpiada brasileira de robotica/.test(s)) {
      const art = /artistic/.test(s);
      const rescue = /resgate/.test(s);
      if (art || !rescue) out.add("obr-artistica");
      if (rescue || !art) out.add("obr-resgate");
    }
  }
  return [...out];
}
