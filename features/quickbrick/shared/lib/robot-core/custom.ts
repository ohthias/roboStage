/**
 * Peças feitas pela pessoa. A referência guarda as medidas ("meu:chapa:w=80;l=120"),
 * então a peça vai junto com o robô para o arquivo, o simulador e a sala da equipe,
 * sem cadastro. O desenho e os arquivos de impressão saem de `stage3d/custom-parts.ts`.
 */
import type { PartDef } from "./catalog";
import { plateArea, plateBox, readPlate } from "./plate";

export interface CustomField {
  key: string;
  label: string;
  unit?: string;
  min: number;
  max: number;
  value: number;
  step?: number;
  /** lista em vez de número: o valor é a posição, a partir de 1 */
  options?: string[];
}
export interface CustomKind {
  id: string;
  label: string;
  description: string;
  fields: CustomField[];
}

const mm = (key: string, label: string, value: number, min: number, max: number, step = 1): CustomField => ({ key, label, unit: "mm", value, min, max, step });
const pick = (key: string, label: string, options: string[], value = 1): CustomField => ({ key, label, min: 1, max: options.length, value, options });
const HOLES = pick("f", "Furos", ["Sem furos", "Parafuso M3", "Pino LEGO"], 2);
const SHAFT = pick("e", "Eixo", ["Motor TT", "Eixo LEGO em cruz", "Motor N20 (3 mm)"]);

export const CUSTOM_KINDS: CustomKind[] = [
  {
    id: "garra",
    label: "Garra",
    description: "Dois dedos com servo ou motor. Você imprime os dedos e a base.",
    fields: [
      mm("a", "Abertura", 80, 30, 160),
      mm("r", "Alcance", 80, 40, 160),
      mm("h", "Altura do dedo", 40, 12, 80),
      pick("d", "Dedo", ["Reto", "Em concha", "Em V"], 2),
      pick("m", "Movimento", ["Gira", "Desliza em paralelo"]),
      pick("s", "Quem move", ["Servo SG90", "Servo MG90S", "Servo MG996R", "Motor LEGO"], 2),
    ],
  },
  {
    id: "pa",
    label: "Pá ou caçamba",
    description: "Recolhe rente ao chão e leva uma ou mais vítimas.",
    fields: [mm("a", "Largura", 100, 50, 200), mm("r", "Comprimento", 75, 40, 140), mm("h", "Altura da lateral", 35, 10, 80), mm("t", "Espessura", 2, 1.2, 5, 0.2), { key: "c", label: "Vítimas que cabem", min: 1, max: 3, value: 2 }, pick("s", "Quem move", ["Servo SG90", "Servo MG90S", "Servo MG996R", "Motor LEGO"], 3)],
  },
  { id: "chapa", label: "Chapa", description: "Base do robô ou andar de cima, com malha de furos.", fields: [mm("w", "Largura", 100, 16, 300), mm("l", "Comprimento", 150, 16, 400), mm("t", "Espessura", 3, 1.2, 10, 0.2), mm("r", "Canto arredondado", 6, 0, 60), HOLES] },
  {
    id: "base",
    label: "Base do robô",
    description: "Chapa com recorte para as rodas e rasgos para os cabos. Pronta para o laser ou para a impressora.",
    fields: [mm("w", "Largura", 140, 60, 300), mm("l", "Comprimento", 180, 60, 400), mm("t", "Espessura", 3, 1.2, 10, 0.2), mm("r", "Canto arredondado", 12, 0, 60), mm("n", "Recorte da roda", 72, 0, 200), mm("p", "Fundura do recorte", 16, 0, 60), mm("y", "Eixo à frente do meio", 20, -150, 150), pick("s", "Rasgos para cabos", ["Nenhum", "Atrás", "Atrás e na frente"], 3), HOLES],
  },
  { id: "disco", label: "Chapa redonda", description: "Base ou andar para robô redondo.", fields: [mm("d", "Diâmetro", 150, 40, 300), mm("t", "Espessura", 3, 1.2, 10, 0.2), HOLES] },
  { id: "canto", label: "Cantoneira", description: "Prende uma peça em pé sobre a chapa.", fields: [mm("w", "Largura", 24, 8, 120), mm("a", "Base", 24, 8, 80), mm("b", "Altura", 24, 8, 120), mm("t", "Espessura", 3, 1.6, 8, 0.2), HOLES] },
  { id: "sonar", label: "Suporte do HC-SR04", description: "Os dois olhos do ultrassom encaixam nos furos.", fields: [mm("b", "Altura", 26, 22, 60), mm("a", "Base", 16, 10, 40), mm("t", "Espessura", 3, 2, 6, 0.2)] },
  { id: "motor", label: "Suporte do motor TT", description: "Prende o motor amarelo embaixo da chapa.", fields: [mm("w", "Comprimento", 34, 26, 60), mm("a", "Base", 14, 10, 30), mm("t", "Espessura", 3, 2, 6, 0.2)] },
  { id: "metal", label: "Suporte de motor metálico", description: "Em L, com o furo do eixo e os da face do motor.", fields: [pick("m", "Motor", ["25 mm", "37 mm"]), mm("a", "Base", 24, 14, 50), mm("t", "Espessura", 4, 3, 8, 0.2)] },
  { id: "servo", label: "Suporte de servo", description: "O corpo passa pela janela e as abas parafusam.", fields: [pick("m", "Servo", ["SG90 ou MG90S", "MG996R ou DS3218"]), mm("a", "Base", 18, 12, 40), mm("t", "Espessura", 3, 2, 6, 0.2)] },
  { id: "viga", label: "Viga com furos", description: "Furos de 4,9 mm a cada 8 mm: encaixa em pinos LEGO.", fields: [{ key: "n", label: "Furos", min: 2, max: 25, value: 9 }, mm("t", "Espessura", 7.8, 3, 16, 0.2)] },
  { id: "roda", label: "Roda", description: "Aro para usar com elástico ou anel de borracha em volta.", fields: [mm("d", "Diâmetro", 65, 24, 140), mm("w", "Largura", 14, 5, 40), SHAFT] },
  { id: "engrenagem", label: "Engrenagem", description: "Módulo 1, a mesma medida dos dentes LEGO.", fields: [{ key: "z", label: "Dentes", min: 8, max: 80, value: 24 }, mm("w", "Largura", 7.8, 3, 20, 0.2), SHAFT] },
  { id: "espacador", label: "Espaçador", description: "Tubo entre duas chapas.", fields: [mm("d", "Diâmetro", 8, 5, 30, 0.5), mm("i", "Furo", 3.4, 2, 20, 0.1), mm("h", "Altura", 20, 2, 120)] },
  { id: "caixa", label: "Caixa aberta", description: "Para a bateria, a placa ou guardar vítimas.", fields: [mm("w", "Largura", 60, 16, 220), mm("l", "Comprimento", 80, 16, 220), mm("h", "Altura", 25, 6, 120), mm("t", "Parede", 2, 1.2, 6, 0.2)] },
];
const KIND = new Map(CUSTOM_KINDS.map((k) => [k.id, k]));

