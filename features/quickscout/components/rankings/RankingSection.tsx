"use client";

import { useMemo, useState } from "react";
import { Columns3, Pin, Search } from "lucide-react";
import { DataTable, Segmented, ToolEmpty, cn, type Column } from "@robostage/stageui";
import { int, num, pct } from "@/features/quickscout/lib/format";
import { fold } from "@/features/quickscout/lib/search";
import { useHub } from "../competition/context";
import { DerivedBadge, OfficialBadge } from "../shared/Bits";
import { ToolCheckbox } from "@/components/kit";
import { ToolButton } from "@robostage/stageui/tool/Tool";

type Row = {
  team: number;
  name: string;
  rank: number;
  rs?: number;
  wins: number;
  losses: number;
  ties: number;
  played: number;
  avg?: number;
  opr?: number;
  autoOpr?: number;
  teleopOpr?: number;
  endgameOpr?: number;
  ccwm?: number;
  consistency?: number;
  winRate?: number;
  n?: number;
};

type ColKey = "rs" | "wlt" | "played" | "avg" | "opr" | "autoOpr" | "teleopOpr" | "endgameOpr" | "ccwm" | "consistency";
const OPTIONAL: { key: ColKey; label: string; derived: boolean; compact: boolean }[] = [
  { key: "rs", label: "Ranking Score", derived: false, compact: true },
  { key: "wlt", label: "V-D-E", derived: false, compact: true },
  { key: "played", label: "Partidas", derived: false, compact: false },
  { key: "avg", label: "Média oficial", derived: false, compact: false },
  { key: "opr", label: "OPR", derived: true, compact: true },
  { key: "autoOpr", label: "Auto OPR", derived: true, compact: false },
  { key: "teleopOpr", label: "TeleOp OPR", derived: true, compact: false },
  { key: "endgameOpr", label: "Endgame OPR", derived: true, compact: false },
  { key: "ccwm", label: "CCWM", derived: true, compact: false },
  { key: "consistency", label: "Consistência", derived: true, compact: false },
];

const sortNum = (v: number | undefined) => (v === undefined ? -1e9 : v);

