/**
 * Peças do Criador de Robôs. Medidas em mm (largura × comprimento × altura, já
 * na posição em que a peça costuma ser montada, com a frente para +y), peso em
 * gramas e força em N·cm. Os números vêm das fichas dos fabricantes; `approx`
 * marca os que variam por fornecedor ou que foram medidos por módulo (LEGO: 8 mm).
 *
 * LEGO®, SPIKE™ e MINDSTORMS® são marcas do LEGO Group, que não patrocina nem
 * apoia este site. Os desenhos são esquemáticos.
 */
import type { GripperKind, SensorKind } from "./contract";

export type PartSystem = "lego" | "arduino" | "geral";
export type PartGroup = "controlador" | "motor" | "roda" | "sensor" | "atuador" | "energia" | "estrutura" | "technic";
/** por onde a peça se liga ao controlador */
export type Bus = "lpf2" | "ev3" | "pinos";

export type PartLook =
  | "board"
  | "hub"
  | "motor"
  | "gearmotor"
  | "wheel"
  | "omni"
  | "caster"
  | "track"
  | "eye-down"
  | "ir-bar"
  | "sonar"
  | "emitter"
  | "switch"
  | "servo"
  | "claw"
  | "scoop"
  | "battery"
  | "plate"
  | "standoff"
  | "beam"
  | "frame"
  | "angle"
  | "tee"
  | "panel"
  | "axle"
  | "pin"
  | "gear"
  | "brick"
  | "display"
  | "light";

export interface PartDef {
  id: string;
  name: string;
  group: PartGroup;
  system: PartSystem;
  look: PartLook;
  size: readonly [number, number, number];
  mass: number;
  color: string;
  approx?: boolean;
  note?: string;
  bus?: Bus;
  /** pinos que ocupa numa placa (I2C é compartilhado: conta 0) */
  pins?: number;
  controller?: { motors: number; sensors: number; /** portas que servem para motor ou sensor */ shared?: boolean; pins?: number; gyro?: boolean };
  driver?: { channels: number };
  /** `shaft`: eixo de saída em relação ao centro (y) e à base (z); motores de tração giram em torno de x */
  motor?: { rpm: number; torque: number; responseMs: number; shaft: { y: number; z: number }; traction: boolean };
  wheel?: { diameter: number; width: number; grip: number };
  caster?: true;
  track?: { diameter: number; width: number; base: number; grip: number };
  sensor?: {
    kinds: SensorKind[];
    /** posição de cada leitura, da esquerda para a direita */
    offsets?: number[];
    range?: number;
    fov?: number;
    spot?: number;
    /** altura em que lê bem, mm do chão */
    best?: readonly [number, number];
  };
  gripper?: { kind: GripperKind; reach: number; opening: number };
  battery?: { volts: number };
}

export const GROUP_LABEL: Record<PartGroup, string> = {
  controlador: "Placas e hubs",
  motor: "Motores",
  roda: "Rodas e esteiras",
  sensor: "Sensores",
  atuador: "Garras e atuadores",
  energia: "Energia",
  estrutura: "Chapas e fixação",
  technic: "Peças Technic",
};
export const GROUPS = Object.keys(GROUP_LABEL) as PartGroup[];
export const SYSTEM_LABEL: Record<PartSystem, string> = { lego: "LEGO", arduino: "Arduino e afins", geral: "Uso geral" };

const PCB = "#0f766e";
const BLUE = "#1d4ed8";
const YELLOW = "#facc15";
const DARK = "#1f2937";
const WHITE = "#f1f5f9";
const GREY = "#94a3b8";
/** passo dos furos Technic, mm */
export const MODULE = 8;
const kgcm = (v: number) => Math.round(v * 98.07) / 10;

