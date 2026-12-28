import type { Item } from "@/features/thinklab/types";
import { newId } from "./board";
import { isSafeImage } from "./render";
import { wrapText } from "./text";

/**
 * Missões liberadas para o ThinkLab a partir das ligas do usuário.
 * Tipos compartilhados entre a server action (que lê os dados) e o painel.
 */
export interface MissionSummary {
  code: string;
  name: string;
  description: string;
  /** Pontuação máxima da missão (incluindo bônus/sub-missões). */
  points: number;
  image?: string;
}

export interface MissionSeason {
  key: string;
  label: string;
  missions: MissionSummary[];
}

export interface MissionPack {
  leagueId: string;
  leagueCode: string;
  leagueName: string;
  relation: "participante" | "interessado";
  /** "available" libera as missões; "soon" indica liga reconhecida sem missões ainda. */
  status: "available" | "soon";
  note?: string;
  seasons: MissionSeason[];
  /** Temporada informada pelo usuário na liga, quando bate com uma disponível. */
  defaultSeason?: string;
}

/** "INSPEÇÃO POR DRONE" → "Inspeção por drone" (mantém siglas curtas). */
export function sentenceCase(text: string) {
  if (text !== text.toUpperCase()) return text;
  const lower = text.toLocaleLowerCase("pt-BR");
  return lower.charAt(0).toLocaleUpperCase("pt-BR") + lower.slice(1);
}

/** Cartão de uma missão: moldura, foto, nome e pontos, num grupo só. */
export function missionCard(mission: MissionSummary, season: string): Item[] {
  const group = newId();
  const image = isSafeImage(mission.image) ? mission.image : null;
  const left = image ? 104 : 18;
  const w = image ? 310 : 250;
  const title = wrapText(`${mission.code} ${sentenceCase(mission.name)}`, w - left - 14, { size: 16, bold: true, look: "clean" }).slice(0, 3);
  const titleH = Math.ceil(title.length * 16 * 1.28);
  const h = Math.max(image ? 100 : 76, titleH + 50);
  return [
    { id: newId(), type: "shape", shape: "card", x: 0, y: 0, w, h, text: "", tone: "ink", fill: "paper", size: 14, align: "center", group },
    ...(image ? [{ id: newId(), type: "image" as const, x: 12, y: 12, w: 80, h: h - 24, src: image, alt: sentenceCase(mission.name), round: true, group }] : []),
    { id: newId(), type: "text", x: left, y: 14, w: w - left - 12, h: titleH, text: title.join("\n"), tone: "ink", size: 16, bold: true, align: "left", group },
    { id: newId(), type: "text", x: left, y: h - 30, w: w - left - 12, h: 17, text: `até ${mission.points} pts, ${season}`, tone: "red", size: 13, align: "left", group },
  ];
}
