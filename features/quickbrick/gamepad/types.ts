/** Na Mão — tipos da bancada de controles. */

export type InputId =
  | "a"
  | "b"
  | "x"
  | "y"
  | "lb"
  | "rb"
  | "lt"
  | "rt"
  | "back"
  | "start"
  | "guide"
  | "ls"
  | "rs"
  | "up"
  | "down"
  | "left"
  | "right"
  | "lstick"
  | "rstick";

export type InputKind = "button" | "trigger" | "stick" | "dpad" | "center";

export type ButtonState = { pressed: boolean; value: number };

/** Leitura de um controle num instante (cópia imutável do objeto Gamepad). */
export type PadFrame = {
  index: number;
  id: string;
  /** "standard" quando o navegador reconhece o layout padrão */
  mapping: string;
  buttons: ButtonState[];
  axes: number[];
  timestamp: number;
};

export type GamepadSnapshot = {
  supported: boolean;
  secure: boolean;
  pads: PadFrame[];
};

export type Slot = "g1" | "g2";

export type MappingEntry = { action: string; note: string };

export type GamepadProfile = {
  v: 1;
  name: string;
  team: string;
  notes: string;
  gamepads: Record<Slot, Partial<Record<InputId, MappingEntry>>>;
  customActions: string[];
  updatedAt: number;
};
