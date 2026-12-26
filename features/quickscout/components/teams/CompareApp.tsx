"use client";

/**
 * Comparador de 2 a 4 equipes. Com ?event=CÓDIGO compara dentro do evento
 * (indicadores do QuickScout); sem evento, compara a temporada pelos perfis.
 * Tudo na URL: dá para mandar o link para a equipe.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BarChart3, Plus, Radar as RadarIcon, Table2, X } from "lucide-react";
import { Segmented, SkeletonBlock, ToolEmpty, cn } from "@robostage/stageui";
import { eventPath } from "@/features/quickscout/lib/constants";
import { num, pct, signed } from "@/features/quickscout/lib/format";
import { percentile } from "@/features/quickscout/lib/calculations/stats";
import type { EventAnalytics, EventBundle, TeamAnalytics, TeamProfile } from "@/features/quickscout/lib/types";
import { getJson, useQuickScout } from "@/features/quickscout/lib/client/use-quickscout";
import { Attribution } from "../shared/Attribution";
import { DerivedBadge, QsLink, ReliabilityTag } from "../shared/Bits";
import { SimulatedBanner } from "../shared/DataNotice";
import { CompareBars, CompareRadar } from "../analytics/LazyCharts";
import { PageLoading } from "../shared/PageLoading";
import { IconButton, ToolInput } from "@robostage/stageui/tool/Tool";

type Metric = { key: string; label: string; get: (t: TeamAnalytics) => number | undefined; fmt?: (v?: number) => string; lowerBetter?: boolean };

const EVENT_METRICS: Metric[] = [
  { key: "auto", label: "Autônomo (Auto OPR)", get: (t) => t.autoOpr?.value },
  { key: "teleop", label: "TeleOp (TeleOp OPR)", get: (t) => t.teleopOpr?.value },
  { key: "endgame", label: "Endgame OPR", get: (t) => t.endgameOpr?.value },
  { key: "opr", label: "Contribuição ofensiva (OPR)", get: (t) => t.opr?.value },
  { key: "ccwm", label: "Margem (CCWM)", get: (t) => t.ccwm?.value },
  { key: "consistency", label: "Consistência", get: (t) => t.consistency, fmt: pct },
  { key: "recent", label: "Recentes vs. média", get: (t) => t.recentDelta, fmt: (v) => signed(v) },
  { key: "winRate", label: "Aproveitamento", get: (t) => t.winRate, fmt: pct },
];

function parseTeams(raw: string | null): number[] {
  return [...new Set((raw ?? "").split(",").map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0 && n < 100000))].slice(0, 4);
}

export default function CompareApp({ season }: { season: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const teams = parseTeams(params.get("teams"));
  const eventRaw = params.get("event")?.toUpperCase();
  const event = eventRaw && /^[A-Z0-9]{3,20}$/.test(eventRaw) ? eventRaw : undefined;
  const [view, setView] = useState<"barras" | "radar" | "tabela">("tabela");
  const [add, setAdd] = useState("");

  const setTeams = (list: number[]) => {
    const q = new URLSearchParams(params.toString());
    q.set("teams", list.join(","));
    router.replace(`${pathname}?${q}`, { scroll: false });
  };

  return (
    <div className="space-y-4">
      <header className="rounded-tl-[1.5rem] rounded-br-[1.5rem] border border-base-300 bg-base-100 px-4 py-4 shadow-[6px_6px_0_0_var(--color-secondary)]">
        <p className="stage-kicker font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">/ QuickScout · comparador</p>
        <h1 className="text-2xl font-black tracking-tight">Comparar equipes</h1>
        <p className="text-sm text-base-content/65">
          {event ? (
            <>
              No evento <QsLink href={eventPath(season, event)} className="font-mono font-bold text-primary hover:underline">{event}</QsLink> · temporada {season}
            </>
          ) : (
            `Temporada ${season} (todos os eventos)`
          )}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {teams.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-md border border-base-300 py-1 pl-2 pr-1 font-mono font-bold">
              {t}
              <button type="button" aria-label={`Remover ${t}`} onClick={() => setTeams(teams.filter((x) => x !== t))} className="grid size-6 place-items-center rounded hover:bg-base-200">
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          {teams.length < 4 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const n = Number(add);
                if (Number.isInteger(n) && n > 0 && n < 100000 && !teams.includes(n)) setTeams([...teams, n]);
                setAdd("");
              }}
              className="flex items-center gap-1"
            >
              <label className="sr-only" htmlFor="qs-add-team">
                Adicionar equipe
              </label>
              <ToolInput id="qs-add-team" value={add} onChange={(e) => setAdd(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" placeholder="nº da equipe" className="w-28 font-mono" />
              <IconButton label="Adicionar" icon={<Plus className="size-4" />} variant="outline" type="submit" />
            </form>
          )}
        </div>
      </header>

      {teams.length < 2 ? (
        <ToolEmpty title="Escolha pelo menos 2 equipes" description="Adicione de 2 a 4 números de equipe para comparar." />
      ) : event ? (
        <EventCompare season={season} event={event} teams={teams} view={view} setView={setView} />
      ) : (
        <SeasonCompare season={season} teams={teams} />
      )}
      <Attribution />
    </div>
  );
}

function EventCompare({ season, event, teams, view, setView }: { season: number; event: string; teams: number[]; view: "barras" | "radar" | "tabela"; setView: (v: "barras" | "radar" | "tabela") => void }) {
  const bundle = useQuickScout<EventBundle>(`/api/quickscout/events/${season}/${event}`, { offlineKey: `event:${season}:${event}`, refreshSec: 0 });
  const hash = bundle.data?.resultsHash;
  const an = useQuickScout<{ analytics: EventAnalytics; sync: EventBundle["sync"] }>(hash !== undefined ? `/api/quickscout/analytics/${season}/${event}?h=${hash}` : null, { offlineKey: `analytics:${season}:${event}`, refreshSec: 0 });
  const a = an.data?.analytics;

  const metrics = EVENT_METRICS.filter((m) => a?.teams.some((t) => m.get(t) !== undefined));
  const rows = useMemo(() => teams.map((n) => ({ n, t: a?.teams.find((x) => x.team === n), r: bundle.data?.rankings.find((x) => x.team === n), name: bundle.data?.teams.find((x) => x.number === n)?.name })), [teams, a, bundle.data]);

  if (!a) return bundle.error ? <ToolEmpty title="Não foi possível carregar o evento" description={bundle.error.message} /> : <PageLoading label="Carregando os dados do evento…" layout="profile" />;

  const barData = metrics.filter((m) => !m.fmt).map((m) => ({ metric: m.label.replace(/ \(.+\)/, ""), ...Object.fromEntries(rows.map((r) => [String(r.n), r.t ? m.get(r.t) : undefined])) }));
  const radarData = metrics.map((m) => {
    const pool = a.teams.map(m.get).filter((v): v is number => v !== undefined);
    return { metric: m.label.replace(/ \(.+\)/, ""), ...Object.fromEntries(rows.map((r) => [String(r.n), r.t && m.get(r.t) !== undefined ? Math.round(percentile(m.get(r.t)!, pool) * 100) : 0])) };
  });

  return (
    <div className="space-y-3">
      <SimulatedBanner mode={bundle.data?.sync.mode} />
      <div className="flex flex-wrap items-center gap-2">
        <DerivedBadge />
        <Segmented
          label="Visualização"
          value={view}
          onChange={setView}
          options={[
            { value: "tabela", label: "Tabela", icon: <Table2 /> },
            { value: "barras", label: "Barras", icon: <BarChart3 /> },
            { value: "radar", label: "Percentis", icon: <RadarIcon /> },
          ]}
        />
      </div>
      {view === "tabela" && (
        <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="bg-base-200/70">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-semibold text-base-content/60">Indicador</th>
                {rows.map((r) => (
                  <th key={r.n} className="px-3 py-2 text-right">
                    <span className="block font-mono">{r.n}</span>
                    <span className="block truncate text-[11px] font-normal text-base-content/55">{r.name ?? ""}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-base-300">
                <td className="px-3 py-2 text-base-content/70">Posição oficial</td>
                {rows.map((r) => (
                  <td key={r.n} className="px-3 py-2 text-right font-mono">{r.r ? `${r.r.rank}º` : "—"}</td>
                ))}
              </tr>
              <tr className="border-t border-base-300">
                <td className="px-3 py-2 text-base-content/70">V-D-E oficial</td>
                {rows.map((r) => (
                  <td key={r.n} className="px-3 py-2 text-right font-mono">{r.r ? `${r.r.wins}-${r.r.losses}-${r.r.ties}` : "—"}</td>
                ))}
              </tr>
              {metrics.map((m) => {
                const vals = rows.map((r) => (r.t ? m.get(r.t) : undefined));
                const best = Math.max(...vals.filter((v): v is number => v !== undefined));
                return (
                  <tr key={m.key} className="border-t border-base-300">
                    <td className="px-3 py-2 text-base-content/70">{m.label}</td>
                    {vals.map((v, i) => (
                      <td key={rows[i].n} className={cn("px-3 py-2 text-right font-mono tabular-nums", v !== undefined && v === best && vals.length > 1 && "font-black text-primary")}>
                        {(m.fmt ?? ((x?: number) => num(x)))(v)}
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr className="border-t border-base-300">
                <td className="px-3 py-2 text-base-content/70">Amostra</td>
                {rows.map((r) => (
                  <td key={r.n} className="px-3 py-2 text-right">{r.t ? <ReliabilityTag value={r.t.reliability} matches={r.t.matches} /> : <span className="text-xs text-base-content/50">sem partidas</span>}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {view === "barras" && <CompareBars data={barData} teams={teams} />}
      {view === "radar" && (
        <>
          <CompareRadar data={radarData} teams={teams} />
          <p className="text-xs text-base-content/55">Percentil dentro do evento (100 = melhor do evento naquele indicador).</p>
        </>
      )}
      {rows.some((r) => !r.t) && <p className="text-xs text-base-content/55">Equipes sem partidas com resultado neste evento aparecem com “—”.</p>}
    </div>
  );
}

function SeasonCompare({ season, teams }: { season: number; teams: number[] }) {
  const [profiles, setProfiles] = useState<Record<number, TeamProfile | { error: string }>>({});
  useEffect(() => {
    const ctrl = new AbortController();
    teams.forEach((n) =>
      getJson<TeamProfile>(`/api/quickscout/teams/${season}/${n}`, ctrl.signal)
        .then((p) => setProfiles((s) => ({ ...s, [n]: p })))
        .catch((e) => (e as Error).name !== "AbortError" && setProfiles((s) => ({ ...s, [n]: { error: (e as { message?: string }).message ?? "erro" } }))),
    );
    return () => ctrl.abort();
  }, [season, teams.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const stats = (p?: TeamProfile | { error: string }) => {
    if (!p || "error" in p) return null;
    const played = p.events.filter((e) => e.matches);
    const oprs = played.map((e) => e.opr).filter((v): v is number => v !== undefined);
    const autos = played.map((e) => e.autoOpr).filter((v): v is number => v !== undefined);
    const teles = played.map((e) => e.teleopOpr).filter((v): v is number => v !== undefined);
    const w = played.reduce((s, e) => s + (e.wins ?? 0), 0);
    const l = played.reduce((s, e) => s + (e.losses ?? 0), 0);
    const t = played.reduce((s, e) => s + (e.ties ?? 0), 0);
    return {
      name: p.team.name,
      events: p.events.length,
      played: played.length,
      bestOpr: oprs.length ? Math.max(...oprs) : undefined,
      lastOpr: oprs.at(-1),
      bestAuto: autos.length ? Math.max(...autos) : undefined,
      bestTele: teles.length ? Math.max(...teles) : undefined,
      record: w + l + t ? `${w}-${l}-${t}` : "—",
      winRate: w + l + t ? (w + 0.5 * t) / (w + l + t) : undefined,
      awards: p.events.reduce((s, e) => s + e.awards.length, 0),
    };
  };
  const rows = teams.map((n) => ({ n, s: stats(profiles[n]), err: profiles[n] && "error" in profiles[n] ? (profiles[n] as { error: string }).error : undefined }));
  const lines: { label: string; get: (s: NonNullable<ReturnType<typeof stats>>) => string }[] = [
    { label: "Eventos na temporada", get: (s) => String(s.events) },
    { label: "Eventos com partidas", get: (s) => String(s.played) },
    { label: "Melhor OPR (por evento) Σ", get: (s) => num(s.bestOpr) },
    { label: "OPR no evento mais recente Σ", get: (s) => num(s.lastOpr) },
    { label: "Melhor Auto OPR Σ", get: (s) => num(s.bestAuto) },
    { label: "Melhor TeleOp OPR Σ", get: (s) => num(s.bestTele) },
    { label: "V-D-E oficial (somado)", get: (s) => s.record },
    { label: "Aproveitamento", get: (s) => pct(s.winRate) },
    { label: "Premiações", get: (s) => String(s.awards) },
  ];
  return (
    <div className="space-y-2">
      <p className="text-xs text-base-content/60">Sem evento escolhido: comparação pela temporada. Para comparar dentro de uma competição, abra o comparador pela central do evento. Σ = calculado pelo QuickScout.</p>
      <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="bg-base-200/70">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-semibold text-base-content/60">Indicador</th>
              {rows.map((r) => (
                <th key={r.n} className="px-3 py-2 text-right">
                  <span className="block font-mono">{r.n}</span>
                  <span className="block truncate text-[11px] font-normal text-base-content/55">{r.s?.name ?? (r.err ? "indisponível" : "carregando…")}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.label} className="border-t border-base-300">
                <td className="px-3 py-2 text-base-content/70">{l.label}</td>
                {rows.map((r) => (
                  <td key={r.n} className="px-3 py-2 text-right font-mono tabular-nums">{r.s ? l.get(r.s) : "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
