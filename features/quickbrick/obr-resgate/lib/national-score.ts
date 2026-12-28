/**
 * Nota da Etapa Nacional da OBR Resgate (diagrama exclusivo do caderno).
 *
 * Manual Presencial/Nacional 2026 v1.0:
 * - arena = duas maiores rodadas de três + desafio técnico (p. 50 e 61);
 * - pôster vale de 0 a 36 (p. 66) e relatório de 0 a 96, em cinco eixos (p. 65);
 * - os dois são normalizados pela maior nota de arena do nível, que é o 100%;
 * - final = arena × 0,8 + pôster × 0,1 + relatório × 0,1.
 */

export const POSTER_MAX = 36;
export const REPORT_AXES = [
  { id: "equipe", label: "Organização, equipe e histórico", max: 12, asks: "Membros e funções, cronograma e o que veio de anos anteriores." },
  { id: "hardware", label: "Montagem física e hardware", max: 24, asks: "Fotos e esquemas, por que cada peça foi escolhida, peças descartadas, CAD ou esquema elétrico." },
  { id: "codigo", label: "Programação e arquitetura", max: 24, asks: "Linguagem e motivo, algoritmos em destaque e código antigo comparado com o novo." },
  { id: "desafios", label: "Problemas e soluções", max: 24, asks: "Problemas reais de pista, a causa de cada um e o que foi mudado." },
  { id: "evolucao", label: "Da Estadual para a Nacional", max: 12, asks: "O que melhorou entre as etapas: tempo, reforços e estratégia da sala." },
] as const;
export type ReportAxisId = (typeof REPORT_AXES)[number]["id"];
export const REPORT_MAX = REPORT_AXES.reduce((n, a) => n + a.max, 0);

export const INTERVIEW_AXES = [
  { id: "dedicacao", label: "Dedicação da equipe" },
  { id: "inovacao", label: "Técnicas de inovação" },
  { id: "robustez", label: "Robustez e design" },
  { id: "programacao", label: "Programação e segurança ao explicar" },
  { id: "maker", label: "Cultura maker" },
  { id: "resgate", label: "Estratégia de resgate" },
  { id: "social", label: "Responsabilidade social e divulgação" },
] as const;
export type InterviewAxisId = (typeof INTERVIEW_AXES)[number]["id"];

export type NationalRound = { points: number | null; seconds: number | null };
export type NationalScore = {
  rounds: [NationalRound, NationalRound, NationalRound];
  technical: number;
  poster: number;
  report: Record<ReportAxisId, number>;
  /** maior nota de arena do nível; `null` = a da própria equipe */
  best: number | null;
  /** autoavaliação para a entrevista, 0 a 10; não entra na nota */
  interview: Record<InterviewAxisId, number>;
  notes: string;
};

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown, max: number, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : fallback);
const maybe = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? num(v, max) : null);
const POINTS_MAX = 100_000;
const ROUND_SECONDS = 480;

export function sanitizeNational(raw: unknown): NationalScore {
  const d = obj(raw);
  const rounds = Array.isArray(d.rounds) ? d.rounds : [];
  const round = (i: number): NationalRound => ({ points: maybe(obj(rounds[i]).points, POINTS_MAX), seconds: maybe(obj(rounds[i]).seconds, ROUND_SECONDS) });
  const pick = <K extends string>(axes: readonly { id: K }[], from: unknown, max: (id: K) => number) => Object.fromEntries(axes.map((a) => [a.id, num(obj(from)[a.id], max(a.id))])) as Record<K, number>;
  return {
    rounds: [round(0), round(1), round(2)],
    technical: num(d.technical, POINTS_MAX),
    poster: num(d.poster, POSTER_MAX),
    report: pick(REPORT_AXES, d.report, (id) => REPORT_AXES.find((a) => a.id === id)!.max),
    best: maybe(d.best, POINTS_MAX),
    interview: pick(INTERVIEW_AXES, d.interview, () => 10),
    notes: typeof d.notes === "string" ? d.notes.slice(0, 4000) : "",
  };
}

export type NationalResult = {
  /** soma das duas maiores + desafio técnico */
  arena: number;
  /** rodada que saiu da conta; `null` enquanto não há três */
  dropped: number | null;
  /** nota de arena que vale 100% */
  reference: number;
  report: number;
  posterNorm: number;
  reportNorm: number;
  final: number;
  /** soma dos tempos: primeiro critério de desempate; `null` se falta algum */
  seconds: number | null;
};

export function nationalResult(s: NationalScore): NationalResult {
  const played = s.rounds.map((r, i) => ({ i, p: r.points })).filter((r): r is { i: number; p: number } => r.p !== null);
  const sorted = [...played].sort((a, b) => b.p - a.p || a.i - b.i);
  const arena = sorted.slice(0, 2).reduce((n, r) => n + r.p, 0) + s.technical;
  // a referência é a maior do nível: nunca menor que a da própria equipe
  const reference = Math.max(arena, s.best ?? 0);
  const report = REPORT_AXES.reduce((n, a) => n + s.report[a.id], 0);
  const posterNorm = (s.poster / POSTER_MAX) * reference;
  const reportNorm = (report / REPORT_MAX) * reference;
  return {
    arena,
    dropped: sorted.length === 3 ? sorted[2].i : null,
    reference,
    report,
    posterNorm,
    reportNorm,
    final: arena * 0.8 + posterNorm * 0.1 + reportNorm * 0.1,
    seconds: s.rounds.every((r) => r.seconds !== null) ? s.rounds.reduce((n, r) => n + r.seconds!, 0) : null,
  };
}

export type Gain = { id: string; label: string; missing: string; points: number };
/** quanto a nota final ainda pode subir em cada parte, da maior para a menor */
export function nationalGains(s: NationalScore): Gain[] {
  const now = nationalResult(s);
  const with_ = (next: NationalScore) => nationalResult(next).final - now.final;
  const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const out: Gain[] = REPORT_AXES.map((a) => ({
    id: a.id,
    label: `Relatório: ${a.label.charAt(0).toLowerCase() + a.label.slice(1)}`,
    missing: `faltam ${fmt(a.max - s.report[a.id])} de ${a.max}`,
    points: with_({ ...s, report: { ...s.report, [a.id]: a.max } }),
  }));
  out.push({ id: "poster", label: "Pôster", missing: `faltam ${fmt(POSTER_MAX - s.poster)} de ${POSTER_MAX}`, points: with_({ ...s, poster: POSTER_MAX }) });
  return out.filter((g) => g.points > 0.05).sort((a, b) => b.points - a.points);
}

export function summarizeNational(raw: unknown): string {
  const s = sanitizeNational(raw);
  const n = s.rounds.filter((r) => r.points !== null).length;
  if (!n) return "Nenhuma rodada lançada";
  return `${n} ${n === 1 ? "rodada" : "rodadas"} · nota ${Math.round(nationalResult(s).final).toLocaleString("pt-BR")}`;
}