export function RankingSection() {
  const { bundle, analytics, team, openTeam, compare, toggleCompare, teamName } = useHub();
  const [mode, setMode] = useState<"compacta" | "detalhada">("compacta");
  const [cols, setCols] = useState<Set<ColKey> | null>(null);
  const [q, setQ] = useState("");
  const [chooser, setChooser] = useState(false);

  const visible = cols ?? new Set(OPTIONAL.filter((c) => mode === "detalhada" || c.compact).map((c) => c.key));
  const hasComponent = (k: ColKey) => {
    if (k === "autoOpr") return analytics?.components.includes("auto");
    if (k === "teleopOpr") return analytics?.components.includes("teleop");
    if (k === "endgameOpr") return analytics?.components.includes("endgame");
    return true;
  };

  const rows: Row[] = useMemo(() => {
    const idx = new Map((analytics?.teams ?? []).map((t) => [t.team, t]));
    return bundle.rankings.map((r) => {
      const a = idx.get(r.team);
      return {
        team: r.team,
        name: r.teamName ?? teamName(r.team) ?? "",
        rank: r.rank,
        rs: r.rankingScore,
        wins: r.wins,
        losses: r.losses,
        ties: r.ties,
        played: r.matchesPlayed,
        avg: r.qualAverage,
        opr: a?.opr?.value,
        autoOpr: a?.autoOpr?.value,
        teleopOpr: a?.teleopOpr?.value,
        endgameOpr: a?.endgameOpr?.value,
        ccwm: a?.ccwm?.value,
        consistency: a?.consistency,
        winRate: a?.winRate,
        n: a?.matches,
      };
    });
  }, [bundle.rankings, analytics, teamName]);

  const term = fold(q);
  const filtered = term ? rows.filter((r) => String(r.team).startsWith(term) || fold(r.name).includes(term)) : rows;
  const pinned = team ? rows.find((r) => r.team === team) : undefined;

  if (!rows.length) {
    return <ToolEmpty title="Ranking ainda não disponível" description="A FIRST publica o ranking oficial depois das primeiras partidas de qualificação." />;
  }

  const columns: Column<Row>[] = [
    {
      key: "cmp",
      header: "",
      width: "2.25rem",
      render: (r) => (
        <ToolCheckbox
          size="xs"
          aria-label={`Comparar equipe ${r.team}`}
          checked={compare.includes(r.team)}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggleCompare(r.team)}
        />
      ),
      sortValue: () => 0,
    },
    { key: "rank", header: "Pos.", width: "3.5rem", render: (r) => <span className="font-mono font-black">{r.rank > 0 ? `${r.rank}º` : "—"}</span>, sortValue: (r) => (r.rank > 0 ? r.rank : 1e6) },
    {
      key: "team",
      header: "Equipe",
      render: (r) => (
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="font-mono font-bold tabular-nums">{r.team}</span>
          <span className="hidden truncate text-base-content/65 sm:inline">{r.name}</span>
        </span>
      ),
      sortValue: (r) => r.team,
    },
  ];
  const add = (key: ColKey, col: Column<Row>) => visible.has(key) && hasComponent(key) && columns.push(col);
  add("rs", { key: "rs", header: "RS", align: "right", render: (r) => <span className="font-mono">{num(r.rs, 2)}</span>, sortValue: (r) => sortNum(r.rs) });
  add("wlt", { key: "wlt", header: "V-D-E", align: "center", render: (r) => <span className="font-mono text-xs">{`${r.wins}-${r.losses}-${r.ties}`}</span>, sortValue: (r) => r.wins - r.losses });
  add("played", { key: "played", header: "Part.", align: "right", render: (r) => int(r.played), sortValue: (r) => r.played });
  add("avg", { key: "avg", header: "Média", align: "right", render: (r) => num(r.avg), sortValue: (r) => sortNum(r.avg) });
  add("opr", { key: "opr", header: "OPR Σ", align: "right", render: (r) => <span className="font-mono">{num(r.opr)}</span>, sortValue: (r) => sortNum(r.opr) });
  add("autoOpr", { key: "autoOpr", header: "Auto Σ", align: "right", render: (r) => num(r.autoOpr), sortValue: (r) => sortNum(r.autoOpr) });
  add("teleopOpr", { key: "teleopOpr", header: "TeleOp Σ", align: "right", render: (r) => num(r.teleopOpr), sortValue: (r) => sortNum(r.teleopOpr) });
  add("endgameOpr", { key: "endgameOpr", header: "Endgame Σ", align: "right", render: (r) => num(r.endgameOpr), sortValue: (r) => sortNum(r.endgameOpr) });
  add("ccwm", { key: "ccwm", header: "CCWM Σ", align: "right", render: (r) => num(r.ccwm), sortValue: (r) => sortNum(r.ccwm) });
  add("consistency", { key: "consistency", header: "Consist. Σ", align: "right", render: (r) => pct(r.consistency), sortValue: (r) => sortNum(r.consistency) });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <OfficialBadge />
        <span className="text-xs text-base-content/60">Posição sempre oficial.</span>
        <DerivedBadge short />
        <span className="text-xs text-base-content/60">Colunas com Σ são calculadas pelo QuickScout; ordenar por elas não muda a posição.</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-base-300 px-2.5 focus-within:border-primary sm:max-w-xs">
          <Search aria-hidden className="size-4 text-base-content/50" />
          <span className="sr-only">Pesquisar equipe no ranking</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar equipe" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
        <Segmented
          label="Densidade"
          value={mode}
          onChange={(v) => {
            setMode(v);
            setCols(null);
          }}
          options={[
            { value: "compacta", label: "Compacta" },
            { value: "detalhada", label: "Detalhada" },
          ]}
        />
        <div className="relative">
          <ToolButton type="button" onClick={() => setChooser((v) => !v)} aria-expanded={chooser} variant="ghost" className="gap-1">
            <Columns3 className="size-4" /> Colunas
          </ToolButton>
          {chooser && (
            <div className="absolute right-0 z-30 mt-1 w-56 rounded-lg border border-base-300 bg-base-100 p-2 shadow-xl">
              {OPTIONAL.filter((c) => hasComponent(c.key)).map((c) => (
                <label key={c.key} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-base-200">
                  <ToolCheckbox
                    size="xs"
                    checked={visible.has(c.key)}
                    onChange={() => {
                      const next = new Set(visible);
                      next.has(c.key) ? next.delete(c.key) : next.add(c.key);
                      setCols(next);
                    }}
                  />
                  {c.label}
                  {c.derived && <span className="ml-auto font-mono text-[10px] text-secondary">Σ</span>}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {pinned && (
        <div className={cn("sticky top-[calc(var(--stage-nav-h)+0.25rem)] z-20 flex items-center gap-3 rounded-lg border-2 border-primary bg-base-100 px-3 py-2 text-sm shadow")} aria-label="Sua equipe no ranking">
          <Pin aria-hidden className="size-4 text-primary" />
          <span className="font-mono font-black">{pinned.rank}º</span>
          <span className="font-mono font-bold">{pinned.team}</span>
          <span className="hidden truncate text-base-content/65 sm:inline">{pinned.name}</span>
          <span className="ml-auto font-mono text-xs">
            RS {num(pinned.rs, 2)} · {pinned.wins}-{pinned.losses}-{pinned.ties} · OPR {num(pinned.opr)}
          </span>
        </div>
      )}

      <DataTable columns={columns} rows={filtered} rowKey={(r) => String(r.team)} selectedKey={team ? String(team) : undefined} onRowClick={(r) => openTeam(r.team)} maxHeight="70vh" empty="Nenhuma equipe encontrada." />
      <p className="text-xs text-base-content/55">
        RS = Ranking Score oficial (média de Ranking Points). {analytics ? `Indicadores com ${analytics.sampleMatches} partidas com resultado.` : ""} Marque até 4 equipes para comparar.
      </p>
    </div>
  );
}
