/**
 * Preenche um documento com o que já existe nas outras ferramentas: robô do
 * Criador de Robôs, arena do Criador de Arenas, rodada do Pontuador, simulados
 * da Teórica e outros documentos do próprio QuickDoc.
 *
 * Cada função devolve só os campos que conhece, sempre por id do modelo. Quem
 * decide o que entra é `mergeFill`: o que a equipe escreveu nunca é trocado
 * sem ela pedir. Sem React e sem DOM.
 */
import type { DocDraft, DocImage, DocTemplate, DocValues, FieldValue, TableField, TableRowValue } from "@/features/quickdoc/types";
import { analyzePath } from "@/features/quickbrick/arena-builder/lib/analysis";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { countParts } from "@/features/quickbrick/shared/lib/robot-core/bench";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { DRIVE_LABEL, GRIPPER_LABEL, SENSOR_LABEL, type RobotSensor, type RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotSize } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { HAZARD_DEFS, MAX_MORTAS, breakdown, checkpointRate, formatTime } from "@/features/leagues/obr/score/lib/scoring";
import type { Hazards, Round } from "@/features/leagues/obr/score/lib/types";
import type { RoundNote } from "@/features/leagues/obr/simulador/lib/rounds";
import type { Tentativa } from "@/features/leagues/obr/teorica/lib/teorica-quiz";
import { allFields, emptyRow, emptyValues, isFieldEmpty, isRowEmpty, newId, todayIso } from "./values";

type Cells = Record<string, string | boolean>;
/** Tabelas chegam como linhas de células; o resto, como texto ou imagens. */
export type Fill = Record<string, string | Cells[] | DocImage[]>;

/** Valor de campo numérico, com ponto (é o que o <input> guarda). */
const num = (n: number, digits = 1) => String(Math.round(n * 10 ** digits) / 10 ** digits);
/** O mesmo número dentro de um texto, com vírgula. */
const said = (n: number) => num(n).replace(".", ",");

/* -------------------------------------------------------------- juntar */

const isImage = (v: unknown): v is DocImage => typeof v === "object" && v !== null && "width" in v;

function toValue(template: DocTemplate, id: string, v: Fill[string]): FieldValue | null {
  const field = allFields(template).find((f) => f.id === id);
  if (!field) return null;
  if (typeof v === "string") return field.type === "table" || field.type === "images" || field.type === "checklist" ? null : v;
  if (field.type === "images") return (v as DocImage[]).filter(isImage).slice(0, field.max ?? 6);
  if (field.type === "table") return (v as Cells[]).map((cells) => rowOf(field, cells));
  return null;
}

const rowOf = (field: TableField, cells: Cells): TableRowValue => {
  const base = emptyRow(field).cells;
  // coluna que o modelo não tem fica de fora
  for (const k of Object.keys(base)) if (cells[k] !== undefined) base[k] = cells[k];
  return { id: newId(), cells: base };
};

/** Completa as células vazias, casando as linhas pela coluna que veio pronta. */
function completeRows(field: TableField, current: TableRowValue[], add: TableRowValue[]): TableRowValue[] | null {
  const key = Object.keys(field.presetRows![0])[0];
  let changed = false;
  const out = current.map((row) => {
    const from = add.find((r) => r.cells[key] === row.cells[key]);
    if (!from) return row;
    const cells = { ...row.cells };
    for (const [k, v] of Object.entries(from.cells)) if (typeof v === "string" && v && !cells[k]) {
      cells[k] = v;
      changed = true;
    }
    return { ...row, cells };
  });
  return changed ? out : null;
}

/**
 * Junta o preenchimento ao documento. Campo vazio recebe o valor; campo com
 * resposta fica como está e volta em `kept`, para a pessoa decidir.
 */
export function mergeFill(template: DocTemplate, values: DocValues, fill: Fill, replace = false): { values: DocValues; filled: string[]; kept: string[] } {
  const next = { ...values };
  const filled: string[] = [];
  const kept: string[] = [];
  for (const f of allFields(template)) {
    if (!(f.id in fill)) continue;
    const v = toValue(template, f.id, fill[f.id]);
    if (v === null || isFieldEmpty(f, v)) continue;
    if (!replace && !isFieldEmpty(f, values[f.id])) {
      // tabela com linhas prontas: completa só as células vazias (arena + rodada)
      const merged = f.type === "table" && f.presetRows ? completeRows(f, values[f.id] as TableRowValue[], v as TableRowValue[]) : null;
      if (merged) {
        next[f.id] = merged;
        filled.push(f.id);
      } else kept.push(f.id);
      continue;
    }
    next[f.id] = v;
    filled.push(f.id);
  }
  return { values: next, filled, kept };
}

