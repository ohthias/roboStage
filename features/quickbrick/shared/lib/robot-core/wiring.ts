/**
 * Ligações do robô montado com peças: cada terminal de uma peça vai a um pino da
 * placa, a uma porta do hub ou a um canal da ponte H. Daqui saem a conferência,
 * a ligação automática, o começo do programa e os pinos que o simulador aceita.
 * Só os fios de sinal são guardados; alimentação e GND aparecem como lembrete.
 * Sem React, three.js nem DOM.
 */
import { driveTrain, placeParts, type Placed } from "./assembly";
import { partDef, type PartDef } from "./catalog";
import type { RobotPart, RobotSpec, RobotWire } from "./contract";

/* ------------------------------ placas ------------------------------ */

export interface BoardPin {
  id: string;
  analog?: boolean;
  pwm?: boolean;
  /** só lê: não aciona nada */
  inputOnly?: boolean;
  /** o que lembrar ao usar este pino */
  note?: string;
  /** só quando os outros acabam */
  spare?: boolean;
  /** atende interrupção, para contar os pulsos do encoder */
  interrupt?: boolean;
}
export interface Board {
  pins: BoardPin[];
  /** portas de cabo pronto (LEGO), no lugar de pinos */
  ports?: boolean;
  sda: string;
  scl: string;
  volts: 5 | 3.3;
  /** maior valor de `analogRead` */
  adc: number;
  /** a biblioteca Servo tira o PWM destes pinos */
  servoTimer: string[];
}

const digital = (from: number, to: number, pwm: number[], int: number[]): BoardPin[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => ({ id: String(n), ...(pwm.includes(n) ? { pwm: true } : {}), ...(int.includes(n) ? { interrupt: true } : {}) }));
const analog = (n: number): BoardPin[] => Array.from({ length: n }, (_, i) => ({ id: `A${i}`, analog: true }));
const free = (ids: number[], adc: number[]): BoardPin[] => ids.map((n) => ({ id: String(n), pwm: true, interrupt: true, ...(adc.includes(n) ? { analog: true } : {}) }));
const ports = (ids: string): BoardPin[] => [...ids].map((id) => ({ id }));
const lego = { ports: true, sda: "", scl: "", volts: 5, adc: 0, servoTimer: [] } as const;
const avr = { volts: 5, adc: 1023 } as const;

/** 0 e 1 ficam de fora: são os do cabo USB */
export const BOARDS: Readonly<Record<string, Board>> = {
  "arduino-uno": { ...avr, pins: [...digital(2, 13, [3, 5, 6, 9, 10, 11], [2, 3]), ...analog(6)], sda: "A4", scl: "A5", servoTimer: ["9", "10"] },
  "arduino-nano": { ...avr, pins: [...digital(2, 13, [3, 5, 6, 9, 10, 11], [2, 3]), ...analog(6), ...["A6", "A7"].map((id) => ({ id, analog: true, inputOnly: true }))], sda: "A4", scl: "A5", servoTimer: ["9", "10"] },
  "arduino-mega": { ...avr, pins: [...digital(2, 53, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 44, 45, 46], [2, 3, 18, 19, 20, 21]), ...analog(16)], sda: "20", scl: "21", servoTimer: ["44", "45", "46"] },
  // 0 e 12 ficam de fora: ligados a uma peça, podem impedir a placa de iniciar. O segundo conversor analógico para com o Wi-Fi.
  "esp32-devkit": { pins: [...free([32, 33], [32, 33]), ...free([4, 13, 14, 25, 26, 27], [4, 13, 14, 25, 26, 27]).map((p) => ({ ...p, note: "analógico só com o Wi-Fi desligado" })), ...free([16, 17, 18, 19, 21, 22, 23], []), ...free([5, 15, 2], []).map((p) => ({ ...p, spare: true })), ...["34", "35", "36", "39"].map((id) => ({ id, analog: true, inputOnly: true, interrupt: true }))], sda: "21", scl: "22", volts: 3.3, adc: 4095, servoTimer: [] },
  "pi-pico": { pins: free([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 26, 27, 28], [26, 27, 28]), sda: "4", scl: "5", volts: 3.3, adc: 1023, servoTimer: [] },
  "spike-hub": { ...lego, pins: ports("ABCDEF"), servoTimer: [] },
  "ev3-brick": { ...lego, pins: ports("ABCD1234"), servoTimer: [] },
};

