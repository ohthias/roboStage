// ---------------------------------------------------------------------------
// Foco do teste por competição e modo: o que importa em cada uma, os
// indicadores que respondem a isso, a aba própria (Missões, Partidas, Pista,
// Apresentação, Calibração, Parâmetros) e os painéis prontos da competição.
//
// Puro (sem React): parte das métricas derivadas de `buildViewMetrics`, que
// existem para todos os tipos de teste (antigos e de protocolo).
// ---------------------------------------------------------------------------

import type { ProtocolDefinition } from "@/features/labtest/core/types";
import {
  createViewWidget,
  summarize,
  unitGroups,
  type MetricSummary,
  type ViewMetric,
  type ViewPreset,
  type ViewRow,
  type ViewWidget,
} from "./view-dashboard";

export type FocusKey =
  | "fll-challenge"
  | "fll-future-edition"
  | "obr-rescue"
  | "obr-artistic"
  | "ftc"
  | "competitive"
  | "calibrabot"
  | "custom";

export type FocusIcon = "trophy" | "bot" | "rescue" | "stage" | "gear" | "flask" | "gauge" | "sliders";

export interface FocusLens {
  id: string;
  title: string;
  /** Pergunta que o indicador responde. */
  question: string;
  metric: ViewMetric;
  /** Valor principal do cartão. */
  value: number | null;
  /** Texto de apoio (melhor, último, variação…). */
  detail: string;
  /** Tom: bom, atenção ou neutro (sem dado suficiente). */
  tone: "good" | "warn" | "neutral";
  n: number;
  /** +1 melhorando, −1 piorando, 0 estável ou amostra pequena. */
  trend: -1 | 0 | 1;
  /** A média está longe da meta (quando há meta). */
  belowTarget: boolean;
  /** Mostra o valor como %. */
  percent?: boolean;
}

export interface TestFocus {
  key: FocusKey;
  /** Nome da competição/modo (ex.: "FLL Challenge", "CalibraBot · FTC"). */
  competition: string;
  /** Rótulo da aba própria. */
  tabLabel: string;
  tabIcon: FocusIcon;
  /** O que decide um bom resultado (uma frase). */
  headline: string;
  /** Perguntas típicas desta competição. */
  questions: string[];
}

export interface FocusInput {
  mode: string;
  config: Record<string, unknown>;
  protocol: ProtocolDefinition | null;
  isFllRuns: boolean;
}

/* ------------------------------------------------------------------ chave */

export function resolveFocusKey(input: FocusInput): FocusKey {
  if (input.mode === "custom") return "custom";
  if (input.mode === "calibrabot" || input.mode === "individual") return "calibrabot";
  const p = input.protocol;
  if (p) {
    const key = `${p.competition}/${p.modality}`;
    if (key === "fll/challenge") return "fll-challenge";
    if (key === "fll/future-edition") return "fll-future-edition";
    if (key === "obr/rescue") return "obr-rescue";
    if (key === "obr/artistic") return "obr-artistic";
    if (key === "ftc/main") return "ftc";
  }
  return input.isFllRuns ? "fll-challenge" : "competitive";
}

const LIBRARY_NAME: Record<string, string> = {
  "fll-challenge": "FLL Challenge",
  "fll-future-edition": "Kit Ciência e IA",
  "obr-resgate": "OBR Resgate",
  "obr-artistica": "OBR Artística",
  ftc: "FTC",
};