/** Só os campos pedidos, para "trocar também". */
export const pickFill = (fill: Fill, ids: readonly string[]): Fill => Object.fromEntries(Object.entries(fill).filter(([k]) => ids.includes(k)));

/* ---------------------------------------------------------------- robô */

function whereIs(s: RobotSensor, size: { width: number; length: number }) {
  const y = s.y > size.length * 0.15 ? "na frente" : s.y < -size.length * 0.15 ? "atrás" : "no meio";
  const x = s.x > size.width * 0.1 ? ", à direita" : s.x < -size.width * 0.1 ? ", à esquerda" : "";
  return `${y.charAt(0).toUpperCase()}${y.slice(1)}${x}, a ${said(s.z / 10)} cm do chão`;
}

const SENSOR_USE: Record<RobotSensor["kind"], string> = {
  line: "Seguir a linha",
  color: "Ler as marcações verdes e as fitas da sala",
  distance: "Medir a distância até obstáculos, paredes e vítimas",
  touch: "Perceber contato",
  gyro: "Medir curvas e inclinação",
  camera: "Ver a linha e as vítimas de longe",
};

/** Mesma peça lida de dois jeitos. Sem modelo do catálogo, cada leitura é um sensor. */
const samePiece = (a: RobotSensor, b: RobotSensor) => a === b || (!!a.model && a.model === b.model && a.x === b.x && a.y === b.y && a.z === b.z);

export function fromRobot(robot: RobotSpec, photo?: DocImage): Fill {
  const size = robotSize(robot);
  const parts = countParts(robot.parts);
  const brain = parts.find((p) => p.def.group === "controlador")?.def.name ?? "";
  const model = (s: RobotSensor) => (s.model ? (partDef(s.model)?.name ?? "") : "");
  // um sensor de cor também lê a linha: no robô são duas leituras, na ficha é uma peça só
  const pieces = robot.sensors.filter((s, i, all) => all.findIndex((o) => samePiece(o, s)) === i);
  const sensors = pieces.map((s) => ({
    sensor: s.name.trim() || SENSOR_LABEL[s.kind],
    modelo: model(s),
    componente: [s.name.trim() || SENSOR_LABEL[s.kind], model(s)].filter((t, i, a) => t && a.indexOf(t) === i).join(", "),
    posicao: whereIs(s, size),
    uso: [...new Set(robot.sensors.filter((o) => samePiece(o, s)).map((o) => SENSOR_USE[o.kind]))].join(". "),
  }));
  const grip = robot.gripper ? `${GRIPPER_LABEL[robot.gripper.kind]} com ${said(robot.gripper.opening / 10)} cm de abertura` : "";
  const drive = `${DRIVE_LABEL[robot.drive.kind]}, ${said(robot.drive.wheelDiameter / 10)} cm de diâmetro`;
  const speed = robot.drive.kind === "static" ? "" : `${Math.round(robot.motors.maxRpm)} rpm no eixo da roda, sem carga`;
  // com peças, a lista é a do catálogo; por medidas, só o que se sabe
  const hardware: { componente: string; qtd: string; detalhe: string }[] = parts.length
    ? parts
        .filter((p) => !p.def.sensor && p.def.group !== "technic")
        .map((p) => ({ componente: p.def.name, qtd: String(p.n), detalhe: p.def.motor?.traction ? speed : p.def.battery ? `${said(p.def.battery.volts)} V` : "" }))
    : [
        { componente: "Motores de tração", qtd: "", detalhe: speed },
        { componente: "Rodas", qtd: "", detalhe: drive },
        ...(grip ? [{ componente: "Garra", qtd: "1", detalhe: grip }] : []),
      ];
  return {
    // ficha técnica
    nome: robot.name,
    controlador: brain,
    largura: num(size.width / 10),
    comprimento: num(size.length / 10),
    altura: num(size.height / 10),
    peso: num(robot.mass, 0),
    locomocao: DRIVE_LABEL[robot.drive.kind],
    sensores: sensors,
    // ficha técnica, relatório e pôster dividem o id; cada tabela fica com as colunas que tem
    componentes: [...hardware, ...sensors.map((s) => ({ ...s, qtd: "1", detalhe: s.posicao }))],
    // calibração
    leituras: pieces.filter((s) => s.kind === "line" || s.kind === "color").map((s) => ({ sensor: s.name.trim() || SENSOR_LABEL[s.kind] })),
    distancias: pieces.filter((s) => s.kind === "distance").map((s) => ({ sensor: s.name.trim() || SENSOR_LABEL[s.kind] })),
    ...(photo ? { foto: [photo], fotos: [photo], fotosRobo: [photo] } : {}),
  };
}

