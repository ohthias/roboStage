/** Matriz de Decisão: opções contra critérios com peso, e se a escolha resiste a mudar um peso. */
import { fmt, num, obj, rows, text, type Issue } from "./shared";

export type Option = { id: string; name: string };
export type Criterion = { id: string; name: string; /** 1 a 5 */ weight: number };
export type Decision = { question: string; options: Option[]; criteria: Criterion[]; /** "opção:critério" → 0 a 5 */ scores: Record<string, number>; reason: string };
export const MAX_OPTIONS = 6;
export const MAX_CRITERIA = 12;
export const scoreKey = (option: string, criterion: string) => `${option}:${criterion}`;

export function sanitizeDecision(raw: unknown): Decision {
  const d = obj(raw);
  const options = rows(d.options, MAX_OPTIONS, (r, id) => ({ id, name: text(r.name, 60) }));
  const criteria = rows(d.criteria, MAX_CRITERIA, (r, id) => ({ id, name: text(r.name, 60), weight: Math.round(num(r.weight, 1, 5, 3)) }));
  const saved = obj(d.scores);
  const scores: Record<string, number> = {};
  for (const o of options) for (const c of criteria) {
    const v = saved[scoreKey(o.id, c.id)];
    if (typeof v === "number") scores[scoreKey(o.id, c.id)] = Math.round(num(v, 0, 5));
  }
  return { question: text(d.question, 160), options, criteria, scores, reason: text(d.reason, 1000) };
}

/** Nota de cada opção, em % do máximo, da maior para a menor. `null` = nada avaliado. */
export function ranking(d: Decision, weights?: Record<string, number>) {
  const max = d.criteria.reduce((s, c) => s + (weights?.[c.id] ?? c.weight) * 5, 0);
  return d.options
    .map((option) => {
      const sum = d.criteria.reduce((s, c) => s + (d.scores[scoreKey(option.id, c.id)] ?? 0) * (weights?.[c.id] ?? c.weight), 0);
      return { option, value: max ? (sum / max) * 100 : 0, missing: d.criteria.filter((c) => d.scores[scoreKey(option.id, c.id)] === undefined).length };
    })
    .sort((a, b) => b.value - a.value);
}
export const isComplete = (d: Decision) => d.options.length > 1 && d.criteria.length > 0 && ranking(d).every((r) => !r.missing);

/** Critérios em que mudar o peso em 1 ponto troca a vencedora. */
export function fragile(d: Decision): { criterion: Criterion; winner: Option; weight: number }[] {
  if (!isComplete(d)) return [];
  const [first] = ranking(d);
  return d.criteria.flatMap((criterion) =>
    [criterion.weight - 1, criterion.weight + 1]
      .filter((w) => w >= 1 && w <= 5)
      .flatMap((weight) => {
        const [now] = ranking(d, { [criterion.id]: weight });
        return now.option.id !== first.option.id && now.value > ranking(d, { [criterion.id]: weight }).find((r) => r.option.id === first.option.id)!.value ? [{ criterion, winner: now.option, weight }] : [];
      })
      .slice(0, 1),
  );
}

export function decisionIssues(d: Decision): Issue[] {
  const out: Issue[] = [];
  if (d.options.length < 2 || !d.criteria.length) return [{ id: "pouco", level: "warning", text: "Ponha pelo menos duas opções e um critério." }];
  const blank = ranking(d).reduce((s, r) => s + r.missing, 0);
  if (blank) out.push({ id: "notas", level: "warning", text: `Faltam ${blank} ${blank === 1 ? "nota" : "notas"}. Nota em branco conta como zero.` });
  else {
    const [a, b] = ranking(d);
    if (a.value === b.value) out.push({ id: "empate", level: "warning", text: `${a.option.name || "A primeira"} e ${b.option.name || "a segunda"} empatam. Falta um critério que separe as duas.` });
    for (const f of fragile(d)) out.push({ id: `f-${f.criterion.id}`, level: "warning", text: `Se “${f.criterion.name || "um critério"}” pesar ${f.weight} em vez de ${f.criterion.weight}, ganha ${f.winner.name || "outra opção"}.` });
  }
  if (isComplete(d) && !d.reason.trim()) out.push({ id: "motivo", level: "warning", text: "Escreva por que a equipe escolheu. É a pergunta que o juiz faz." });
  return out;
}
export function summarizeDecision(raw: unknown): string {
  const d = sanitizeDecision(raw);
  if (!isComplete(d)) return `${d.options.length} opções, ${d.criteria.length} critérios`;
  const [first] = ranking(d);
  return `${first.option.name || "Opção"} na frente, com ${fmt(first.value, 0)}%`;
}
