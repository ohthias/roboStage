import {
  Blocks,
  Cog,
  Cpu,
  Drama,
  GraduationCap,
  Lightbulb,
  MapPinned,
  Palette,
  Rocket,
  Route,
  Sparkles,
  Timer,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { asset } from "@/lib/assets";
import { resolveLeagueBrandKey } from "@/features/leagues/shared/lib/league-branding";

/**
 * Identidade de cada liga nos cards de "Ligas e competições".
 *
 * Uma competição pode ter mais de uma liga (FLL Challenge e Future Edition;
 * OBR Resgate e Artística), e cada liga tem a sua: ícone, par de cores do tema
 * (em classes literais para o Tailwind enxergar), logo, a sigla grande da faixa,
 * a edição/modalidade logo acima dela e três fichas curtas de formato.
 */
export type IdentityKey = "fll" | "fll-future" | "ftc" | "obr-resgate" | "obr-artistica" | "wro" | "frc";

export type CompetitionIdentity = {
  key: IdentityKey;
  icon: LucideIcon;
  /** Sigla grande da faixa (curta, sempre cabe). */
  mark: string;
  /** Edição ou modalidade, no kicker acima da sigla. */
  edition: string;
  /** Faixa do topo do card (cor do tema + cor do texto sobre ela). */
  band: string;
  /** Ícone e detalhes em cima de fundo claro. */
  ink: string;
  /** Borda e fundo suave para as fichas. */
  soft: string;
  /** Logo; `onDark` quando o arquivo é branco e pede placa escura. */
  logo: { src: string; width: number; height: number; onDark?: boolean };
  facts: { icon: LucideIcon; label: string }[];
};

const OBR_LOGO = { src: asset("/images/competitions/logo/obr-logo.png"), width: 213, height: 192 };

export const LEAGUE_IDENTITY: Record<IdentityKey, CompetitionIdentity> = {
  fll: {
    key: "fll",
    icon: Blocks,
    mark: "FLL",
    edition: "Challenge",
    band: "bg-primary text-primary-content",
    ink: "text-primary",
    soft: "border-primary/25 bg-primary/[0.06]",
    logo: { src: asset("/images/competitions/fll/FLLc_logo_white.png"), width: 300, height: 94, onDark: true },
    facts: [
      { icon: Blocks, label: "Robô de LEGO" },
      { icon: Timer, label: "2:30 na mesa" },
      { icon: Lightbulb, label: "Projeto de inovação" },
    ],
  },
  "fll-future": {
    key: "fll-future",
    icon: Rocket,
    mark: "FLL",
    edition: "Future Edition",
    band: "bg-success text-success-content",
    ink: "text-success",
    soft: "border-success/30 bg-success/[0.07]",
    logo: { src: asset("/images/seasons/fll/bioglow_logo_future_edition.webp"), width: 1726, height: 1225 },
    facts: [
      { icon: Users, label: "Alianças" },
      { icon: Cpu, label: "Novas tecnologias" },
      { icon: Rocket, label: "Missões interativas" },
    ],
  },
  ftc: {
    key: "ftc",
    icon: Cog,
    mark: "FTC",
    edition: "Tech Challenge",
    band: "bg-accent text-accent-content",
    ink: "text-accent",
    soft: "border-accent/30 bg-accent/[0.07]",
    logo: { src: asset("/images/seasons/ftc/biobuzz_logo.png"), width: 1726, height: 1227 },
    facts: [
      { icon: Users, label: "Partidas 2 × 2" },
      { icon: Timer, label: "2:30 por partida" },
      { icon: Cog, label: "Robô de médio porte" },
    ],
  },
  "obr-resgate": {
    key: "obr-resgate",
    icon: Route,
    mark: "OBR",
    edition: "Resgate",
    band: "bg-secondary text-secondary-content",
    ink: "text-secondary",
    soft: "border-secondary/30 bg-secondary/[0.07]",
    logo: OBR_LOGO,
    facts: [
      { icon: Route, label: "Robô autônomo" },
      { icon: GraduationCap, label: "Prática e teórica" },
      { icon: MapPinned, label: "Regional → nacional" },
    ],
  },
  "obr-artistica": {
    key: "obr-artistica",
    icon: Palette,
    mark: "OBR",
    edition: "Artística",
    band: "bg-info text-info-content",
    ink: "text-info",
    soft: "border-info/30 bg-info/[0.07]",
    logo: OBR_LOGO,
    facts: [
      { icon: Palette, label: "Robótica e arte" },
      { icon: Drama, label: "Apresentação ao vivo" },
      { icon: Sparkles, label: "Narrativa criativa" },
    ],
  },
  frc: {
    key: "frc",
    icon: Cog,
    mark: "FRC",
    edition: "Robotics Competition",
    band: "bg-secondary text-secondary-content",
    ink: "text-secondary",
    soft: "border-secondary/30 bg-secondary/[0.07]",
    logo: { src: asset("/images/competitions/logo/first-logo.png"), width: 256, height: 192 },
    facts: [
      { icon: Users, label: "Partidas 3 × 3" },
      { icon: Timer, label: "20 s de AUTO" },
      { icon: Cog, label: "Robô de grande porte" },
    ],
  },
  wro: {
    key: "wro",
    icon: Warehouse,
    mark: "WRO",
    edition: "World Robot Olympiad",
    band: "bg-info text-info-content",
    ink: "text-info",
    soft: "border-info/30 bg-info/[0.07]",
    logo: { src: asset("/images/competitions/logo/wro-brasil-logo.png"), width: 800, height: 217 },
    facts: [
      { icon: Users, label: "Equipes de 2 ou 3" },
      { icon: Blocks, label: "Quatro categorias" },
      { icon: MapPinned, label: "Nacional → mundial" },
    ],
  },
};

/** Identidade da liga pelo código e nome cadastrados (OBR sem modalidade cai em Resgate). */
export function identityOf(league: { code: string; name: string }): CompetitionIdentity {
  const brand = resolveLeagueBrandKey(league);
  if (brand === "fll-future") return LEAGUE_IDENTITY["fll-future"];
  if (brand === "ftc") return LEAGUE_IDENTITY.ftc;
  if (brand === "wro") return LEAGUE_IDENTITY.wro;
  if (brand === "frc") return LEAGUE_IDENTITY.frc;
  if (brand === "obr" || brand === "obr-resgate") {
    const text = `${league.code} ${league.name}`.toLowerCase();
    return /art[ií]stic/.test(text) ? LEAGUE_IDENTITY["obr-artistica"] : LEAGUE_IDENTITY["obr-resgate"];
  }
  return LEAGUE_IDENTITY.fll;
}