export type CustomValues = Record<string, number>;
export interface CustomPart {
  kind: CustomKind;
  values: CustomValues;
}
/** chapa desenhada à mão: quem lê é `plate.ts` */
export const PLATE_PREFIX = "meu:placa:";
export const isCustom = (ref: string) => ref.startsWith("meu:");

/** medida dentro do limite do campo; opções são inteiras */
const fit = (f: CustomField, v: number) => {
  const x = Number.isFinite(v) ? Math.max(f.min, Math.min(f.max, v)) : f.value;
  return f.unit ? Math.round(x * 10) / 10 : Math.round(x);
};
export const customRef = (kind: string, values: CustomValues) => {
  const k = KIND.get(kind) ?? CUSTOM_KINDS[0];
  return `meu:${k.id}:${k.fields.map((f) => `${f.key}=${fit(f, values[f.key] ?? f.value)}`).join(";")}`;
};

/** lê a referência; medida estranha volta ao limite, tipo desconhecido é recusado */
export function readCustom(ref: string): CustomPart | null {
  const m = /^meu:([a-z]+):([a-z0-9.=;-]{0,120})$/.exec(ref);
  const kind = m && KIND.get(m[1]);
  if (!kind) return null;
  const given = new Map(m[2].split(";").map((p) => p.split("=") as [string, string]));
  return { kind, values: Object.fromEntries(kind.fields.map((f) => [f.key, fit(f, given.has(f.key) ? Number(given.get(f.key)) : f.value)])) };
}

/** PLA com paredes cheias e miolo aberto, g/mm³ */
const DENSITY = 0.0009;
const SERVOS = ["sg90", "mg90s", "mg996r", "lego"];
const cache = new Map<string, PartDef | null>();

export function customDef(ref: string): PartDef | undefined {
  if (!isCustom(ref)) return undefined;
  const hit = cache.get(ref);
  if (hit !== undefined) return hit ?? undefined;
  const c = readCustom(ref);
  const def = ref.startsWith(PLATE_PREFIX) ? buildPlate(ref) : c && build(ref, c);
  if (cache.size > 500) cache.clear();
  cache.set(ref, def);
  return def ?? undefined;
}

function buildPlate(id: string): PartDef | null {
  const d = readPlate(id);
  if (!d) return null;
  const { w, l } = plateBox(d.points);
  // 1,19 g/cm³ é o acrílico, o material mais comum do laser
  const mass = Math.max(0.5, Math.round((plateArea(d) * d.t * 1.19) / 100) / 10);
  const n = (x: number) => x.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  return { id, name: `Chapa livre ${n(w)} × ${n(l)}`, group: "estrutura", system: "geral", look: "custom", size: [w, l, d.t], mass, color: "#2563eb", approx: true, custom: true };
}

