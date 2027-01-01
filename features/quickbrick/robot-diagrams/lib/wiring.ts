/**
 * Mapa de Conexões: o que está ligado em cada porta ou pino do robô. Confere
 * porta repetida e porta que não serve, distribui sozinho e escreve o começo do
 * código com os nomes certos.
 */
import { obj, oneOf, plural, rows, text, type Issue } from "./shared";

export type Cap = "lego" | "motor" | "sensor" | "servo" | "digital" | "pwm" | "analog" | "i2c" | "sda" | "scl";
export type Port = { id: string; caps: Cap[]; /** aviso ao usar */ warn?: string; /** só lê */ input?: boolean };
export type Board = { id: string; name: string; family: "lego" | "rev" | "pinos"; volts?: 3.3 | 5; ports: Port[]; code: "pybricks-spike" | "pybricks-ev3" | "arduino" | "ftc" };

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const SERIAL = "É usado pelo cabo USB: o envio do programa pode falhar com algo ligado aqui.";

function atmega(digital: number, analog: number, pwm: number[], sda: string, scl: string, analogOnly: number[] = []): Port[] {
  return [
    ...range(0, digital - 1).map((n): Port => ({ id: `D${n}`, caps: ["digital", ...(pwm.includes(n) ? (["pwm"] as const) : []), ...(`D${n}` === sda ? (["sda"] as const) : []), ...(`D${n}` === scl ? (["scl"] as const) : [])], ...(n < 2 && { warn: SERIAL }) })),
    ...range(0, analog - 1).map((n): Port => ({ id: `A${n}`, caps: ["analog", ...(analogOnly.includes(n) ? [] : (["digital"] as const)), ...(`A${n}` === sda ? (["sda"] as const) : []), ...(`A${n}` === scl ? (["scl"] as const) : [])], ...(analogOnly.includes(n) && { input: true }) })),
  ];
}

const ESP_STRAP = "Decide o modo de início da placa: ligado a algo, pode impedir o ESP32 de ligar.";
const esp32: Port[] = [2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35, 36, 39].map((n) => {
  const input = n >= 34;
  const analog = [2, 4, 12, 13, 14, 15, 25, 26, 27, 32, 33, 34, 35, 36, 39].includes(n);
  return {
    id: `GPIO${n}`,
    caps: ["digital", ...(input ? [] : (["pwm"] as const)), ...(analog ? (["analog"] as const) : []), ...(n === 21 ? (["sda"] as const) : []), ...(n === 22 ? (["scl"] as const) : [])],
    ...(input && { input: true }),
    ...([2, 5, 12, 15].includes(n) && { warn: ESP_STRAP }),
  };
});
const pico: Port[] = [...range(0, 22), 26, 27, 28].map((n) => ({
  id: `GP${n}`,
  caps: ["digital", "pwm", ...(n >= 26 ? (["analog"] as const) : []), ...(n === 4 ? (["sda"] as const) : []), ...(n === 5 ? (["scl"] as const) : [])],
}));

export const BOARDS: Board[] = [
  { id: "spike", name: "Hub SPIKE Prime ou Robot Inventor", family: "lego", code: "pybricks-spike", ports: ["A", "B", "C", "D", "E", "F"].map((id) => ({ id, caps: ["lego", "motor", "sensor"] })) },
  { id: "ev3", name: "Bloco EV3", family: "lego", code: "pybricks-ev3", ports: [...["A", "B", "C", "D"].map((id): Port => ({ id, caps: ["lego", "motor"] })), ...["1", "2", "3", "4"].map((id): Port => ({ id, caps: ["lego", "sensor"] }))] },
  { id: "uno", name: "Arduino Uno", family: "pinos", volts: 5, code: "arduino", ports: atmega(14, 6, [3, 5, 6, 9, 10, 11], "A4", "A5") },
  { id: "nano", name: "Arduino Nano", family: "pinos", volts: 5, code: "arduino", ports: atmega(14, 8, [3, 5, 6, 9, 10, 11], "A4", "A5", [6, 7]) },
  { id: "mega", name: "Arduino Mega 2560", family: "pinos", volts: 5, code: "arduino", ports: atmega(54, 16, [...range(2, 13), 44, 45, 46], "D20", "D21") },
  { id: "esp32", name: "ESP32 DevKit", family: "pinos", volts: 3.3, code: "arduino", ports: esp32 },
  { id: "pico", name: "Raspberry Pi Pico", family: "pinos", volts: 3.3, code: "arduino", ports: pico },
  {
    id: "rev",
    name: "REV Control Hub",
    family: "rev",
    volts: 3.3,
    code: "ftc",
    ports: [
      ...range(0, 3).map((n): Port => ({ id: `Motor ${n}`, caps: ["motor"] })),
      ...range(0, 5).map((n): Port => ({ id: `Servo ${n}`, caps: ["servo"] })),
      ...range(0, 3).map((n): Port => ({ id: `I2C ${n}`, caps: ["i2c"], ...(n === 0 && { warn: "A IMU de dentro do hub também usa a I2C 0." }) })),
      ...range(0, 3).map((n): Port => ({ id: `Analógica ${n}`, caps: ["analog"], input: true })),
      ...range(0, 7).map((n): Port => ({ id: `Digital ${n}`, caps: ["digital"] })),
    ],
  },
];
export const boardOf = (id: string) => BOARDS.find((b) => b.id === id) ?? BOARDS[0];

