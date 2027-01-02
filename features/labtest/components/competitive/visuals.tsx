// Ícone e cor de cada competição/modalidade do registry (o registry guarda só
// nomes, para continuar puro e testável).

import { Blocks, Cog, LifeBuoy, Palette, Trophy, type LucideIcon } from "lucide-react";
import type { CompetitionIcon, CompetitionTone } from "@/features/labtest/competitions/registry";

export const COMPETITION_ICONS: Record<CompetitionIcon, LucideIcon> = {
  trophy: Trophy,
  lego: Blocks,
  rescue: LifeBuoy,
  palette: Palette,
  gear: Cog,
};

// Classes completas (o Tailwind precisa enxergá-las).
export const TONE_CLASSES: Record<CompetitionTone, { chip: string; soft: string; ring: string; text: string }> = {
  primary: { chip: "bg-primary text-primary-content", soft: "bg-primary/8", ring: "border-primary ring-primary/15", text: "text-primary" },
  secondary: { chip: "bg-secondary text-secondary-content", soft: "bg-secondary/8", ring: "border-secondary ring-secondary/15", text: "text-secondary" },
  accent: { chip: "bg-accent text-accent-content", soft: "bg-accent/15", ring: "border-accent ring-accent/25", text: "text-accent-content" },
  info: { chip: "bg-info text-info-content", soft: "bg-info/8", ring: "border-info ring-info/15", text: "text-info" },
};
