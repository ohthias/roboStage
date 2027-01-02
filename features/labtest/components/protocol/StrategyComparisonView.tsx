"use client";

// Comparação de estratégias: cada grupo junta testes já feitos e mostra o
// observado (com o tamanho da amostra) ao lado do planejado. Nada é
// redigitado: os números saem das tentativas registradas nesses testes.

import { useEffect, useState } from "react";
import Link from "next/link";
import { GitCompareArrows, Loader2, Trophy } from "lucide-react";
import { unwrapAction } from "@/lib/action-result";
import { InlineAlert, Panel, ToolBadge } from "@robostage/stageui/tool/Tool";
import { getStrategyComparison, type ComparisonData } from "@/features/labtest/actions/compare";
import { ToolTable } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";

const num = (v: number | null, unit = "", digits = 1) =>
  v === null ? "—" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: digits })}${unit ? ` ${unit}` : ""}`;

type Row = {
  label: string;
  hint?: string;
  /** Melhor = maior (true) ou menor (false). */
  higher: boolean;
  get: (g: ComparisonData["groups"][number]) => { value: number | null; text: string; n?: number };
};

const ROWS: Row[] = [
  { label: "Pontuação média", higher: true, get: (g) => ({ value: g.scoreMean, text: num(g.scoreMean, "pts"), n: g.scoreN }) },
  { label: "Mediana", higher: true, get: (g) => ({ value: g.scoreMedian, text: num(g.scoreMedian, "pts"), n: g.scoreN }) },
  {
    label: "Planejado",
    hint: "Estimativa digitada na criação da comparação.",
    higher: true,
    get: (g) => ({ value: null, text: num(g.plannedScore, "pts") }),
  },
  {
    label: "Observado − planejado",
    higher: true,
    get: (g) => ({ value: g.plannedGap, text: g.plannedGap === null ? "—" : `${g.plannedGap > 0 ? "+" : ""}${num(g.plannedGap, "pts")}` }),
  },
  {
    label: "Consistência (CV)",
    hint: "Variação da pontuação. Menor = mais previsível. Precisa de 3 execuções.",
    higher: false,
    get: (g) => ({ value: g.consistency, text: num(g.consistency, "%") }),
  },
  { label: "Taxa de sucesso", higher: true, get: (g) => ({ value: g.successRate, text: num(g.successRate, "%"), n: g.successN }) },
  { label: "Tempo médio", higher: false, get: (g) => ({ value: g.timeMean, text: num(g.timeMean, "s"), n: g.timeN }) },
  { label: "Pontos por minuto", higher: true, get: (g) => ({ value: g.pointsPerMinute, text: num(g.pointsPerMinute, "pts/min") }) },
  { label: "Falhas por execução", higher: false, get: (g) => ({ value: g.failuresPerAttempt, text: num(g.failuresPerAttempt, "", 2) }) },
];

export default function StrategyComparisonView({ testId }: { testId: string }) {
  const [data, setData] = useState<ComparisonData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getStrategyComparison(testId)
      .then(unwrapAction)
      .then((d) => alive && setData(d))
      .catch((err) => alive && setError(err instanceof Error && err.message ? err.message : "Não foi possível montar a comparação."));
    return () => {
      alive = false;
    };
  }, [testId]);

  if (error) return <InlineAlert type="error">{error}</InlineAlert>;
  if (!data) {
    return (
      <p className="flex items-center gap-2 text-sm text-base-content/55">
        <Loader2 className="size-4 animate-spin" /> Reunindo as tentativas dos testes…
      </p>
    );
  }

  const best = (row: Row) => {
    const vals = data.groups.map((g) => row.get(g).value).filter((v): v is number => v !== null);
    if (vals.length < 2) return null;
    return row.higher ? Math.max(...vals) : Math.min(...vals);
  };
  const thin = data.groups.some((g) => g.n < 3);

  return (
    <div className="flex flex-col gap-5">
      {data.missing > 0 && (
        <InlineAlert type="warning">
          {data.missing} teste(s) desta comparação foram apagados ou saíram do espaço de trabalho e não entram nos números.
        </InlineAlert>
      )}
      {thin && (
        <InlineAlert type="info">
          Alguma estratégia tem menos de 3 execuções válidas. Os números ainda mudam muito com uma execução a mais; trate a diferença como pista, não como conclusão.
        </InlineAlert>
      )}

      <Panel title="Planejado × observado" icon={<GitCompareArrows />} padded={false}>
        <div className="overflow-x-auto">
          <ToolTable>
            <thead>
              <tr>
                <th>Indicador</th>
                {data.groups.map((g) => (
                  <th key={g.id} className="text-right">
                    <span className="block text-sm text-base-content">{g.name}</span>
                    <span className="block text-[10px] font-normal text-base-content/50">
                      {g.tests} teste(s) · n = {g.n}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => {
                const top = best(row);
                return (
                  <tr key={row.label}>
                    <td className="font-medium" title={row.hint}>
                      {row.label}
                    </td>
                    {data.groups.map((g) => {
                      const cell = row.get(g);
                      const isBest = top !== null && cell.value === top;
                      return (
                        <td key={g.id} className={`text-right font-mono tabular-nums ${isBest ? "font-bold text-success" : ""}`}>
                          {isBest && <Trophy className="mr-1 inline size-3" aria-label="melhor" />}
                          {cell.text}
                          {cell.n !== undefined && cell.value !== null && <span className="ml-1 text-[10px] font-normal text-base-content/45">n={cell.n}</span>}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </ToolTable>
        </div>
        <p className="border-t border-base-300 px-4 py-2 text-[11px] text-base-content/50">
          “—” = sem dado suficiente naquela estratégia (não é zero). Só entram execuções válidas
          {" "}do período configurado. Destaque só quando há ao menos duas estratégias com o dado.
        </p>
      </Panel>

      <Panel title="Testes de cada estratégia">
        <div className="grid gap-3 md:grid-cols-2">
          {data.groups.map((g) => (
            <div key={g.id}>
              <p className="mb-1 text-sm font-semibold">{g.name}</p>
              {g.testNames.length === 0 ? (
                <p className="text-xs text-base-content/50">Nenhum teste disponível.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {g.testNames.map((t) => (
                    <li key={t.id} className="flex items-center gap-2 text-xs">
                      <Link href={`/dashboard/labtest/${t.id}`} className={textLink("quiet", "min-w-0 truncate")}>
                        {t.name}
                      </Link>
                      {t.protocol && <ToolBadge>{t.protocol}</ToolBadge>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