const controllers: PartDef[] = [
  { id: "spike-hub", name: "Hub grande SPIKE Prime", group: "controlador", system: "lego", look: "hub", size: [56, 88, 32], mass: 140, color: YELLOW, approx: true, bus: "lpf2", controller: { motors: 6, sensors: 6, shared: true, gyro: true }, battery: { volts: 7.2 }, note: "Seis portas para motor ou sensor, giroscópio e bateria dentro. Peso com a bateria." },
  { id: "ev3-brick", name: "Bloco EV3", group: "controlador", system: "lego", look: "hub", size: [72, 112, 48], mass: 270, color: WHITE, approx: true, bus: "ev3", controller: { motors: 4, sensors: 4 }, battery: { volts: 7.4 }, note: "Quatro portas de motor e quatro de sensor. Peso com a bateria." },
  { id: "arduino-uno", name: "Arduino Uno R3", group: "controlador", system: "arduino", look: "board", size: [53.4, 68.6, 15], mass: 25, color: PCB, bus: "pinos", controller: { motors: 0, sensors: 20, pins: 18 }, note: "5 V. Precisa de uma ponte H para os motores." },
  { id: "arduino-nano", name: "Arduino Nano", group: "controlador", system: "arduino", look: "board", size: [18, 45, 8], mass: 7, color: BLUE, bus: "pinos", controller: { motors: 0, sensors: 20, pins: 20 }, note: "5 V, cabe na protoboard." },
  { id: "arduino-mega", name: "Arduino Mega 2560", group: "controlador", system: "arduino", look: "board", size: [53.3, 101.5, 15], mass: 37, color: PCB, bus: "pinos", controller: { motors: 0, sensors: 60, pins: 68 }, note: "5 V, com muitos pinos para vários sensores." },
  { id: "esp32-devkit", name: "ESP32 DevKit", group: "controlador", system: "arduino", look: "board", size: [28, 52, 13], mass: 10, color: DARK, approx: true, bus: "pinos", controller: { motors: 0, sensors: 24, pins: 24 }, note: "3,3 V: não ligue saída de 5 V direto nos pinos." },
  { id: "pi-pico", name: "Raspberry Pi Pico", group: "controlador", system: "arduino", look: "board", size: [21, 51, 4], mass: 3, color: "#15803d", approx: true, bus: "pinos", controller: { motors: 0, sensors: 26, pins: 26 }, note: "3,3 V." },
  { id: "raspberry-pi-4", name: "Raspberry Pi 4", group: "controlador", system: "arduino", look: "board", size: [56, 85, 17], mass: 46, color: "#15803d", bus: "pinos", controller: { motors: 0, sensors: 26, pins: 26 }, note: "3,3 V nos pinos. Permite câmera." },
  { id: "microbit", name: "BBC micro:bit", group: "controlador", system: "arduino", look: "board", size: [52, 42, 11], mass: 9, color: DARK, approx: true, bus: "pinos", controller: { motors: 0, sensors: 12, pins: 16 }, note: "3,3 V, com bússola e acelerômetro." },
  { id: "l298n", name: "Ponte H L298N", group: "controlador", system: "arduino", look: "board", size: [43, 43, 27], mass: 30, color: "#dc2626", approx: true, bus: "pinos", pins: 6, driver: { channels: 2 }, note: "Dois motores. Perde cerca de 2 V no caminho." },
  { id: "tb6612", name: "Ponte H TB6612FNG", group: "controlador", system: "arduino", look: "board", size: [20, 20, 5], mass: 4, color: "#b91c1c", approx: true, bus: "pinos", pins: 6, driver: { channels: 2 }, note: "Dois motores pequenos, com pouca perda." },
  { id: "shield-l293d", name: "Shield de motores L293D", group: "controlador", system: "arduino", look: "board", size: [54, 69, 20], mass: 32, color: BLUE, approx: true, bus: "pinos", pins: 6, driver: { channels: 4 }, note: "Encaixa no Uno ou no Mega e aciona quatro motores." },
];

