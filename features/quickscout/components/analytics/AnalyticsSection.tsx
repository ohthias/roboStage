"use client";

import { useMemo, useState } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { DataTable, Segmented, SkeletonBlock, ToolEmpty, type Column } from "@robostage/stageui";
import { int, num, pct, signed } from "@/features/quickscout/lib/format";
import { RELIABILITY_LABEL } from "@/features/quickscout/lib/calculations/analytics";
import type { TeamAnalytics } from "@/features/quickscout/lib/types";
import { useHub } from "../competition/context";
import { DerivedBadge, SectionLabel } from "../shared/Bits";
import { RankBars } from "./LazyCharts";
import { ToolSelectBox } from "@/components/kit";

type Metric = "opr" | "autoOpr" | "teleopOpr" | "endgameOpr" | "npOpr" | "dpr" | "ccwm";
const METRICS: { key: Metric; label: string; help: string }[] = [
  { key: "opr", label: "OPR", help: "Pontos que a equipe acrescenta à aliança (mínimos quadrados sobre os placares oficiais)." },
  { key: "autoOpr", label: "Auto OPR", help: "Contribuição estimada no período autônomo." },
  { key: "teleopOpr", label: "TeleOp OPR", help: "Contribuição estimada no período controlado." },
  { key: "endgameOpr", label: "Endgame OPR", help: "Contribuição estimada no fim da partida." },
  { key: "npOpr", label: "OPR sem faltas", help: "OPR desconsiderando pontos de faltas recebidos." },
  { key: "dpr", label: "DPR", help: "Pontos que os adversários fazem quando a equipe joga (menor é melhor)." },
  { key: "ccwm", label: "CCWM", help: "Contribuição para a margem de vitória (OPR − DPR)." },
];

type Row = { team: number; name: string } & Record<string, number | string | undefined>;

export function AnalyticsSection() {
  const { analytics, analyticsLoading, openTeam, teamName, team } = useHub();
  const [metric, setMetric] = useState<Metric>("opr");
  const [view, setView] = useState<"grafico" | "tabela">("grafico");

  const available = METRICS.filter((m) => analytics?.teams.some((t) => t[m.key] !== undefined));
  const rows: Row[] = useMemo(
    () =>
      (analytics?.teams ?? []).map((t: TeamAnalytics) => ({
        team: t.team,
        name: teamName(t.team) ?? "",
        opr: t.opr?.value,
        oprSe: t.opr?.se,
        autoOpr: t.autoOpr?.value,
        teleopOpr: t.teleopOpr?.value,
        endgameOpr: t.endgameOpr?.value,
        npOpr: t.npOpr?.value,
        dpr: t.dpr?.value,
        ccwm: t.ccwm?.value,
        winRate: t.winRate,
        consistency: t.consistency,
        trend: t.trend,
        n: t.matches,
        reliability: t.reliability,
      })),
    [analytics, teamName],
  );

  if (!analytics) return analyticsLoading ? <SkeletonBlock className="h-80 w-full" /> : <ToolEmpty title="Indicadores indisponíveis" />;
  if (!analytics.teams.length) return <ToolEmpty title="Ainda não há partidas com resultado" description="Os indicadores são calculados a partir dos placares oficiais assim que a FIRST os publicar." />;

  const top = [...rows]
    .filter((r) => typeof r[metric] === "number")
    .sort((a, b) => (metric === "dpr" ? (a[metric] as number) - (b[metric] as number) : (b[metric] as number) - (a[metric] as number)))
    .slice(0, 16)
    .map((r) => ({ label: String(r.team), value: r[metric] as number, se: metric === "opr" ? (r.oprSe as number | undefined) : undefined }));

  const n = (k: string, digits = 1) => (r: Row) => num(r[k] as number | undefined, digits);
  const sv = (k: string) => (r: Row) => (typeof r[k] === "number" ? (r[k] as number) : -1e9);
  const columns: Column<Row>[] = [
    { key: "team", header: "Equipe", render: (r) => <span className="font-mono font-bold">{r.team}</span>, sortValue: (r) => r.team },
    ...available.map((m) => ({ key: m.key, header: m.label, align: "right" as const, render: n(m.key), sortValue: sv(m.key) })),
    { key: "winRate", header: "Aproveit.", align: "right", render: (r) => pct(r.winRate as number | undefined), sortValue: sv("winRate") },
    { key: "consistency", header: "Consist.", align: "right", render: (r) => pct(r.consistency as number | undefined), sortValue: sv("consistency") },
    { key: "trend", header: "Tendência", align: "right", render: (r) => signed(r.trend as number | undefined), sortValue: sv("trend") },
    { key: "n", header: "n", align: "right", render: (r) => int(r.n as number), sortValue: sv("n") },
    { key: "reliability", header: "Confiab.", render: (r) => <span className="text-xs">{RELIABILITY_LABEL[r.reliability as keyof typeof RELIABILITY_LABEL].replace("Confiabilidade ", "")}</span>, sortValue: (r) => ["insuficiente", "baixa", "media", "alta"].indexOf(r.reliability as string) },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <DerivedBadge />
        <span className="text-xs text-base-content/60">
          {analytics.sampleMatches} partidas com resultado · {analytics.teamsPerAlliance} equipes por aliança · erro residual ±{num(analytics.residualSe)} pts
          {analytics.includesPlayoffs ? " · inclui playoffs" : " · só qualificatórias"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="qs-metric">
          Indicador
        </label>
        <ToolSelectBox id="qs-metric" value={metric} onChange={(e) => setMetric(e.target.value as Metric)} className="w-auto">
          {available.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </ToolSelectBox>
        <Segmented
          label="Visualização"
          value={view}
          onChange={setView}
          options={[
            { value: "grafico", label: "Gráfico", icon: <BarChart3 /> },
            { value: "tabela", label: "Tabela", icon: <Table2 /> },
          ]}
        />
        <p className="w-full text-xs text-base-content/60 sm:w-auto sm:flex-1">{METRICS.find((m) => m.key === metric)?.help}</p>
      </div>

      {view === "grafico" ? (
        <section>
          <SectionLabel>{METRICS.find((m) => m.key === metric)?.label} · 16 maiores</SectionLabel>
          <RankBars data={top} />
          {metric === "opr" && <p className="text-xs text-base-content/55">A linha em cada barra mostra ±1 erro padrão: quanto maior, menos certeza sobre a estimativa.</p>}
        </section>
      ) : (
        <DataTable columns={columns} rows={rows} rowKey={(r) => String(r.team)} selectedKey={team ? String(team) : undefined} onRowClick={(r) => openTeam(r.team)} maxHeight="70vh" />
      )}

      {analytics.notes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-xs text-base-content/60">
          {analytics.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
          <li>Indicadores estatísticos não descrevem o robô: use junto com a observação das partidas.</li>
        </ul>
      )}
    </div>
  );
}