function build(id: string, { kind, values: v }: CustomPart): PartDef {
  const base = { id, name: kind.label, system: "geral" as const, color: "#e8622c", approx: true as const, custom: true as const };
  const grams = (volume: number) => Math.max(0.5, Math.round(volume * DENSITY * 10) / 10);
  const n = (x: number) => x.toLocaleString("pt-BR");
  const plain = (size: [number, number, number], volume: number, name: string): PartDef => ({ ...base, group: "estrutura", look: "custom", size, mass: grams(volume), name });
  switch (kind.id) {
    case "garra":
    case "pa": {
      const servo = SERVOS[v.s - 1];
      const lego = servo === "lego";
      const claw = kind.id === "garra";
      return {
        ...base,
        name: claw ? `Garra de ${n(v.a)} mm` : `Pá de ${n(v.a)} mm`,
        group: "atuador",
        look: claw ? "claw" : "scoop",
        system: lego ? "lego" : "arduino",
        size: [v.a + 12, v.r, 30],
        mass: grams(claw ? v.r * v.h * 6 + 9000 : (v.a * v.r + 2 * v.r * v.h + v.a * v.h) * v.t) + (lego ? 0 : { sg90: 9, mg90s: 13.4, mg996r: 55 }[servo]!),
        ...(lego ? {} : { bus: "pinos" as const, pins: claw ? 2 : 1 }),
        gripper: { kind: claw ? "claw" : "scoop", style: claw ? (v.m === 2 ? "parallel" : "swing") : "bucket", finger: (["straight", "cup", "vee"] as const)[(v.d ?? 1) - 1], reach: v.r, opening: v.a, height: v.h, capacity: claw ? 1 : v.c, ...(lego ? {} : { servo }) },
        note: lego ? "Precisa de um motor para mexer." : undefined,
      };
    }
    case "chapa":
      return plain([v.w, v.l, v.t], v.w * v.l * v.t * 0.92, `Chapa ${n(v.w)} × ${n(v.l)}`);
    case "base":
      return plain([v.w, v.l, v.t], (v.w * v.l - 2 * Math.min(v.n, v.l) * v.p) * v.t * 0.92, `Base ${n(v.w)} × ${n(v.l)}`);
    case "disco":
      return plain([v.d, v.d, v.t], Math.PI * (v.d / 2) ** 2 * v.t * 0.92, `Chapa redonda de ${n(v.d)} mm`);
    case "metal": {
      const s = v.m === 2 ? 44 : 32;
      return plain([v.a, s, s], s * v.t * (v.a + s), `Suporte de motor de ${v.m === 2 ? 37 : 25} mm`);
    }
    case "servo": {
      const [L, h] = v.m === 2 ? [63.5, 32.6] : [42, 24.6];
      return plain([L, v.a, h], L * v.t * (v.a + h) * 0.7, v.m === 2 ? "Suporte de servo padrão" : "Suporte de micro servo");
    }
    case "canto":
      return plain([v.w, v.a, v.b], v.w * v.t * (v.a + v.b), `Cantoneira ${n(v.w)} × ${n(v.a)} × ${n(v.b)}`);
    case "sonar":
      return plain([50, v.a, v.b], 50 * v.t * (v.a + v.b) - 430 * v.t, "Suporte do HC-SR04");
    case "motor":
      return plain([v.a, v.w, 26], v.w * v.t * (v.a + 26), "Suporte do motor TT");
    case "viga":
      return { ...plain([7.6, v.n * 8 - 0.4, v.t], v.n * 8 * 7.6 * v.t * 0.65, `Viga impressa de ${v.n} furos`), system: "lego" };
    case "roda":
      return { ...plain([v.w, v.d, v.d], Math.PI * (v.d / 2) ** 2 * v.w * 0.45, `Roda de ${n(v.d)} mm`), group: "roda", system: v.e === 2 ? "lego" : "arduino", wheel: { diameter: v.d, width: v.w, grip: 0.8 }, note: "Aderência com elástico em volta. Sem ele, o plástico patina." };
    case "engrenagem":
      return plain([v.w, v.z + 2, v.z + 2], Math.PI * (v.z / 2) ** 2 * v.w * 0.8, `Engrenagem de ${v.z} dentes`);
    case "espacador":
      return plain([v.d, v.d, v.h], Math.PI * ((v.d / 2) ** 2 - (Math.min(v.i, v.d - 1.6) / 2) ** 2) * v.h, `Espaçador de ${n(v.h)} mm`);
    default:
      return plain([v.w, v.l, v.h], v.t * (v.w * v.l + 2 * v.h * (v.w + v.l)), `Caixa ${n(v.w)} × ${n(v.l)} × ${n(v.h)}`);
  }
}