const motors: PartDef[] = [
  { id: "spike-motor-g", name: "Motor angular grande SPIKE", group: "motor", system: "lego", look: "motor", size: [40, 72, 40], mass: 72, color: WHITE, approx: true, bus: "lpf2", motor: { rpm: 175, torque: 25, responseMs: 90, shaft: { y: 16, z: 20 }, traction: true } },
  { id: "spike-motor-m", name: "Motor angular médio SPIKE", group: "motor", system: "lego", look: "motor", size: [32, 56, 24], mass: 52, color: WHITE, approx: true, bus: "lpf2", motor: { rpm: 185, torque: 18, responseMs: 80, shaft: { y: 16, z: 12 }, traction: true } },
  { id: "ev3-motor-g", name: "Motor grande EV3", group: "motor", system: "lego", look: "motor", size: [40, 112, 48], mass: 76, color: WHITE, approx: true, bus: "ev3", motor: { rpm: 165, torque: 42, responseMs: 100, shaft: { y: 44, z: 14 }, traction: true } },
  { id: "ev3-motor-m", name: "Motor médio EV3", group: "motor", system: "lego", look: "servo", size: [24, 72, 32], mass: 36, color: WHITE, approx: true, bus: "ev3", motor: { rpm: 245, torque: 12, responseMs: 70, shaft: { y: 36, z: 16 }, traction: false }, note: "Eixo na ponta: bom para garras." },
  { id: "tt-motor", name: "Motor TT 1:48 (amarelo)", group: "motor", system: "arduino", look: "gearmotor", size: [18, 70, 22], mass: 30.6, color: YELLOW, bus: "pinos", motor: { rpm: 200, torque: kgcm(0.8), responseMs: 130, shaft: { y: 24, z: 11 }, traction: true }, note: "Valores a 6 V. Fraco para rampa com robô pesado." },
  { id: "tt-motor-120", name: "Motor TT 1:120", group: "motor", system: "arduino", look: "gearmotor", size: [18, 70, 22], mass: 31, color: YELLOW, approx: true, bus: "pinos", motor: { rpm: 100, torque: kgcm(2), responseMs: 120, shaft: { y: 24, z: 11 }, traction: true }, note: "Metade da velocidade e cerca de 2,5 vezes a força do 1:48." },
  { id: "motor-25d", name: "Motorredutor 25 mm 34:1, 12 V", group: "motor", system: "arduino", look: "gearmotor", size: [52, 25, 25], mass: 88, color: "#cbd5e1", bus: "pinos", motor: { rpm: 230, torque: kgcm(4.7), responseMs: 100, shaft: { y: 0, z: 12.5 }, traction: true }, note: "Pololu 25D MP. A 6 V, metade da velocidade e da força." },
  { id: "motor-n20", name: "Micro motorredutor N20", group: "motor", system: "arduino", look: "gearmotor", size: [34, 12, 10], mass: 10, color: "#cbd5e1", approx: true, bus: "pinos", motor: { rpm: 200, torque: kgcm(1.2), responseMs: 90, shaft: { y: 0, z: 5 }, traction: true }, note: "Muda muito com a redução: confira o seu." },
];