export function resolveFocus(input: FocusInput): TestFocus {
  const key = resolveFocusKey(input);
  switch (key) {
    case "fll-challenge":
      return {
        key,
        competition: "FLL Challenge",
        tabLabel: "Missões",
        tabIcon: "trophy",
        headline: "Na mesa, ganha quem pontua alto sempre: placar consistente, missões confiáveis e nada deixado na mesa.",
        questions: ["Quais missões mais perdem pontos?", "O placar se repete de um round para o outro?", "Sobra tempo no round?"],
      };
    case "fll-future-edition":
      return {
        key,
        competition: "FLL Future Edition",
        tabLabel: "Partidas",
        tabIcon: "bot",
        headline: "Pontos das missões com o catálogo da Future Edition, sem penalidades e com a equipe cooperando.",
        questions: ["Quantos pontos por partida?", "As penalidades estão caindo?", "Quais objetivos falham?"],
      };
    case "obr-rescue":
      return {
        key,
        competition: "OBR Resgate",
        tabLabel: "Pista",
        tabIcon: "rescue",
        headline: "Completar o percurso sem perder o multiplicador: menos falhas por rodada e resgate garantido.",
        questions: ["Onde o robô falha na pista?", "O multiplicador se mantém?", "Quanto tempo a rodada leva?"],
      };
    case "obr-artistic":
      return {
        key,
        competition: "OBR Artística",
        tabLabel: "Apresentação",
        tabIcon: "stage",
        headline: "Uma apresentação que sai igual em todo ensaio: tempo certo, acontecimentos sincronizados e sem intervenções.",
        questions: ["Os acontecimentos saem no tempo?", "A duração bate com o roteiro?", "Quais cenas falham?"],
      };
    case "ftc":
      return {
        key,
        competition: "FTC",
        tabLabel: "Partida",
        tabIcon: "gear",
        headline: "Pontos por minuto ao longo da partida, autônomo confiável e o mínimo de erros e faltas.",
        questions: ["Quantos pontos por minuto?", "O autônomo é confiável?", "Os ciclos estão mais rápidos?"],
      };
    case "calibrabot": {
      const lib = typeof input.config.biblioteca === "string" ? LIBRARY_NAME[input.config.biblioteca] : null;
      const legacy = input.config.tipo === "obr" ? "OBR Resgate" : input.config.tipo === "kit-ia" ? "Kit Ciência e IA" : null;
      const name = lib ?? legacy;
      return {
        key,
        competition: name ? `CalibraBot · ${name}` : "CalibraBot",
        tabLabel: "Calibração",
        tabIcon: "gauge",
        headline:
          typeof input.config.bomSinal === "string"
            ? `Pronto quando: ${input.config.bomSinal}`
            : "Componente calibrado é componente que repete: erro pequeno e pouca variação nas mesmas condições.",
        questions: ["O erro está caindo?", "O resultado se repete?", "Já há execuções suficientes?"],
      };
    }
    case "custom":
      return {
        key,
        competition: "Personalizado",
        tabLabel: "Parâmetros",
        tabIcon: "sliders",
        headline: "Seus parâmetros, suas metas: o que já atinge a meta, o que varia e o que melhorou.",
        questions: ["Quais metas já são atingidas?", "Qual parâmetro varia mais?", "O que melhorou desde o início?"],
      };
    default:
      return {
        key,
        competition: input.protocol ? input.protocol.name : "Competitivo",
        tabLabel: "Foco",
        tabIcon: "flask",
        headline: "Resultado principal, consistência e evolução do teste.",
        questions: ["O resultado está melhorando?", "Ele se repete?"],
      };
  }
}

/* ------------------------------------------------------- métricas do foco */

const find = (metrics: ViewMetric[], keys: string[]) => {
  for (const k of keys) {
    const m = metrics.find((x) => x.key === k);
    if (m) return m;
  }
  return null;
};

/** Indicador principal: placar, métrica principal do protocolo ou primeiro campo. */
export function mainMetric(metrics: ViewMetric[], protocol: ProtocolDefinition | null): ViewMetric | null {
  const score = protocol?.metrics.find((m) => m.isScore)?.key;
  const primary = protocol?.view.primaryMetric;
  return (
    find(metrics, ["__total", ...(score ? [`f:${score}`] : []), ...(primary ? [`f:${primary}`] : [])]) ??
    metrics.find((m) => m.group === "campo" && m.kind === "number" && !m.lowerIsBetter) ??
    metrics.find((m) => m.kind === "number") ??
    metrics[0] ??
    null
  );
}

/** Métricas que mais dizem sobre cada competição (as que existirem no teste). */
const FOCUS_KEYS: Record<FocusKey, string[]> = {
  "fll-challenge": ["__time", "__discs", "f:mission_yield", "f:points_lost", "f:points_per_second", "f:missions_completed", "f:success_rate"],
  "fll-future-edition": ["__penalties", "__time", "f:duties_done", "f:idle_time", "f:mission_points", "f:success_rate"],
  "obr-rescue": ["__multiplier", "__failures", "__time"],
  "obr-artistic": ["f:events_ok", "f:sync_on_time", "f:sync_abs_error", "f:events_missed", "f:duration_sd", "f:scenes_ok", "f:actions_rate", "f:duracao_total"],
  ftc: ["f:points_per_minute", "f:cycle_points_per_minute", "f:ranking_points", "f:robot_share", "f:cycle_mean", "f:cycles_per_minute", "f:errors_per_minute", "f:planned_gap", "f:success_rate"],
  competitive: ["__time", "f:success_rate"],
  calibrabot: [],
  custom: [],
};

const QUESTION: Record<string, string> = {
  __total: "Quantos pontos por execução?",
  __time: "Quanto tempo leva?",
  __discs: "Quantos discos de precisão sobram?",
  __penalties: "Quantas penalidades por partida?",
  __multiplier: "O multiplicador se mantém?",
  __failures: "Quantas falhas por rodada?",
};

