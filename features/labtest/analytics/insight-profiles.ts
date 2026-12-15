// ---------------------------------------------------------------------------
// Perfis de leitura: o que "ir bem" significa em cada tipo de teste.
//
// - Competição: placar (maior é melhor), pontos deixados na mesa por missão,
//   missões que zeram, discos de precisão, falhas da OBR e penalidades da FE.
// - CalibraBot: não existe "maior é melhor". Conta repetibilidade,
//   equilíbrio entre motores, erro do giroscópio perto de zero, o melhor
//   ajuste do PID e a distância até as metas dos presets.
// - Personalizado: metas dos campos e repetibilidade.
//
// Puro (sem React). Usa as métricas e linhas de `buildViewMetrics`.
// ---------------------------------------------------------------------------

import { coefficientOfVariation, mean, stdDev } from "@/features/labtest/core/statistics";
import type { ViewMetric, ViewRow } from "@/features/labtest/lib/view-dashboard";
import { fmt, type Insight, type InsightSeries } from "./insights";

export type ProfileKind = "competition" | "calibration" | "custom";

export interface InsightProfile {
  kind: ProfileKind;
  /** Ex.: "Competição · FLL Challenge · Round 2:30". */
  title: string;
  /** O que esta leitura observa (uma frase). */
  focus: string;
  /** Série principal para recorde/tendência; null = não se aplica (calibração). */
  primary: InsightSeries | null;
  /** Séries com referência (missões com pontuação máxima…). */
  others: InsightSeries[];
  highlights: Insight[];
  attention: Insight[];
}

export interface ProfileContext {
  mode: string;
  config: Record<string, unknown>;
  metrics: ViewMetric[];
  /** Linhas em ordem de execução (só as filtradas). */
  rows: ViewRow[];
  /** Nome da competição/modalidade e do protocolo, quando conhecidos. */
  competitionLabel?: string | null;
}

/** A partir daqui, desvios e variação passam a valer (abaixo, amostra pequena). */
const MIN_N = 3;

const valuesOf = (rows: ViewRow[], key: string) =>
  rows.map((r) => r.values[key]).filter((v): v is number => typeof v === "number" && Number.isFinite(v));

const pct = (v: number) => `${Math.round(v * 100)}%`;
const num = (v: number, digits = 1) => v.toLocaleString("pt-BR", { maximumFractionDigits: digits });

function seriesOf(m: ViewMetric, rows: ViewRow[], patch: Partial<InsightSeries> = {}): InsightSeries {
  return {
    key: m.key,
    label: m.label,
    unit: m.kind === "boolean" ? null : m.unit,
    percent: m.kind === "boolean",
    direction: m.lowerIsBetter ? "minimize" : "maximize",
    target: m.target ?? null,
    points: rows.map((r) => {
      const v = r.values[m.key];
      return { n: r.entry.executionNumber, value: v === null || v === undefined ? null : m.kind === "boolean" ? v * 100 : v };
    }),
    ...patch,
  };
}

const metric = (ctx: ProfileContext, key: string) => ctx.metrics.find((m) => m.key === key);

/* =============================================================== metas */