type Role = { id: string; label: string; cap: Cap; /** a placa manda sinal: pino que só lê não serve */ out?: boolean };
export type DeviceKind = { id: string; name: string; family: Board["family"]; roles: Role[]; code?: string; /** saída de 5 V no sinal */ fiveVolts?: boolean };
const lego = (id: string, name: string, cap: "motor" | "sensor", code: string): DeviceKind => ({ id, name, family: "lego", roles: [{ id: "porta", label: "Porta", cap }], code });
const pin = (id: string, name: string, cap: Cap, label = "Sinal", out = false): DeviceKind => ({ id, name, family: "pinos", roles: [{ id: "sinal", label, cap, out }] });
const i2c = (id: string, name: string): DeviceKind => ({ id, name, family: "pinos", roles: [{ id: "sda", label: "SDA", cap: "sda" }, { id: "scl", label: "SCL", cap: "scl" }] });
const rev = (id: string, name: string, cap: Cap, code: string): DeviceKind => ({ id, name, family: "rev", roles: [{ id: "porta", label: "Porta", cap }], code });

export const DEVICES: DeviceKind[] = [
  lego("motor", "Motor", "motor", "Motor"),
  lego("cor", "Sensor de cor", "sensor", "ColorSensor"),
  lego("distancia", "Sensor de distância", "sensor", "UltrasonicSensor"),
  lego("toque", "Sensor de toque ou força", "sensor", "ForceSensor"),
  lego("giro", "Giroscópio EV3", "sensor", "GyroSensor"),
  { id: "ponte-h", name: "Ponte H, dois motores", family: "pinos", roles: [{ id: "ena", label: "ENA", cap: "pwm", out: true }, { id: "in1", label: "IN1", cap: "digital", out: true }, { id: "in2", label: "IN2", cap: "digital", out: true }, { id: "in3", label: "IN3", cap: "digital", out: true }, { id: "in4", label: "IN4", cap: "digital", out: true }, { id: "enb", label: "ENB", cap: "pwm", out: true }] },
  pin("servo", "Servo", "digital", "Sinal", true),
  pin("linha-a", "Sensor de linha analógico", "analog"),
  pin("linha-d", "Sensor de linha digital", "digital"),
  i2c("cor-i2c", "Sensor de cor I2C"),
  { id: "ultrassom", name: "Ultrassom HC-SR04", family: "pinos", fiveVolts: true, roles: [{ id: "trig", label: "TRIG", cap: "digital", out: true }, { id: "echo", label: "ECHO", cap: "digital" }] },
  i2c("laser", "Laser VL53L0X"),
  i2c("giro-i2c", "Giroscópio I2C"),
  pin("toque-d", "Botão ou chave de toque", "digital"),
  pin("led", "LED", "digital", "Sinal", true),
  pin("buzzer", "Buzzer", "digital", "Sinal", true),
  i2c("tela", "Display OLED I2C"),
  rev("ftc-motor", "Motor", "motor", "DcMotorEx"),
  rev("ftc-servo", "Servo", "servo", "Servo"),
  rev("ftc-crservo", "Servo de rotação contínua", "servo", "CRServo"),
  rev("ftc-cor", "Sensor de cor e distância", "i2c", "ColorSensor"),
  rev("ftc-odometria", "Computador de odometria", "i2c", "GoBildaPinpointDriver"),
  rev("ftc-toque", "Sensor de toque", "digital", "TouchSensor"),
  rev("ftc-potenciometro", "Potenciômetro", "analog", "AnalogInput"),
];
export const deviceKind = (id: string) => DEVICES.find((d) => d.id === id);
export const devicesFor = (board: Board) => DEVICES.filter((d) => d.family === board.family && !(d.id === "giro" && board.id !== "ev3"));

