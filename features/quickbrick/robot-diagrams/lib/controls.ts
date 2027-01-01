/** Mapa dos Controles (FTC): o que cada botão faz. Mesmo formato do Na Mão, para levar de um ao outro. */
import { INPUTS } from "@/features/quickbrick/gamepad/lib/layout";
import { mappedList, newProfile, sanitizeProfile, setMapping } from "@/features/quickbrick/gamepad/lib/profiles";
import type { GamepadProfile, InputId, Slot } from "@/features/quickbrick/gamepad/types";
import { obj, plural, type Issue } from "./shared";
import { identifier } from "./wiring";

export const PADS: { slot: Slot; label: string; field: string }[] = [
  { slot: "g1", label: "Piloto 1", field: "gamepad1" },
  { slot: "g2", label: "Piloto 2", field: "gamepad2" },
];
export const starterControls = (): GamepadProfile => ({ ...newProfile("Controles"), updatedAt: 0 });
export function sanitizeControls(raw: unknown): GamepadProfile {
  const d = obj(raw);
  // Sem `gamepads` é diagrama novo ou lixo: começa pelo modelo. Um mapa esvaziado de propósito continua vazio.
  return (d.gamepads ? sanitizeProfile({ ...d, v: 1 }) : null) ?? starterControls();
}
/** Leva a ação para outro botão. Se ele já tem uma, as duas trocam de lugar. */
export function moveMapping(p: GamepadProfile, slot: Slot, from: InputId, to: InputId): GamepadProfile {
  const { [from]: a, [to]: b } = p.gamepads[slot];
  return from === to || !a ? p : setMapping(setMapping(p, slot, from, b ?? null), slot, to, a);
}
const same = (s: string) => s.trim().toLocaleLowerCase("pt-BR");

export function controlIssues(p: GamepadProfile): Issue[] {
  const out: Issue[] = [];
  const where = new Map<string, string[]>();
  for (const pad of PADS) for (const m of mappedList(p, pad.slot)) where.set(same(m.entry.action), [...(where.get(same(m.entry.action)) ?? []), `${m.input.label} do ${pad.label}`]);
  for (const [action, list] of where) {
    const pilots = new Set(list.map((l) => l.slice(-1)));
    if (pilots.size > 1) out.push({ id: `d-${action}`, level: "warning", text: `“${action}” está com os dois pilotos: ${list.join(" e ")}. Combinem quem manda quando os dois apertam.` });
  }
  for (const pad of PADS) {
    // Start+A e Start+B escolhem qual controle é qual.
    if (p.gamepads[pad.slot].start) out.push({ id: `s-${pad.slot}`, level: "warning", text: `Start com A ou B troca o controle de piloto na FTC. Evite usar o Start do ${pad.label}.` });
  }
  return out;
}
export function controlCode(p: GamepadProfile): string {
  const used = new Set<string>();
  const unique = (action: string) => {
    const base = identifier(action);
    let name = base;
    for (let i = 2; used.has(name); i++) name = `${base}${i}`;
    used.add(name);
    return name;
  };
  const camel = (s: string) => s.replace(/_+([a-z0-9])/gi, (_, c: string) => c.toUpperCase());
  const line = (field: string, id: InputId, action: string): string[] => {
    const input = INPUTS.find((i) => i.id === id)!;
    const name = camel(unique(action));
    // No SDK, empurrar o analógico para a frente dá valor negativo em Y.
    if (input.kind === "stick") return input.sdk.split(" / ").map((s) => `double ${name}${s.endsWith("x") ? "X" : "Y"} = ${s.endsWith("y") ? "-" : ""}${field}.${s};`);
    return [input.kind === "trigger" ? `boolean ${name} = ${field}.${input.sdk} > 0.5;` : `boolean ${name} = ${field}.${input.sdk};`];
  };
  return PADS.flatMap((pad) => {
    const list = mappedList(p, pad.slot);
    return list.length ? [`// ${pad.label}`, ...list.flatMap((m) => line(pad.field, m.input.id, m.entry.action)), ""] : [];
  }).join("\n").trim();
}
export function summarizeControls(raw: unknown): string {
  const p = sanitizeControls(raw);
  return PADS.map((x) => `${x.label} com ${plural(mappedList(p, x.slot).length, "comando", "comandos")}`).join(", ");
}