const wheels: PartDef[] = [
  { id: "roda-tt", name: "Roda 65 × 26 para TT", group: "roda", system: "arduino", look: "wheel", size: [26, 65, 65], mass: 35, color: DARK, approx: true, wheel: { diameter: 65, width: 26, grip: 0.8 } },
  { id: "roda-80", name: "Roda 80 × 10 de silicone", group: "roda", system: "arduino", look: "wheel", size: [10, 80, 80], mass: 20, color: DARK, approx: true, wheel: { diameter: 80, width: 10, grip: 0.95 } },
  { id: "roda-n20", name: "Roda 43 × 19 para N20", group: "roda", system: "arduino", look: "wheel", size: [19, 43, 43], mass: 14, color: DARK, approx: true, wheel: { diameter: 43, width: 19, grip: 0.85 } },
  { id: "lego-roda-56", name: "Roda LEGO 56 × 14", group: "roda", system: "lego", look: "wheel", size: [14, 56, 56], mass: 18, color: DARK, approx: true, wheel: { diameter: 56, width: 14, grip: 0.85 } },
  { id: "lego-roda-88", name: "Roda LEGO 88 × 14", group: "roda", system: "lego", look: "wheel", size: [14, 88, 88], mass: 36, color: DARK, approx: true, wheel: { diameter: 88, width: 14, grip: 0.85 } },
  { id: "lego-roda-56-28", name: "Roda LEGO 56 × 28", group: "roda", system: "lego", look: "wheel", size: [28, 56, 56], mass: 27, color: DARK, approx: true, wheel: { diameter: 56, width: 28, grip: 0.9 } },
  { id: "lego-roda-62", name: "Roda LEGO 62,4 × 20", group: "roda", system: "lego", look: "wheel", size: [20, 62.4, 62.4], mass: 24, color: DARK, approx: true, wheel: { diameter: 62.4, width: 20, grip: 0.9 } },
  { id: "roda-omni", name: "Roda omni 58 mm", group: "roda", system: "geral", look: "omni", size: [24, 58, 58], mass: 40, color: GREY, approx: true, wheel: { diameter: 58, width: 24, grip: 0.6 } },
  { id: "esteira", name: "Esteira de borracha (um lado)", group: "roda", system: "geral", look: "track", size: [28, 168, 48], mass: 90, color: DARK, approx: true, track: { diameter: 48, width: 28, base: 120, grip: 1 } },
  { id: "roda-boba", name: "Roda boba de esfera", group: "roda", system: "geral", look: "caster", size: [22, 30, 20], mass: 12, color: "#cbd5e1", approx: true, caster: true },
  { id: "lego-roda-boba", name: "Esfera de apoio LEGO", group: "roda", system: "lego", look: "caster", size: [32, 32, 24], mass: 12, color: "#cbd5e1", approx: true, caster: true },
];