/** Na ficha técnica os sensores têm tabela própria: não repetem nos componentes. */
export function robotFillFor(template: DocTemplate, robot: RobotSpec, photo?: DocImage): Fill {
  const fill = fromRobot(robot, photo);
  if (allFields(template).some((f) => f.id === "sensores")) {
    const names = new Set(robot.sensors.length ? (fill.sensores as Cells[]).map((s) => s.sensor) : []);
    fill.componentes = (fill.componentes as Cells[]).filter((c) => !names.has(c.sensor as string));
  }
  return fill;
}

/* --------------------------------------------------------------- arena */

const ARENA_LABEL: [RegExp, keyof Hazards][] = [
  [/interse|beco/i, "intersecoes"],
  [/gangorra/i, "gangorras"],
  [/obst[aá]culo/i, "obstaculos"],
  [/gap/i, "gaps"],
  [/rampa/i, "rampas"],
  [/lombada/i, "lombadas"],
  [/passage/i, "passagens"],
];

export function arenaHazards(p: Project): Hazards {
  const out: Hazards = { intersecoes: 0, gangorras: 0, obstaculos: 0, gaps: 0, rampas: 0, lombadas: 0, passagens: 0 };
  for (const line of analyzePath(p).score) {
    const key = ARENA_LABEL.find(([re]) => re.test(line.label))?.[1];
    if (key) out[key] += line.count;
  }
  out.passagens = Math.max(out.passagens, p.boards.reduce((n, b) => n + b.tiles.filter((t) => t.hazards.includes("passage")).length, 0));
  return out;
}

export function fromArena(p: Project, photo?: DocImage): Fill {
  const n = arenaHazards(p);
  return {
    arena: p.name,
    etapa: p.stage === "nacional" ? "Nacional" : "Regional e Estadual",
    perigos: HAZARD_DEFS.map((h) => ({ elemento: h.label, arena: String(n[h.key]) })),
    ...(photo ? { mapa: [photo] } : {}),
  };
}

/* -------------------------------------------------------------- rodada */

export function fromRound(r: Round): Fill {
  const b = breakdown(r);
  return {
    etapa: r.etapa === "nacional" ? "Nacional" : "Regional e Estadual",
    pontos: String(b.total),
    tempo: formatTime(b.tempo),
    falhas: String(r.falhas),
    perigos: HAZARD_DEFS.map((h) => ({ elemento: h.label, superou: String(r.hazards[h.key]), pontos: String(r.hazards[h.key] * h.points) })),
    checkpoints: r.checkpoints.map((c, i) => ({ cp: `Checkpoint ${i + 1}`, ladrilhos: String(c.tiles), tentativa: String(c.attempt), pontos: String(Math.max(0, c.tiles) * checkpointRate(c.attempt)) })),
    vivas: String(r.vivasVerde),
    mortas: String(Math.min(MAX_MORTAS, r.mortasVermelha)),
    ...(r.invertidas ? { invertidas: String(r.invertidas) } : {}),
    surpresa: r.surpresa ? "Cumprido" : "",
    chegada: r.chegada ? "Parou na faixa" : r.desistiu ? "Encerrada pelo capitão" : "Não chegou",
    ocorrencias: Array.from({ length: Math.min(r.falhas, 12) }, (_, i) => ({ onde: `Falha ${i + 1}` })),
  };
}

/** Rodada do Simulador. O nome "Simulação" fica no registro: não conta como problema real de pista. */
export const SIMULATED = "Simulação";
export type SimRound = { arena: Project; nacional: boolean; seconds: number; points: number; finished: boolean; victims: { kind: "alive" | "dead"; zone: "green" | "red" | null }[]; failures: { where: string; reason: string }[] };

export function fromSimulation(r: SimRound): Fill {
  const safe = (kind: "alive" | "dead", zone: "green" | "red") => String(r.victims.filter((v) => v.kind === kind && v.zone === zone).length);
  return {
    ...fromArena(r.arena),
    rodada: SIMULATED,
    etapa: r.nacional ? "Nacional" : "Regional e Estadual",
    pontos: String(r.points),
    tempo: formatTime(r.seconds),
    falhas: String(r.failures.length),
    vivas: safe("alive", "green"),
    mortas: safe("dead", "red"),
    chegada: r.finished ? "Parou na faixa" : "Não chegou",
    ocorrencias: r.failures.slice(0, 40).map((f) => ({ onde: f.where, que: f.reason })),
  };
}

