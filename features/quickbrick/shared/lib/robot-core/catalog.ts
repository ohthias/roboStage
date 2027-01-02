/**
 * Peças do Criador de Robôs. Medidas em mm (largura × comprimento × altura, já
 * na posição em que a peça costuma ser montada, com a frente para +y), peso em
 * gramas e força em N·cm. Os números vêm das fichas dos fabricantes; `approx`
 * marca os que variam por fornecedor ou que foram medidos por módulo (LEGO: 8 mm).
 *
 * LEGO®, SPIKE™ e MINDSTORMS® são marcas do LEGO Group, que não patrocina nem
 * apoia este site.
 */
import type { FingerShape, GripperKind, GripperStyle, SensorKind } from "./contract";
import { customDef } from "./custom";
import { LEGO_PARTS } from "./lego-parts";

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
  | "profile"
  | "bracket"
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
  | "light"
  | "custom";

export interface PartDef {
  id: string;
  name: string;
  group: PartGroup;
  system: PartSystem;
  look: PartLook;
  size: readonly [number, number, number];
  mass: number;
  color: string;
  /** cores em que a peça vem */
  colors?: string[];
  /** número do desenho na LDraw: a peça tem malha própria em `public/models/pecas` */
  design?: string;
  /** quantas vêm no conjunto LEGO 45678 (SPIKE Prime) */
  kit?: number;
  approx?: boolean;
  note?: string;
  bus?: Bus;
  /** pinos que ocupa numa placa (I2C é compartilhado: conta 0) */
  pins?: number;
  controller?: { motors: number; sensors: number; /** portas que servem para motor ou sensor */ shared?: boolean; pins?: number; gyro?: boolean };
  driver?: { channels: number };
  /** `shaft`: eixo de saída em relação ao centro (y) e à base (z); motores de tração giram em torno de x */
  motor?: { rpm: number; torque: number; responseMs: number; shaft: { y: number; z: number }; /** o eixo só sai para a direita: do outro lado, o motor vai virado */ oneSided?: boolean; traction: boolean; /** conta as voltas da roda */ encoder?: true };
  /** força do servo a 4,8 V, N·cm */
  servo?: { torque: number };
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
  /** `servo`: o que já vem na garra, para a conta de força */
  gripper?: { kind: GripperKind; style: GripperStyle; finger: FingerShape; reach: number; opening: number; height: number; capacity: number; servo?: string };
  /** feita pela pessoa: as medidas estão no id */
  custom?: true;
  /** computador que recebe a câmera */
  sees?: true;
  /** câmera que já traz o próprio computador */
  smart?: true;
  /** aumenta o que a placa liga: saídas de servo ou canais I2C */
  expands?: "servo" | "i2c";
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

const BLUE = "#1d4ed8";
const YELLOW = "#facc15";
const DARK = "#1f2937";
const WHITE = "#f4f4f4";
const LEGO_BLACK = "#1b2a34";
const LEGO_GREY = "#a0a5a9";
const GREY = "#94a3b8";
/** passo dos furos Technic, mm */
export const MODULE = 8;
const kgcm = (v: number) => Math.round(v * 98.07) / 10;

const controllers: PartDef[] = [
  { id: "spike-hub", name: "Hub grande SPIKE Prime", group: "controlador", system: "lego", look: "hub", size: [56, 88, 32], mass: 140, color: WHITE, design: "45601", kit: 1, approx: true, bus: "lpf2", controller: { motors: 6, sensors: 6, shared: true, gyro: true }, battery: { volts: 7.2 }, note: "Seis portas para motor ou sensor, giroscópio e bateria dentro. Peso com a bateria." },
  { id: "ev3-brick", name: "Bloco EV3", group: "controlador", system: "lego", look: "hub", size: [72, 111, 51], mass: 270, color: WHITE, design: "95646c01", approx: true, bus: "ev3", controller: { motors: 4, sensors: 4 }, battery: { volts: 7.4 }, note: "Quatro portas de motor e quatro de sensor. Peso com a bateria." },
  { id: "arduino-uno", name: "Arduino Uno R3", group: "controlador", system: "arduino", look: "board", size: [53.4, 68.6, 15], mass: 25, color: "#0f7391", bus: "pinos", controller: { motors: 0, sensors: 20, pins: 18 }, note: "5 V. Precisa de uma ponte H para os motores." },
  { id: "arduino-nano", name: "Arduino Nano", group: "controlador", system: "arduino", look: "board", size: [18, 45, 14], mass: 7, color: "#0f7391", bus: "pinos", controller: { motors: 0, sensors: 20, pins: 20 }, note: "5 V, cabe na protoboard." },
  { id: "arduino-mega", name: "Arduino Mega 2560", group: "controlador", system: "arduino", look: "board", size: [53.3, 101.5, 15], mass: 37, color: "#0f7391", bus: "pinos", controller: { motors: 0, sensors: 60, pins: 68 }, note: "5 V, com muitos pinos para vários sensores." },
  { id: "esp32-devkit", name: "ESP32 DevKit", group: "controlador", system: "arduino", look: "board", size: [28, 52, 14], mass: 10, color: "#16181d", approx: true, bus: "pinos", controller: { motors: 0, sensors: 24, pins: 24 }, note: "3,3 V: não ligue saída de 5 V direto nos pinos." },
  { id: "pi-pico", name: "Raspberry Pi Pico", group: "controlador", system: "arduino", look: "board", size: [21, 51, 4], mass: 3, color: "#1c8a45", approx: true, bus: "pinos", controller: { motors: 0, sensors: 26, pins: 26 }, note: "3,3 V." },
  { id: "raspberry-pi-4", name: "Raspberry Pi 4", group: "controlador", system: "arduino", look: "board", size: [56, 85, 17], mass: 46, color: "#157a3c", bus: "pinos", controller: { motors: 0, sensors: 26, pins: 26 }, sees: true, note: "3,3 V nos pinos. Recebe a câmera e conversa com a outra placa." },
  { id: "raspberry-pi-5", name: "Raspberry Pi 5", group: "controlador", system: "arduino", look: "board", size: [56, 85, 17], mass: 46, color: "#157a3c", bus: "pinos", controller: { motors: 0, sensors: 26, pins: 26 }, sees: true, note: "3,3 V nos pinos. Pede fonte de 5 V e 5 A. A câmera precisa do cabo estreito." },
  { id: "raspberry-pi-zero-2", name: "Raspberry Pi Zero 2 W", group: "controlador", system: "arduino", look: "board", size: [30, 65, 5], mass: 11, color: "#157a3c", approx: true, bus: "pinos", controller: { motors: 0, sensors: 26, pins: 26 }, sees: true, note: "Pequeno e leve, com Wi-Fi. A câmera precisa do cabo estreito." },
  { id: "microbit", name: "BBC micro:bit", group: "controlador", system: "arduino", look: "board", size: [52, 42, 11], mass: 9, color: "#16181d", approx: true, bus: "pinos", controller: { motors: 0, sensors: 12, pins: 16 }, note: "3,3 V, com bússola e acelerômetro." },
  { id: "l298n", name: "Ponte H L298N", group: "controlador", system: "arduino", look: "board", size: [43, 43, 26.6], mass: 30, color: "#c62a1c", approx: true, bus: "pinos", pins: 6, driver: { channels: 2 }, note: "Dois motores. Perde cerca de 2 V no caminho." },
  { id: "tb6612", name: "Ponte H TB6612FNG", group: "controlador", system: "arduino", look: "board", size: [20, 20, 3.5], mass: 4, color: "#c62a1c", approx: true, bus: "pinos", pins: 6, driver: { channels: 2 }, note: "Dois motores pequenos, com pouca perda." },
  { id: "drv8833", name: "Ponte H DRV8833", group: "controlador", system: "arduino", look: "board", size: [16, 18.5, 3.5], mass: 2, color: "#5b2a86", approx: true, bus: "pinos", pins: 4, driver: { channels: 2 }, note: "Dois motores pequenos, com até 10 V. Usa quatro pinos com PWM." },
  { id: "mx1508", name: "Mini ponte H MX1508", group: "controlador", system: "arduino", look: "board", size: [21, 24.7, 5], mass: 5, color: "#c62a1c", approx: true, bus: "pinos", pins: 4, driver: { channels: 2 }, note: "Dois motores pequenos, de 2 a 10 V, com até 1,5 A em cada." },
  { id: "bts7960", name: "Ponte H BTS7960", group: "controlador", system: "arduino", look: "board", size: [50, 50, 43], mass: 66, color: "#1c8a45", approx: true, bus: "pinos", pins: 2, driver: { channels: 1 }, note: "Um motor forte. Use duas, uma de cada lado." },
  { id: "shield-l293d", name: "Shield de motores L293D", group: "controlador", system: "arduino", look: "board", size: [53.4, 68.6, 21], mass: 32, color: "#1554a5", approx: true, bus: "pinos", pins: 6, driver: { channels: 4 }, note: "Encaixa no Uno ou no Mega e aciona quatro motores." },
];

const boards: PartDef[] = [
  { id: "pca9685", name: "Placa de servos PCA9685", group: "controlador", system: "arduino", look: "board", size: [62.5, 25.4, 13], mass: 11, color: "#1554a5", approx: true, bus: "pinos", pins: 0, expands: "servo", note: "Até 16 servos com só dois fios, pelo I2C. Alimente os servos no borne dela." },
  { id: "tca9548a", name: "Multiplexador I2C TCA9548A", group: "controlador", system: "arduino", look: "board", size: [31, 20, 4], mass: 3, color: "#16181d", approx: true, bus: "pinos", pins: 0, expands: "i2c", note: "Oito canais: use sensores com o mesmo endereço, um em cada." },
];

const motors: PartDef[] = [
  { id: "spike-motor-g", name: "Motor angular grande SPIKE", group: "motor", system: "lego", look: "motor", size: [32, 72, 40], mass: 72, color: WHITE, design: "54675", kit: 1, approx: true, bus: "lpf2", motor: { rpm: 175, torque: 25, responseMs: 90, shaft: { y: 24, z: 20 }, oneSided: true, traction: true, encoder: true } },
  { id: "spike-motor-m", name: "Motor angular médio SPIKE", group: "motor", system: "lego", look: "motor", size: [32, 71.6, 24], mass: 52, color: WHITE, design: "54696", kit: 2, approx: true, bus: "lpf2", motor: { rpm: 185, torque: 18, responseMs: 80, shaft: { y: 24, z: 12 }, oneSided: true, traction: true, encoder: true } },
  { id: "ev3-motor-g", name: "Motor grande EV3", group: "motor", system: "lego", look: "motor", size: [40, 107, 55], mass: 76, color: WHITE, design: "95658", approx: true, bus: "ev3", motor: { rpm: 165, torque: 42, responseMs: 100, shaft: { y: 42, z: 11.6 }, traction: true, encoder: true } },
  { id: "ev3-motor-m", name: "Motor médio EV3", group: "motor", system: "lego", look: "servo", size: [24, 72.4, 31], mass: 36, color: WHITE, design: "99455", approx: true, bus: "ev3", motor: { rpm: 245, torque: 12, responseMs: 70, shaft: { y: 36, z: 19.6 }, traction: false, encoder: true }, note: "Eixo na ponta: bom para garras." },
  { id: "tt-motor", name: "Motor TT 1:48 (amarelo)", group: "motor", system: "arduino", look: "gearmotor", size: [18, 70, 22], mass: 30.6, color: "#f2c31b", bus: "pinos", motor: { rpm: 200, torque: kgcm(0.8), responseMs: 130, shaft: { y: 24, z: 11 }, traction: true }, note: "Valores a 6 V. Fraco para rampa com robô pesado." },
  { id: "tt-motor-120", name: "Motor TT 1:120", group: "motor", system: "arduino", look: "gearmotor", size: [18, 70, 22], mass: 31, color: "#f2c31b", approx: true, bus: "pinos", motor: { rpm: 100, torque: kgcm(2), responseMs: 120, shaft: { y: 24, z: 11 }, traction: true }, note: "Metade da velocidade e cerca de 2,5 vezes a força do 1:48." },
  { id: "tt-motor-encoder", name: "Motor TT 1:48 com encoder", group: "motor", system: "arduino", look: "gearmotor", size: [18, 74, 22], mass: 36, color: "#f2c31b", approx: true, bus: "pinos", pins: 2, motor: { rpm: 200, torque: kgcm(0.8), responseMs: 130, shaft: { y: 26, z: 11 }, traction: true, encoder: true }, note: "Conta as voltas pelo eixo de trás. As contagens mudam com a marca: confira o seu." },
  { id: "tt-motor-120-encoder", name: "Motor TT 1:120 com encoder", group: "motor", system: "arduino", look: "gearmotor", size: [18, 74, 22], mass: 37, color: "#f2c31b", approx: true, bus: "pinos", pins: 2, motor: { rpm: 100, torque: kgcm(2), responseMs: 120, shaft: { y: 26, z: 11 }, traction: true, encoder: true }, note: "Mais força e metade da velocidade do 1:48. Confira as contagens por volta do seu." },
  { id: "motor-25d", name: "Motorredutor 25 mm 34:1, 12 V", group: "motor", system: "arduino", look: "gearmotor", size: [52, 25, 25], mass: 88, color: "#d3d8de", bus: "pinos", motor: { rpm: 230, torque: kgcm(4.7), responseMs: 100, shaft: { y: 0, z: 12.5 }, oneSided: true, traction: true }, note: "Pololu 25D MP. A 6 V, metade da velocidade e da força." },
  { id: "motor-25d-encoder", name: "Motorredutor 25 mm 34:1 com encoder", group: "motor", system: "arduino", look: "gearmotor", size: [66, 25, 25], mass: 104, color: "#d3d8de", approx: true, bus: "pinos", pins: 2, motor: { rpm: 230, torque: kgcm(4.7), responseMs: 100, shaft: { y: 0, z: 12.5 }, oneSided: true, traction: true, encoder: true }, note: "12 V, com 48 contagens por volta do motor: cerca de 1.633 por volta da roda." },
  { id: "motor-37d", name: "Motorredutor 37 mm, 12 V", group: "motor", system: "arduino", look: "gearmotor", size: [54, 37, 37], mass: 160, color: "#d3d8de", approx: true, bus: "pinos", motor: { rpm: 110, torque: kgcm(8), responseMs: 120, shaft: { y: 0, z: 18.5 }, oneSided: true, traction: true }, note: "Forte e pesado. Muda muito com a redução: confira o seu. Pede ponte H de 5 A ou mais." },
  { id: "motor-n20", name: "Micro motorredutor N20", group: "motor", system: "arduino", look: "gearmotor", size: [34, 12, 10], mass: 10, color: "#aeb4bd", approx: true, bus: "pinos", motor: { rpm: 200, torque: kgcm(1.2), responseMs: 90, shaft: { y: 0, z: 5 }, oneSided: true, traction: true }, note: "Muda muito com a redução: confira o seu." },
  { id: "motor-n20-encoder", name: "Micro motorredutor N20 com encoder", group: "motor", system: "arduino", look: "gearmotor", size: [42, 12, 12], mass: 14, color: "#aeb4bd", approx: true, bus: "pinos", pins: 2, motor: { rpm: 200, torque: kgcm(1.2), responseMs: 90, shaft: { y: 0, z: 6 }, oneSided: true, traction: true, encoder: true }, note: "As contagens por volta mudam com a redução: confira o seu." },
];

const wheels: PartDef[] = [
  { id: "roda-tt", name: "Roda 65 × 26 para TT", group: "roda", system: "arduino", look: "wheel", size: [26, 65, 65], mass: 35, color: DARK, approx: true, wheel: { diameter: 65, width: 26, grip: 0.8 } },
  { id: "roda-80", name: "Roda 80 × 10 de silicone", group: "roda", system: "arduino", look: "wheel", size: [10, 80, 80], mass: 20, color: DARK, approx: true, wheel: { diameter: 80, width: 10, grip: 0.95 } },
  { id: "roda-n20", name: "Roda 43 × 19 para N20", group: "roda", system: "arduino", look: "wheel", size: [19, 43, 43], mass: 14, color: DARK, approx: true, wheel: { diameter: 43, width: 19, grip: 0.85 } },
  { id: "roda-70", name: "Roda 70 × 8 Pololu", group: "roda", system: "arduino", look: "wheel", size: [8, 70, 70], mass: 11, color: DARK, approx: true, wheel: { diameter: 70, width: 8, grip: 0.9 } },
  { id: "roda-mecanum-60", name: "Roda mecanum 60 mm", group: "roda", system: "geral", look: "omni", size: [31, 60, 60], mass: 62, color: GREY, approx: true, wheel: { diameter: 60, width: 31, grip: 0.6 }, note: "No simulador, o robô com ela só anda e gira: não desliza de lado." },
  { id: "lego-roda-56", name: "Roda LEGO 56 × 14", group: "roda", system: "lego", look: "wheel", size: [14, 56, 56], mass: 18, color: LEGO_BLACK, design: "39367p01", kit: 4, approx: true, wheel: { diameter: 56, width: 14, grip: 0.85 } },
  { id: "lego-roda-88", name: "Roda LEGO 88 × 14", group: "roda", system: "lego", look: "wheel", size: [14, 88, 88], mass: 36, color: LEGO_BLACK, design: "49295p01", approx: true, wheel: { diameter: 88, width: 14, grip: 0.85 } },
  { id: "lego-roda-56-28", name: "Roda LEGO 56 × 28", group: "roda", system: "lego", look: "wheel", size: [28, 56, 56], mass: 27, color: LEGO_GREY, design: "56908", approx: true, wheel: { diameter: 56, width: 28, grip: 0.9 } },
  { id: "lego-roda-62", name: "Roda LEGO 62,4 × 20", group: "roda", system: "lego", look: "wheel", size: [20, 62.4, 62.4], mass: 24, color: LEGO_GREY, design: "86652", approx: true, wheel: { diameter: 62.4, width: 20, grip: 0.9 } },
  { id: "roda-omni", name: "Roda omni 58 mm", group: "roda", system: "geral", look: "omni", size: [24, 58, 58], mass: 40, color: GREY, approx: true, wheel: { diameter: 58, width: 24, grip: 0.6 } },
  { id: "esteira", name: "Esteira de borracha (um lado)", group: "roda", system: "geral", look: "track", size: [28, 168, 48], mass: 90, color: DARK, approx: true, track: { diameter: 48, width: 28, base: 120, grip: 1 } },
  { id: "roda-boba", name: "Roda boba de esfera", group: "roda", system: "geral", look: "caster", size: [22, 30, 20], mass: 12, color: "#cbd5e1", approx: true, caster: true },
  { id: "roda-boba-metal", name: "Roda boba de metal, esfera de 19 mm", group: "roda", system: "geral", look: "caster", size: [44, 22, 23.5], mass: 28, color: "#cbd5e1", approx: true, caster: true, note: "Aba com dois furos M3. Rola melhor que a de plástico." },
  { id: "rodizio", name: "Rodízio giratório pequeno", group: "roda", system: "geral", look: "caster", size: [38, 32, 38], mass: 26, color: "#c3c7cb", approx: true, caster: true, note: "Passa bem por lombada, mas atrasa um pouco ao virar." },
  { id: "lego-roda-boba", name: "Esfera de apoio LEGO", group: "roda", system: "lego", look: "caster", size: [22.4, 39.2, 38.2], mass: 12, color: "#36aebf", design: "39370", kit: 1, approx: true, caster: true },
];

const row = (n: number, pitch: number) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * pitch);
const sensors: PartDef[] = [
  { id: "spike-cor", name: "Sensor de cor SPIKE", group: "sensor", system: "lego", look: "eye-down", size: [24, 23.2, 23.6], mass: 17, color: WHITE, design: "37308", kit: 1, approx: true, bus: "lpf2", sensor: { kinds: ["line", "color"], spot: 12, best: [8, 24] }, note: "Lê cor e luz refletida. Melhor a 16 mm da pista." },
  { id: "spike-distancia", name: "Sensor de distância SPIKE", group: "sensor", system: "lego", look: "sonar", size: [56, 31.6, 23.2], mass: 25, color: WHITE, design: "37316", kit: 1, approx: true, bus: "lpf2", sensor: { kinds: ["distance"], range: 2000, fov: 30 }, note: "De 5 a 200 cm." },
  { id: "spike-forca", name: "Sensor de força SPIKE", group: "sensor", system: "lego", look: "switch", size: [24, 48, 23.6], mass: 18, color: WHITE, design: "37312", kit: 1, approx: true, bus: "lpf2", sensor: { kinds: ["touch"] } },
  { id: "ev3-cor", name: "Sensor de cor EV3", group: "sensor", system: "lego", look: "eye-down", size: [24, 31.2, 39.6], mass: 14, color: WHITE, design: "95650", approx: true, bus: "ev3", sensor: { kinds: ["line", "color"], spot: 10, best: [4, 14] } },
  { id: "ev3-ultrassom", name: "Sensor ultrassônico EV3", group: "sensor", system: "lego", look: "sonar", size: [55.2, 47.4, 31.2], mass: 24, color: WHITE, design: "95652", approx: true, bus: "ev3", sensor: { kinds: ["distance"], range: 2500, fov: 30 }, note: "De 3 a 250 cm." },
  { id: "ev3-giro", name: "Giroscópio EV3", group: "sensor", system: "lego", look: "emitter", size: [24, 39.6, 31.2], mass: 11, color: WHITE, design: "99380", approx: true, bus: "ev3", sensor: { kinds: ["gyro"] } },
  { id: "ev3-toque", name: "Sensor de toque EV3", group: "sensor", system: "lego", look: "switch", size: [24, 43.6, 31.2], mass: 13, color: WHITE, design: "95648", approx: true, bus: "ev3", sensor: { kinds: ["touch"] } },
  { id: "tcrt5000", name: "Sensor de linha TCRT5000", group: "sensor", system: "arduino", look: "ir-bar", size: [11, 32, 9], mass: 3, color: "#1554a5", approx: true, bus: "pinos", pins: 1, sensor: { kinds: ["line"], spot: 6, best: [1, 8] } },
  { id: "tcrt-5x", name: "Barra com 5 sensores de linha", group: "sensor", system: "arduino", look: "ir-bar", size: [80, 17, 9], mass: 9, color: "#16181d", approx: true, bus: "pinos", pins: 5, sensor: { kinds: ["line"], offsets: row(5, 16), spot: 8, best: [2, 10] } },
  { id: "tcrt-3x", name: "Barra com 3 sensores de linha", group: "sensor", system: "arduino", look: "ir-bar", size: [50, 17, 9], mass: 6, color: "#16181d", approx: true, bus: "pinos", pins: 3, sensor: { kinds: ["line"], offsets: row(3, 16), spot: 8, best: [2, 10] } },
  { id: "qtr-8a", name: "Barra QTR-8A (8 sensores)", group: "sensor", system: "arduino", look: "ir-bar", size: [75, 12.7, 3.2], mass: 3.1, color: "#157a3c", bus: "pinos", pins: 8, sensor: { kinds: ["line"], offsets: row(8, 9.525), spot: 6, best: [2, 6] }, note: "Melhor a 3 mm da pista; no máximo a 6 mm." },
  { id: "tcs34725", name: "Sensor de cor TCS34725", group: "sensor", system: "arduino", look: "eye-down", size: [20, 20, 4], mass: 3, color: "#16181d", approx: true, bus: "pinos", pins: 0, sensor: { kinds: ["color"], spot: 12, best: [3, 15] }, note: "I2C com endereço fixo: para usar dois, junte um multiplexador TCA9548A." },
  { id: "apds9960", name: "Sensor de cor e gestos APDS-9960", group: "sensor", system: "arduino", look: "eye-down", size: [15.3, 20, 4], mass: 2, color: "#5b2a86", approx: true, bus: "pinos", pins: 0, sensor: { kinds: ["color"], spot: 14, best: [5, 25] }, note: "I2C, 3,3 V. Endereço diferente do TCS34725: dá para usar um de cada." },
  { id: "hc-sr04", name: "Ultrassom HC-SR04", group: "sensor", system: "arduino", look: "sonar", size: [45, 16, 20], mass: 8.5, color: "#1554a5", bus: "pinos", pins: 2, sensor: { kinds: ["distance"], range: 4000, fov: 15 }, note: "De 2 a 400 cm. O eco sai em 5 V." },
  { id: "vl53l0x", name: "Laser VL53L0X", group: "sensor", system: "arduino", look: "emitter", size: [18, 3, 13], mass: 2, color: "#5b2a86", approx: true, bus: "pinos", pins: 1, sensor: { kinds: ["distance"], range: 1200, fov: 25 }, note: "I2C. Bom para medir de perto." },
  { id: "vl53l1x", name: "Laser VL53L1X", group: "sensor", system: "arduino", look: "emitter", size: [18, 3, 13], mass: 2, color: "#16181d", approx: true, bus: "pinos", pins: 1, sensor: { kinds: ["distance"], range: 4000, fov: 27 }, note: "I2C. Até 4 m no escuro; com muita luz, bem menos." },
  { id: "sharp-2y0a21", name: "Infravermelho Sharp 2Y0A21", group: "sensor", system: "arduino", look: "emitter", size: [44.5, 13.5, 18.9], mass: 4, color: "#1b1d23", approx: true, bus: "pinos", pins: 1, sensor: { kinds: ["distance"], range: 800, fov: 5 }, note: "De 10 a 80 cm: mais perto que isso, a leitura engana." },
  { id: "mpu6050", name: "Giroscópio MPU-6050", group: "sensor", system: "arduino", look: "board", size: [16, 21, 4], mass: 2, color: "#1554a5", approx: true, bus: "pinos", pins: 0, sensor: { kinds: ["gyro"] }, note: "I2C, com acelerômetro." },
  { id: "bno055", name: "Orientação BNO055", group: "sensor", system: "arduino", look: "board", size: [20, 27, 3], mass: 3, color: "#1b4f9c", approx: true, bus: "pinos", pins: 0, sensor: { kinds: ["gyro"] }, note: "I2C. Já entrega o ângulo pronto." },
  { id: "mpu9250", name: "Giroscópio e bússola MPU-9250", group: "sensor", system: "arduino", look: "board", size: [15, 25, 3.5], mass: 3, color: "#5b2a86", approx: true, bus: "pinos", pins: 0, sensor: { kinds: ["gyro"] }, note: "I2C. A bússola se confunde perto dos motores." },
  { id: "pixy2", name: "Câmera Pixy2", group: "sensor", system: "geral", look: "emitter", size: [42, 15, 38], mass: 10, color: "#157a3c", approx: true, bus: "pinos", pins: 0, smart: true, sensor: { kinds: ["camera"], range: 600, fov: 60 }, note: "I2C. Acha cores e linhas sozinha: não precisa de Raspberry Pi." },
  { id: "huskylens", name: "Câmera HuskyLens", group: "sensor", system: "geral", look: "emitter", size: [52, 17, 44.5], mass: 30, color: "#17191f", approx: true, bus: "pinos", pins: 0, smart: true, sensor: { kinds: ["camera"], range: 600, fov: 60 }, note: "I2C, com tela atrás. Aprende cores, linhas e objetos." },
  { id: "camera-pi", name: "Câmera do Raspberry Pi", group: "sensor", system: "geral", look: "emitter", size: [25, 9, 24], mass: 3.4, color: "#157a3c", approx: true, sensor: { kinds: ["camera"], range: 600, fov: 62 }, note: "Módulo v2, pelo cabo chato. Precisa de um Raspberry Pi no robô." },
  { id: "microswitch", name: "Chave fim de curso", group: "sensor", system: "arduino", look: "switch", size: [20, 12.2, 6.4], mass: 2, color: "#17191f", approx: true, bus: "pinos", pins: 1, sensor: { kinds: ["touch"] } },
];

