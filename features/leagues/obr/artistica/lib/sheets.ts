/**
 * As fichas de avaliação da Artística 2026 e a conta da nota final.
 * Critérios, máximos e pesos das fichas oficiais (Nacional v2; Estadual, manual
 * p. 25 a 28); as explicações são do RoboStage. Uma ficha só, usada pela equipe, pelo técnico
 * e pela organização.
 */
import { FEATURE_COUNT, type Etapa } from "./rules";

export type SheetId = "video" | "poster" | "entrevista" | "palco1" | "palco2" | "stand";
export type CriterionKind = "score" | "occurrence" | "deduction" | "bonus";

export interface Criterion {
  id: string;
  label: string;
  help: string;
  kind: CriterionKind;
  max: number | null;
  /** Só estes valores (ex.: stand vale 0 ou 5). */
  choices?: number[];
}

export interface SheetDef {
  id: SheetId;
  label: string;
  max: number;
  stage?: boolean;
  criteria: Criterion[];
}

export const OCCURRENCE_PENALTY = 3;

const score = (id: string, label: string, max: number, help: string): Criterion => ({ id, label, max, help, kind: "score" });

const features = (max: number, help: string) =>
  Array.from({ length: FEATURE_COUNT }, (_, i) => score(`recurso${i + 1}`, `Recurso ${i + 1}`, max, help));

const STAGE: Criterion[] = [
  score("impacto", "Impacto visual e conjunto", 30, "Tema claro do começo ao fim, reação do público, uso do palco, do cenário e dos figurinos."),
  score("interacao", "Interação robótica e integração", 30, "Movimentos difíceis e ligados ao tema. As pessoas apoiam a ação dos robôs, sem tirar o foco deles."),
  ...features(10, "Funciona como previsto, dá para ver da plateia e acrescenta algo à apresentação."),
  { id: "intervencoes", label: "Intervenções não planejadas", help: "Entrar na área ou comandar o robô sem estar previsto.", kind: "occurrence", max: null },
  { id: "reinicios", label: "Reinícios", help: "Só os que forem responsabilidade da equipe.", kind: "occurrence", max: null },
  { id: "excesso", label: "Blocos de 10 s além do tempo", help: "Conte só blocos completos, no palco ou na apresentação.", kind: "occurrence", max: null },
];

export const SHEETS: Record<SheetId, SheetDef> = {
  video: {
    id: "video",
    label: "Vídeo",
    max: 100,
    criteria: [
      score("robotica", "Robótica e demonstração dos recursos", 30, "O sistema funcionando e, para cada recurso, como funciona, quando aparece e por que foi escolhido."),
      score("design", "Processo de design", 30, "Escolhas de mecânica, sensores, energia e software; problemas resolvidos; o que cada integrante fez."),
      score("apresentacao", "Apresentação do vídeo", 20, "Explicação clara, com gráficos e materiais que ajudam a entender."),
      score("inovacao", "Inovação", 20, "O que é novo nos recursos e as provas de teste e pesquisa."),
    ],
  },
  poster: {
    id: "poster",
    label: "Pôster",
    max: 100,
    criteria: [
      score("descricao", "Descrição, resumo e desempenho", 40, "A ideia da apresentação, os recursos escolhidos e a autoria da equipe."),
      score("tecnologia", "Tecnologia da inovação", 40, "Textos, diagramas e imagens que explicam as escolhas técnicas e a evolução entre versões."),
      score("design", "Design do pôster", 20, "Retrato, no modelo oficial da OBR, com bom contraste e fácil de ler."),
    ],
  },
  entrevista: {
    id: "entrevista",
    label: "Entrevista",
    max: 100,
    criteria: [
      score("software", "Software", 20, "Explicam o programa, a linguagem, os dados e as bibliotecas; código organizado e com versões."),
      score("hardware", "Hardware", 30, "Materiais, eletrônica, estabilidade e energia; sensores e atuadores reagem a imprevistos."),
      score("complexidade", "Dificuldade e escolha da tecnologia", 10, "Nível do desafio e escolhas que dão confiança e durabilidade."),
      score("engenharia", "Engenharia e processo", 20, "Versões, calibração, testes e correções, com evidências."),
      score("equipe", "Trabalho em equipe", 8, "O que cada um fez e como resolveram problemas juntos."),
      ...features(3, "3 funciona perfeitamente, 2 com alguns problemas, 1 em parte, 0 não funciona."),
      { id: "deducao", label: "Dedução dos juízes", help: "Pontos descontados por dúvida de autoria ou por alguém não explicar a própria parte.", kind: "deduction", max: 100 },
      { id: "sustentabilidade", label: "Extra de sustentabilidade", help: "Reaproveitar robôs, usar materiais sustentáveis ou do dia a dia. Soma direto na nota final.", kind: "bonus", max: 10 },
    ],
  },
  palco1: { id: "palco1", label: "Palco 1", max: 100, stage: true, criteria: STAGE },
  palco2: { id: "palco2", label: "Palco 2", max: 100, stage: true, criteria: STAGE },
  stand: {
    id: "stand",
    label: "Stand",
    max: 5,
    criteria: [{ ...score("participacao", "Participou e apresentou no stand", 5, "Vale 5 pontos, somados direto na nota final."), choices: [0, 5] }],
  },
};