function fmtNum(v: number, unit?: string | null) {
  const text = v.toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 });
  return unit ? `${text} ${unit}` : text;
}

function lensFor(id: string, metric: ViewMetric, rows: ViewRow[], title?: string): FocusLens | null {
  const st = summarize(rows, metric);
  if (!st) return null;
  const percent = metric.kind === "boolean";
  const scale = (v: number) => (percent ? v * 100 : v);
  const unit = percent ? "%" : metric.unit;
  const trend = trendOf(st, metric);
  const parts = [
    `melhor ${fmtNum(scale(st.best), unit)}`,
    st.last !== null ? `último ${fmtNum(scale(st.last), unit)}` : null,
    metric.target != null ? `meta ${fmtNum(metric.target, unit)}` : null,
  ].filter(Boolean);
  const metTarget =
    metric.target == null ? null : metric.lowerIsBetter ? st.avg <= metric.target : st.avg >= metric.target;
  return {
    id,
    title: title ?? metric.label,
    question: QUESTION[metric.key] ?? (metric.lowerIsBetter ? `${metric.label}: está diminuindo?` : `${metric.label}: está subindo?`),
    metric,
    value: scale(st.avg),
    detail: parts.join(" · "),
    tone: st.count < 3 ? "neutral" : metTarget === false ? "warn" : metTarget === true || trend > 0 ? "good" : trend < 0 ? "warn" : "neutral",
    n: st.count,
    trend: trend as -1 | 0 | 1,
    belowTarget: metTarget === false,
    percent,
  };
}

/** +1 melhorando, −1 piorando, 0 estável/sem amostra (pela reta de tendência). */
export function trendOf(st: MetricSummary, metric: ViewMetric) {
  if (st.count < 3 || st.avg === 0) return 0;
  const rel = (st.slope * st.count) / Math.abs(st.avg);
  if (Math.abs(rel) < 0.1) return 0;
  const up = rel > 0;
  return (metric.lowerIsBetter ? !up : up) ? 1 : -1;
}

export interface FocusSummary {
  main: FocusLens | null;
  lenses: FocusLens[];
  /** FLL: pontos deixados na mesa por missão (máximo − média), maiores primeiro. */
  pointsLeft: { metric: ViewMetric; lost: number; avg: number; max: number; n: number }[];
  /** Metas: quantas já são atingidas pela média. */
  goals: { met: number; total: number };
  /** Parâmetro mais instável (CV), com amostra mínima. */
  unstable: { metric: ViewMetric; cv: number } | null;
  /** CalibraBot: execuções recomendadas pela biblioteca. */
  recommended: number | null;
}

