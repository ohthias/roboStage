"use client";

/** Perfil completo e compartilhável de uma equipe na temporada. */
import { ExternalLink, Star, UserRound } from "lucide-react";
import { EmptyState, InfoTile, SkeletonBlock } from "@robostage/stageui";
import { SEASONS, eventPath, officialTeamUrl } from "@/features/quickscout/lib/constants";
import { countryLabel } from "@/features/quickscout/lib/event-types";
import { dateRange, num } from "@/features/quickscout/lib/format";
import type { TeamProfile } from "@/features/quickscout/lib/types";
import { usePrefs } from "@/features/quickscout/lib/client/storage";
import { useQuickScout } from "@/features/quickscout/lib/client/use-quickscout";
import { Attribution } from "../shared/Attribution";
import { CalendarPill, DerivedBadge, OfficialBadge, QsLink, SectionLabel } from "../shared/Bits";
import { DataNotice, SimulatedBanner } from "../shared/DataNotice";
import { EvolutionChart } from "../analytics/LazyCharts";
import { PageLoading } from "../shared/PageLoading";
import { toolButton } from "@/components/kit";
import { ToolButton } from "@robostage/stageui/tool/Tool";

export default function TeamProfileApp({ season, team }: { season: number; team: number }) {
  const res = useQuickScout<TeamProfile>(`/api/quickscout/teams/${season}/${team}`, { offlineKey: `team:${season}:${team}`, refreshSec: 1800 });
  const { prefs, update } = usePrefs();
  const p = res.data;

  if (!p) {
    if (res.error && !res.loading)
      return (
        <EmptyState
          title={res.error.status === 404 ? "Equipe não encontrada" : "Não foi possível carregar"}
          description={res.error.status === 404 ? `A equipe ${team} não aparece na temporada ${season}.` : res.error.message}
          action={
            <QsLink href="/ftc/scouting" className={toolButton({ variant: "primary" })}>
              Voltar ao radar
            </QsLink>
          }
        />
      );
    return <PageLoading label={`Carregando o perfil da equipe ${team}…`} layout="profile" />;
  }

  const t = p.team;
  const played = p.events.filter((e) => e.matches);
  const chart = played.map((e) => ({ label: e.event.code, opr: e.opr, autoOpr: e.autoOpr, teleopOpr: e.teleopOpr }));
  const w = played.reduce((s, e) => s + (e.wins ?? 0), 0);
  const l = played.reduce((s, e) => s + (e.losses ?? 0), 0);
  const ti = played.reduce((s, e) => s + (e.ties ?? 0), 0);
  const best = played.reduce<number | undefined>((m, e) => (e.opr !== undefined && (m === undefined || e.opr > m) ? e.opr : m), undefined);
  const awards = p.events.flatMap((e) => e.awards.map((a) => ({ a, code: e.event.code })));
  const isMine = prefs.team === team;

  return (
    <div className="space-y-5">
      <header className="rounded-tl-[1.75rem] rounded-br-[1.75rem] border border-base-300 bg-base-100 px-5 py-5 shadow-[8px_8px_0_0_var(--color-secondary)]">
        <p className="stage-kicker font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">
          / Equipe · {SEASONS.find((s) => s.season === season)?.name ?? season}
        </p>
        <h1 className="mt-1 flex flex-wrap items-baseline gap-x-3 text-3xl font-black tracking-tight">
          <span className="font-mono">{t.number}</span>
          <span>{t.name}</span>
        </h1>
        <p className="mt-1 text-sm text-base-content/65">
          {[t.city, t.stateProv, countryLabel(t.country)].filter(Boolean).join(", ")}
          {t.rookieYear ? ` · na FTC desde ${t.rookieYear}` : ""}
          {t.school ? ` · ${t.school}` : ""}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <ToolButton type="button" onClick={() => update((x) => ({ ...x, team: isMine ? undefined : team, teamName: isMine ? undefined : t.name }))} variant={isMine ? "outline" : "primary"} className="gap-1.5">
            {isMine ? <Star className="size-4 fill-current" /> : <UserRound className="size-4" />}
            {isMine ? "Minha equipe" : "Definir como minha equipe"}
          </ToolButton>
          <a href={officialTeamUrl(season, team)} target="_blank" rel="noopener noreferrer" className={toolButton({ variant: "ghost", className: "gap-1.5" })}>
            Página oficial <ExternalLink className="size-4" />
          </a>
        </div>
      </header>

      <SimulatedBanner mode={p.sync.mode} />
      <DataNotice sync={p.sync} source={res.source} savedAt={res.savedAt} error={res.error} online={res.online} />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <InfoTile label="Eventos na temporada" value={String(p.events.length)} />
        <InfoTile label="V-D-E (oficial)" value={w + l + ti ? `${w}-${l}-${ti}` : "—"} hint="somado nos eventos" />
        <InfoTile label="Melhor OPR" value={num(best)} hint="calculado pelo QuickScout" />
        <InfoTile label="Premiações" value={String(awards.length)} />
      </div>

      {chart.length >= 2 && (
        <section>
          <SectionLabel action={<DerivedBadge short />}>Evolução por evento</SectionLabel>
          <EvolutionChart
            data={chart}
            keys={[
              { key: "opr", label: "OPR" },
              ...(chart.some((c) => c.autoOpr !== undefined) ? [{ key: "autoOpr", label: "Auto" }] : []),
              ...(chart.some((c) => c.teleopOpr !== undefined) ? [{ key: "teleopOpr", label: "TeleOp" }] : []),
            ]}
          />
        </section>
      )}

      <section>
        <SectionLabel>Participações e histórico competitivo</SectionLabel>
        {p.events.length ? (
          <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-base-200/70 text-xs text-base-content/60">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Evento</th>
                  <th className="px-3 py-2 text-left font-semibold">Situação</th>
                  <th className="px-3 py-2 text-right font-semibold">Pos. oficial</th>
                  <th className="px-3 py-2 text-right font-semibold">V-D-E</th>
                  <th className="px-3 py-2 text-right font-semibold">OPR Σ</th>
                  <th className="px-3 py-2 text-left font-semibold">Premiações</th>
                </tr>
              </thead>
              <tbody>
                {p.events.map((e) => (
                  <tr key={e.event.code} className="border-t border-base-300 align-top">
                    <td className="px-3 py-2">
                      <QsLink href={`${eventPath(season, e.event.code)}?tab=equipe`} className="font-semibold hover:text-primary">
                        {e.event.name}
                      </QsLink>
                      <span className="block text-xs text-base-content/55">
                        {e.event.code} · {dateRange(e.event.dateStart, e.event.dateEnd)}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <CalendarPill status={e.event.calendar} />
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{e.rank ? `${e.rank}º` : "—"}</td>
                    <td className="px-3 py-2 text-right font-mono">{e.wins !== undefined ? `${e.wins}-${e.losses}-${e.ties}` : "—"}</td>
                    <td className="px-3 py-2 text-right font-mono">{num(e.opr)}</td>
                    <td className="px-3 py-2 text-xs">{e.awards.join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-base-content/60">A equipe ainda não está inscrita em eventos desta temporada.</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <OfficialBadge />
          <span className="text-xs text-base-content/55">Posição, V-D-E e premiações são oficiais; OPR é calculado pelo QuickScout em cada evento.</span>
        </div>
      </section>

      <Attribution />
    </div>
  );
}