const row = (n: number, pitch: number) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * pitch);
const sensors: PartDef[] = [
  { id: "spike-cor", name: "Sensor de cor SPIKE", group: "sensor", system: "lego", look: "eye-down", size: [24, 24, 32], mass: 17, color: WHITE, approx: true, bus: "lpf2", sensor: { kinds: ["line", "color"], spot: 12, best: [8, 24] }, note: "Lê cor e luz refletida. Melhor a 16 mm da pista." },
  { id: "spike-distancia", name: "Sensor de distância SPIKE", group: "sensor", system: "lego", look: "sonar", size: [56, 24, 24], mass: 25, color: WHITE, approx: true, bus: "lpf2", sensor: { kinds: ["distance"], range: 2000, fov: 30 }, note: "De 5 a 200 cm." },
  { id: "spike-forca", name: "Sensor de força SPIKE", group: "sensor", system: "lego", look: "switch", size: [24, 40, 24], mass: 18, color: WHITE, approx: true, bus: "lpf2", sensor: { kinds: ["touch"] } },
  { id: "ev3-cor", name: "Sensor de cor EV3", group: "sensor", system: "lego", look: "eye-down", size: [24, 32, 40], mass: 14, color: WHITE, approx: true, bus: "ev3", sensor: { kinds: ["line", "color"], spot: 10, best: [4, 14] } },
  { id: "ev3-ultrassom", name: "Sensor ultrassônico EV3", group: "sensor", system: "lego", look: "sonar", size: [56, 40, 32], mass: 24, color: WHITE, approx: true, bus: "ev3", sensor: { kinds: ["distance"], range: 2500, fov: 30 }, note: "De 3 a 250 cm." },
  { id: "ev3-giro", name: "Giroscópio EV3", group: "sensor", system: "lego", look: "emitter", size: [24, 40, 24], mass: 11, color: WHITE, approx: true, bus: "ev3", sensor: { kinds: ["gyro"] } },
  { id: "ev3-toque", name: "Sensor de toque EV3", group: "sensor", system: "lego", look: "switch", size: [24, 40, 24], mass: 13, color: WHITE, approx: true, bus: "ev3", sensor: { kinds: ["touch"] } },
  { id: "tcrt5000", name: "Sensor de linha TCRT5000", group: "sensor", system: "arduino", look: "ir-bar", size: [11, 32, 8], mass: 3, color: BLUE, approx: true, bus: "pinos", pins: 1, sensor: { kinds: ["line"], spot: 6, best: [1, 8] } },
  { id: "tcrt-5x", name: "Barra com 5 sensores de linha", group: "sensor", system: "arduino", look: "ir-bar", size: [80, 17, 6], mass: 9, color: PCB, approx: true, bus: "pinos", pins: 5, sensor: { kinds: ["line"], offsets: row(5, 16), spot: 8, best: [2, 10] } },
  { id: "qtr-8a", name: "Barra QTR-8A (8 sensores)", group: "sensor", system: "arduino", look: "ir-bar", size: [75, 12.7, 3.2], mass: 3.1, color: PCB, bus: "pinos", pins: 8, sensor: { kinds: ["line"], offsets: row(8, 9.525), spot: 6, best: [2, 6] }, note: "Melhor a 3 mm da pista; no máximo a 6 mm." },
  { id: "tcs34725", name: "Sensor de cor TCS34725", group: "sensor", system: "arduino", look: "eye-down", size: [20, 20, 5], mass: 3, color: PCB, approx: true, bus: "pinos", pins: 0, sensor: { kinds: ["color"], spot: 12, best: [3, 15] }, note: "I2C com endereço fixo: para usar dois, junte um multiplexador TCA9548A." },
  { id: "hc-sr04", name: "Ultrassom HC-SR04", group: "sensor", system: "arduino", look: "sonar", size: [45, 15, 20], mass: 8.5, color: BLUE, bus: "pinos", pins: 2, sensor: { kinds: ["distance"], range: 4000, fov: 15 }, note: "De 2 a 400 cm. O eco sai em 5 V." },
  { id: "vl53l0x", name: "Laser VL53L0X", group: "sensor", system: "arduino", look: "emitter", size: [18, 4, 13], mass: 2, color: "#6d28d9", approx: true, bus: "pinos", pins: 1, sensor: { kinds: ["distance"], range: 1200, fov: 25 }, note: "I2C. Bom para medir de perto." },
  { id: "sharp-2y0a21", name: "Infravermelho Sharp 2Y0A21", group: "sensor", system: "arduino", look: "emitter", size: [44.5, 13.5, 18.9], mass: 4, color: DARK, approx: true, bus: "pinos", pins: 1, sensor: { kinds: ["distance"], range: 800, fov: 5 }, note: "De 10 a 80 cm: mais perto que isso, a leitura engana." },
  { id: "mpu6050", name: "Giroscópio MPU-6050", group: "sensor", system: "arduino", look: "board", size: [16, 21, 4], mass: 2, color: BLUE, approx: true, bus: "pinos", pins: 0, sensor: { kinds: ["gyro"] }, note: "I2C, com acelerômetro." },
  { id: "bno055", name: "Orientação BNO055", group: "sensor", system: "arduino", look: "board", size: [20, 27, 4], mass: 3, color: "#0369a1", approx: true, bus: "pinos", pins: 0, sensor: { kinds: ["gyro"] }, note: "I2C. Já entrega o ângulo pronto." },
  { id: "microswitch", name: "Chave fim de curso", group: "sensor", system: "arduino", look: "switch", size: [20, 12, 10], mass: 2, color: DARK, approx: true, bus: "pinos", pins: 1, sensor: { kinds: ["touch"] } },
];

