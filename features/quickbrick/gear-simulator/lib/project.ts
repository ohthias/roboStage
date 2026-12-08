/**
 * Estado do projeto: criação, serialização (JSON), validação de importação
 * e projetos de exemplo. Funções puras.
 */
import { connectGears, defaultOutput, newId } from "./graph";
import { MAX_TEETH, MIN_TEETH, PRESSURE_ANGLES, gearDimensions, moduleFromSizing, sizingValue } from "./math";
import { BORE_SHAPES, boreParamError } from "./bore";
import type { BoreShape, Connection, FabricationSettings, Gear, GearBore, GearProject, MeshResolution, SizingMode } from "../types";

export const GEAR_COLORS = ["#2563eb", "#f59e0b", "#16a34a", "#dc2626", "#7c3aed", "#0891b2", "#db2777", "#65a30d"];

export const DEFAULT_FABRICATION: FabricationSettings = {
  resolution: "normal",
  boreClearance: 0.2,
  bedWidth: 220,
  bedDepth: 220,
  bedSpacing: 5,
};

export function createProject(name = "Novo projeto"): GearProject {
  const now = new Date().toISOString();
  return {
    format: "robostage.gears",
    version: 1,
    id: newId("p"),
    name,
    gears: [],
    connections: [],
    driverId: null,
    outputId: null,
    fabrication: { ...DEFAULT_FABRICATION },
    createdAt: now,
    updatedAt: now,
  };
}

export function createGear(partial: Partial<Gear> = {}, index = 0): Gear {
  return {
    id: newId("g"),
    name: `Engrenagem ${index + 1}`,
    color: GEAR_COLORS[index % GEAR_COLORS.length],
    teeth: 20,
    sizing: { mode: "module", value: 1 },
    pressureAngle: 20,
    thickness: 6,
    bore: { shape: "circle", size: 5 },
    backlash: 0.1,
    x: 0,
    y: 0,
    z: 0,
    rotation: 0,
    inputRpm: 60,
    ...partial,
  };
}

/** Nome livre: "Engrenagem N" com o menor N ainda não usado. */
export function nextGearName(project: GearProject, base = "Engrenagem"): string {
  const used = new Set(project.gears.map((g) => g.name));
  for (let i = 1; ; i++) if (!used.has(`${base} ${i}`)) return `${base} ${i}`;
}

/** Posição livre à direita de tudo o que já existe. */
export function freeSpot(project: GearProject, newRadius: number): { x: number; y: number } {
  if (!project.gears.length) return { x: 0, y: 0 };
  let maxX = -Infinity;
  for (const g of project.gears) {
    const r = gearDimensions(g).outsideDiameter / 2;
    if (Number.isFinite(r)) maxX = Math.max(maxX, g.x + r);
  }
  return { x: Math.round(maxX + newRadius + 10), y: 0 };
}

/**
 * Troca a grandeza controlada mantendo a geometria (mesmo módulo).
 * Ex.: passar de "módulo" para "diâmetro externo" preenche o Ø externo atual.
 */
export function changeSizingMode(g: Gear, mode: SizingMode): Gear {
  const m = moduleFromSizing(g.sizing, g.teeth);
  return { ...g, sizing: { mode, value: roundTo(sizingValue(mode, m, g.teeth), 6) } };
}

export const roundTo = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

export function duplicateGear(project: GearProject, id: string): { project: GearProject; newId: string | null } {
  const g = project.gears.find((x) => x.id === id);
  if (!g) return { project, newId: null };
  const r = gearDimensions(g).outsideDiameter / 2;
  const spot = freeSpot(project, r);
  const copy: Gear = { ...g, id: newId("g"), name: copyName(project, g.name), x: spot.x, y: spot.y, z: 0 };
  return { project: { ...project, gears: [...project.gears, copy] }, newId: copy.id };
}

function copyName(project: GearProject, name: string) {
  const base = name.replace(/ \(cópia(?: \d+)?\)$/, "");
  const used = new Set(project.gears.map((g) => g.name));
  if (!used.has(`${base} (cópia)`)) return `${base} (cópia)`;
  for (let i = 2; ; i++) if (!used.has(`${base} (cópia ${i})`)) return `${base} (cópia ${i})`;
}

