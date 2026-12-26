/**
 * Biblioteca de robôs deste navegador. Fica na loja `kv` do IndexedDB das
 * ferramentas de palco: criar uma loja nova exigiria subir a versão do banco,
 * e uma aba antiga aberta bloquearia essa atualização.
 */
import { idbAll, idbDelete, idbGet, idbPut } from "@/features/quickbrick/shared/lib/stage-core/storage";
import type { RobotSpec } from "./contract";
import { sanitizeRobot } from "./spec";

const PREFIX = "robot:";
const LAST = "robotbuilder:last";
export const ROBOT_BUILDER_PATH = "/obr/quickbrick/criador-de-robos";
export const ROBOTS_CHANGED = "robostage:robots-changed";

export const robotBuilderUrl = (id?: string) => (id ? `${ROBOT_BUILDER_PATH}?robot=${encodeURIComponent(id)}` : ROBOT_BUILDER_PATH);

const notify = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(ROBOTS_CHANGED));
};

export async function saveRobot(r: RobotSpec) {
  await idbPut("kv", PREFIX + r.id, r);
  await idbPut("kv", LAST, r.id);
  notify();
}

export async function loadRobot(id: string): Promise<RobotSpec | null> {
  return sanitizeRobot(await idbGet<unknown>("kv", PREFIX + id));
}

export async function listRobots(): Promise<RobotSpec[]> {
  return (await idbAll<unknown>("kv"))
    .filter((e) => e.key.startsWith(PREFIX))
    .map((e) => sanitizeRobot(e.value))
    .filter((r): r is RobotSpec => !!r)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteRobot(id: string) {
  await idbDelete("kv", PREFIX + id);
  notify();
}

export const lastRobotId = () => idbGet<string>("kv", LAST);
