import {
  Award as AwardIcon,
  Clapperboard,
  Compass,
  Cpu,
  Crown,
  Gavel,
  Handshake,
  Lightbulb,
  Medal,
  Megaphone,
  PenTool,
  Sprout,
  Star,
  Trophy,
  type LucideIcon,
} from "lucide-react";

import type { AwardCategory, AwardIconKey, PortfolioNeed } from "@/features/leagues/ftc/awards/lib/awards";

export const AWARD_ICONS: Record<AwardIconKey, LucideIcon> = {
  inspire: Crown,
  think: Lightbulb,
  connect: Handshake,
  reach: Megaphone,
  sustain: Sprout,
  innovate: Star,
  control: Cpu,
  design: PenTool,
  judges: Gavel,
  winning: Trophy,
  finalist: Medal,
  leadership: AwardIcon,
  compass: Compass,
  animation: Clapperboard,
};

/** Tile do ícone por categoria (classes literais para o Tailwind encontrar). */
export const CATEGORY_TILE: Record<AwardCategory, string> = {
  inspire: "bg-primary text-primary-content",
  mci: "bg-secondary text-secondary-content",
  ta: "bg-success text-success-content",
  documentation: "bg-accent text-accent-content",
  judges: "bg-warning text-warning-content",
  alliance: "bg-info text-info-content",
  individual: "bg-base-content text-base-100",
  global: "bg-neutral text-neutral-content",
};

export const PORTFOLIO_LABEL: Record<PortfolioNeed, string | null> = {
  required: "Portfólio obrigatório",
  "not-required": "Sem portfólio",
  "not-applicable": null,
};