export interface Brain {
  part: RobotPart;
  def: PartDef;
  board: Board;
  /** começo do destino dos fios desta placa: "" na primeira, "2:" na segunda */
  prefix: "" | "2:";
}
/** as placas e hubs que mandam no robô, até duas, se as ligações delas forem conhecidas */
export const brains = (r: RobotSpec): Brain[] =>
  r.parts
    .flatMap((part) => {
      const def = partDef(part.ref);
      return def?.controller && BOARDS[def.id] ? [{ part, def, board: BOARDS[def.id] }] : [];
    })
    .slice(0, 2)
    .map((b, i): Brain => ({ ...b, prefix: i ? "2:" : "" }));
/**
 * Placas que rodam um programa próprio, até duas. O Raspberry Pi entra depois das
 * que têm pinos conhecidos: ele fala com a outra pelo USB, sem fio a desenhar.
 */
export const programmed = (r: RobotSpec): PartDef[] => {
  const all = r.parts.flatMap((p) => partDef(p.ref) ?? []).filter((d) => d.controller);
  return [...all.filter((d) => BOARDS[d.id]), ...all.filter((d) => !BOARDS[d.id])].slice(0, 2);
};
export const mainBoard = (r: RobotSpec): Brain | null => brains(r)[0] ?? null;
/** placa e pino de um destino como "5" ou "2:A" */
function pinAt(all: Brain[], to: string): { brain: Brain; pin: BoardPin } | null {
  const second = to.startsWith("2:");
  const brain = all[second ? 1 : 0];
  const pin = brain?.board.pins.find((p) => p.id === (second ? to.slice(2) : to));
  return pin ? { brain, pin } : null;
}

/* ------------------------------ terminais ------------------------------ */

type Need = "analog" | "read" | "input" | "digital" | "pwm" | "servo" | "interrupt" | "sda" | "scl" | "motor" | "sensor" | "channel";
export interface Terminal {
  id: string;
  /** para que serve */
  label: string;
  need: Need;
  /** cabo de qual família: SPIKE e EV3 não se misturam */
  bus?: string;
  /** sensor I2C que pode passar pelo multiplexador */
  muxed?: true;
  /** pode ficar sem fio: diz o que fazer nesse caso */
  optional?: string;
}
const t = (id: string, label: string, need: Need, optional?: string): Terminal => ({ id, label, need, ...(optional ? { optional } : {}) });
const I2C = [t("SDA", "dados do I2C", "sda"), t("SCL", "relógio do I2C", "scl")];

/** pinos de cada canal da ponte H: velocidade, frente e trás */
export const DRIVERS: Readonly<Record<string, Record<string, { en: string | null; a: string; b: string }>>> = {
  l298n: { A: { en: "ENA", a: "IN1", b: "IN2" }, B: { en: "ENB", a: "IN3", b: "IN4" } },
  tb6612: { A: { en: "PWMA", a: "AIN1", b: "AIN2" }, B: { en: "PWMB", a: "BIN1", b: "BIN2" } },
  mx1508: { A: { en: null, a: "IN1", b: "IN2" }, B: { en: null, a: "IN3", b: "IN4" } },
  bts7960: { A: { en: null, a: "RPWM", b: "LPWM" } },
  drv8833: { A: { en: null, a: "AIN1", b: "AIN2" }, B: { en: null, a: "BIN1", b: "BIN2" } },
};
/** encaixa na placa e usa estes pinos por dentro */
const SHIELD = { id: "shield-l293d", pins: ["3", "4", "5", "6", "7", "8", "11", "12"], channels: ["M1", "M2", "M3", "M4"] };

const JUMPER = "Sem fio, deixe o jumper da placa no lugar: o canal fica sempre ligado.";
const TERMINALS: Readonly<Record<string, Terminal[]>> = {
  l298n: [t("ENA", "velocidade do canal A", "pwm", JUMPER), t("IN1", "canal A, frente", "digital"), t("IN2", "canal A, trás", "digital"), t("IN3", "canal B, frente", "digital"), t("IN4", "canal B, trás", "digital"), t("ENB", "velocidade do canal B", "pwm", JUMPER)],
  tb6612: [t("PWMA", "velocidade do canal A", "pwm"), t("AIN1", "canal A, frente", "digital"), t("AIN2", "canal A, trás", "digital"), t("BIN1", "canal B, frente", "digital"), t("BIN2", "canal B, trás", "digital"), t("PWMB", "velocidade do canal B", "pwm")],
  mx1508: [t("IN1", "canal A, frente", "pwm"), t("IN2", "canal A, trás", "pwm"), t("IN3", "canal B, frente", "pwm"), t("IN4", "canal B, trás", "pwm")],
  bts7960: [t("RPWM", "frente", "pwm"), t("LPWM", "trás", "pwm")],
  drv8833: [t("AIN1", "canal A, frente", "pwm"), t("AIN2", "canal A, trás", "pwm"), t("BIN1", "canal B, frente", "pwm"), t("BIN2", "canal B, trás", "pwm")],
  "shield-l293d": [],
  tcrt5000: [t("OUT", "leitura", "read")],
  "hc-sr04": [t("TRIG", "dispara o som", "digital"), t("ECHO", "ouve o eco", "input")],
  vl53l0x: [...I2C, t("XSHUT", "liga e desliga o sensor", "digital", "Só é preciso quando há outra peça no mesmo endereço.")],
  vl53l1x: [...I2C, t("XSHUT", "liga e desliga o sensor", "digital", "Só é preciso quando há outra peça no mesmo endereço.")],
  rele: [t("SINAL", "liga o relé", "digital")],
  botao: [t("SINAL", "apertado em LOW", "digital")],
  "fita-ws2812": [t("SINAL", "dados dos LEDs", "digital")],
  "sharp-2y0a21": [t("OUT", "leitura", "analog")],
  microswitch: [t("NO", "contato", "digital")],
  "garra-concha": [t("ABRIR", "servo que abre", "servo"), t("ERGUER", "servo que levanta", "servo")],
  "garra-paralela": [t("ABRIR", "servo que abre", "servo"), t("ERGUER", "servo que levanta", "servo")],
  "garra-servo": [t("ABRIR", "servo que abre", "servo"), t("ERGUER", "servo que levanta", "servo")],
  led: [t("SINAL", "acende", "digital")],
  buzzer: [t("SINAL", "toca", "digital")],
};

