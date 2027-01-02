import type { PublicFile } from "@/lib/assets";
/** Uma temporada na lista do pontuador (FLL, WRO e FRC). */
export type ScoreSeason = {
  slug: string;
  title: string;
  description: string;
  /** "2026–2027", "2025". */
  period: string;
  accent: "primary" | "secondary" | "accent";
  /** Logo da temporada. Sem ele, a capa mostra `mark` em letra grande. */
  image?: PublicFile;
  mark?: string;
  current?: boolean;
  /** Ainda sem pontuador: o cartão leva a outra página. */
  soon?: { href: string; label: string };
};
