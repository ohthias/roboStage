import { Suspense } from "react";
import type { Metadata } from "next";
import { SkeletonBlock } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { LeagueStations } from "@/features/engrena/overview/components/league-stations";
import { loadStations } from "@/features/engrena/overview/lib/bancada.server";
import { stationFor } from "@/features/engrena/overview/lib/league-stations";
import { ToolHeader } from "@/components/kit/ToolPage";
import { BenchSettings } from "@/features/bench/components/bench-settings";
import { ToolList } from "@/features/bench/components/tool-list";
import { benchContext } from "@/features/bench/lib/prefs.server";
import { requireOnboardingComplete } from "@/features/onboarding/lib/status";
import { resolveStagebookScope, type StagebookScope } from "@/features/stagebook/lib/scope";
import { loadNavCompetition } from "@/features/stagebook/shell/lib/nav-context.server";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import type { AccountCapabilities } from "@/features/account/lib/capabilities";
import "@/features/engrena/overview/components/bancada.css";

export const metadata: Metadata = { title: "Todas as ferramentas" };

/** Tudo o que a conta usa, com o que cada coisa faz. É daqui que se monta a barra. */
export default async function ToolsPage() {
  await requireOnboardingComplete();
  const scope = await resolveStagebookScope();
  const [{ bench, access, teamId }, competition] = await Promise.all([benchContext(scope), loadNavCompetition(scope)]);
  const context = { activeTeamId: teamId, persona: access.persona, examsEnabled: access.examsEnabled, hooks: bench.hooks, competition, showliveUrl: SHOWLIVE_URL };
  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <ToolHeader
        title="Todas as ferramentas"
        description="Ligue “Na barra” no que você usa sempre. Em Funções, você acrescenta ou tira um conjunto inteiro."
        actions={<BenchSettings trigger="text" persona={access.persona} on={bench.extras.map((f) => f.id)} blocks={bench.blocks} inTeam={teamId !== null} />}
      />
      <ToolList context={context} own={bench.ownHooks} />
      <section aria-labelledby="ligas-titulo" className="space-y-4 pt-2">
        <div>
          <h2 id="ligas-titulo" className="text-2xl font-black tracking-tight">
            Por liga
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-base-content/75">
            O que cada liga libera nos testes, no caderno do robô e na arena. Para mudar a lista,{" "}
            <TextLink href="/dashboard/settings?tab=ligas">gerencie suas ligas</TextLink>.
          </p>
        </div>
        <Suspense fallback={<SkeletonBlock className="h-64" />}>
          <Stations scope={scope} capabilities={access.capabilities} />
        </Suspense>
      </section>
    </div>
  );
}

async function Stations({ scope, capabilities }: { scope: StagebookScope; capabilities: AccountCapabilities }) {
  const stations = await loadStations(scope);
  return <LeagueStations stations={stations?.map((s) => stationFor(s, capabilities)) ?? null} />;
}