/** o que precisa de fio nesta peça */
export function terminalsOf(def: PartDef): Terminal[] {
  const list = baseTerminals(def);
  return def.expands ? list : list.map((x) => (x.need === "sda" || x.need === "scl" ? { ...x, muxed: true } : x));
}
function baseTerminals(def: PartDef): Terminal[] {
  if (def.controller || !def.bus) return [];
  if (def.bus !== "pinos") return [{ ...t("CABO", "cabo", def.motor ? "motor" : "sensor"), bus: def.bus }];
  if (def.motor) return [t("MOTOR", "canal da ponte H", "channel"), ...(def.motor.encoder ? [t("C1", "pulsos do encoder", "interrupt"), t("C2", "sentido do encoder", "digital")] : [])];
  if (TERMINALS[def.id]) return TERMINALS[def.id];
  if (def.sensor?.offsets) return def.sensor.offsets.map((_, i) => t(`OUT${i + 1}`, `leitura ${i + 1}, da esquerda`, def.id === "qtr-8a" ? "analog" : "read"));
  if (def.gripper && def.pins === 2) return TERMINALS["garra-servo"];
  if (def.servo || def.gripper) return [t("SINAL", "servo", "servo")];
  return def.pins === 0 ? I2C : [];
}

/** fios que não vão a um pino de sinal */
export function powerHint(def: PartDef, volts: number): string | null {
  if (def.bus !== "pinos" || def.controller) return null;
  if (def.driver) return def.id === SHIELD.id ? "Encaixe o shield na placa e ligue a bateria no borne EXT_PWR." : `Bateria na entrada do motor. GND da bateria, da ponte H e da placa no mesmo ponto.${def.id === "tb6612" ? " STBY em 5 V." : def.id === "drv8833" ? " SLEEP em nível alto, se a sua placa tiver." : def.id === "bts7960" ? " VCC, R_EN e L_EN em 5 V." : ""}`;
  if (def.expands) return def.expands === "servo" ? "Ligue 5 V para os servos no borne da placa e una os GND." : "VCC e GND da placa. Cada sensor vai a um par SD e SC.";
  if (def.motor) return def.motor.encoder ? "Alimente o encoder com a tensão da placa." : null;
  if (def.servo || def.gripper) return "Alimente o servo por um regulador de 5 V, não pela placa, e una os GND.";
  if (def.id === "microswitch") return "O outro contato vai no GND.";
  if (def.id === "led") return "Resistor de 220 Ω a 330 Ω em série, e a outra perna no GND.";
  if (def.id === "buzzer" || def.id === "botao") return "O outro pino vai no GND.";
  if (def.id === "hc-sr04" && volts < 5) return "VCC em 5 V e GND. O ECHO sai em 5 V: baixe com um divisor de tensão antes do pino.";
  return `VCC em ${volts === 5 ? "5 V" : "3,3 V"} e GND.`;
}

/** peças que podem dividir o mesmo par de fios, com o endereço de fábrica */
const ADDRESS: Record<string, string> = { pca9685: "0x40", tca9548a: "0x70", "lcd-1602": "0x27", tcs34725: "0x29", vl53l0x: "0x29", vl53l1x: "0x29", apds9960: "0x39", mpu6050: "0x68", mpu9250: "0x68", pixy2: "0x54", huskylens: "0x32", "oled-13": "0x3C", bno055: "0x28", oled: "0x3C" };

