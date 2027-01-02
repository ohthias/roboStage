/**
 * Contrato do robô do QuickBrick: um robô criado uma vez serve no Criador de
 * Robôs, no Criador de Arenas, no Design de Palcos e no Criador de Cenas.
 *
 * Convenções (as mesmas do `StageSpec`, em mm):
 * - Origem no chão, no centro do robô (o ponto em torno do qual ele é posicionado).
 * - x cresce para a DIREITA do robô, y cresce para a FRENTE e z para cima.
 * - `angle` de um sensor: giro em graus, horário visto de cima, 0° = para a frente.
 * - Identificadores são estáveis: nunca são regerados ao abrir ou importar
 *   (só ao duplicar, quando o robô passa a ser outro).
 *
 * Nada aqui depende de React, three.js ou DOM.
 */

export const ROBOT_FORMAT = "robostage.robot" as const;
export const ROBOT_SPEC_VERSION = 1 as const;

export type DriveKind = "two-wheel" | "four-wheel" | "tracks" | "omni" | "static";
export type ChassisShape = "box" | "rounded" | "round" | "plates";
export type SensorKind = "line" | "color" | "distance" | "touch" | "gyro" | "camera";
export type GripperKind = "claw" | "scoop";
/** como o mecanismo se mexe */
export type GripperStyle = "swing" | "parallel" | "bucket" | "roller";
export type FingerShape = "straight" | "cup" | "vee";

export interface RobotChassis {
  shape: ChassisShape;
  /** largura (x), comprimento (y) e altura da carroceria, sem rodas nem sensores */
  width: number;
  length: number;
  height: number;
  /** vão livre entre o chão e a carroceria */
  clearance: number;
}

export interface RobotDrive {
  kind: DriveKind;
  wheelDiameter: number;
  wheelWidth: number;
  /** bitola: distância entre os centros das rodas esquerda e direita */
  trackWidth: number;
  /** distância entre os eixos da frente e de trás (4 rodas, esteira e omni) */
  wheelBase: number;
  /** posição do eixo (ou do centro entre os eixos) em relação ao centro do robô */
  axleY: number;
  /** posição da roda boba; `null` = sem roda boba (só no robô de duas rodas) */
  casterY: number | null;
  /** aderência do pneu na pista (coeficiente de atrito) */
  grip: number;
}

export interface RobotMotors {
  /** rotação máxima no eixo da roda, sem carga */
  maxRpm: number;
  /** tempo de resposta do motor (constante de tempo), ms */
  responseMs: number;
  /** força com a roda travada, somando os motores de um lado, N·cm */
  torque: number;
}

export interface RobotSensor {
  id: string;
  name: string;
  kind: SensorKind;
  x: number;
  y: number;
  /** altura do sensor sobre o chão */
  z: number;
  angle: number;
  /** alcance máximo (só distância), mm */
  range: number;
  /** abertura do feixe (só distância), graus */
  fov: number;
  /** diâmetro da área lida no chão (só linha e cor), mm */
  spot: number;
  /** quanto a câmera olha para baixo, graus */
  tilt: number;
  /** peça do catálogo que ele representa; `null` = genérico */
  model: string | null;
}

/**
 * Peça do catálogo posta no robô. `x`, `y` = centro da caixa da peça já girada;
 * `z` = face de baixo dela. Giros de 90 em 90 graus em `pitch` e `roll`.
 */
export interface RobotPart {
  id: string;
  /** id em `PARTS` */
  ref: string;
  name: string;
  x: number;
  y: number;
  z: number;
  /** giro visto de cima, graus no sentido horário */
  yaw: number;
  /** tombada para a frente */
  pitch: number;
  /** tombada para o lado */
  roll: number;
  /** cor própria; `null` = a do catálogo */
  color: string | null;
}

export interface RobotGripper {
  kind: GripperKind;
  /** ponto de fixação: distância do centro para a frente e altura */
  y: number;
  z: number;
  /** quanto a garra avança a partir da fixação */
  reach: number;
  /** abertura máxima */
  opening: number;
  style: GripperStyle;
  finger: FingerShape;
  /** altura dos dedos ou da lateral da pá */
  height: number;
  /** quantas vítimas leva de uma vez */
  capacity: number;
}

/** fio de sinal: do terminal `pin` da peça até um pino, uma porta ou um canal da ponte H */
export interface RobotWire {
  part: string;
  pin: string;
  /** "5", "A0", "B" (porta) ou "<id da ponte>/A+" */
  to: string;
}

export interface RobotAppearance {
  body: string;
  accent: string;
  wheels: string;
  led: string;
}

export interface RobotSpec {
  format: typeof ROBOT_FORMAT;
  version: typeof ROBOT_SPEC_VERSION;
  id: string;
  name: string;
  /** cresce a cada alteração salva; mostra quando uma cena usa uma versão antiga */
  revision: number;
  updatedAt: string;
  units: "mm";
  chassis: RobotChassis;
  drive: RobotDrive;
  motors: RobotMotors;
  sensors: RobotSensor[];
  gripper: RobotGripper | null;
  /** peso total, g */
  mass: number;
  /**
   * Montagem peça a peça. Com peças, o resto do contrato (corpo, rodas, motores,
   * sensores, garra e peso) sai delas: ver `assembly.ts`. Vazio = robô por medidas.
   */
  parts: RobotPart[];
  /** ligações das peças; ver `wiring.ts`. Vazio = nada ligado ainda */
  wiring: RobotWire[];
  appearance: RobotAppearance;
  notes: string;
}

export const DRIVE_LABEL: Record<DriveKind, string> = {
  "two-wheel": "Duas rodas",
  "four-wheel": "Quatro rodas",
  tracks: "Esteira",
  omni: "Omnidirecional",
  static: "Não se move",
};

export const CHASSIS_LABEL: Record<ChassisShape, string> = {
  plates: "Placas",
  box: "Caixa",
  rounded: "Caixa arredondada",
  round: "Redondo",
};

export const SENSOR_LABEL: Record<SensorKind, string> = {
  line: "Linha",
  color: "Cor",
  distance: "Distância",
  touch: "Toque",
  gyro: "Giroscópio",
  camera: "Câmera",
};

export const STYLE_LABEL: Record<GripperStyle, string> = { swing: "Dedos que giram", parallel: "Dedos em paralelo", bucket: "Caçamba", roller: "Rolo coletor" };
export const FINGER_LABEL: Record<FingerShape, string> = { straight: "Reto", cup: "Em concha", vee: "Em V" };
export const GRIPPER_LABEL: Record<GripperKind, string> = { claw: "Garra", scoop: "Pá" };
