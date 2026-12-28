import { asset } from "@/lib/assets";
import { Bot, Hexagon, Palette, Timer, Trophy, Users, Warehouse, type LucideIcon } from "lucide-react";
import type { League } from "@/types/league";

/** Cartão que "flutua" sobre a foto do hero e leva a uma ferramenta. */
export interface HeroCallout {
  icon: LucideIcon;
  titulo: string;
  texto: string;
  href: string;
}

export interface HeroConfig {
  badge: string;
  /** nome da competição, acima da chamada */
  titulo: string;
  /** chamada principal: `antes` + [destaque] + `depois` */
  chamada: { antes: string; destaque: string; depois: string };
  abr: string;
  descricao: string;
  /** foto da competição (paisagem ou retrato; é recortada com object-cover) */
  foto: { src: string; alt: string; credito?: string; posicao?: string };
  callouts: [HeroCallout, HeroCallout];
  ctaPrimario: { label: string; href: string };
  ctaSecundario: { label: string; href: string };
  accent: string;
  /** cor do texto sobre o destaque na cor da competição */
  accentContent: string;
}

/*
 * A FRC tem o próprio hero, com o robô 3D (features/leagues/frc/components/FRCHome.tsx).
 *
 * Fotos: troque `foto.src` pela foto real de cada competição
 * (sugestão: public/images/competitions/<sigla>/hero.jpg, 1600 px no lado maior)
 * e registre o arquivo em lib/assets-manifest.ts.
 */
export const HERO_CONFIG: Record<Exclude<League, "frc">, HeroConfig> = {
  fll: {
    badge: "3... 2... 1... LEGO®!",
    titulo: "FIRST® LEGO® League",
    chamada: { antes: "Da mesa de treino", destaque: "ao pódio", depois: "com a sua equipe." },
    abr: "FLL",
    descricao:
      "Planeje missões, analise pontuações e evolua sua estratégia, seja na Challenge, Future Edition ou na Explore.",
    foto: {
      src: asset("/images/competitions/fll/FLL_hero.png"),
      alt: "Estudantes da FIRST LEGO League ajustando o robô na mesa durante um torneio",
      posicao: "40% 50%",
    },
    callouts: [
      { icon: Trophy, titulo: "Pontuador", texto: "Missões da temporada com a pontuação na hora.", href: "/fll/score/bioglow" },
      { icon: Timer, titulo: "Timers", texto: "Round de 2:30 e sala de avaliação.", href: "/fll/timers" },
    ],
    ctaPrimario: { label: "Explorar QuickBrick", href: "/fll/quickbrick" },
    ctaSecundario: { label: "Pontuar na FLLc", href: "/fll/score/bioglow" },
    accent: "#d70e0e",
    accentContent: "#ffffff",
  },
  ftc: {
    badge: "BIOBUZZ · 2026/2027",
    titulo: "FIRST® Tech Challenge",
    chamada: { antes: "Monte a aliança", destaque: "mais forte", depois: "da BIOBUZZ." },
    abr: "FTC",
    descricao:
      "Cronômetro oficial da partida, montador de estratégia para o TELEOP, scouting com sugestão de alianças e tudo sobre a arena da BIOBUZZ.",
    foto: {
      src: asset("/images/competitions/ftc/FTC_hero_2.png"),
      alt: "Arena da BIOBUZZ, temporada 2026/2027 da FIRST Tech Challenge",
      posicao: "50% 50%",
    },
    callouts: [
      { icon: Users, titulo: "Scouting", texto: "Notas por partida e sugestão de alianças.", href: "/ftc/scouting" },
      { icon: Hexagon, titulo: "Partida BIOBUZZ", texto: "AUTO, transição e TELEOP no cronômetro.", href: "/ftc/timers/match" },
    ],
    ctaPrimario: { label: "Abrir o scouting", href: "/ftc/scouting" },
    ctaSecundario: { label: "Entender a arena", href: "/ftc/arena" },
    accent: "#f57e25",
    accentContent: "#1b150f",
  },
  obr: {
    badge: "3... 2... 1... Vai!",
    titulo: "Olimpíada Brasileira de Robótica",
    chamada: { antes: "Na arena, no palco", destaque: "e na prova", depois: "da OBR." },
    abr: "OBR",
    descricao:
      "Resgate, Artística e Teórica: desenvolva raciocínio lógico, criatividade e trabalho em equipe construindo, programando e estudando robótica.",
    foto: {
      src: asset("/images/home/banner_hero_obr2.webp"),
      alt: "Robô de resgate seguindo a linha na arena da OBR",
      posicao: "50% 50%",
    },
    callouts: [
      { icon: Bot, titulo: "Resgate", texto: "Pontuador com o cronômetro do round.", href: "/obr/score" },
      { icon: Palette, titulo: "Artística", texto: "Mapa de palco com modo ensaio.", href: "/obr/quickbrick/mapa-de-palco" },
    ],
    ctaPrimario: { label: "Pontuar uma rodada", href: "/obr/score" },
    ctaSecundario: { label: "Ver as três modalidades", href: "/obr#modalidades" },
    accent: "#16b477",
    accentContent: "#0b1f16",
  },
  wro: {
    badge: "Temporada 2027",
    titulo: "World Robot Olympiad™",
    chamada: { antes: "Prepare a equipe", destaque: "para 2027", depois: "na WRO." },
    abr: "WRO",
    descricao:
      "A olimpíada mundial de robótica tem quatro categorias, de 8 a 23 anos. Escolha a da sua equipe e treine com tempo e pontuação.",
    foto: {
      src: asset("/images/competitions/wro/mesa.webp"),
      alt: "Robô de LEGO sobre a mesa da RoboMission, com estudantes ao fundo",
      posicao: "60% 50%",
    },
    callouts: [
      { icon: Warehouse, titulo: "Smart Warehouse", texto: "Pontue o desafio novo da Future Engineers.", href: "/wro/score/2027" },
      { icon: Timer, titulo: "Timers", texto: "Rodadas, partidas e apresentação.", href: "/wro/timers" },
    ],
    ctaPrimario: { label: "Achar a categoria", href: "/wro#categorias" },
    ctaSecundario: { label: "Ver a temporada 2027", href: "/wro#temporada-2027" },
    accent: "#00a0e4",
    accentContent: "#04202e",
  },
};