const claw = { kind: "claw", style: "swing", finger: "straight", height: 34, capacity: 1 } as const;
const scoop = { kind: "scoop", style: "bucket", finger: "straight", height: 34, capacity: 1 } as const;
const actuators: PartDef[] = [
  { id: "garra-concha", name: "Garra em concha com MG90S", group: "atuador", system: "arduino", look: "claw", size: [92, 88, 32], mass: 78, color: "#e8622c", approx: true, bus: "pinos", pins: 2, gripper: { ...claw, finger: "cup", reach: 88, opening: 86, height: 38, servo: "mg90s" }, note: "Os dedos envolvem a bola: ela não rola para fora na curva." },
  { id: "garra-paralela", name: "Garra paralela com MG996R", group: "atuador", system: "arduino", look: "claw", size: [110, 96, 40], mass: 142, color: "#1f8a70", approx: true, bus: "pinos", pins: 2, gripper: { ...claw, style: "parallel", finger: "vee", reach: 96, opening: 96, height: 40, servo: "mg996r" }, note: "Engrenagem e duas cremalheiras: os dedos fecham retos e centram a bola." },
  { id: "cacamba-servo", name: "Caçamba para três vítimas", group: "atuador", system: "arduino", look: "scoop", size: [130, 86, 40], mass: 128, color: "#f2b01e", approx: true, bus: "pinos", pins: 1, gripper: { ...scoop, reach: 86, opening: 126, height: 46, capacity: 3, servo: "mg996r" }, note: "Recolhe, levanta e despeja. Leva todas de uma vez." },
  { id: "coletor-rolo", name: "Coletor de rolo", group: "atuador", system: "arduino", look: "scoop", size: [130, 78, 44], mass: 118, color: "#3b6fd4", approx: true, bus: "pinos", pins: 1, gripper: { ...scoop, style: "roller", reach: 78, opening: 120, height: 44, capacity: 2, servo: "fs90r" }, note: "O rolo puxa a vítima para dentro enquanto o robô anda. Ao contrário, ele devolve." },
  { id: "garra-lego-paralela", name: "Garra Technic paralela", group: "atuador", system: "lego", look: "claw", size: [104, 88, 32], mass: 52, color: "#0055bf", approx: true, gripper: { ...claw, style: "parallel", reach: 88, opening: 88, height: 32 }, note: "Uma engrenagem de 12 dentes entre duas cremalheiras. Precisa de um motor." },
  { id: "cacamba-lego", name: "Caçamba Technic", group: "atuador", system: "lego", look: "scoop", size: [120, 80, 40], mass: 58, color: "#f2cd37", approx: true, gripper: { ...scoop, reach: 80, opening: 112, height: 40, capacity: 2 }, note: "Precisa de um motor para levantar." },
  { id: "fs90r", name: "Servo de giro contínuo FS90R", group: "atuador", system: "arduino", look: "servo", size: [12.2, 32.2, 31], mass: 9, color: "#2f8f4e", approx: true, bus: "pinos", pins: 1, servo: { torque: kgcm(1.3) }, note: "Gira sem parar, como um motor: 90 é parado." },
  { id: "garra-servo", name: "Garra com servo", group: "atuador", system: "arduino", look: "claw", size: [70, 80, 30], mass: 65, color: YELLOW, approx: true, bus: "pinos", pins: 2, gripper: { ...claw, reach: 80, opening: 80, servo: "sg90" }, note: "Com um servo para abrir e outro para levantar." },
  { id: "pa-servo", name: "Pá com servo", group: "atuador", system: "arduino", look: "scoop", size: [100, 70, 30], mass: 50, color: "#f97316", approx: true, bus: "pinos", pins: 1, gripper: { ...scoop, reach: 70, opening: 100, servo: "sg90" } },
  { id: "garra-lego", name: "Garra Technic", group: "atuador", system: "lego", look: "claw", size: [72, 80, 32], mass: 40, color: "#dc2626", approx: true, gripper: { ...claw, reach: 80, opening: 72 }, note: "Precisa de um motor para mexer." },
  { id: "pa-lego", name: "Pá Technic", group: "atuador", system: "lego", look: "scoop", size: [96, 72, 32], mass: 36, color: "#dc2626", approx: true, gripper: { ...scoop, reach: 72, opening: 96 }, note: "Precisa de um motor para mexer." },
  { id: "sg90", name: "Micro servo SG90", group: "atuador", system: "arduino", look: "servo", size: [12.2, 32.2, 31], mass: 9, color: "#2059c9", bus: "pinos", pins: 1, servo: { torque: kgcm(1.8) }, note: "1,8 kgf·cm a 4,8 V." },
  { id: "mg90s", name: "Micro servo MG90S", group: "atuador", system: "arduino", look: "servo", size: [12.2, 32.5, 35], mass: 13.4, color: "#22252c", approx: true, bus: "pinos", pins: 1, servo: { torque: kgcm(1.8) }, note: "Como o SG90, com engrenagens de metal." },
  { id: "mg996r", name: "Servo MG996R", group: "atuador", system: "arduino", look: "servo", size: [20, 54, 43], mass: 55, color: "#202228", bus: "pinos", pins: 1, servo: { torque: kgcm(9.4) }, note: "9,4 kgf·cm a 4,8 V. Não alimente pela placa." },
  { id: "ds3218", name: "Servo DS3218 de 20 kg", group: "atuador", system: "arduino", look: "servo", size: [20, 54, 43], mass: 60, color: "#b3261e", approx: true, bus: "pinos", pins: 1, servo: { torque: kgcm(18) }, note: "Digital, com engrenagens de metal. Puxa até 2 A: regulador próprio." },
  { id: "rele", name: "Módulo relé de 1 canal", group: "atuador", system: "arduino", look: "board", size: [17, 43, 19], mass: 14, color: "#1554a5", approx: true, bus: "pinos", pins: 1, note: "Liga e desliga uma bomba, um ímã ou uma luz. Só com a tensão da bateria." },
  { id: "botao", name: "Botão de largada", group: "atuador", system: "arduino", look: "light", size: [12, 12, 12], mass: 2, color: "#d3262b", approx: true, bus: "pinos", pins: 1, note: "Entre o pino e o GND, com INPUT_PULLUP." },
  { id: "fita-ws2812", name: "Barra com 8 LEDs WS2812", group: "atuador", system: "arduino", look: "light", size: [54, 10.2, 3], mass: 3, color: "#16181d", approx: true, bus: "pinos", pins: 1, note: "Um fio só para os oito LEDs coloridos." },
  { id: "oled-13", name: "Display OLED 1,3\"", group: "atuador", system: "arduino", look: "display", size: [35.4, 4, 33.5], mass: 8, color: "#1554a5", approx: true, bus: "pinos", pins: 0, note: "I2C. Pede a biblioteca do SH1106." },
  { id: "oled", name: "Display OLED 0,96\"", group: "atuador", system: "arduino", look: "display", size: [27, 4, 27], mass: 5, color: "#1554a5", approx: true, bus: "pinos", pins: 0, note: "I2C. Mostra leituras durante o treino." },
  { id: "lcd-1602", name: "Display LCD 16 × 2", group: "atuador", system: "arduino", look: "display", size: [80, 11, 36], mass: 38, color: "#157a3c", approx: true, bus: "pinos", pins: 0, note: "I2C. Duas linhas de texto." },
  { id: "led", name: "LED", group: "atuador", system: "arduino", look: "light", size: [5, 5, 9], mass: 0.3, color: "#22c55e", approx: true, bus: "pinos", pins: 1 },
  { id: "buzzer", name: "Buzzer", group: "atuador", system: "arduino", look: "standoff", size: [12, 12, 10], mass: 2, color: "#15171c", approx: true, bus: "pinos", pins: 1 },
];