/** Peso das fichas em cada etapa. O palco conta uma vez, pela melhor apresentação. */
export const WEIGHTS: Record<Etapa, { video: number; poster: number; entrevista: number; palco: number }> = {
  nacional: { video: 0.15, poster: 0.15, entrevista: 0.3, palco: 0.4 },
  estadual: { video: 0, poster: 0, entrevista: 0.4, palco: 0.6 },
};

export const ETAPA_SHEETS: Record<Etapa, SheetId[]> = {
  nacional: ["video", "poster", "entrevista", "palco1", "palco2", "stand"],
  estadual: ["entrevista", "palco1", "palco2"],
};

/** Teto do extra de sustentabilidade: 10 na Nacional (F p. 6), 5 na Estadual (E p. 28). */
export const SUSTAINABILITY_MAX: Record<Etapa, number> = { nacional: 10, estadual: 5 };

export const finalMax = (etapa: Etapa) => (etapa === "nacional" ? 115 : 105);

/** Os critérios da ficha com os máximos da etapa. */
export const sheetCriteria = (id: SheetId, etapa: Etapa): Criterion[] =>
  SHEETS[id].criteria.map((c) => (c.kind === "bonus" ? { ...c, max: SUSTAINABILITY_MAX[etapa] } : c));

export function sheetWeight(etapa: Etapa, id: SheetId): number {
  if (id === "stand") return 1;
  return WEIGHTS[etapa][id === "palco1" || id === "palco2" ? "palco" : id];
}

/* ---------------------------------------------------------------- ficha */

export interface Draft {
  points: Record<string, number | null>;
  notes: Record<string, string>;
  /** Apresentação abaixo de 1:30: nota zero. */
  belowMinimum?: boolean;
}

export type SheetSet = Partial<Record<SheetId, Draft>>;

export const emptyDraft = (): Draft => ({ points: {}, notes: {} });

export interface SheetResult {
  /** Nota da ficha, já com os descontos. */
  total: number;
  subtotal: number;
  deduction: number;
  bonus: number;
  filled: number;
  /** Quantos critérios precisam de nota (descontos vazios contam como zero). */
  required: number;
  complete: boolean;
}

/** Inteiro de 0 ao máximo; qualquer outra coisa vira vazio. */
export function cleanPoints(c: Criterion, value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const n = Math.min(c.max ?? 99, Math.max(0, Math.round(value)));
  return c.choices && !c.choices.includes(n) ? null : n;
}

export function evaluateSheet(id: SheetId, draft?: Draft): SheetResult {
  const def = SHEETS[id];
  const r: SheetResult = { total: 0, subtotal: 0, deduction: 0, bonus: 0, filled: 0, required: 0, complete: false };
  for (const c of def.criteria) {
    const p = cleanPoints(c, draft?.points[c.id]);
    if (c.kind === "score" || c.kind === "bonus") {
      r.required++;
      if (p !== null) r.filled++;
    }
    if (c.kind === "score") r.subtotal += p ?? 0;
    else if (c.kind === "bonus") r.bonus += p ?? 0;
    else r.deduction += (p ?? 0) * (c.kind === "occurrence" ? OCCURRENCE_PENALTY : 1);
  }
  const zero = !!(def.stage && draft?.belowMinimum);
  r.total = zero ? 0 : r.subtotal - r.deduction;
  r.complete = zero || r.filled === r.required;
  return r;
}

/* ----------------------------------------------------------- nota final */

export interface FinalScore {
  total: number;
  /** Soma das duas apresentações (1º desempate). */
  stageSum: number;
  /** Todos os pontos descontados (2º desempate: menos é melhor). */
  deduction: number;
  parts: { id: string; label: string; raw: number; max: number; weighted: number; weightedMax: number; started: boolean }[];
  missing: SheetId[];
}