/* ------------------------------------------------------------ serialização */

export function serializeProject(p: GearProject): string {
  return JSON.stringify(p, null, 2);
}

export interface ParseResult {
  project: GearProject | null;
  errors: string[];
}

const optNum = (v: unknown) => v === undefined || isNum(v);

/** Lê o furo, aceitando só os campos conhecidos (sem inventar valores). */
function parseBore(raw: Record<string, unknown> | undefined): GearBore | null {
  if (!raw || !BORE_SHAPES.includes(raw.shape as BoreShape) || !isNum(raw.size) || raw.size < 0) return null;
  for (const k of ["rotation", "flatDepth", "flatsWidth", "keyWidth", "keyDepth", "sides", "armWidth"]) if (!optNum(raw[k])) return null;
  if (raw.points !== undefined && (!Array.isArray(raw.points) || !raw.points.every((p) => Array.isArray(p) && p.length === 2 && p.every(isNum)))) return null;
  const b: GearBore = { shape: raw.shape as BoreShape, size: raw.size };
  for (const k of ["rotation", "flatDepth", "flatsWidth", "keyWidth", "keyDepth", "sides", "armWidth"] as const) if (isNum(raw[k])) b[k] = raw[k] as number;
  if (raw.points) b.points = (raw.points as Array<[number, number]>).map(([x, y]) => [x, y]);
  // Formato com parâmetro obrigatório ausente: rejeita em vez de supor.
  if (boreParamError(b)) return null;
  return b;
}
const MODES: SizingMode[] = ["module", "pitch", "outside"];
const RES: MeshResolution[] = ["draft", "normal", "fine"];
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === "string";

/**
 * Lê um projeto JSON. Rejeita (com a lista de erros) em vez de corrigir
 * valores em silêncio; só preenche campos opcionais ausentes com o padrão.
 */
