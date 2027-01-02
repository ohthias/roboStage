/**
 * Sala da equipe: um robô, um programa e uma arena que a equipe monta junto. Cada
 * parte tem um lugar: quem está nele edita, e os outros acompanham. Não há conversa
 * livre nem visitante de fora: só membros da equipe entram.
 */
import { sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { sanitizeRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";

export const ROOM_PARTS = ["robot", "program", "arena"] as const;
export type RoomPart = (typeof ROOM_PARTS)[number];
export const isRoomPart = (v: unknown): v is RoomPart => ROOM_PARTS.includes(v as RoomPart);
export const PART_LABEL: Record<RoomPart, string> = { robot: "Robô", program: "Programa", arena: "Arena" };

/** sem sinal por este tempo, o lugar fica livre para outra pessoa, ms */
export const SEAT_MS = 90_000;
export const HEARTBEAT_MS = 25_000;
export const POLL_MS = 4_000;
export const MAX_ROOMS = 5;
/** tamanho máximo de cada parte, em caracteres de JSON */
export const MAX_PART = 400_000;
const MAX_CODE = 60_000;

export interface RoomProgram {
  mode: "blocks" | "cpp";
  cpp: string | null;
  cpp2: string | null;
  blocks: object | null;
  blocks2: object | null;
}
export interface RoomData {
  robot: RobotSpec | null;
  program: RoomProgram | null;
  arena: Project | null;
}
export interface Seat {
  name: string;
  mine: boolean;
}
export interface RoomState {
  id: string;
  name: string;
  /** falso para quem só pode olhar */
  canEdit: boolean;
  revs: Record<RoomPart, number>;
  seats: Record<RoomPart, Seat | null>;
  /** só as partes que mudaram desde as versões informadas */
  data: Partial<RoomData>;
}

const text = (v: unknown) => (typeof v === "string" ? v.slice(0, MAX_CODE) : null);
const plain = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as object) : null);

/** o que entra no banco e o que sai dele passa por aqui; `null` = não serve */
export function sanitizePart(part: RoomPart, raw: unknown): RoomData[RoomPart] {
  if (part === "robot") return sanitizeRobot(raw);
  if (part === "arena") return sanitizeProject(raw);
  const p = plain(raw) as Record<string, unknown> | null;
  if (!p) return null;
  return { mode: p.mode === "cpp" ? "cpp" : "blocks", cpp: text(p.cpp), cpp2: text(p.cpp2), blocks: plain(p.blocks), blocks2: plain(p.blocks2) };
}

/** id do robô e da arena da sala neste navegador: separados dos da pessoa */
export const localId = (room: string) => `sala-${room}`;
export const roomIdFrom = (search: string) => {
  const id = new URLSearchParams(search).get("sala");
  return id && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
};