/* ------------------------------ destinos ------------------------------ */

export const wireOf = (r: RobotSpec, part: string, pin: string) => r.wiring.find((w) => w.part === part && w.pin === pin)?.to ?? null;

const channelNames = (def: PartDef) => (def.id === SHIELD.id ? SHIELD.channels : Object.keys(DRIVERS[def.id] ?? {}));
const drivers = (r: RobotSpec) =>
  r.parts.flatMap((part) => {
    const def = partDef(part.ref);
    return def?.driver ? [{ part, def, channels: channelNames(def) }] : [];
  });

/** `<peça>/<canal><polaridade>`; "−" é o motor com os dois fios trocados */
export function readChannel(to: string): { driver: string; channel: string; sign: 1 | -1 } | null {
  const m = /^(.+)\/([A-Z]\d?)([+-])$/.exec(to);
  return m && { driver: m[1], channel: m[2], sign: m[3] === "+" ? 1 : -1 };
}

function fits(pin: BoardPin, need: Need, board: Board): boolean {
  if (board.ports) return need === "motor" ? /[A-F]/.test(pin.id) : need === "sensor" && (board.pins.some((p) => p.id === "1") ? /\d/.test(pin.id) : true);
  switch (need) {
    case "sda":
      return pin.id === board.sda;
    case "scl":
      return pin.id === board.scl;
    case "analog":
      return !!pin.analog;
    case "read":
    case "input":
      return true;
    case "pwm":
      return !!pin.pwm && !pin.inputOnly;
    case "interrupt":
      return !!pin.interrupt;
    case "digital":
    case "servo":
      return !pin.inputOnly;
    default:
      return false;
  }
}

export interface Target {
  to: string;
  label: string;
}
/** onde este terminal pode ser ligado */
export function targetsFor(r: RobotSpec, terminal: Terminal): Target[] {
  if (terminal.need === "channel")
    return drivers(r).flatMap(({ part, channels }, i, all) =>
      channels.flatMap((c) => {
        const name = `${all.length > 1 ? `Ponte ${i + 1}, ` : ""}${/^M/.test(c) ? c : `${all.length > 1 ? "c" : "C"}anal ${c}`}`;
        return [
          { to: `${part.id}/${c}+`, label: name },
          { to: `${part.id}/${c}-`, label: `${name}, fios trocados` },
        ];
      }),
    );
  const all = brains(r);
  const taken = shieldPins(r);
  const own = all.flatMap((b) => {
    if (terminal.bus ? b.def.bus !== terminal.bus : b.board.ports) return [];
    const name = all.length > 1 ? `${b.prefix ? "2ª" : "1ª"} placa, ` : "";
    return b.board.pins
      .filter((p) => fits(p, terminal.need, b.board) && (b.prefix || !taken.includes(p.id)))
      .map((p) => ({ to: b.prefix + p.id, label: `${name}${name ? (b.board.ports ? "porta" : "pino") : b.board.ports ? "Porta" : "Pino"} ${p.id}${p.note && terminal.need === "analog" ? ` (${p.note})` : ""}` }));
  });
  // placas que multiplicam saídas: servos no PCA9685, sensores I2C no TCA9548A
  const extra = r.parts.flatMap((part) => {
    const kind = partDef(part.ref)?.expands;
    if (kind === "servo" && terminal.need === "servo") return Array.from({ length: 16 }, (_, i) => ({ to: `${part.id}/S${i}`, label: `PCA9685, saída ${i}` }));
    if (kind === "i2c" && terminal.muxed) return Array.from({ length: 8 }, (_, i) => ({ to: `${part.id}/T${i}`, label: `Multiplexador, canal ${i}` }));
    return [];
  });
  return [...own, ...extra];
}
const shieldPins = (r: RobotSpec) => (r.parts.some((p) => p.ref === SHIELD.id) ? SHIELD.pins : []);

/** peças com fio, na ordem da montagem */
export const wiredParts = (r: RobotSpec) =>
  r.parts.flatMap((part) => {
    const def = partDef(part.ref);
    const terminals = def ? terminalsOf(def) : [];
    return def && (terminals.length || def.driver) ? [{ part, def, terminals }] : [];
  });

/** tira os fios de peças que saíram ou que não servem mais nesta placa */
export function cleanWiring(r: RobotSpec): RobotWire[] {
  if (!r.wiring.length) return r.wiring;
  const parts = new Map(wiredParts(r).map((w) => [w.part.id, w]));
  const seen = new Set<string>();
  const kept = r.wiring.filter((w) => {
    const terminal = parts.get(w.part)?.terminals.find((x) => x.id === w.pin);
    const key = `${w.part} ${w.pin}`;
    if (!terminal || seen.has(key) || !targetsFor(r, terminal).some((x) => x.to === w.to)) return false;
    seen.add(key);
    return true;
  });
  return kept.length === r.wiring.length ? r.wiring : kept;
}