const power: PartDef[] = [
  { id: "power-bank", name: "Power bank de 5 V, 5000 mAh", group: "energia", system: "geral", look: "battery", size: [62, 96, 13], mass: 128, color: "#2b2d33", approx: true, battery: { volts: 5 }, note: "Para o Raspberry Pi. Confira se entrega 3 A." },
  { id: "bateria-18650", name: "Duas 18650 com suporte", group: "energia", system: "geral", look: "battery", size: [40, 77, 21], mass: 110, color: "#1d8f8a", approx: true, battery: { volts: 7.4 }, note: "Use com proteção e carregador próprio." },
  { id: "lipo-3s", name: "LiPo 3S 1000 mAh", group: "energia", system: "geral", look: "battery", size: [35, 72, 21], mass: 90, color: "#8c1d1d", approx: true, battery: { volts: 11.1 }, note: "Boa para motores de 12 V. Carregue sempre em local seguro." },
  { id: "lipo-2s", name: "LiPo 2S 1000 mAh", group: "energia", system: "geral", look: "battery", size: [30, 71, 13], mass: 55, color: "#1f4f9c", approx: true, battery: { volts: 7.4 }, note: "Leve. Carregue sempre em local seguro." },
  { id: "bateria-18650-3", name: "Três 18650 com suporte", group: "energia", system: "geral", look: "battery", size: [60, 77, 21], mass: 162, color: "#1d8f8a", approx: true, battery: { volts: 11.1 }, note: "Para motores de 12 V. Use com proteção e carregador próprio." },
  { id: "pilhas-aa", name: "Quatro pilhas AA", group: "energia", system: "geral", look: "battery", size: [63, 58, 16], mass: 115, color: "#22242a", approx: true, battery: { volts: 6 } },
  { id: "mini360", name: "Regulador Mini360", group: "energia", system: "arduino", look: "board", size: [11, 17, 4], mass: 1.5, color: "#1554a5", approx: true, note: "Minúsculo, até 1,8 A. Ajuste a saída antes de ligar a placa." },
  { id: "ubec-5v", name: "UBEC de 5 V, 3 A", group: "energia", system: "geral", look: "battery", size: [17, 43, 7.2], mass: 11, color: "#17191f", approx: true, note: "Regulador pronto para servos, sem ajuste." },
  { id: "borne-distribuicao", name: "Borne de distribuição", group: "energia", system: "geral", look: "board", size: [40, 22, 14], mass: 11, color: "#157a3c", approx: true, note: "Reparte 5 V e GND: acaba com vários fios no mesmo pino." },
  { id: "voltimetro", name: "Voltímetro de painel", group: "energia", system: "geral", look: "display", size: [30, 12, 11], mass: 4, color: "#17191f", approx: true, note: "Mostra a carga da bateria antes da rodada." },
  { id: "porta-fusivel", name: "Porta-fusível com fusível", group: "energia", system: "geral", look: "board", size: [16, 40, 14], mass: 6, color: "#17191f", approx: true, note: "No fio positivo, perto da bateria. Use 5 A ou 10 A." },
  { id: "chave-geral", name: "Chave liga e desliga", group: "energia", system: "geral", look: "switch", size: [15, 21, 24], mass: 6, color: "#15171c", approx: true, note: "No fio positivo da bateria. Furo de encaixe de 13 × 19 mm." },
  { id: "lm2596", name: "Regulador LM2596", group: "energia", system: "arduino", look: "board", size: [21, 43, 14], mass: 11, color: "#1554a5", approx: true, note: "Baixa a tensão da bateria para a placa e os servos." },
];