export type Device = { id: string; kind: string; label: string; pins: Record<string, string> };
export type Wiring = { board: string; devices: Device[]; notes: string };
export const MAX_DEVICES = 40;

export function sanitizeWiring(raw: unknown): Wiring {
  const d = obj(raw);
  const board = oneOf(d.board, BOARDS.map((b) => b.id), "spike");
  return {
    board,
    devices: rows(d.devices, MAX_DEVICES, (r, id) => {
      const kind = deviceKind(text(r.kind, 40));
      if (!kind || kind.family !== boardOf(board).family) return null;
      const pins = obj(r.pins);
      return { id, kind: kind.id, label: text(r.label, 60), pins: Object.fromEntries(kind.roles.map((x) => [x.id, text(pins[x.id], 20)])) };
    }),
    notes: text(d.notes, 1000),
  };
}

const accepts = (port: Port, role: Role) => port.caps.includes(role.cap) && !(role.out && port.input);
/** I2C é um barramento: vários dispositivos dividem SDA e SCL. */
const isBus = (role: Role) => role.cap === "sda" || role.cap === "scl";
export const portsFor = (board: Board, role: Role) => board.ports.filter((p) => accepts(p, role));

/** Portas em uso: porta → dispositivos. */
export function usage(w: Wiring): Map<string, { device: Device; role: Role }[]> {
  const map = new Map<string, { device: Device; role: Role }[]>();
  for (const device of w.devices)
    for (const role of deviceKind(device.kind)!.roles) {
      const port = device.pins[role.id];
      if (port) map.set(port, [...(map.get(port) ?? []), { device, role }]);
    }
  return map;
}

export const deviceName = (d: Device) => d.label.trim() || deviceKind(d.kind)!.name;

export function wiringIssues(w: Wiring): Issue[] {
  const board = boardOf(w.board);
  const out: Issue[] = [];
  const used = usage(w);
  for (const [port, uses] of used) {
    const own = uses.filter((u) => !isBus(u.role));
    if (own.length > 1 || (own.length && own.length < uses.length)) out.push({ id: `dup-${port}`, level: "error", text: `${port} está com mais de um: ${uses.map((u) => deviceName(u.device)).join(" e ")}.` });
    const def = board.ports.find((p) => p.id === port);
    for (const { device, role } of uses) {
      if (!def) out.push({ id: `none-${device.id}-${role.id}`, level: "error", text: `${deviceName(device)}: ${port} não existe em ${board.name}.` });
      else if (!accepts(def, role)) out.push({ id: `cap-${device.id}-${role.id}`, level: "error", text: `${deviceName(device)}: ${port} não serve para ${role.label}${role.cap === "pwm" ? " (precisa de PWM)" : role.cap === "analog" ? " (precisa ler analógico)" : def.input ? " (só lê)" : ""}.` });
    }
    if (def?.warn) out.push({ id: `warn-${port}`, level: "warning", text: `${port}: ${def.warn}` });
  }
  const missing = w.devices.filter((d) => deviceKind(d.kind)!.roles.some((r) => !d.pins[r.id]));
  if (missing.length) out.push({ id: "falta", level: "warning", text: `Falta escolher a porta de ${missing.map(deviceName).join(", ")}.` });
  if (board.volts === 3.3)
    for (const d of w.devices) if (deviceKind(d.kind)!.fiveVolts) out.push({ id: `5v-${d.id}`, level: "warning", text: `${deviceName(d)} devolve 5 V no ECHO e a placa aceita 3,3 V. Use um divisor de tensão.` });
  const names = w.devices.map((d) => identifier(deviceName(d)));
  const repeated = names.find((n, i) => names.indexOf(n) !== i);
  if (repeated) out.push({ id: "nome", level: "warning", text: "Há nomes repetidos. No código, cada um precisa do seu." });
  return out.sort((a, b) => Number(a.level === "warning") - Number(b.level === "warning"));
}

