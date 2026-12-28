import type { League } from "@/types/league";

export const COMPETICOES = {
  fll: {
    nome: "FLL",
    full: "FIRST LEGO League",
  },
  ftc: {
    nome: "FTC",
    full: "FIRST Tech Challenge",
  },
  obr: {
    nome: "OBR",
    full: "Olimpíada Brasileira de Robótica",
  },
  wro: {
    nome: "WRO",
    full: "World Robot Olympiad",
  },
  frc: {
    nome: "FRC",
    full: "FIRST Robotics Competition",
  },
} satisfies Record<League, { nome: string; full: string }>;