const plate = (w: number, l: number, h = 3): PartDef => ({ id: `chapa-${w}x${l}`, name: `Chapa de acrílico ${w} × ${l}`, group: "estrutura", system: "geral", look: "plate", size: [w, l, h], mass: Math.round((w * l * h * 1.19) / 1000), color: "#2563eb" });
const structure: PartDef[] = [
  plate(80, 120),
  plate(100, 150),
  plate(120, 180),
  plate(160, 200),
  plate(100, 100),
  plate(150, 150),
  plate(200, 200),
  { ...plate(150, 150), id: "chapa-redonda-150", name: "Chapa redonda de acrílico de 150 mm", mass: 63 },
  ...[100, 200].map((l): PartDef => ({ id: `perfil-2020-${l}`, name: `Perfil de alumínio 20 × 20, ${l} mm`, group: "estrutura", system: "geral", look: "profile", size: [20, l, 20], mass: Math.round(l * 0.46), color: "#c3c7cb", approx: true, note: "Prende com porca T e parafuso M5." })),
  ...[5, 10, 15, 20, 25, 30, 40, 50].map((h): PartDef => ({ id: `espacador-${h}`, name: `Espaçador M3 de ${h} mm`, group: "estrutura", system: "geral", look: "standoff", size: [6, 6, h], mass: h / 8, color: "#d4a94a", approx: true })),
  { id: "suporte-tt", name: "Suporte de alumínio para motor TT", group: "estrutura", system: "arduino", look: "bracket", size: [14, 34, 25], mass: 5, color: "#c3c7cb", approx: true, note: "Em L: dois parafusos no motor e dois na chapa." },
  { id: "suporte-n20", name: "Suporte para motor N20", group: "estrutura", system: "arduino", look: "bracket", size: [10, 26, 12], mass: 2, color: "#17191f", approx: true, note: "Abraça a caixa de redução. Dois parafusos M2." },
  { id: "suporte-25d", name: "Suporte para motor de 25 mm", group: "estrutura", system: "arduino", look: "bracket", size: [22, 30, 27], mass: 10, color: "#c3c7cb", approx: true, note: "Prende o motor pela face do eixo." },
  { id: "suporte-37d", name: "Suporte para motor de 37 mm", group: "estrutura", system: "arduino", look: "bracket", size: [28, 44, 42], mass: 24, color: "#c3c7cb", approx: true, note: "Prende o motor pela face do eixo, com seis parafusos." },
  { id: "suporte-hcsr04", name: "Suporte em pé para HC-SR04", group: "estrutura", system: "arduino", look: "bracket", size: [50, 16, 26], mass: 5, color: "#1554a5", approx: true, note: "Os dois olhos passam pelos furos." },
  { id: "cantoneira-20", name: "Cantoneira de alumínio 20 × 20", group: "estrutura", system: "geral", look: "bracket", size: [20, 20, 20], mass: 5, color: "#c3c7cb", approx: true, note: "Une duas chapas em ângulo reto." },
  { id: "dobradica", name: "Dobradiça pequena", group: "estrutura", system: "geral", look: "bracket", size: [25, 32, 5], mass: 4, color: "#d4a94a", approx: true, note: "Para tampa ou rampa de vítimas." },
  { id: "cinta-velcro", name: "Cinta de velcro para bateria", group: "estrutura", system: "geral", look: "bracket", size: [48, 16, 24], mass: 3, color: "#17191f", approx: true, note: "Passa por dois rasgos da chapa e segura a bateria." },
  { id: "para-choque", name: "Para-choque de borracha", group: "estrutura", system: "geral", look: "bracket", size: [90, 14, 14], mass: 12, color: "#22252b", approx: true, note: "Amortece a batida no obstáculo." },
  { id: "protoboard-400", name: "Protoboard de 400 pontos", group: "estrutura", system: "arduino", look: "brick", size: [55, 82, 9], mass: 38, color: "#f3f2ec", approx: true },
  { id: "protoboard-170", name: "Miniprotoboard de 170 pontos", group: "estrutura", system: "arduino", look: "brick", size: [35, 47, 9], mass: 14, color: "#f3f2ec", approx: true },
];

/** sem malha na biblioteca: fica o desenho esquemático */
const technic: PartDef[] = [...LEGO_PARTS, { id: "lego-painel-3x7", name: "Painel 3 × 7", group: "technic", system: "lego", look: "panel", size: [3 * MODULE, 7 * MODULE, MODULE], mass: 4, color: WHITE, approx: true }];

export const PARTS: readonly PartDef[] = [...controllers, ...boards, ...motors, ...wheels, ...sensors, ...actuators, ...power, ...structure, ...technic];
const INDEX = new Map(PARTS.map((p) => [p.id, p]));
export const partDef = (ref: string): PartDef | undefined => INDEX.get(ref) ?? customDef(ref);

/** peças reais que servem de modelo para um sensor deste tipo, no robô por medidas */
export const sensorModels = (kind: SensorKind) => PARTS.filter((p) => p.sensor?.kinds.includes(kind) && !p.sensor.offsets);
export const motorModels = () => PARTS.filter((p) => p.motor?.traction);
export const wheelModels = () => PARTS.filter((p) => p.wheel && p.look === "wheel");