export function parseProject(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { project: null, errors: ["O arquivo não é um JSON válido."] };
  }
  const errors: string[] = [];
  const o = raw as Record<string, unknown>;
  if (!o || typeof o !== "object") return { project: null, errors: ["Formato inesperado."] };
  if (o.format !== "robostage.gears") errors.push('Este arquivo não é um projeto do Simulador de Engrenagens (campo "format").');
  if (o.version !== 1) errors.push(`Versão ${String(o.version)} não suportada.`);
  if (!Array.isArray(o.gears)) errors.push("Lista de engrenagens ausente.");
  if (errors.length) return { project: null, errors };

  const gears: Gear[] = [];
  const ids = new Set<string>();
  (o.gears as unknown[]).forEach((rg, i) => {
    const g = rg as Record<string, unknown>;
    const where = `Engrenagem ${i + 1}`;
    const sizing = g.sizing as Record<string, unknown> | undefined;
    const bore = g.bore as Record<string, unknown> | undefined;
    const fieldErrors: string[] = [];
    if (!isStr(g.id) || !g.id) fieldErrors.push("id");
    if (!isNum(g.teeth) || !Number.isInteger(g.teeth) || g.teeth < MIN_TEETH || g.teeth > MAX_TEETH) fieldErrors.push("teeth");
    if (!sizing || !MODES.includes(sizing.mode as SizingMode) || !isNum(sizing.value) || sizing.value <= 0) fieldErrors.push("sizing");
    if (!isNum(g.pressureAngle) || !PRESSURE_ANGLES.includes(g.pressureAngle as (typeof PRESSURE_ANGLES)[number])) fieldErrors.push("pressureAngle");
    if (!isNum(g.thickness) || g.thickness <= 0) fieldErrors.push("thickness");
    const parsedBore = parseBore(bore);
    if (!parsedBore) fieldErrors.push("bore");
    for (const k of ["x", "y", "z", "rotation"]) if (!isNum(g[k])) fieldErrors.push(k);
    if (g.backlash !== undefined && (!isNum(g.backlash) || g.backlash < 0)) fieldErrors.push("backlash");
    if (fieldErrors.length) {
      errors.push(`${where}: campos inválidos (${fieldErrors.join(", ")}).`);
      return;
    }
    if (ids.has(g.id as string)) errors.push(`${where}: id repetido.`);
    ids.add(g.id as string);
    gears.push({
      id: g.id as string,
      name: isStr(g.name) && g.name.trim() ? g.name : where,
      color: isStr(g.color) && /^#[0-9a-f]{6}$/i.test(g.color) ? g.color : GEAR_COLORS[i % GEAR_COLORS.length],
      teeth: g.teeth as number,
      sizing: { mode: sizing!.mode as SizingMode, value: sizing!.value as number },
      pressureAngle: g.pressureAngle as number,
      thickness: g.thickness as number,
      bore: parsedBore!,
      backlash: isNum(g.backlash) ? g.backlash : 0,
      x: g.x as number,
      y: g.y as number,
      z: g.z as number,
      rotation: g.rotation as number,
      inputRpm: isNum(g.inputRpm) ? g.inputRpm : 60,
    });
  });

  const connections: Connection[] = [];
  if (o.connections !== undefined && !Array.isArray(o.connections)) errors.push("Lista de conexões inválida.");
  ((o.connections as unknown[]) ?? []).forEach((rc, i) => {
    const c = rc as Record<string, unknown>;
    if (!isStr(c.id) || (c.type !== "mesh" && c.type !== "shaft") || !isStr(c.a) || !isStr(c.b) || !ids.has(c.a) || !ids.has(c.b) || c.a === c.b) {
      errors.push(`Conexão ${i + 1}: inválida ou aponta para engrenagem inexistente.`);
      return;
    }
    connections.push({ id: c.id, type: c.type, a: c.a, b: c.b });
  });

  const f = (o.fabrication ?? {}) as Record<string, unknown>;
  const fabrication: FabricationSettings = {
    resolution: RES.includes(f.resolution as MeshResolution) ? (f.resolution as MeshResolution) : DEFAULT_FABRICATION.resolution,
    boreClearance: isNum(f.boreClearance) && f.boreClearance >= 0 && f.boreClearance <= 2 ? f.boreClearance : DEFAULT_FABRICATION.boreClearance,
    bedWidth: isNum(f.bedWidth) && f.bedWidth > 0 ? f.bedWidth : DEFAULT_FABRICATION.bedWidth,
    bedDepth: isNum(f.bedDepth) && f.bedDepth > 0 ? f.bedDepth : DEFAULT_FABRICATION.bedDepth,
    bedSpacing: isNum(f.bedSpacing) && f.bedSpacing >= 0 ? f.bedSpacing : DEFAULT_FABRICATION.bedSpacing,
  };
  if (errors.length) return { project: null, errors };
  const now = new Date().toISOString();
  const project: GearProject = {
    format: "robostage.gears",
    version: 1,
    id: isStr(o.id) && o.id ? o.id : newId("p"),
    name: isStr(o.name) && o.name.trim() ? o.name : "Projeto importado",
    gears,
    connections,
    driverId: isStr(o.driverId) && ids.has(o.driverId) ? o.driverId : null,
    outputId: isStr(o.outputId) && ids.has(o.outputId) ? o.outputId : null,
    fabrication,
    createdAt: isStr(o.createdAt) ? o.createdAt : now,
    updatedAt: isStr(o.updatedAt) ? o.updatedAt : now,
  };
  return { project, errors: [] };
}

/* ------------------------------------------------------------ exemplos */

type Build = (p: GearProject) => GearProject;

function chain(p: GearProject, specs: Array<Partial<Gear> & { teeth: number }>, links: Array<[number, number, "mesh" | "shaft"]>, angle = 0): GearProject {
  let proj = { ...p, gears: [] as Gear[], connections: [] as Connection[] };
  const created = specs.map((s, i) => createGear({ name: `Engrenagem ${i + 1}`, ...s, x: 0, y: 0 }, i));
  // Posição inicial afastada para o connect usar a direção desejada.
  created.forEach((g, i) => (g.x = i * 1000 * Math.cos(angle)));
  proj.gears = created;
  for (const [a, b, type] of links) {
    const r = connectGears(proj, created[a].id, created[b].id, type);
    if (r.error) throw new Error(r.error);
    proj = r.project;
  }
  proj.driverId = created[0].id;
  proj.outputId = defaultOutput(proj);
  return proj;
}

