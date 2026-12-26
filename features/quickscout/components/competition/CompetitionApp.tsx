"use client";

/**
 * Central da competição. Tudo do mesmo evento sem voltar ao mapa: visão
 * geral, minha equipe, partidas, ranking, equipes, análises, alianças,
 * playoffs e premiações. A aba fica na URL (?tab=), então dá para
 * compartilhar exatamente o que se está vendo.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  BarChart3,
  CalendarClock,
  GitCompareArrows,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Network,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";

import { EmptyState, SkeletonBlock, Tabs, cn } from "@robostage/stageui";
import { comparePath } from "@/features/quickscout/lib/constants";
import { isLive } from "@/features/quickscout/lib/event-status";
import type { EventAnalytics, EventBundle } from "@/features/quickscout/lib/types";
import { usePrefs } from "@/features/quickscout/lib/client/storage";
import { useQuickScout } from "@/features/quickscout/lib/client/use-quickscout";
import { useQsNavigate } from "../shared/NavigationLoader";
import { PageLoading } from "../shared/PageLoading";
import { Attribution } from "../shared/Attribution";
import { QsLink } from "../shared/Bits";
import { DataNotice, SimulatedBanner } from "../shared/DataNotice";
import { CompetitionHeader } from "./CompetitionHeader";
import { Hub, type HubContext, type SectionKey } from "./context";
import { OverviewSection } from "./OverviewSection";
import { MyTeamSection } from "./MyTeamSection";
import { MatchesSection } from "../matches/MatchesSection";
import { RankingSection } from "../rankings/RankingSection";
import { TeamsSection } from "../teams/TeamsSection";
import { TeamQuickPanel } from "../teams/TeamQuickPanel";
import { AnalyticsSection } from "../analytics/AnalyticsSection";
import { AlliancesSection } from "../alliances/AlliancesSection";
import { PlayoffsSection } from "../alliances/PlayoffsSection";
import { AwardsSection } from "../alliances/AwardsSection";
import { useDialogBehavior } from "@robostage/stageui/core/dialog-behavior";
import { toolButton } from "@/components/kit";
import { ToolButton } from "@robostage/stageui/tool/Tool";

export const SECTIONS: { key: SectionKey; label: string; short?: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "visao", label: "Visão geral", short: "Visão", icon: LayoutDashboard },
  { key: "equipe", label: "Minha equipe", short: "Equipe", icon: UserRound },
  { key: "partidas", label: "Partidas", icon: CalendarClock },
  { key: "ranking", label: "Ranking", icon: ListOrdered },
  { key: "equipes", label: "Equipes", icon: Users },
  { key: "analises", label: "Análises", icon: BarChart3 },
  { key: "aliancas", label: "Alianças", icon: Network },
  { key: "playoffs", label: "Playoffs", icon: Trophy },
  { key: "premiacoes", label: "Premiações", icon: Award },
];

const MOBILE: SectionKey[] = ["equipe", "partidas", "ranking", "aliancas"];

export default function CompetitionApp({ season, code }: { season: number; code: string }) {
  const router = useRouter();
  const navigate = useQsNavigate();
  const pathname = usePathname();
  const params = useSearchParams();
  const tabParam = params.get("tab") as SectionKey | null;
  const { prefs, update, loaded } = usePrefs();

  const bundleRes = useQuickScout<EventBundle>(`/api/quickscout/events/${season}/${code}`, {
    offlineKey: `event:${season}:${code}`,
    fingerprint: (b) => b.resultsHash,
  });
  const bundle = bundleRes.data;
  const hash = bundle?.resultsHash;
  const analyticsRes = useQuickScout<{ analytics: EventAnalytics; sync: EventBundle["sync"] }>(hash !== undefined ? `/api/quickscout/analytics/${season}/${code}?h=${hash}` : null, {
    offlineKey: `analytics:${season}:${code}`,
    refreshSec: 0,
  });

  const [panelTeam, setPanelTeam] = useState<number | null>(null);
  const [compare, setCompare] = useState<number[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  useDialogBehavior(moreOpen, () => setMoreOpen(false), moreRef);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Último evento visitado (para o "Continuar" do radar).
  useEffect(() => {
    if (!bundle || !loaded) return;
    if (prefs.lastEvent?.code === bundle.event.code && prefs.lastEvent.season === season) return;
    update((p) => ({ ...p, lastEvent: { season, code: bundle.event.code, name: bundle.event.name } }));
  }, [bundle, loaded, prefs.lastEvent, season, update]);

  const teamNames = useMemo(() => new Map((bundle?.teams ?? []).map((t) => [t.number, t.name])), [bundle]);
  const inEvent = (n?: number) => !!n && !!bundle && (teamNames.has(n) || bundle.rankings.some((r) => r.team === n) || bundle.matches.some((m) => [...m.red.teams, ...m.blue.teams].some((t) => t.team === n)));
  const team = inEvent(prefs.team) ? prefs.team : undefined;

  // Aba padrão segundo o momento da competição.
  const defaultTab: SectionKey = !bundle ? "visao" : team && isLive(bundle.calendar) ? "equipe" : "visao";
  const tab: SectionKey = tabParam && SECTIONS.some((s) => s.key === tabParam) ? tabParam : defaultTab;

  const goto = useCallback(
    (s: SectionKey, extra: Record<string, string | undefined> = {}) => {
      const q = new URLSearchParams(params.toString());
      q.set("tab", s);
      for (const [k, v] of Object.entries(extra)) (v === undefined ? q.delete(k) : q.set(k, v));
      router.replace(`${pathname}?${q}`, { scroll: false });
      setMoreOpen(false);
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [params, pathname, router],
  );

  const ctx: HubContext | null = bundle
    ? {
        bundle,
        analytics: analyticsRes.data?.analytics ?? null,
        analyticsLoading: analyticsRes.loading,
        team,
        prefTeam: prefs.team,
        setTeam: (n, name) => update((p) => ({ ...p, team: n, teamName: name })),
        openTeam: setPanelTeam,
        goto,
        compare,
        toggleCompare: (n) => setCompare((c) => (c.includes(n) ? c.filter((x) => x !== n) : c.length >= 4 ? c : [...c, n])),
        teamName: (n) => teamNames.get(n) ?? bundle.rankings.find((r) => r.team === n)?.teamName,
        now,
      }
    : null;

  if (!bundle) {
    if (bundleRes.error && !bundleRes.loading) {
      return (
        <div className="space-y-4">
          <EmptyState
            title={bundleRes.error.status === 404 ? "Evento não encontrado" : bundleRes.error.state === "desativado" ? "QuickScout em preparação" : "Não foi possível carregar"}
            description={bundleRes.error.status === 404 ? `Não encontramos o evento ${code} na temporada ${season}. Os códigos podem mudar de uma temporada para outra.` : bundleRes.error.message}
            action={
              <QsLink href="/ftc/scouting" className={toolButton({ variant: "primary" })}>
                Voltar ao radar
              </QsLink>
            }
          />
          <Attribution compact />
        </div>
      );
    }
    return <PageLoading label={`Carregando a competição ${code}…`} />;
  }

  return (
    <Hub.Provider value={ctx}>
      <div className="space-y-4 pb-24 md:pb-6">
        <CompetitionHeader res={bundleRes} season={season} code={code} />
        <SimulatedBanner mode={bundle.sync.mode} />
        <DataNotice
          sync={bundle.sync}
          data={bundle.data}
          source={bundleRes.source}
          savedAt={bundleRes.savedAt}
          error={bundleRes.error}
          online={bundleRes.online}
          officialUrl={bundle.officialUrl}
          live={isLive(bundle.calendar)}
        />

        <nav aria-label="Seções da competição" className="hidden md:block">
          <Tabs tabs={SECTIONS.map((s) => ({ value: s.key, label: s.label, icon: <s.icon className="size-4" /> }))} value={tab} onChange={(v) => goto(v)} />
        </nav>

        <div role="region" aria-label={SECTIONS.find((s) => s.key === tab)?.label}>
          {tab === "visao" && <OverviewSection />}
          {tab === "equipe" && <MyTeamSection />}
          {tab === "partidas" && <MatchesSection />}
          {tab === "ranking" && <RankingSection />}
          {tab === "equipes" && <TeamsSection />}
          {tab === "analises" && <AnalyticsSection />}
          {tab === "aliancas" && <AlliancesSection />}
          {tab === "playoffs" && <PlayoffsSection />}
          {tab === "premiacoes" && <AwardsSection />}
        </div>

        {compare.length > 0 && (
          <div className="fixed inset-x-3 bottom-[76px] z-40 mx-auto flex max-w-xl items-center gap-2 rounded-xl border border-base-300 bg-base-100 p-2 pl-4 shadow-xl md:bottom-4">
            <GitCompareArrows aria-hidden className="size-4 text-secondary" />
            <span className="flex-1 truncate text-sm">
              Comparar: <span className="font-mono font-bold">{compare.join(" · ")}</span>
            </span>
            <ToolButton type="button" variant="ghost" onClick={() => setCompare([])}>
              Limpar
            </ToolButton>
            <ToolButton
              type="button"
              disabled={compare.length < 2}
              variant="secondary"
              onClick={() => navigate(comparePath(season, compare, code))}
            >
              Comparar {compare.length}
            </ToolButton>
          </div>
        )}

        {/* barra de navegação do celular (uma mão) */}
        <nav aria-label="Atalhos da competição" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-base-300 bg-base-100/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          {MOBILE.map((key) => {
            const s = SECTIONS.find((x) => x.key === key)!;
            const on = tab === key;
            return (
              <button key={key} type="button" onClick={() => goto(key)} aria-current={on ? "page" : undefined} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", on ? "text-primary" : "text-base-content/60")}>
                <s.icon className="size-5" />
                {s.short ?? s.label}
              </button>
            );
          })}
          <button type="button" onClick={() => setMoreOpen(true)} aria-expanded={moreOpen} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", !MOBILE.includes(tab) ? "text-primary" : "text-base-content/60")}>
            <Menu className="size-5" />
            Mais
          </button>
        </nav>
        {moreOpen && (
          <div ref={moreRef} tabIndex={-1} className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Mais seções">
            <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-0 bg-black/40" onClick={() => setMoreOpen(false)} />
            <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-base-100 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-base-300" aria-hidden />
              <ul className="grid grid-cols-2 gap-2">
                {SECTIONS.filter((s) => !MOBILE.includes(s.key)).map((s) => (
                  <li key={s.key}>
                    <button type="button" onClick={() => goto(s.key)} className={cn("flex h-14 w-full items-center gap-3 rounded-lg border px-3 text-left font-semibold", tab === s.key ? "border-primary text-primary" : "border-base-300")}>
                      <s.icon className="size-5" />
                      {s.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <TeamQuickPanel team={panelTeam} onClose={() => setPanelTeam(null)} />
        <Attribution />
      </div>
    </Hub.Provider>
  );
}
