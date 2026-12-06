/**
 * Perfis de mapeamento (documentação dos comandos dos pilotos). Não muda
 * nada no robô, no controle nem no FTC SDK: é só referência.
 */
import { z } from "zod";
import type { GamepadProfile, InputId, MappingEntry, Slot } from "../types";
import { INPUTS } from "./layout";

export const PROFILE_NS = "ftc-gamepad-profiles";
export const PROFILE_FILE_KIND = "robostage/ftc-gamepad-profile";
export const MAX_PROFILE_BYTES = 256 * 1024;

const INPUT_IDS = INPUTS.map((i) => i.id) as [InputId, ...InputId[]];

export const newProfile = (name = "Perfil dos pilotos"): GamepadProfile => ({
  v: 1,
  name,
  team: "",
  notes: "",
  gamepads: {
    g1: {
      lstick: { action: "Movimentação", note: "" },
      rstick: { action: "Rotação", note: "" },
    },
    g2: {},
  },
  customActions: [],
  updatedAt: Date.now(),
});

const text = (max: number) => z.string().catch("").transform((s) => s.slice(0, max));
const entry = z.object({ action: text(60), note: text(140) });
const mapping = z
  .record(z.string(), z.unknown())
  .catch({})
  .transform((rec) => {
    const out: Partial<Record<InputId, MappingEntry>> = {};
    for (const [k, v] of Object.entries(rec)) {
      if (!(INPUT_IDS as string[]).includes(k)) continue;
      const r = entry.safeParse(v);
      if (r.success && r.data.action.trim()) out[k as InputId] = { action: r.data.action.trim(), note: r.data.note };
    }
    return out;
  });

const profileSchema = z.object({
  v: z.literal(1),
  name: text(60).transform((s) => s.trim() || "Perfil"),
  team: text(6).transform((s) => s.replace(/\D/g, "")),
  notes: text(1000),
  gamepads: z.object({ g1: mapping, g2: mapping }),
  customActions: z
    .array(z.string())
    .catch([])
    .transform((xs) => [...new Set(xs.map((x) => x.trim().slice(0, 60)).filter(Boolean))].slice(0, 40)),
  updatedAt: z.coerce.number().catch(0),
});

export function sanitizeProfile(raw: unknown): GamepadProfile | null {
  const r = profileSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export const exportProfile = (p: GamepadProfile) => JSON.stringify({ kind: PROFILE_FILE_KIND, exportedAt: new Date().toISOString(), profile: p }, null, 2);

export type ProfileImport = { ok: true; profile: GamepadProfile } | { ok: false; error: string };

export function importProfile(textContent: string): ProfileImport {
  if (textContent.length > MAX_PROFILE_BYTES) return { ok: false, error: "Arquivo grande demais (máximo de 256 KB)." };
  let data: unknown;
  try {
    data = JSON.parse(textContent);
  } catch {
    return { ok: false, error: "O arquivo não é um JSON válido." };
  }
  const env = data as { kind?: unknown; profile?: unknown };
  const candidate = env && typeof env === "object" && env.kind === PROFILE_FILE_KIND ? env.profile : data;
  const profile = sanitizeProfile(candidate);
  return profile ? { ok: true, profile: { ...profile, updatedAt: Date.now() } } : { ok: false, error: "Este arquivo não é um perfil do Na Mão." };
}

export function setMapping(p: GamepadProfile, slot: Slot, input: InputId, value: MappingEntry | null): GamepadProfile {
  const pad = { ...p.gamepads[slot] };
  if (value && value.action.trim()) pad[input] = { action: value.action.trim().slice(0, 60), note: value.note.slice(0, 140) };
  else delete pad[input];
  return { ...p, gamepads: { ...p.gamepads, [slot]: pad }, updatedAt: Date.now() };
}

/** Lista ordenada (na ordem do controle) das entradas mapeadas de um gamepad. */
export const mappedList = (p: GamepadProfile, slot: Slot) =>
  INPUTS.filter((i) => p.gamepads[slot][i.id]).map((i) => ({ input: i, entry: p.gamepads[slot][i.id]! }));