export function summarizeFocus(
  focus: TestFocus,
  metrics: ViewMetric[],
  rows: ViewRow[],
  protocol: ProtocolDefinition | null,
  config: Record<string, unknown>,
): FocusSummary {
  const main = mainMetric(metrics, protocol);
  const mainLens = main ? lensFor("main", main, rows, focus.key === "fll-challenge" && main.key === "__total" ? "Placar médio" : undefined) : null;

  const picked: ViewMetric[] = [];
  const push = (m: ViewMetric | null | undefined) => {
    if (m && m !== main && !picked.includes(m)) picked.push(m);
  };
  for (const k of FOCUS_KEYS[focus.key]) push(metrics.find((m) => m.key === k));
  if (focus.key === "calibrabot") {
    metrics.filter((m) => m.group === "campo" && m.lowerIsBetter).forEach(push);
  }
  if (focus.key === "custom" || focus.key === "calibrabot") {
    metrics.filter((m) => m.group === "campo" && m.target != null).forEach(push);
  }
  metrics.filter((m) => m.group === "campo" && m.kind === "boolean").slice(0, 2).forEach(push);
  if (picked.length < 3) metrics.filter((m) => m.group === "campo" && m.kind === "number").forEach(push);

  const lenses = picked
    .slice(0, 6)
    .map((m, i) => lensFor(`l${i}`, m, rows))
    .filter((l): l is FocusLens => l !== null);

  const pointsLeft = metrics
    .filter((m) => m.group === "missao" && m.target != null && m.target > 0)
    .map((m) => {
      const st = summarize(rows, m);
      return st ? { metric: m, lost: m.target! - st.avg, avg: st.avg, max: m.target!, n: st.count } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null && x.lost > 0.05)
    .sort((a, b) => b.lost - a.lost);

  const withTarget = metrics.filter((m) => m.target != null && m.group === "campo");
  const met = withTarget.filter((m) => {
    const st = summarize(rows, m);
    return st && (m.lowerIsBetter ? st.avg <= m.target! : st.avg >= m.target!);
  }).length;

  const unstable =
    metrics
      .filter((m) => m.kind === "number" && m.group !== "missao" && !m.lowerIsBetter)
      .map((m) => ({ metric: m, st: summarize(rows, m) }))
      .filter((x) => x.st && x.st.count >= 3 && x.st.cv !== null)
      .map((x) => ({ metric: x.metric, cv: x.st!.cv! }))
      .sort((a, b) => b.cv - a.cv)[0] ?? null;

  return {
    main: mainLens,
    lenses,
    pointsLeft,
    goals: { met, total: withTarget.length },
    unstable: unstable && unstable.cv >= 10 ? unstable : null,
    recommended: typeof config.repeticoes === "number" ? config.repeticoes : null,
  };
}

/* ------------------------------------------------- painéis da competição */

const keysOf = (ms: (ViewMetric | null | undefined)[]) => ms.filter((m): m is ViewMetric => !!m).map((m) => m.key);

/** Blocos do foco (também usados como painel pronto em "Meu painel"). */
export function focusWidgets(focus: TestFocus, metrics: ViewMetric[], protocol: ProtocolDefinition | null): ViewWidget[] {
  const main = mainMetric(metrics, protocol);
  const extra = FOCUS_KEYS[focus.key].map((k) => metrics.find((m) => m.key === k)).filter((m): m is ViewMetric => !!m);
  const fields = metrics.filter((m) => m.group === "campo");
  const booleans = fields.filter((m) => m.kind === "boolean");
  const out: ViewWidget[] = [];
  if (main) out.push({ ...createViewWidget("trend", [main.key], `Evolução · ${main.label}`), size: "lg" });
  if (main) out.push({ ...createViewWidget("histogram", [main.key], "Distribuição"), size: "sm" });

  switch (focus.key) {
    case "fll-challenge":
      if (metrics.some((m) => m.group === "missao")) {
        out.push({ ...createViewWidget("fll-missions", [], "Pontos por missão"), size: "full" });
        out.push(createViewWidget("table-mission-grid", [], "Missões × rounds"));
      }
      break;
    case "obr-rescue":
    case "fll-future-edition":
    case "ftc":
    case "obr-artistic":
    case "competitive":
      if (extra.length) {
        const groups = unitGroups(extra, 4);
        groups.slice(0, 2).forEach((g) =>
          out.push({ ...createViewWidget("evolution", keysOf(g), g.length === 1 ? g[0].label : "Indicadores da competição"), size: "md" }),
        );
      }
      break;
    case "calibrabot": {
      const errors = fields.filter((m) => m.kind === "number" && m.lowerIsBetter).slice(0, 3);
      errors.forEach((m) => out.push({ ...createViewWidget("trend", [m.key], `Erro · ${m.label}`), size: "md" }));
      const measures = fields.filter((m) => m.kind === "number" && !m.lowerIsBetter).slice(0, 6);
      if (measures.length) out.push({ ...createViewWidget("stat-bars", keysOf(measures), "Variação das medições"), options: { stats: ["std"] }, size: "md" });
      break;
    }
    case "custom":
      if (fields.some((m) => m.target != null)) out.push({ ...createViewWidget("targets", [], "Metas"), size: "md" });
      break;
  }
  if (booleans.length) out.push({ ...createViewWidget("success", keysOf(booleans), "Taxa de sucesso"), size: "md" });
  out.push(createViewWidget("table-stats", [], "Estatísticas"));
  return out;
}

/** Painéis prontos desta competição para "Meu painel". */
export function focusPresets(focus: TestFocus, protocol: ProtocolDefinition | null): ViewPreset[] {
  return [
    {
      key: `focus-${focus.key}`,
      label: `Foco ${focus.competition}`,
      description: `O painel da aba ${focus.tabLabel}: ${focus.questions.join(" ")}`,
      filters: { range: "all" },
      build: (ms) => focusWidgets(focus, ms, protocol),
    },
    {
      key: `focus-${focus.key}-treino`,
      label: `Treino de hoje · ${focus.competition}`,
      description: "Últimas 5 execuções: indicador principal, evolução e a tabela de execuções.",
      filters: { range: "last5" },
      build: (ms) => {
        const main = mainMetric(ms, protocol);
        return [
          ...(main ? [createViewWidget("kpi", [main.key], main.label)] : []),
          ...(main ? [{ ...createViewWidget("evolution", [main.key], "Últimas execuções"), options: { chart: "bar" as const }, size: "lg" as const }] : []),
          createViewWidget("table-entries", [], "Execuções"),
        ];
      },
    },
  ];
}