/** Campos com meta: média perto (≤5%) ou longe (>15%) do alvo. */
function targetInsights(ctx: ProfileContext, out: InsightProfile) {
  const rated = ctx.metrics
    .filter((m) => m.group === "campo" && m.kind === "number" && m.target != null)
    .map((m) => {
      const v = valuesOf(ctx.rows, m.key);
      const avg = mean(v);
      if (avg === null || v.length < 2) return null;
      const t = m.target!;
      const off = t === 0 ? Math.abs(avg) : (avg - t) / Math.abs(t);
      return { m, avg, off, n: v.length };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const far = rated.filter((r) => Math.abs(r.off) > 0.15).sort((a, b) => Math.abs(b.off) - Math.abs(a.off))[0];
  if (far) {
    out.attention.push({
      id: `target-${far.m.key}`,
      tone: "attention",
      title: `${far.m.label} ${pct(Math.abs(far.off))} ${far.off > 0 ? "acima" : "abaixo"} da meta`,
      detail: `Média de ${fmt(far.avg, far.m)} para uma meta de ${fmt(far.m.target!, far.m)} (n=${far.n}).`,
      tab: "analysis",
    });
  }
  const near = rated.filter((r) => Math.abs(r.off) <= 0.05);
  if (near.length) {
    out.highlights.push({
      id: "target-near",
      tone: "positive",
      title:
        near.length === 1
          ? `${near[0].m.label} dentro da meta`
          : `${near.length} medições dentro da meta`,
      detail: near
        .slice(0, 3)
        .map((r) => `${r.m.label}: ${fmt(r.avg, r.m)} (meta ${fmt(r.m.target!, r.m)})`)
        .join(" · "),
      tab: "analysis",
    });
  }
}

/** Repetibilidade: a medição que mais varia entre execuções. */
function repeatabilityInsight(ctx: ProfileContext, out: InsightProfile, keys: ViewMetric[], limit: number, why: string) {
  const ranked = keys
    .map((m) => {
      const v = valuesOf(ctx.rows, m.key);
      return { m, cv: v.length >= MIN_N ? coefficientOfVariation(v) : null, n: v.length };
    })
    .filter((x): x is { m: ViewMetric; cv: number; n: number } => x.cv !== null)
    .sort((a, b) => b.cv - a.cv);
  const worst = ranked[0];
  if (worst && worst.cv > limit) {
    out.attention.push({
      id: `repeat-${worst.m.key}`,
      tone: "attention",
      title: `${worst.m.label} varia ${pct(worst.cv)} entre execuções`,
      detail: why,
      tab: "analysis",
    });
  } else if (ranked.length && ranked.every((r) => r.cv <= limit / 2)) {
    out.highlights.push({
      id: "repeat-ok",
      tone: "positive",
      title: "Medições repetíveis",
      detail: `Todas variam menos de ${pct(limit / 2)} entre as execuções (n=${Math.min(...ranked.map((r) => r.n))}+).`,
      tab: "analysis",
    });
  }
}

/* ========================================================== competição */

function competitionProfile(ctx: ProfileContext): InsightProfile {
  const total = metric(ctx, "__total");
  const missions = ctx.metrics.filter((m) => m.group === "missao");
  const out: InsightProfile = {
    kind: "competition",
    title: ctx.competitionLabel ? `Competição · ${ctx.competitionLabel}` : "Competição",
    focus: missions.length
      ? "Placar por execução, missões que deixam pontos na mesa e regularidade do round."
      : "Placar por execução, falhas e regularidade da rodada.",
    primary: total ? seriesOf(total, ctx.rows) : null,
    // As missões entram aqui só para "quase sempre no máximo" e "rende X%".
    others: missions.map((m) => seriesOf(m, ctx.rows)),
    highlights: [],
    attention: [],
  };

  // Recorde × média: quanto o robô entrega no dia a dia do que já mostrou.
  if (total) {
    const v = valuesOf(ctx.rows, total.key);
    if (v.length >= MIN_N) {
      const best = Math.max(...v);
      const avg = mean(v)!;
      const bestN = ctx.rows.find((r) => r.values[total.key] === best)?.entry.executionNumber;
      if (best > 0) {
        const gap = 1 - avg / best;
        (gap > 0.2 ? out.attention : out.highlights).push({
          id: "ceiling",
          tone: gap > 0.2 ? "attention" : "positive",
          title:
            gap > 0.2
              ? `Média ${pct(gap)} abaixo do recorde`
              : `Média perto do recorde (${pct(1 - gap)} dele)`,
          detail: `Recorde de ${num(best, 0)} pts na #${bestN}; média de ${num(avg, 0)} pts em ${v.length} execuções.${
            gap > 0.2 ? " O robô consegue, mas ainda não repete." : ""
          }`,
          tab: "analysis",
        });
      }
    }
  }

  // FLL: pontos deixados na mesa e missões que zeram.
  if (missions.length) {
    const lost = missions
      .map((m) => {
        const v = valuesOf(ctx.rows, m.key);
        const avg = mean(v);
        return m.target && avg !== null && v.length >= 2
          ? { m, lost: m.target - avg, zeros: v.filter((x) => x === 0).length, n: v.length }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    const top = [...lost].filter((l) => l.lost > 0).sort((a, b) => b.lost - a.lost).slice(0, 3);
    if (top.length) {
      const sumLost = top.reduce((s, l) => s + l.lost, 0);
      out.attention.push({
        id: "points-left",
        tone: "attention",
        title: `${top.map((l) => l.m.short ?? l.m.label).join(", ")} deixam ${num(sumLost, 0)} pts na mesa por execução`,
        detail: top.map((l) => `${l.m.short ?? l.m.label}: média ${num(l.m.target! - l.lost, 0)} de ${num(l.m.target!, 0)}`).join(" · "),
        tab: "analysis",
      });
    }
    const zero = [...lost].filter((l) => l.n >= MIN_N && l.zeros / l.n >= 0.5).sort((a, b) => b.zeros / b.n - a.zeros / a.n)[0];
    if (zero) {
      out.attention.push({
        id: "zeros",
        tone: "attention",
        title: `${zero.m.short ?? zero.m.label} zerou em ${zero.zeros} de ${zero.n} execuções`,
        detail: "Vale isolar essa missão num teste de Missão individual para achar a causa.",
        tab: "analysis",
      });
    }
  }

  const discs = metric(ctx, "__discs");
  if (discs) {
    const v = valuesOf(ctx.rows, discs.key);
    const avg = mean(v);
    if (avg !== null && v.length >= MIN_N) {
      const lostDiscs = 6 - avg;
      if (lostDiscs >= 2) {
        out.attention.push({
          id: "discs",
          tone: "attention",
          title: `Em média ${num(lostDiscs)} discos de precisão perdidos`,
          detail: "Cada interrupção custa pontos de precisão. Veja em quais saídas o robô precisa ser tocado.",
          tab: "history",
        });
      } else if (lostDiscs <= 0.5) {
        out.highlights.push({ id: "discs", tone: "positive", title: "Discos de precisão preservados", detail: `Média de ${num(avg)} de 6 restantes.` });
      }
    }
  }

  const failures = metric(ctx, "__failures");
  if (failures) {
    const v = valuesOf(ctx.rows, failures.key);
    const avg = mean(v);
    if (avg !== null && v.length >= MIN_N) {
      (avg >= 1 ? out.attention : out.highlights).push({
        id: "obr-failures",
        tone: avg >= 1 ? "attention" : "positive",
        title: avg >= 1 ? `${num(avg)} falhas por rodada em média` : "Rodadas quase sem falhas",
        detail: avg >= 1 ? "O mapa de falhas da análise mostra onde elas se concentram na arena." : `Média de ${num(avg)} falha por rodada.`,
        tab: "analysis",
      });
    }
  }

  const penalties = metric(ctx, "__penalties");
  if (penalties) {
    const v = valuesOf(ctx.rows, penalties.key);
    const withPenalty = v.filter((x) => x > 0).length;
    if (v.length >= MIN_N && withPenalty / v.length >= 0.3) {
      out.attention.push({
        id: "penalties",
        tone: "attention",
        title: `Penalidades em ${withPenalty} de ${v.length} partidas`,
        detail: "Veja na análise da partida quais penalidades se repetem.",
        tab: "analysis",
      });
    }
  }

  return out;
}

/* ================================================== erros das bibliotecas */

/**
 * Erros e desvios (menor é melhor): média atual e se caíram ou subiram entre
 * a primeira e a segunda metade das execuções. Só com amostra mínima.
 */
function libraryErrorInsights(ctx: ProfileContext, out: InsightProfile, errors: ViewMetric[]) {
  for (const m of errors.slice(0, 3)) {
    const v = valuesOf(ctx.rows, m.key);
    if (v.length < MIN_N * 2) continue;
    const half = Math.floor(v.length / 2);
    const before = mean(v.slice(0, half))!;
    const after = mean(v.slice(v.length - half))!;
    const unit = m.unit ? ` ${m.unit}` : "";
    if (before > 0 && after <= before * 0.85) {
      out.highlights.push({
        id: `lib-better-${m.key}`,
        tone: "positive",
        title: `${m.label} caiu de ${num(before)}${unit} para ${num(after)}${unit}`,
        detail: `Média da primeira metade × segunda metade das execuções (n=${v.length}). Anote o que mudou numa versão.`,
        tab: "analysis",
      });
    } else if (after > 0 && after >= before * 1.15 && after - before > 0) {
      out.attention.push({
        id: `lib-worse-${m.key}`,
        tone: "attention",
        title: `${m.label} subiu de ${num(before)}${unit} para ${num(after)}${unit}`,
        detail: `Compare bateria, piso e montagem entre as execuções (n=${v.length}).`,
        tab: "analysis",
      });
    }
  }
}

/* =========================================================== calibração */

const PID_GAINS = ["valor_p", "valor_i", "valor_d", "k_p", "k_i", "k_d"];
const GAIN_LABEL: Record<string, string> = { valor_p: "P", valor_i: "I", valor_d: "D", k_p: "Kp", k_i: "Ki", k_d: "Kd" };

function calibrationProfile(ctx: ProfileContext): InsightProfile {
  const tipo = String(ctx.config.tipo ?? (ctx.mode === "individual" ? "motores" : ""));
  const fields = ctx.metrics.filter((m) => m.group === "campo" && m.kind === "number");
  const out: InsightProfile = {
    kind: "calibration",
    title: "CalibraBot",
    focus: "Repetibilidade das medições e distância até as metas. Na calibração, não existe “maior é melhor”.",
    primary: null,
    others: [],
    highlights: [],
    attention: [],
  };

  if (tipo === "motores") {
    out.title = "CalibraBot · Motores";
    out.focus = "Equilíbrio entre os motores e repetibilidade da rotação. Diferença entre lados faz o robô puxar para um lado.";
    const rotation = fields.filter((m) => m.key.endsWith("__rotacao"));
    const perMotor = rotation
      .map((m) => ({ m, name: m.label.replace(/ · Rotação$/, ""), avg: mean(valuesOf(ctx.rows, m.key)), n: valuesOf(ctx.rows, m.key).length }))
      .filter((x): x is { m: ViewMetric; name: string; avg: number; n: number } => x.avg !== null && x.n >= 2);
    if (perMotor.length >= 2) {
      const hi = perMotor.reduce((a, b) => (b.avg > a.avg ? b : a));
      const lo = perMotor.reduce((a, b) => (b.avg < a.avg ? b : a));
      const gap = hi.avg > 0 ? (hi.avg - lo.avg) / hi.avg : 0;
      if (gap > 0.05) {
        out.attention.push({
          id: "motor-balance",
          tone: "attention",
          title: `Motores desbalanceados: ${lo.name} gira ${pct(gap)} menos que ${hi.name}`,
          detail: `${hi.name}: ${num(hi.avg, 0)} RPM × ${lo.name}: ${num(lo.avg, 0)} RPM. Confira atrito, bateria e cabos, ou compense no código.`,
          tab: "analysis",
        });
      } else {
        out.highlights.push({
          id: "motor-balance",
          tone: "positive",
          title: `Motores equilibrados (diferença de ${pct(gap)})`,
          detail: perMotor.map((x) => `${x.name}: ${num(x.avg, 0)} RPM`).join(" · "),
          tab: "analysis",
        });
      }
    }
    repeatabilityInsight(ctx, out, rotation, 0.05, "Rotação instável costuma ser bateria variando, atrito ou carga diferente entre as execuções.");
    return out;
  }

  if (tipo === "giroscopio") {
    out.title = "CalibraBot · Giroscópio";
    const alvo = typeof ctx.config.anguloAlvo === "number" ? ctx.config.anguloAlvo : null;
    out.focus = `Erro em relação ao ângulo-alvo${alvo !== null ? ` (${alvo}°)` : ""} e deriva (guinada): o ideal é perto de zero e sempre igual.`;
    const erro = metric(ctx, "f:erro");
    if (erro) {
      const v = valuesOf(ctx.rows, erro.key).map(Math.abs);
      const avg = mean(v);
      if (avg !== null && v.length >= 2) {
        (avg > 2 ? out.attention : out.highlights).push({
          id: "gyro-error",
          tone: avg > 2 ? "attention" : "positive",
          title: avg > 2 ? `Erro médio de ${num(avg)}° no giro` : `Erro médio baixo: ${num(avg)}°`,
          detail:
            avg > 2
              ? "Calibre o sensor parado antes de cada saída e reduza a velocidade perto do alvo."
              : `Em ${v.length} execuções.`,
          tab: "analysis",
        });
        const sd = stdDev(v);
        if (sd !== null && v.length >= MIN_N && sd > 1.5) {
          out.attention.push({
            id: "gyro-spread",
            tone: "attention",
            title: `Erro inconsistente (desvio de ${num(sd)}°)`,
            detail: "O mesmo comando termina em ângulos diferentes: verifique deslizamento das rodas e a superfície.",
            tab: "analysis",
          });
        }
      }
    }
    const guinada = metric(ctx, "f:guinada");
    if (guinada) {
      const avg = mean(valuesOf(ctx.rows, guinada.key).map(Math.abs));
      if (avg !== null && avg > 2) {
        out.attention.push({
          id: "gyro-drift",
          tone: "attention",
          title: `Deriva de ${num(avg)}° em média`,
          detail: "O robô desvia da direção mesmo sem comando de giro. Resetar o giroscópio no início ajuda.",
          tab: "analysis",
        });
      }
    }
    return out;
  }

  if (tipo === "pid") {
    out.title = "CalibraBot · PID";
    const dist = typeof ctx.config.distanciaAlvo === "number" ? ctx.config.distanciaAlvo : null;
    out.focus = `Qual combinação de ganhos chega${dist !== null ? ` aos ${dist} cm` : ""} mais rápido e de forma repetível. Mude um ganho por vez.`;
    const gains = PID_GAINS.map((g) => metric(ctx, `f:${g}`)).filter((m): m is ViewMetric => Boolean(m));
    const outcome = metric(ctx, "f:tempo") ?? metric(ctx, "f:velocidade");
    if (outcome) {
      const lower = outcome.key === "f:tempo";
      const scored = ctx.rows.filter((r) => typeof r.values[outcome.key] === "number");
      if (scored.length >= 2) {
        const best = scored.reduce((a, b) =>
          lower ? ((b.values[outcome.key] as number) < (a.values[outcome.key] as number) ? b : a) : (b.values[outcome.key] as number) > (a.values[outcome.key] as number) ? b : a,
        );
        const gainText = gains
          .map((g) => (typeof best.values[g.key] === "number" ? `${GAIN_LABEL[g.key.slice(2)]}=${num(best.values[g.key] as number, 3)}` : null))
          .filter(Boolean)
          .join(", ");
        out.highlights.push({
          id: "pid-best",
          tone: "positive",
          title: `Melhor ajuste até agora: #${best.entry.executionNumber}`,
          detail: `${outcome.label}: ${fmt(best.values[outcome.key] as number, outcome)}${gainText ? ` com ${gainText}` : ""}.`,
          tab: "history",
        });
      }
    }
    // Ensino: um ganho por vez, e variar os ganhos para ter o que comparar.
    if (gains.length && ctx.rows.length >= MIN_N) {
      let multi = 0;
      let unchanged = 0;
      for (let i = 1; i < ctx.rows.length; i++) {
        const changed = gains.filter((g) => ctx.rows[i].values[g.key] !== ctx.rows[i - 1].values[g.key]).length;
        if (changed > 1) multi++;
        if (changed === 0) unchanged++;
      }
      const steps = ctx.rows.length - 1;
      if (multi / steps >= 0.5) {
        out.attention.push({
          id: "pid-one-at-a-time",
          tone: "info",
          title: "Vários ganhos mudaram de uma vez",
          detail: `Em ${multi} de ${steps} trocas mais de um ganho mudou: assim não dá para saber qual deles fez diferença.`,
        });
      } else if (unchanged === steps) {
        out.attention.push({
          id: "pid-static",
          tone: "info",
          title: "Os ganhos não mudaram entre as execuções",
          detail: "Bom para medir repetibilidade. Para calibrar, varie um ganho por vez e compare.",
        });
      }
    }
    const outputs = fields.filter((m) => !PID_GAINS.includes(m.key.slice(2)));
    if (gains.length && ctx.rows.length >= MIN_N) {
      // Com ganhos variando, a variação do resultado é esperada: só avisa sem variação de ganhos.
      const gainsVary = gains.some((g) => new Set(valuesOf(ctx.rows, g.key)).size > 1);
      if (!gainsVary) repeatabilityInsight(ctx, out, outputs, 0.1, "Com os mesmos ganhos, o resultado deveria se repetir. Confira bateria e posição inicial.");
    }
    return out;
  }

  // Bibliotecas das ligas (e os presets antigos do kit e da OBR): erros que
  // devem cair, metas, repetibilidade das medições e amostra recomendada.
  if (tipo === "kit-ia") out.title = "CalibraBot · Kit Ciência e IA";
  if (tipo === "obr") out.title = "CalibraBot · OBR Resgate";
  if (tipo === "biblioteca" && typeof ctx.config.bibliotecaNome === "string") out.title = `CalibraBot · ${ctx.config.bibliotecaNome}`;
  if (typeof ctx.config.presetNome === "string") out.title += ` · ${ctx.config.presetNome}`;
  if (typeof ctx.config.bomSinal === "string") out.focus = `Pronto quando: ${ctx.config.bomSinal}`;

  const errors = fields.filter((m) => m.lowerIsBetter);
  const measures = fields.filter((m) => !m.lowerIsBetter);
  const main = errors[0] ?? fields[0];
  if (main) out.primary = seriesOf(main, ctx.rows);
  libraryErrorInsights(ctx, out, errors);
  targetInsights(ctx, out);
  repeatabilityInsight(ctx, out, measures, 0.1, "Leituras diferentes nas mesmas condições: confira distância, luz, bateria e a posição de partida.");
  const recommended = typeof ctx.config.repeticoes === "number" ? ctx.config.repeticoes : null;
  if (recommended && ctx.rows.length > 0 && ctx.rows.length < recommended) {
    out.attention.push({
      id: "library-sample",
      tone: "info",
      title: `${ctx.rows.length} de ${recommended} execuções recomendadas`,
      detail: "Com poucas execuções, uma medição fora da curva muda muito a média. Repita nas mesmas condições.",
      tab: "history",
    });
  }
  return out;
}

/* ======================================================= personalizado */

function customProfile(ctx: ProfileContext): InsightProfile {
  const fields = ctx.metrics.filter((m) => m.group === "campo");
  const numeric = fields.filter((m) => m.kind === "number");
  const first = numeric.find((m) => m.target == null) ?? numeric[0] ?? fields[0];
  const out: InsightProfile = {
    kind: "custom",
    title: "Personalizado",
    focus: "Seus parâmetros: metas definidas, repetibilidade e evolução do primeiro parâmetro numérico.",
    primary: first ? seriesOf(first, ctx.rows) : null,
    others: [],
    highlights: [],
    attention: [],
  };
  targetInsights(ctx, out);
  repeatabilityInsight(ctx, out, numeric, 0.15, "Resultados diferentes nas mesmas condições: anote nas observações o que mudou.");
  return out;
}

export function buildInsightProfile(ctx: ProfileContext): InsightProfile {
  if (ctx.mode === "runs") return competitionProfile(ctx);
  if (ctx.mode === "calibrabot" || ctx.mode === "individual") return calibrationProfile(ctx);
  return customProfile(ctx);
}