/** liga, troca ou (com `null`) tira um fio */
export function setWire(r: RobotSpec, part: string, pin: string, to: string | null): RobotSpec {
  const rest = r.wiring.filter((w) => w.part !== part || w.pin !== pin);
  return { ...r, wiring: to ? [...rest, { part, pin, to }] : rest };
}

/* ------------------------------ ligação automática ------------------------------ */

/** o terminal mais exigente escolhe primeiro */
const ORDER: Need[] = ["sda", "scl", "interrupt", "analog", "pwm", "read", "input", "servo", "digital", "motor", "sensor", "channel"];
/** 5 e 6 primeiro: não dividem temporizador com servo nem com som */
const PWM_FIRST = ["5", "6", "3", "11"];

/** liga o que falta, sem mexer no que a pessoa já ligou */
export function autoWire(r: RobotSpec): RobotSpec {
  const main = mainBoard(r);
  const parts = wiredParts(r);
  const wiring = [...cleanWiring(r)];
  const has = (part: string, pin: string) => wiring.some((w) => w.part === part && w.pin === pin);
  const shared = (n: Need) => n === "sda" || n === "scl";

  if (main) {
    const all = brains(r);
    const servo = parts.some((p) => p.terminals.some((x) => x.need === "servo"));
    const i2c = parts.some((p) => p.terminals.some((x) => x.need === "sda"));
    const bus = i2c ? all.filter((b) => !b.board.ports).flatMap((b) => [b.prefix + b.board.sda, b.prefix + b.board.scl]) : [];
    const used = new Set([...bus, ...wiring.filter((w) => !/\/[A-SU-Z]\d?[+-]$/.test(w.to)).map((w) => w.to)]);
    /** menor = melhor: guarda os pinos especiais para quem precisa deles */
    const cost = (to: string, need: Need) => {
      const at = pinAt(all, to);
      // saída do PCA9685 é melhor que gastar pino
      if (!at) return -20 + Number(/\d+$/.exec(to)?.[0] ?? 0) / 100;
      const { brain, pin: p } = at;
      const { board } = brain;
      const slot = board.pins.indexOf(p) / 100 + (p.spare ? 8 : 0) + (brain.prefix ? 30 : 0);
      if (need === "pwm") return (servo && board.servoTimer.includes(p.id) ? 10 : 0) + (PWM_FIRST.includes(p.id) ? PWM_FIRST.indexOf(p.id) / 10 - 1 : 0) + slot;
      if (need === "read") return (p.analog ? 0 : 5) + slot;
      if (need === "analog") return (p.inputOnly ? -1 : 0) + slot;
      if (need === "input" && p.inputOnly) return slot;
      return (p.analog ? 4 : 0) + (p.pwm ? 2 : 0) + (p.interrupt ? 1 : 0) + (p.id === "13" ? 1 : 0) + slot;
    };
    const jobs = parts.flatMap(({ part, def, terminals }) => terminals.filter((x) => x.need !== "channel").map((x) => ({ part: part.id, ref: def.id, x })));
    jobs.sort((a, b) => ORDER.indexOf(a.x.need) - ORDER.indexOf(b.x.need));
    /** quantas peças com este endereço já estão direto na placa */
    const direct = new Map<string, number>();
    for (const { part, ref, x } of jobs) {
      if (has(part, x.id)) continue;
      const options = targetsFor(r, x);
      if (shared(x.need)) {
        // segunda peça com o mesmo endereço vai para um canal do multiplexador
        const key = `${ADDRESS[ref]} ${x.id}`;
        const n = direct.get(key) ?? 0;
        direct.set(key, n + 1);
        const lane = n > 0 && options.filter((o) => /\/T\d$/.test(o.to))[n - 1];
        const to = lane ? lane.to : options.find((o) => !o.to.includes("/"))?.to;
        if (to) wiring.push({ part, pin: x.id, to });
        continue;
      }
      const best = options.filter((o) => !used.has(o.to)).sort((a, b) => cost(a.to, x.need) - cost(b.to, x.need))[0];
      if (!best) continue;
      used.add(best.to);
      wiring.push({ part, pin: x.id, to: best.to });
    }
  }

  // motores: um lado do robô em cada canal; com canais de sobra, um motor em cada
  const [driver, ...others] = drivers(r);
  if (driver) {
    const motors = placeParts(r.parts).filter((p) => p.def.motor && p.def.bus === "pinos");
    // ponte de um canal só trabalha em par: uma de cada lado
    const pool = (driver.channels.length > 1 ? [driver] : [driver, ...others]).flatMap((d) => d.channels.map((c) => `${d.part.id}/${c}+`));
    const half = Math.ceil(pool.length / 2);
    for (const side of [0, 1]) {
      const lanes = side ? pool.slice(half) : pool.slice(0, half);
      if (!lanes.length) continue;
      const mine = motors.filter((m) => sideOf(m) === side).sort((a, b) => b.center.y - a.center.y);
      mine.forEach((m, i) => {
        if (!has(m.part.id, "MOTOR")) wiring.push({ part: m.part.id, pin: "MOTOR", to: lanes[i % lanes.length] });
      });
    }
  }
  return { ...r, wiring };
}

