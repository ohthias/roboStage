import type { BoardId, ReadingType } from "../types";

export type PortInfo = {
  /** Rótulo usado na interface e nas chaves do pacote JSON ("A0", "D7", "GPIO34"). */
  id: string;
  /** Expressão do pino no código Arduino ("A0", "7", "34"). */
  pin: string;
  analog: boolean;
  digital: boolean;
  /** Aviso mostrado ao escolher a porta (pino de boot, só entrada…). */
  note?: string;
};

export type BoardInfo = {
  id: BoardId;
  name: string;
  /** Valor máximo do conversor analógico (10 bits = 1023, 12 bits = 4095). */
  adcMax: number;
  adcBits: number;
  defaultBaud: number;
  ports: PortInfo[];
  /** Fabricantes USB comuns (para sugerir a placa ao escolher a porta). */
  usbVendors: number[];
  tip: string;
};

export const BAUD_RATES = [9600, 19200, 38400, 57600, 115200, 230400, 250000, 500000, 921600] as const;

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** Portas de placas AVR: A0..An analógicas (também digitais, exceto A6/A7 do Nano) e D2..Dn digitais. */
function avrPorts(analogCount: number, lastDigital: number, analogOnly: number[] = []): PortInfo[] {
  const analog: PortInfo[] = range(0, analogCount - 1).map((i) => ({
    id: `A${i}`,
    pin: `A${i}`,
    analog: true,
    digital: !analogOnly.includes(i),
    note: analogOnly.includes(i) ? "Só leitura analógica nesta placa." : undefined,
  }));
  // D0 e D1 são a própria comunicação serial: ficam de fora.
  const digital: PortInfo[] = range(2, lastDigital).map((n) => ({
    id: `D${n}`,
    pin: String(n),
    analog: false,
    digital: true,
    note: n === 13 ? "Ligado ao LED da placa: prefira outra porta para sensores." : undefined,
  }));
  return [...analog, ...digital];
}

/**
 * ESP32 (DevKit v1, 38 pinos). ADC1 (32–39) funciona com Wi-Fi ligado; ADC2
 * (0, 2, 4, 12–15, 25–27) para de ler quando o Wi-Fi está ativo. 6–11 são da
 * memória flash e ficam de fora; 1 e 3 são a serial USB.
 */
function esp32Ports(): PortInfo[] {
  const adc1 = [32, 33, 34, 35, 36, 39];
  const adc2 = [4, 13, 14, 25, 26, 27];
  const inputOnly = [34, 35, 36, 39];
  const strapping = [0, 2, 12, 15];
  const digitalOnly = [5, 16, 17, 18, 19, 21, 22, 23];
  const all = [...new Set([...adc1, ...adc2, ...digitalOnly, ...strapping])].sort((a, b) => a - b);
  return all.map((n) => {
    const analog = adc1.includes(n) || adc2.includes(n) || n === 0 || n === 2 || n === 12 || n === 15;
    const notes: string[] = [];
    if (inputOnly.includes(n)) notes.push("Só entrada, sem pull-up interno.");
    if (adc2.includes(n) || [0, 2, 12, 15].includes(n)) notes.push("ADC2: não lê com o Wi-Fi ligado.");
    if (strapping.includes(n)) notes.push("Pino de boot: o sensor pode impedir a gravação.");
    return { id: `GPIO${n}`, pin: String(n), analog, digital: true, note: notes.join(" ") || undefined };
  });
}

export const BOARDS: Record<BoardId, BoardInfo> = {
  uno: {
    id: "uno",
    name: "Arduino Uno",
    adcMax: 1023,
    adcBits: 10,
    defaultBaud: 115200,
    ports: avrPorts(6, 13),
    usbVendors: [0x2341, 0x2a03, 0x1a86, 0x0403],
    tip: "Feche o Monitor Serial da Arduino IDE antes de conectar: só um programa por vez usa a porta.",
  },
  nano: {
    id: "nano",
    name: "Arduino Nano",
    adcMax: 1023,
    adcBits: 10,
    defaultBaud: 115200,
    ports: avrPorts(8, 13, [6, 7]),
    usbVendors: [0x1a86, 0x0403, 0x2341],
    tip: "Nanos compatíveis costumam usar o chip CH340: se a porta não aparecer, instale o driver dele.",
  },
  mega: {
    id: "mega",
    name: "Arduino Mega",
    adcMax: 1023,
    adcBits: 10,
    defaultBaud: 115200,
    ports: avrPorts(16, 53),
    usbVendors: [0x2341, 0x2a03, 0x1a86],
    tip: "O Mega tem 16 entradas analógicas (A0–A15): dá para ligar uma matriz de 8 sensores e ainda sobrar portas.",
  },
  esp32: {
    id: "esp32",
    name: "ESP32",
    adcMax: 4095,
    adcBits: 12,
    defaultBaud: 115200,
    ports: esp32Ports(),
    usbVendors: [0x10c4, 0x1a86, 0x303a, 0x0403],
    tip: "Prefira as portas do ADC1 (GPIO32–39) para sensores analógicos. O ADC do ESP32 lê de 0 a 4095.",
  },
};

export const BOARD_LIST: BoardInfo[] = [BOARDS.uno, BOARDS.nano, BOARDS.mega, BOARDS.esp32];

/** Portas que aceitam o tipo de leitura. Sensores RGB usam barramento próprio: qualquer porta digital serve como identificação. */
export function portsFor(board: BoardId, type: ReadingType): PortInfo[] {
  const ports = BOARDS[board].ports;
  if (type === "analog") return ports.filter((p) => p.analog);
  return ports.filter((p) => p.digital);
}

export function findPort(board: BoardId, portId: string): PortInfo | undefined {
  return BOARDS[board].ports.find((p) => p.id === portId);
}

/** A porta existe na placa e aceita o tipo de leitura? */
export function isPortValid(board: BoardId, portId: string, type: ReadingType): boolean {
  const p = findPort(board, portId);
  if (!p) return false;
  return type === "analog" ? p.analog : p.digital;
}

/** Faixa bruta padrão de um tipo de leitura na placa. */
export function defaultRange(board: BoardId, type: ReadingType): { min: number; max: number } {
  if (type === "digital") return { min: 0, max: 1 };
  if (type === "rgb") return { min: 0, max: 255 };
  return { min: 0, max: BOARDS[board].adcMax };
}

/** Sugere a placa pelo fabricante do chip USB (só uma dica: vários chips servem a mais de uma placa). */
export function guessBoardFromUsb(vendorId?: number): BoardId | null {
  if (vendorId == null) return null;
  if (vendorId === 0x10c4 || vendorId === 0x303a) return "esp32";
  if (vendorId === 0x2341 || vendorId === 0x2a03) return "uno";
  if (vendorId === 0x1a86) return "nano";
  return null;
}

export function usbVendorName(vendorId?: number): string | null {
  switch (vendorId) {
    case 0x2341:
    case 0x2a03:
      return "Arduino";
    case 0x1a86:
      return "CH340 (compatível)";
    case 0x10c4:
      return "CP210x (ESP32)";
    case 0x303a:
      return "Espressif";
    case 0x0403:
      return "FTDI";
    default:
      return null;
  }
}