/** Programa aberto no Simulador e as rodadas feitas com ele. */
export type SimProgram = { robot: string; blocks: boolean; code: string; /** nomes das tarefas */ tasks: string[]; rounds: readonly RoundNote[]; goal?: string };
/** cabe no campo de código; o programa inteiro continua no arquivo salvo */
const MAX_CODE = 19_000;

export function fromProgram(p: SimProgram, photo?: DocImage): Fill {
  const code = p.code.length > MAX_CODE ? `${p.code.slice(0, MAX_CODE)}\n// … o resto está no arquivo do programa` : p.code;
  return {
    robo: p.robot,
    escrito: p.blocks ? "Blocos" : "C++",
    ...(p.goal ? { objetivo: p.goal } : {}),
    codigo: code,
    // no Relatório de Evolução, é o código novo
    depois: code,
    ...(p.tasks.length ? { tarefas: p.tasks.map((nome) => ({ nome })), algoritmos: p.tasks.map((nome) => ({ nome, onde: "Roda ao mesmo tempo que o programa principal" })) } : {}),
    testes: p.rounds.slice(0, 20).map((r) => ({
      quando: new Date(r.at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }),
      pista: `${r.arena} (simulador, ${r.conditions.toLowerCase()})`,
      pontos: String(r.points),
      falhas: String(r.failures),
      tempo: formatTime(r.seconds),
      obs: r.why ?? (r.finished ? "Chegou sem falhas" : ""),
    })),
    ...(photo ? { mapa: [photo] } : {}),
  };
}

/* ------------------------------------------------------------- teórica */

export function fromTheory(list: readonly Tentativa[]): Fill {
  if (!list.length) return {};
  return {
    // o nível mais treinado por último é o da pessoa
    nivel: `Nível ${list[0].nivel}`,
    resultados: list
      .filter((t) => t.total > 0)
      .slice(0, 20)
      .map((t) => ({ data: t.data.slice(0, 10), prova: `${t.modo === "simulado" ? "Simulado" : "Treino"}, nível ${t.nivel}`, acertos: String(t.acertos), total: String(t.total) })),
  };
}

/* ---------------------------------------------------- outros documentos */

const text = (v: FieldValue | undefined) => (typeof v === "string" ? v.trim() : "");
const rows = (v: FieldValue | undefined) => (Array.isArray(v) ? (v as TableRowValue[]).filter((r) => r.cells && !isRowEmpty(r)).map((r) => r.cells) : []);

/** Relatório e Pôster aproveitam o que a equipe já registrou em outros documentos. */
export function fromDocs(target: DocTemplate, docs: { template: DocTemplate; draft: DocDraft }[]): Fill {
  const others = docs.filter((d) => d.template.id !== target.id);
  const problems = others.flatMap(({ template, draft: { values: v } }) => {
    if (template.id === "relatorio-de-falhas" && text(v.titulo))
      return [{ problema: text(v.titulo), causa: text(v.causa), solucao: text(v.acao), resultado: "" }];
    if (template.id === "obr-registro-de-rodada" && !text(v.rodada).startsWith(SIMULATED))
      return rows(v.ocorrencias)
        .filter((c) => text(c.que as string))
        .map((c) => ({ problema: [c.que, c.onde && `(${c.onde})`].filter(Boolean).join(" "), causa: String(c.causa ?? ""), solucao: String(c.correcao ?? ""), resultado: c.resolvida === true ? "Resolvida" : "" }));
    return [];
  });
  const sibling = others.find((d) => d.template.id === "obr-relatorio-de-evolucao" || d.template.id === "obr-conteudo-do-poster");
  const same: Fill = {};
  for (const id of ["nivel", "estado", "linguagem", "integrantes"] as const) {
    const v = sibling?.draft.values[id];
    if (typeof v === "string" && v.trim()) same[id] = v;
    else if (rows(v).length) same[id] = rows(v);
  }
  return { ...same, ...(problems.length ? { problemas: problems } : {}) };
}

/** Documento novo já preenchido (Pontuador, Criador de Robôs, Criador de Arenas). */
export function filledDraft(template: DocTemplate, id: string, fill: Fill): DocDraft {
  return {
    id,
    templateId: template.id,
    values: mergeFill(template, emptyValues(template), fill, true).values,
    meta: { date: todayIso(), responsibles: "" },
    updatedAt: new Date().toISOString(),
  };
}