const actuators: PartDef[] = [
  { id: "garra-servo", name: "Garra com servo", group: "atuador", system: "arduino", look: "claw", size: [70, 80, 30], mass: 65, color: YELLOW, approx: true, bus: "pinos", pins: 2, gripper: { kind: "claw", reach: 80, opening: 80 }, note: "Com um servo para abrir e outro para levantar." },
  { id: "pa-servo", name: "Pá com servo", group: "atuador", system: "arduino", look: "scoop", size: [100, 70, 30], mass: 50, color: "#f97316", approx: true, bus: "pinos", pins: 1, gripper: { kind: "scoop", reach: 70, opening: 100 } },
  { id: "garra-lego", name: "Garra Technic", group: "atuador", system: "lego", look: "claw", size: [72, 80, 32], mass: 40, color: "#dc2626", approx: true, gripper: { kind: "claw", reach: 80, opening: 72 }, note: "Precisa de um motor para mexer." },
  { id: "pa-lego", name: "Pá Technic", group: "atuador", system: "lego", look: "scoop", size: [96, 72, 32], mass: 36, color: "#dc2626", approx: true, gripper: { kind: "scoop", reach: 72, opening: 96 }, note: "Precisa de um motor para mexer." },
  { id: "sg90", name: "Micro servo SG90", group: "atuador", system: "arduino", look: "servo", size: [12, 23, 29], mass: 9, color: BLUE, bus: "pinos", pins: 1, note: "1,8 kgf·cm a 4,8 V." },
  { id: "mg996r", name: "Servo MG996R", group: "atuador", system: "arduino", look: "servo", size: [20, 41, 43], mass: 55, color: DARK, bus: "pinos", pins: 1, note: "9,4 kgf·cm a 4,8 V. Não alimente pela placa." },
  { id: "oled", name: "Display OLED 0,96\"", group: "atuador", system: "arduino", look: "display", size: [27, 27, 4], mass: 5, color: DARK, approx: true, bus: "pinos", pins: 0, note: "I2C. Mostra leituras durante o treino." },
  { id: "led", name: "LED", group: "atuador", system: "arduino", look: "light", size: [5, 5, 9], mass: 0.3, color: "#22c55e", approx: true, bus: "pinos", pins: 1 },
  { id: "buzzer", name: "Buzzer", group: "atuador", system: "arduino", look: "standoff", size: [12, 12, 10], mass: 2, color: DARK, approx: true, bus: "pinos", pins: 1 },
];

const power: PartDef[] = [
  { id: "bateria-18650", name: "Duas 18650 com suporte", group: "energia", system: "geral", look: "battery", size: [40, 77, 21], mass: 110, color: "#334155", approx: true, battery: { volts: 7.4 }, note: "Use com proteção e carregador próprio." },
  { id: "lipo-3s", name: "LiPo 3S 1000 mAh", group: "energia", system: "geral", look: "battery", size: [35, 72, 21], mass: 90, color: "#7f1d1d", approx: true, battery: { volts: 11.1 }, note: "Boa para motores de 12 V. Carregue sempre em local seguro." },
  { id: "pilhas-aa", name: "Quatro pilhas AA", group: "energia", system: "geral", look: "battery", size: [63, 58, 16], mass: 115, color: DARK, approx: true, battery: { volts: 6 } },
  { id: "lm2596", name: "Regulador LM2596", group: "energia", system: "arduino", look: "board", size: [21, 43, 14], mass: 11, color: BLUE, approx: true, note: "Baixa a tensão da bateria para a placa e os servos." },
];

const plate = (w: number, l: number, h = 3): PartDef => ({ id: `chapa-${w}x${l}`, name: `Chapa de acrílico ${w} × ${l}`, group: "estrutura", system: "geral", look: "plate", size: [w, l, h], mass: Math.round((w * l * h * 1.19) / 1000), color: "#2563eb" });
const structure: PartDef[] = [
  plate(80, 120),
  plate(100, 150),
  plate(120, 180),
  plate(160, 200),
  ...[5, 10, 15, 25, 40].map((h): PartDef => ({ id: `espacador-${h}`, name: `Espaçador M3 de ${h} mm`, group: "estrutura", system: "geral", look: "standoff", size: [6, 6, h], mass: h / 8, color: "#d4a94a", approx: true })),
  { id: "protoboard-400", name: "Protoboard de 400 pontos", group: "estrutura", system: "arduino", look: "brick", size: [55, 82, 9], mass: 38, color: WHITE, approx: true },
  { id: "protoboard-170", name: "Miniprotoboard de 170 pontos", group: "estrutura", system: "arduino", look: "brick", size: [35, 47, 9], mass: 14, color: WHITE, approx: true },
];