const round2 = (n: number) => Math.round(n * 100) / 100 || 0;

export function finalScore(etapa: Etapa, sheets: SheetSet): FinalScore {
  const w = WEIGHTS[etapa];
  const r = (id: SheetId) => evaluateSheet(id, sheets[id]);
  const started = (id: SheetId) => r(id).filled > 0 || !!sheets[id]?.belowMinimum;
  const interview = r("entrevista");
  const bonus = Math.min(interview.bonus, SUSTAINABILITY_MAX[etapa]);
  const p1 = r("palco1");
  const p2 = r("palco2");
  // Ficha vazia vale zero, como no pontuador oficial.
  const best = Math.max(p1.total, p2.total);

  const part = (id: string, label: string, raw: number, max: number, weight: number, on: boolean) => ({
    id, label, raw, max, weighted: round2(raw * weight), weightedMax: round2(max * weight), started: on,
  });
  const parts = [
    ...(etapa === "nacional"
      ? [part("video", "Vídeo", r("video").total, 100, w.video, started("video")), part("poster", "Pôster", r("poster").total, 100, w.poster, started("poster"))]
      : []),
    part("entrevista", "Entrevista", interview.total, 100, w.entrevista, started("entrevista")),
    part("palco", "Melhor palco", best, 100, w.palco, started("palco1") || started("palco2")),
    part("sustentabilidade", "Sustentabilidade", bonus, SUSTAINABILITY_MAX[etapa], 1, sheets.entrevista?.points.sustentabilidade != null),
    ...(etapa === "nacional" ? [part("stand", "Stand", r("stand").total, 5, 1, started("stand"))] : []),
  ];

  return {
    total: round2(parts.reduce((s, p) => s + p.weighted, 0)),
    stageSum: p1.total + p2.total,
    deduction: interview.deduction + p1.deduction + p2.deduction,
    parts,
    missing: ETAPA_SHEETS[etapa].filter((id) => !r(id).complete),
  };
}

/* ------------------------------------------------------- onde ganhar mais */

export interface Gain {
  sheet: SheetId;
  criterion: Criterion;
  points: number;
  /** Quanto a nota final sobe se este critério chegar ao máximo. */
  gain: number;
}

/** Critérios já avaliados, do que mais rende na nota final ao que menos rende. */
export function biggestGains(etapa: Etapa, sheets: SheetSet, limit = 3): Gain[] {
  const done2 = evaluateSheet("palco2", sheets.palco2);
  const better = done2.filled && done2.total > evaluateSheet("palco1", sheets.palco1).total ? "palco2" : "palco1";
  const out: Gain[] = [];
  for (const id of ETAPA_SHEETS[etapa]) {
    if ((id === "palco1" || id === "palco2") && id !== better) continue;
    for (const c of sheetCriteria(id, etapa)) {
      const p = cleanPoints(c, sheets[id]?.points[c.id]);
      if (p === null) continue;
      const lost = c.kind === "score" || c.kind === "bonus" ? (c.max ?? 0) - p : p * (c.kind === "occurrence" ? OCCURRENCE_PENALTY : 1);
      const gain = round2(lost * (c.kind === "bonus" ? 1 : sheetWeight(etapa, id)));
      if (gain > 0) out.push({ sheet: id, criterion: c, points: p, gain });
    }
  }
  return out.sort((a, b) => b.gain - a.gain).slice(0, limit);
}

export interface Gap {
  sheet: SheetId;
  criterion: Criterion;
  team: number;
  coach: number;
}

/** Critérios em que equipe e técnico discordam em 20% do máximo ou mais. */
export function disagreements(etapa: Etapa, team: SheetSet, coach: SheetSet): Gap[] {
  const out: (Gap & { rel: number })[] = [];
  for (const id of ETAPA_SHEETS[etapa])
    for (const c of sheetCriteria(id, etapa)) {
      if (!c.max || c.kind === "deduction") continue;
      const a = cleanPoints(c, team[id]?.points[c.id]);
      const b = cleanPoints(c, coach[id]?.points[c.id]);
      if (a === null || b === null) continue;
      const rel = Math.abs(a - b) / c.max;
      if (rel >= 0.2) out.push({ sheet: id, criterion: c, team: a, coach: b, rel });
    }
  return out.sort((x, y) => y.rel - x.rel).map(({ rel: _rel, ...g }) => g);
}

export const fmtPts = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
