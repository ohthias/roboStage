/**
 * Mapeamento padrão da Gamepad API (W3C "standard gamepad") com os nomes
 * usados na FTC. O FTC SDK chama os botões de a/b/x/y (Logitech F310, Xbox)
 * e aceita os controles PlayStation (cross/circle/square/triangle).
 */
import type { InputId, InputKind, PadFrame } from "../types";

export type InputDef = {
  id: InputId;
  label: string;
  /** nome no FTC SDK (gamepad1.<sdk>) */
  sdk: string;
  /** equivalente no controle PlayStation */
  ps?: string;
  kind: InputKind;
  button?: number;
  axes?: [number, number];
};

export const INPUTS: InputDef[] = [
  { id: "a", label: "A", sdk: "a", ps: "✕ cross", kind: "button", button: 0 },
  { id: "b", label: "B", sdk: "b", ps: "○ circle", kind: "button", button: 1 },
  { id: "x", label: "X", sdk: "x", ps: "□ square", kind: "button", button: 2 },
  { id: "y", label: "Y", sdk: "y", ps: "△ triangle", kind: "button", button: 3 },
  { id: "lb", label: "LB", sdk: "left_bumper", ps: "L1", kind: "button", button: 4 },
  { id: "rb", label: "RB", sdk: "right_bumper", ps: "R1", kind: "button", button: 5 },
  { id: "lt", label: "LT", sdk: "left_trigger", ps: "L2", kind: "trigger", button: 6 },
  { id: "rt", label: "RT", sdk: "right_trigger", ps: "R2", kind: "trigger", button: 7 },
  { id: "back", label: "Back", sdk: "back", ps: "Share", kind: "center", button: 8 },
  { id: "start", label: "Start", sdk: "start", ps: "Options", kind: "center", button: 9 },
  { id: "ls", label: "LS (clique)", sdk: "left_stick_button", ps: "L3", kind: "button", button: 10 },
  { id: "rs", label: "RS (clique)", sdk: "right_stick_button", ps: "R3", kind: "button", button: 11 },
  { id: "up", label: "D-pad ↑", sdk: "dpad_up", kind: "dpad", button: 12 },
  { id: "down", label: "D-pad ↓", sdk: "dpad_down", kind: "dpad", button: 13 },
  { id: "left", label: "D-pad ←", sdk: "dpad_left", kind: "dpad", button: 14 },
  { id: "right", label: "D-pad →", sdk: "dpad_right", kind: "dpad", button: 15 },
  { id: "guide", label: "Guide", sdk: "guide", ps: "PS", kind: "center", button: 16 },
  { id: "lstick", label: "Analógico esquerdo", sdk: "left_stick_x / left_stick_y", ps: "L", kind: "stick", axes: [0, 1] },
  { id: "rstick", label: "Analógico direito", sdk: "right_stick_x / right_stick_y", ps: "R", kind: "stick", axes: [2, 3] },
];

export const inputDef = (id: InputId) => INPUTS.find((i) => i.id === id)!;
export const BUTTON_INPUTS = INPUTS.filter((i) => i.button != null);

export const isStandard = (pad: PadFrame | null | undefined) => pad?.mapping === "standard";

export function buttonOf(pad: PadFrame | null | undefined, id: InputId) {
  const def = inputDef(id);
  if (!pad || def.button == null) return { pressed: false, value: 0 };
  return pad.buttons[def.button] ?? { pressed: false, value: 0 };
}

export function stickOf(pad: PadFrame | null | undefined, id: "lstick" | "rstick") {
  const [ix, iy] = inputDef(id).axes!;
  return { x: pad?.axes[ix] ?? 0, y: pad?.axes[iy] ?? 0 };
}

/** Identifica fabricante e modelo pelo texto `gamepad.id` (quando o navegador informa). */
export function describePad(id: string): { brand: string; model: string } {
  const s = id.toLowerCase();
  const vendor = /vendor:\s*([0-9a-f]{4})/.exec(s)?.[1] ?? /^([0-9a-f]{4})-/.exec(s)?.[1];
  const product = /product:\s*([0-9a-f]{4})/.exec(s)?.[1] ?? /^[0-9a-f]{4}-([0-9a-f]{4})/.exec(s)?.[1];
  if (vendor === "054c" || /dualshock|dualsense|wireless controller|playstation/.test(s)) {
    const model = product === "0ce6" || /dualsense/.test(s) ? "DualSense (PS5)" : "DualShock 4 (PS4)";
    return { brand: "Sony", model };
  }
  if (vendor === "046d" || /logitech|f310|f710/.test(s)) {
    const model = product === "c216" || /f310/.test(s) ? "F310" : product === "c219" || /f710/.test(s) ? "F710" : "Gamepad Logitech";
    return { brand: "Logitech", model };
  }
  if (vendor === "045e" || /xbox|xinput/.test(s)) return { brand: "Microsoft", model: "Controle Xbox" };
  if (vendor === "057e" || /nintendo|pro controller/.test(s)) return { brand: "Nintendo", model: "Pro Controller" };
  if (/etpark/.test(s)) return { brand: "Etpark", model: "Controle PS4 compatível" };
  const clean = id.replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim();
  return { brand: "Controle", model: clean || "Modelo não informado pelo navegador" };
}

/** Ações sugeridas para o mapa dos pilotos. */
export const SUGGESTED_ACTIONS = [
  "Movimentação",
  "Rotação",
  "Controle de velocidade",
  "Intake",
  "Outtake",
  "Abrir garra",
  "Fechar garra",
  "Elevação",
  "Movimentação do braço",
  "Alternar modo de operação",
  "Executar ação personalizada",
] as const;