/** 0 = esquerda, 1 = direita */
export const sideOf = (p: Placed): 0 | 1 => (p.center.x < 0 ? 0 : 1);

/** motores de tração com roda, para saber o que cada canal move */
export function tractionMotors(r: RobotSpec): Placed[] {
  const train = driveTrain(placeParts(r.parts));
  const coupled = train.filter((x) => x.wheel);
  return (coupled.length ? coupled : train).map((x) => x.motor);
}

/* ------------------------------ conferência ------------------------------ */

export interface WireIssue {
  id: string;
  level: "error" | "warning";
  title: string;
  detail: string;
  partId?: string;
}

const nameOf = (p: { part: RobotPart; def: PartDef }) => p.part.name || p.def.name;

export function checkWiring(r: RobotSpec): WireIssue[] {
  const out: WireIssue[] = [];
  const add = (id: string, level: WireIssue["level"], title: string, detail: string, partId?: string) => out.push({ id, level, title, detail, partId });
  const main = mainBoard(r);
  const parts = wiredParts(r);
  if (!parts.length) return out;
  if (!main) {
    add("board", "error", "Placa sem mapa de pinos", "As ligações funcionam com Uno, Nano, Mega, ESP32, Pico, SPIKE Prime e EV3. O Raspberry Pi e o micro:bit ficam sem fios aqui.");
    return out;
  }
  const all = brains(r);
  const { board } = main;
  const byPin = new Map<string, { name: string; terminal: Terminal; part: string }[]>();
  for (const p of parts) {
    const missing = p.terminals.filter((x) => !x.optional && !wireOf(r, p.part.id, x.id));
    if (missing.length) add(`open-${p.part.id}`, "error", `${nameOf(p)} sem fio`, `Falta ligar: ${missing.map((x) => (x.need === "channel" ? "motor" : x.id)).join(", ")}.`, p.part.id);
    for (const x of p.terminals) {
      const to = wireOf(r, p.part.id, x.id);
      if (to && (!to.includes("/") || /\/S\d+$/.test(to))) byPin.set(to, [...(byPin.get(to) ?? []), { name: nameOf(p), terminal: x, part: p.part.id }]);
    }
  }
  for (const [pin, users] of byPin) {
    const bus = users.every((u) => u.terminal.need === "sda") || users.every((u) => u.terminal.need === "scl");
    if (users.length > 1 && !bus) {
      const at = pinAt(all, pin);
      const ports = at?.brain.board.ports;
      const name = at ? `${ports ? "Porta" : "Pino"} ${at.pin.id}${at.brain.prefix ? " da 2ª placa" : ""}` : `Saída ${pin.slice(pin.lastIndexOf("/") + 2)} do PCA9685`;
      add(`twice-${pin}`, "error", `${name} em uso duas vezes`, `${users.map((u) => `${u.name}${ports ? "" : ` (${u.terminal.id})`}`).join(" e ")}. Mude um deles.`, users[1].part);
    }
  }
  if (parts.some((p) => p.terminals.some((x) => x.need === "servo")))
    for (const pin of board.servoTimer)
      for (const u of byPin.get(pin) ?? [])
        if (u.terminal.need === "pwm") add(`timer-${pin}`, "warning", `PWM do pino ${pin} para com o servo`, `A biblioteca Servo usa o temporizador dos pinos ${board.servoTimer.join(", ")}. Leve ${u.terminal.id} para outro pino com PWM.`, u.part);
  if (parts.some((p) => p.def.id === "buzzer") && main.def.id !== "arduino-mega" && board.adc === 1023 && board.volts === 5)
    for (const pin of ["3", "11"]) for (const u of byPin.get(pin) ?? []) if (u.terminal.need === "pwm") add(`tone-${pin}`, "warning", `PWM do pino ${pin} falha com o som`, `Enquanto o buzzer toca com tone(), os pinos 3 e 11 perdem o PWM. Leve ${u.terminal.id} para o 5 ou o 6.`, u.part);

  const address = new Map<string, (typeof parts)[number][]>();
  for (const p of parts) {
    if (!ADDRESS[p.def.id]) continue;
    // em canais ou placas diferentes, o mesmo endereço não atrapalha
    const key = `${ADDRESS[p.def.id]} ${wireOf(r, p.part.id, "SDA") ?? ""}`;
    address.set(key, [...(address.get(key) ?? []), p]);
  }
  for (const [key, list] of address) {
    const [code] = key.split(" ");
    if (list.length < 2) continue;
    // com XSHUT dá para ligar um por vez e trocar o endereço; só um pode ficar sem ele
    const stuck = list.filter((p) => !wireOf(r, p.part.id, "XSHUT")).length;
    add(`i2c-${code}`, "warning", `Mesmo endereço no I2C: ${code}`, `${list.map(nameOf).join(" e ")}. ${stuck > 1 ? "Ligue-os por um multiplexador TCA9548A." : "No começo do programa, deixe XSHUT em LOW, ligue um por vez e mude o endereço."}`, list[1].part.id);
  }
  if (board.volts < 5) {
    const echo = parts.find((p) => p.def.id === "hc-sr04");
    if (echo) add("echo", "warning", "ECHO de 5 V em placa de 3,3 V", "Baixe a tensão com um divisor de resistores antes do pino, ou use a versão de 3,3 V do sensor.", echo.part.id);
  }
  return out;
}