/** Preenche o que falta com a primeira porta livre que serve, deixando as que dão problema por último. */
export function autoAssign(w: Wiring): Wiring {
  const board = boardOf(w.board);
  const taken = new Set(w.devices.flatMap((d) => Object.values(d.pins)).filter(Boolean));
  // O que tem menos opção escolhe primeiro, e pino especial fica para quem precisa dele.
  const jobs = w.devices.flatMap((d) => deviceKind(d.kind)!.roles.filter((r) => !d.pins[r.id]).map((role) => ({ d, role, options: portsFor(board, role) }))).sort((a, b) => a.options.length - b.options.length);
  const chosen = new Map<string, string>();
  const cost = (p: Port, role: Role) => (p.warn ? 100 : 0) + p.caps.filter((c) => c !== role.cap && c !== "lego").length;
  const busReady = w.devices.some((d) => deviceKind(d.kind)!.roles.some(isBus));
  for (const { d, role, options } of jobs) {
    const pick = isBus(role) ? options[0] : options.filter((p) => !taken.has(p.id) && !(busReady && (p.caps.includes("sda") || p.caps.includes("scl")))).sort((a, b) => cost(a, role) - cost(b, role))[0];
    if (!pick) continue;
    taken.add(pick.id);
    chosen.set(`${d.id}:${role.id}`, pick.id);
  }
  return { ...w, devices: w.devices.map((d) => ({ ...d, pins: Object.fromEntries(Object.entries(d.pins).map(([r, p]) => [r, p || chosen.get(`${d.id}:${r}`) || ""])) })) };
}

/** "Motor da Garra" → "motor_da_garra". */
export function identifier(name: string): string {
  const s = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return !s ? "item" : /^\d/.test(s) ? `n_${s}` : s;
}
const camel = (s: string) => s.replace(/_(.)/g, (_, c: string) => c.toUpperCase());

/** Começo do programa: os nomes e as portas do mapa. Vazio enquanto não há porta escolhida. */
export function wiringCode(w: Wiring): { language: string; code: string } {
  const board = boardOf(w.board);
  const seen = new Map<string, number>();
  const unique = (s: string) => {
    const n = (seen.get(s) ?? 0) + 1;
    seen.set(s, n);
    return n > 1 ? `${s}_${n}` : s;
  };
  const ready = w.devices.map((d) => ({ d, kind: deviceKind(d.kind)!, name: unique(identifier(deviceName(d))) })).filter(({ d }) => Object.values(d.pins).some(Boolean));
  if (board.code === "arduino") {
    const pinOf = (p: string) => p.replace(/^(D|GPIO|GP)(?=\d)/, "");
    const bus = ready.some(({ kind }) => kind.roles.some(isBus));
    const lines = ready.flatMap(({ d, kind, name }) => kind.roles.filter((r) => d.pins[r.id] && !isBus(r)).map((r) => `const int ${name.toUpperCase()}${kind.roles.length > 1 ? `_${r.label}` : ""} = ${pinOf(d.pins[r.id])};`));
    const modes = ready.flatMap(({ d, kind, name }) => kind.roles.filter((r) => d.pins[r.id] && !isBus(r) && kind.id !== "servo" && r.cap !== "analog").map((r) => `  pinMode(${name.toUpperCase()}${kind.roles.length > 1 ? `_${r.label}` : ""}, ${r.out ? "OUTPUT" : kind.id === "toque-d" ? "INPUT_PULLUP" : "INPUT"});`));
    return { language: "Arduino (C++)", code: [bus && "#include <Wire.h>\n", ...lines, "", "void setup() {", ...modes, bus && "  Wire.begin();", "}", "", "void loop() {", "}"].filter((l) => l !== false).join("\n") };
  }
  if (board.code === "ftc")
    return { language: "FTC SDK (Java)", code: ready.map(({ kind, name }) => `${kind.code} ${camel(name)} = hardwareMap.get(${kind.code}.class, "${name}");`).join("\n") };
  const ev3 = board.code === "pybricks-ev3";
  const cls = (k: DeviceKind) => (ev3 && k.id === "toque" ? "TouchSensor" : k.code!);
  const used = [...new Set(ready.map(({ kind }) => cls(kind)))].sort();
  return {
    language: "Pybricks (Python)",
    code: [
      ev3 ? "from pybricks.hubs import EV3Brick" : "from pybricks.hubs import PrimeHub",
      used.length > 0 && `from pybricks.${ev3 ? "ev3devices" : "pupdevices"} import ${used.join(", ")}`,
      "from pybricks.parameters import Port",
      "",
      ev3 ? "hub = EV3Brick()" : "hub = PrimeHub()",
      ...ready.map(({ d, kind, name }) => `${name} = ${cls(kind)}(Port.${/^\d/.test(d.pins.porta) ? "S" : ""}${d.pins.porta})`),
    ]
      .filter((l) => l !== false)
      .join("\n"),
  };
}

export function summarizeWiring(raw: unknown): string {
  const w = sanitizeWiring(raw);
  const errors = wiringIssues(w).filter((i) => i.level === "error").length;
  return `${plural(w.devices.length, "dispositivo", "dispositivos")} em ${boardOf(w.board).name}${errors ? `, ${plural(errors, "conflito", "conflitos")}` : ""}`;
}
