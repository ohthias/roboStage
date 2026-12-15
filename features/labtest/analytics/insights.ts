// ---------------------------------------------------------------------------
// Leitura do teste: destaques, pontos de atenção e próximos passos, a partir
// das séries de indicadores (qualquer modo). Puro e testável.
//
// Regras conservadoras: nada de conclusão com amostra pequena, sem dado não
// conta como zero, e cada frase diz em quantas execuções se baseia.
// ---------------------------------------------------------------------------

import { coefficientOfVariation, mean } from "@/features/labtest/core/statistics";
import type { MetricDirection } from "@/features/labtest/core/types";

export interface InsightSeries {
  key: string;
  label: string;
  unit?: string | null;
  /** Valores em % (0–100): sem análise de variação. */
  percent?: boolean;
  direction: MetricDirection;
  /** Valor de referência (máximo da missão, alvo do campo…). */
  target?: number | null;
  /** Em ordem de execução; null = sem dado. */
  points: { n: number; value: number | null }[];
}

export type InsightTab = "analysis" | "dashboard" | "history" | "versions";

export interface Insight {
  id: string;
  tone: "positive" | "attention" | "info";
  title: string;
  detail?: string;
  /** Onde olhar com calma. */
  tab?: InsightTab;
}

export type NextStepKind = "execute" | "version" | "conclusion" | "dashboard" | "export" | "complete" | "history";

export interface NextStep {
  kind: NextStepKind;
  label: string;
  detail: string;
}

export interface InsightInput {
  primary: InsightSeries | null;
  others: InsightSeries[];
  attempts: number;
  invalid: number;
  lastExecutedAt: string | null;
  now: number;
  /** Teste aberto (aceita execuções). */
  open: boolean;
  goals: { label: string; met: boolean | null; text: string }[];
  failures: { label: string; count: number }[];
  /** Base das falhas (tentativas válidas). */
  failureBase: number;
  versions: number;
  conclusions: number;
  /** Indicador principal na versão vigente × na anterior. */
  versionComparison?: { from: string; to: string; before: number | null; after: number | null; nBefore: number; nAfter: number } | null;
}

/** Abaixo disso, tendências e variação não entram (amostra pequena). */
export const MIN_SAMPLE = 5;
const TREND_MIN_CHANGE = 0.05;
const DAY = 24 * 60 * 60 * 1000;

const values = (s: InsightSeries) => s.points.map((p) => p.value).filter((v): v is number => v !== null);

export function fmt(v: number | null, s: Pick<InsightSeries, "unit" | "percent">) {
  if (v === null) return "—";
  const text = v.toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 });
  if (s.percent) return `${text}%`;
  return s.unit ? `${text} ${s.unit}` : text;
}

/** Melhor = maior, menor ou mais perto do alvo, conforme a direção. */
function better(a: number, b: number, s: InsightSeries) {
  if (s.direction === "minimize") return a < b;
  if (s.direction === "target" && s.target != null) return Math.abs(a - s.target) < Math.abs(b - s.target);
  return a > b;
}

/**
 * Tendência: média das últimas k × das k anteriores (k ≤ 3). Devolve a
 * variação relativa já orientada (positivo = melhorou) ou null.
 */
export function trend(s: InsightSeries): { change: number; before: number; after: number; k: number } | null {
  const v = values(s);
  if (v.length < 4) return null;
  const k = Math.min(3, Math.floor(v.length / 2));
  const after = mean(v.slice(-k))!;
  const before = mean(v.slice(-2 * k, -k))!;
  let change: number;
  if (s.direction === "target" && s.target != null) {
    const db = Math.abs(before - s.target);
    const da = Math.abs(after - s.target);
    change = db === 0 ? (da === 0 ? 0 : -1) : (db - da) / db;
  } else {
    const base = Math.abs(before) || 1;
    change = ((after - before) / base) * (s.direction === "minimize" ? -1 : 1);
  }
  return { change, before, after, k };
}