const M = MODULE;
const tech = (id: string, name: string, look: PartLook, size: [number, number, number], mass: number, color: string): PartDef => ({ id: `lego-${id}`, name, group: "technic", system: "lego", look, size, mass, color, approx: true });
const technic: PartDef[] = [
  ...[3, 5, 7, 9, 11, 13, 15].map((n) => tech(`viga-${n}`, `Viga ${n} furos`, "beam", [M, n * M, M], n * 0.27, GREY)),
  tech("quadro-5x7", "Quadro 5 × 7", "frame", [5 * M, 7 * M, M], 6, GREY),
  tech("quadro-7x11", "Quadro 7 × 11", "frame", [7 * M, 11 * M, M], 13, GREY),
  tech("quadro-11x15", "Quadro 11 × 15", "frame", [11 * M, 15 * M, M], 22, GREY),
  tech("angulo-2x4", "Viga em L 2 × 4", "angle", [2 * M, 4 * M, M], 1.2, YELLOW),
  tech("angulo-3x5", "Viga em L 3 × 5", "angle", [3 * M, 5 * M, M], 1.8, YELLOW),
  tech("te-3x3", "Viga em T 3 × 3", "tee", [3 * M, 3 * M, M], 1.3, YELLOW),
  tech("painel-3x7", "Painel 3 × 7", "panel", [3 * M, 7 * M, M], 4, "#2563eb"),
  tech("painel-5x11", "Painel 5 × 11", "panel", [5 * M, 11 * M, M], 9, "#2563eb"),
  tech("bloco-3x3", "Bloco de encaixe 3 × 3", "brick", [3 * M, 3 * M, M], 2.4, "#dc2626"),
  ...[3, 5, 7, 9, 11].map((n) => tech(`eixo-${n}`, `Eixo ${n}`, "axle", [4.8, n * M, 4.8], n * 0.14, DARK)),
  tech("pino", "Pino com atrito", "pin", [4.8, 2 * M, 4.8], 0.2, DARK),
  tech("pino-3", "Pino longo com atrito", "pin", [4.8, 3 * M, 4.8], 0.3, "#2563eb"),
  tech("bucha", "Bucha", "standoff", [7.4, 7.4, M], 0.2, GREY),
  ...[8, 12, 16, 20, 24, 36, 40].map((n) => tech(`engrenagem-${n}`, `Engrenagem ${n} dentes`, "gear", [M, n + 2, n + 2], n * 0.09, n % 24 ? GREY : DARK)),
  tech("tijolo-2x4", "Tijolo 2 × 4", "brick", [2 * M, 4 * M, 9.6], 2.3, "#dc2626"),
  tech("tijolo-1x6", "Tijolo Technic 1 × 6", "brick", [M, 6 * M, 9.6], 1.8, GREY),
  tech("placa-2x8", "Placa 2 × 8", "brick", [2 * M, 8 * M, 3.2], 2.2, GREY),
];

export const PARTS: readonly PartDef[] = [...controllers, ...motors, ...wheels, ...sensors, ...actuators, ...power, ...structure, ...technic];
const INDEX = new Map(PARTS.map((p) => [p.id, p]));
export const partDef = (ref: string) => INDEX.get(ref);

/** peças reais que servem de modelo para um sensor deste tipo, no robô por medidas */
export const sensorModels = (kind: SensorKind) => PARTS.filter((p) => p.sensor?.kinds.includes(kind) && !p.sensor.offsets);
export const motorModels = () => PARTS.filter((p) => p.motor?.traction);
export const wheelModels = () => PARTS.filter((p) => p.wheel && p.look === "wheel");