export interface ExampleProject {
  id: string;
  title: string;
  description: string;
  build: Build;
}

export const EXAMPLES: ExampleProject[] = [
  {
    id: "reducao",
    title: "Redução de velocidade",
    description: "Pinhão de 16 dentes movendo uma coroa de 48: a saída gira 3× mais devagar e com 3× o torque (ideal).",
    build: (p) => chain(p, [{ teeth: 16, name: "Pinhão (motora)", inputRpm: 120, bore: { shape: "d", size: 5, flatDepth: 0.5 } }, { teeth: 48, name: "Coroa (saída)", bore: { shape: "key", size: 8, keyWidth: 2, keyDepth: 1 } }], [[0, 1, "mesh"]]),
  },
  {
    id: "multiplicacao",
    title: "Multiplicação de velocidade",
    description: "Coroa de 40 dentes movendo um pinhão de 16: a saída gira 2,5× mais rápido, com menos torque.",
    build: (p) => chain(p, [{ teeth: 40, name: "Coroa (motora)", inputRpm: 30 }, { teeth: 16, name: "Pinhão (saída)" }], [[0, 1, "mesh"]]),
  },
  {
    id: "um-para-um",
    title: "Transmissão 1:1",
    description: "Duas engrenagens iguais: mesma velocidade, sentido de rotação invertido.",
    build: (p) => chain(p, [{ teeth: 24, name: "Motora", bore: { shape: "cross", size: 4.8, armWidth: 1.8 } }, { teeth: 24, name: "Movida", bore: { shape: "cross", size: 4.8, armWidth: 1.8 } }], [[0, 1, "mesh"]]),
  },
  {
    id: "inversao",
    title: "Inversão do movimento",
    description: "Uma engrenagem intermediária (louca) entre motora e saída mantém o sentido de rotação sem mudar a relação.",
    build: (p) => chain(p, [{ teeth: 20, name: "Motora" }, { teeth: 18, name: "Intermediária" }, { teeth: 20, name: "Saída" }], [[0, 1, "mesh"], [1, 2, "mesh"]]),
  },
  {
    id: "trem",
    title: "Trem de engrenagens",
    description: "Quatro engrenagens em sequência. Só a primeira e a última definem a relação; as do meio só invertem o sentido.",
    build: (p) => {
      const proj = chain(p, [{ teeth: 16, name: "Motora", inputRpm: 90 }, { teeth: 24 }, { teeth: 18 }, { teeth: 32, name: "Saída" }], [[0, 1, "mesh"], [1, 2, "mesh"], [2, 3, "mesh"]]);
      return proj;
    },
  },
  {
    id: "composta",
    title: "Redução composta",
    description: "Duas reduções 1:3 em série com engrenagens solidárias no mesmo eixo: redução total 1:9.",
    build: (p) =>
      chain(
        p,
        [
          { teeth: 16, name: "Pinhão de entrada", inputRpm: 180, thickness: 6, bore: { shape: "hex", size: 4 } },
          { teeth: 48, name: "Coroa intermediária", thickness: 6 },
          { teeth: 16, name: "Pinhão intermediário", thickness: 6, color: "#f59e0b" },
          { teeth: 48, name: "Coroa de saída", thickness: 6 },
        ],
        [
          [0, 1, "mesh"],
          [1, 2, "shaft"],
          [2, 3, "mesh"],
        ],
      ),
  },
];

/** Cria o projeto de exemplo pronto para editar. */
export function buildExample(id: string): GearProject | null {
  const ex = EXAMPLES.find((e) => e.id === id);
  if (!ex) return null;
  const base = createProject(ex.title);
  return { ...ex.build(base), name: ex.title };
}