export function buildInsights(input: InsightInput): {
  highlights: Insight[];
  attention: Insight[];
  nextSteps: NextStep[];
  sampleNote: string;
} {
  const highlights: Insight[] = [];
  const attention: Insight[] = [];
  const valid = input.attempts - input.invalid;
  const p = input.primary;
  const pv = p ? values(p) : [];

  /* ------------------------------------------------- sem dados / amostra */
  if (input.attempts === 0) {
    attention.push({
      id: "empty",
      tone: "info",
      title: "Nenhuma execução registrada",
      detail: "Os gráficos, indicadores e esta leitura aparecem a partir da primeira execução.",
    });
  } else if (valid < MIN_SAMPLE) {
    attention.push({
      id: "sample",
      tone: "info",
      title: `Amostra pequena (${valid} ${valid === 1 ? "execução" : "execuções"})`,
      detail: `Com menos de ${MIN_SAMPLE} execuções, uma tentativa muda bastante as médias. Repita antes de decidir.`,
    });
  }
  if (input.invalid > 0) {
    attention.push({
      id: "invalid",
      tone: "info",
      title: `${input.invalid} ${input.invalid === 1 ? "tentativa fora" : "tentativas fora"} das estatísticas`,
      detail: "Marcadas como inválidas: continuam no histórico, mas não entram nas médias.",
      tab: "history",
    });
  }

  /* ---------------------------------------------- indicador principal */
  if (p && pv.length > 0) {
    const last = pv[pv.length - 1];
    const lastN = [...p.points].reverse().find((x) => x.value !== null)!.n;

    if (pv.length >= 3) {
      const others = pv.slice(0, -1);
      if (others.every((v) => better(last, v, p))) {
        highlights.push({
          id: "record",
          tone: "positive",
          title: `Melhor ${p.label.toLowerCase()} na última execução`,
          detail: `#${lastN}: ${fmt(last, p)}, acima de todas as ${others.length} anteriores.`,
          tab: "analysis",
        });
      } else if (others.every((v) => better(v, last, p))) {
        attention.push({
          id: "worst",
          tone: "attention",
          title: `A última execução foi a pior em ${p.label.toLowerCase()}`,
          detail: `#${lastN}: ${fmt(last, p)}. Vale olhar as observações e as falhas dessa tentativa.`,
          tab: "history",
        });
      }
    }

    const t = trend(p);
    if (t && Math.abs(t.change) >= TREND_MIN_CHANGE) {
      // Taxas (%) mudam em pontos percentuais; o resto, em variação relativa.
      const amount = p.percent
        ? `${Math.round(Math.abs(t.after - t.before))} p.p.`
        : `${Math.round(Math.abs(t.change) * 100)}%`;
      const detail = `Média das últimas ${t.k}: ${fmt(t.after, p)} × ${fmt(t.before, p)} nas ${t.k} anteriores.`;
      (t.change > 0 ? highlights : attention).push({
        id: "trend",
        tone: t.change > 0 ? "positive" : "attention",
        title: `${p.label} ${t.change > 0 ? "melhorando" : "piorando"} (${amount})`,
        detail,
        tab: "analysis",
      });
    }

    if (pv.length >= MIN_SAMPLE) {
      const recent = pv.slice(-10);
      if (p.percent) {
        const avg = mean(recent)!;
        if (avg >= 80) {
          highlights.push({ id: "rate", tone: "positive", title: `${p.label}: ${fmt(avg, p)} nas últimas ${recent.length}`, tab: "analysis" });
        } else if (avg <= 50) {
          attention.push({
            id: "rate",
            tone: "attention",
            title: `${p.label} baixa: ${fmt(avg, p)} nas últimas ${recent.length}`,
            detail: "Menos da metade dá certo. Veja quais falhas mais aparecem.",
            tab: "analysis",
          });
        }
      } else {
        const cv = coefficientOfVariation(recent);
        if (cv !== null && cv > 0.25) {
          attention.push({
            id: "spread",
            tone: "attention",
            title: `Resultados instáveis em ${p.label.toLowerCase()}`,
            detail: `Variação de ${Math.round(cv * 100)}% entre as últimas ${recent.length}: o robô ainda não repete o resultado.`,
            tab: "analysis",
          });
        } else if (cv !== null && cv < 0.1) {
          highlights.push({
            id: "spread",
            tone: "positive",
            title: `${p.label} consistente`,
            detail: `Variação de só ${Math.round(cv * 100)}% nas últimas ${recent.length} execuções.`,
            tab: "analysis",
          });
        }
      }
    }
  }

  /* ---------------------------------- itens com referência (missões…) */
  const rated = input.others
    .filter((s) => s.target != null && s.target > 0 && s.direction === "maximize" && values(s).length >= 3)
    .map((s) => ({ s, ratio: mean(values(s))! / s.target! }));
  const weakest = [...rated].sort((a, b) => a.ratio - b.ratio)[0];
  if (weakest && weakest.ratio < 0.6) {
    attention.push({
      id: `weak-${weakest.s.key}`,
      tone: "attention",
      title: `${weakest.s.label} rende ${Math.round(weakest.ratio * 100)}% do máximo`,
      detail: `Média de ${fmt(mean(values(weakest.s)), weakest.s)} de ${fmt(weakest.s.target!, weakest.s)} possíveis.`,
      tab: "analysis",
    });
  }
  const strongest = rated.filter((r) => r.ratio >= 0.95).sort((a, b) => b.ratio - a.ratio)[0];
  if (strongest) {
    highlights.push({
      id: `strong-${strongest.s.key}`,
      tone: "positive",
      title: `${strongest.s.label} quase sempre no máximo`,
      detail: `Média de ${Math.round(strongest.ratio * 100)}% do possível.`,
      tab: "analysis",
    });
  }

  /* ----------------------------------------------------------- metas */
  for (const g of input.goals) {
    if (g.met === true) highlights.push({ id: `goal-${g.label}`, tone: "positive", title: `Meta atingida: ${g.label}`, detail: g.text });
    else if (g.met === false) attention.push({ id: `goal-${g.label}`, tone: "attention", title: `Meta ainda não atingida: ${g.label}`, detail: g.text });
  }

  /* ---------------------------------------------------------- falhas */
  const top = input.failures[0];
  if (top && input.failureBase > 0 && top.count / input.failureBase >= 0.25) {
    attention.push({
      id: "failure",
      tone: "attention",
      title: `Falha mais frequente: ${top.label}`,
      detail: `Aparece em ${top.count} de ${input.failureBase} tentativas válidas. Atacar essa causa rende mais que as outras.`,
      tab: "analysis",
    });
  }

  /* ---------------------------------------------------------- versões */
  const vc = input.versionComparison;
  if (vc && p && vc.before !== null && vc.after !== null && vc.nAfter >= 2) {
    const improved = better(vc.after, vc.before, p);
    const same = vc.after === vc.before;
    if (!same) {
      (improved ? highlights : attention).push({
        id: "version",
        tone: improved ? "positive" : "attention",
        title: `${vc.to} ${improved ? "melhorou" : "piorou"} ${p.label.toLowerCase()}`,
        detail: `${fmt(vc.after, p)} (n=${vc.nAfter}) × ${fmt(vc.before, p)} ${vc.from.startsWith("v") ? `na ${vc.from}` : vc.from} (n=${vc.nBefore}).${
          vc.nAfter < MIN_SAMPLE ? " Ainda com poucas execuções na versão nova." : ""
        }`,
        tab: "versions",
      });
    }
  }

  /* ------------------------------------------------------ inatividade */
  if (input.open && input.lastExecutedAt) {
    const days = Math.floor((input.now - new Date(input.lastExecutedAt).getTime()) / DAY);
    if (days >= 14) {
      attention.push({
        id: "idle",
        tone: "info",
        title: `Sem execuções há ${days} dias`,
        detail: "Se o teste já respondeu a pergunta, registre a conclusão e conclua o teste.",
      });
    }
  }

  /* -------------------------------------------------- próximos passos */
  const steps: NextStep[] = [];
  if (input.open) {
    steps.push({
      kind: "execute",
      label: input.attempts === 0 ? "Registrar a primeira execução" : "Registrar nova execução",
      detail:
        valid < MIN_SAMPLE
          ? `${MIN_SAMPLE - valid === 1 ? "Falta 1" : `Faltam ${MIN_SAMPLE - valid}`} para uma amostra confiável.`
          : "Cada execução alimenta os indicadores.",
    });
  }
  if (input.attempts >= 3 && input.versions === 0) {
    steps.push({ kind: "version", label: "Registrar uma versão", detail: "Mudou garra, código ou estratégia? Assim dá para comparar antes × depois." });
  }
  if (valid >= MIN_SAMPLE && input.conclusions === 0) {
    steps.push({ kind: "conclusion", label: "Anotar uma conclusão", detail: "Registre o que a equipe descobriu e decidiu." });
  }
  if (input.attempts >= 2) {
    steps.push({ kind: "dashboard", label: "Montar o seu painel", detail: "Escolha os indicadores e gráficos que a equipe acompanha." });
  }
  if (input.attempts >= 1) {
    steps.push({ kind: "export", label: "Exportar relatório", detail: "PDF ou CSV para o caderno de engenharia." });
  }
  const goalsDone = input.goals.length > 0 && input.goals.every((g) => g.met === true);
  if (input.open && valid >= 10 && goalsDone) {
    steps.unshift({ kind: "complete", label: "Concluir o teste", detail: "Todas as metas foram atingidas." });
  }

  const order = { attention: 0, info: 1, positive: 2 } as const;
  attention.sort((a, b) => order[a.tone] - order[b.tone]);

  return {
    highlights: highlights.slice(0, 4),
    attention: attention.slice(0, 5),
    nextSteps: steps.slice(0, 4),
    sampleNote:
      input.attempts === 0
        ? "Sem execuções ainda."
        : `Baseado em ${valid} ${valid === 1 ? "execução válida" : "execuções válidas"}${input.invalid ? ` (${input.invalid} fora)` : ""}.`,
  };
}