/* ------------------------------ começo do programa ------------------------------ */

const code = (s: string) => s.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "_").toUpperCase();

/**
 * Programa em C++ com os pinos do robô, a função dos motores e um seguidor de
 * linha simples. O mesmo texto roda no Arduino e no simulador.
 */
export function sketch(r: RobotSpec): string | null {
  const main = mainBoard(r);
  if (!main || main.board.ports) return null;
  const { board } = main;
  const parts = wiredParts(r);
  /** só os fios desta placa: os da segunda não entram neste programa */
  const at = (part: string, pin: string) => {
    const to = wireOf(r, part, pin);
    return to?.startsWith("2:") || /\/[ST]\d+$/.test(to ?? "") ? null : to;
  };
  const pins: string[] = [];
  const setup: string[] = [];
  const fns: string[] = [];
  const notes: string[] = [];
  const used = new Map<string, number>();
  const unique = (base: string) => {
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    return n > 1 ? `${base}_${n}` : base;
  };
  const pin = (name: string, to: string, mode: string | null) => {
    pins.push(`const int ${name} = ${to};`);
    if (mode) setup.push(`  pinMode(${name}, ${mode});`);
    return name;
  };

  /* motores */
  const motors = tractionMotors(r);
  const sides = [0, 1].map((s) => {
    const to = motors.filter((m) => sideOf(m) === s).map((m) => at(m.part.id, "MOTOR")).find(Boolean);
    return to ? readChannel(to) : null;
  });
  // os dois lados podem estar na mesma ponte ou em pontes separadas
  const bridges = [...new Set(sides.map((s) => s?.driver))].flatMap((id) => parts.filter((p) => p.part.id === id && DRIVERS[p.def.id]));
  let moves = false;
  if (sides[0] && sides[1] && sides.every((s) => bridges.some((d) => d.part.id === s!.driver))) {
    const names = new Map(
      bridges.map((d) => [
        d.part.id,
        Object.fromEntries(
          d.terminals.map((x) => {
            const to = at(d.part.id, x.id);
            return [x.id, to && pin(unique(x.id), to, "OUTPUT")];
          }),
        ) as Record<string, string | null>,
      ]),
    );
    const calls = sides.map((s, i) => {
      const name = names.get(s!.driver)!;
      const c = DRIVERS[bridges.find((d) => d.part.id === s!.driver)!.def.id][s!.channel];
      const en = c.en && name[c.en];
      return { ok: !!name[c.a] && !!name[c.b], en: !!en, text: `  canal(${name[c.a]}, ${name[c.b]}, ${en ? `${en}, ` : ""}${s!.sign < 0 ? "-" : ""}${i ? "direita" : "esquerda"});` };
    });
    moves = calls.every((c) => c.ok) && calls[0].en === calls[1].en;
    if (moves)
      fns.push(
        calls[0].en
          ? "// velocidade de -255 (para trás) a 255 (para a frente)\nvoid canal(int frente, int tras, int pwm, int velocidade) {\n  velocidade = constrain(velocidade, -255, 255);\n  if (velocidade >= 0) {\n    digitalWrite(frente, HIGH);\n    digitalWrite(tras, LOW);\n  } else {\n    digitalWrite(frente, LOW);\n    digitalWrite(tras, HIGH);\n  }\n  analogWrite(pwm, abs(velocidade));\n}"
          : "// velocidade de -255 (para trás) a 255 (para a frente)\nvoid canal(int frente, int tras, int velocidade) {\n  velocidade = constrain(velocidade, -255, 255);\n  if (velocidade >= 0) {\n    analogWrite(frente, velocidade);\n    analogWrite(tras, 0);\n  } else {\n    analogWrite(frente, 0);\n    analogWrite(tras, -velocidade);\n  }\n}",
        `void motores(int esquerda, int direita) {\n${calls.map((c) => c.text).join("\n")}\n}`,
      );
  } else if (parts.some((p) => p.def.id === SHIELD.id)) notes.push("Shield L293D: os motores precisam da biblioteca AFMotor. No simulador, use robo.motores().");

  /* sensores e o resto */
  const line: { name: string; x: number }[] = [];
  let sonar = false;
  for (const p of parts) {
    const { def, part, terminals } = p;
    const wired = terminals.filter((x) => at(part.id, x.id));
    if (!wired.length || def.driver) continue;
    if (def.motor) {
      if (def.motor.encoder) for (const x of wired.slice(1)) pin(unique(`${x.id}_${part.x < 0 ? "ESQ" : "DIR"}`), at(part.id, x.id)!, "INPUT_PULLUP");
    } else if (def.sensor?.kinds[0] === "line") {
      for (const x of wired) {
        const s = r.sensors.find((v) => v.id === (def.sensor!.offsets ? `${part.id}-${x.id.slice(3)}` : part.id));
        const to = at(part.id, x.id)!;
        if (s && board.pins.find((q) => q.id === to)?.analog) line.push({ name: to, x: s.x });
        else notes.push(`${nameOf(p)}, ${x.id}: pino ${to}, com digitalRead.`);
      }
    } else if (def.id === "hc-sr04" && wired.length === 2) {
      const n = unique("TRIG").replace("TRIG", "");
      pin(`TRIG${n}`, at(part.id, "TRIG")!, "OUTPUT");
      pin(`ECHO${n}`, at(part.id, "ECHO")!, "INPUT");
      sonar = true;
    } else if (def.id === "microswitch") pin(unique("TOQUE"), at(part.id, "NO")!, "INPUT_PULLUP");
    else if (def.id === "led" || def.id === "buzzer") pin(unique(code(def.name)), at(part.id, "SINAL")!, "OUTPUT");
    else notes.push(`${nameOf(p)}: ${wired.map((x) => `${x.id} no ${at(part.id, x.id)}`).join(", ")}. Precisa ${def.servo || def.gripper ? "da biblioteca Servo" : def.pins === 0 || def.id === "vl53l0x" ? "da biblioteca do módulo" : "de leitura própria"}.`);
  }
  if (sonar) fns.push("// distância em cm; 0 quando não há eco\nfloat distancia(int trig, int echo) {\n  digitalWrite(trig, LOW);\n  delayMicroseconds(2);\n  digitalWrite(trig, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(trig, LOW);\n  return pulseIn(echo, HIGH, 30000) / 58.0;\n}");

  line.sort((a, b) => a.x - b.x);
  let loop = "  // seu programa entra aqui";
  if (line.length > 1) {
    const far = Math.max(...line.map((s) => Math.abs(s.x)), 1);
    pins.push(`// sensores de linha, da esquerda para a direita, e o peso de cada um`, `const int LINHA[${line.length}] = {${line.map((s) => s.name).join(", ")}};`, `const int PESO[${line.length}] = {${line.map((s) => Math.round((s.x / far) * 100)).join(", ")}};`);
    if (moves) {
      pins.push("", "// ajuste aqui, no robô de verdade", "int base = 90;", "float forca = 1.4;");
      loop = `  float erro = 0;\n  for (int i = 0; i < ${line.length}; i++) {\n    // 0 é branco e ${board.adc} é preto\n    erro += PESO[i] * (analogRead(LINHA[i]) / ${board.adc}.0);\n  }\n  // linha à direita: a roda esquerda acelera\n  motores(base + erro * forca, base - erro * forca);\n  delay(5);`;
    }
  } else if (line.length === 1) pin("LINHA", line[0].name, null);

  return [
    `// Pinos do robô: ${r.name.replace(/\s+/g, " ")}`,
    `// Placa: ${main.def.name}`,
    ...notes.map((n) => `// ${n}`),
    "",
    ...pins,
    "",
    "void setup() {",
    ...setup,
    "  Serial.begin(9600);",
    "}",
    "",
    ...fns.flatMap((f) => [f, ""]),
    "void loop() {",
    loop,
    "}",
    "",
  ].join("\n");
}
