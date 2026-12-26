import Link from "next/link";
import { eq } from "drizzle-orm";
import { Settings2 } from "lucide-react";
import { PageHeader, PageShell } from "@robostage/stageui";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listMyTeams } from "@/features/stagebook/actions/teams";
import { isPersonaType } from "@/features/stagebook/lib/persona";
import { getBancadaData } from "@/features/engrena/overview/lib/bancada.server";
import { BancadaGrid, ShiftBar } from "@/features/engrena/overview/components/bancada-view";
import { BancadaCustomizer } from "@/features/engrena/overview/components/bancada-customizer";
import { LeagueStations } from "@/features/engrena/overview/components/league-stations";
import { toolButton } from "@/components/kit";

export const metadata = {
  title: "Bancada · Engrena",
  description: "Sua bancada no Engrena: o turno de hoje, as estações de cada liga, o que continuar, tarefas, prazos e projetos.",
};

/**
 * Bancada: a página inicial do Engrena. Em cima, o turno (o que está atrasado,
 * o que é para hoje e o ritmo da semana); depois uma estação por liga ativa,
 * com o que cada liga libera; e as gavetas, que a pessoa organiza em
 * "Personalizar". Tudo vem das ferramentas de verdade, no espaço ativo.
 */
export default async function BancadaPage() {
  const scope = await resolveStagebookScope();
  const [data, teams, me] = await Promise.all([
    getBancadaData(scope),
    scope.type === "team" ? listMyTeams() : Promise.resolve([]),
    db
      .select({ personaType: users.personaType })
      .from(users)
      .where(eq(users.id, scope.userId))
      .limit(1)
      .then((rows) => rows[0] ?? null)
      .catch(() => null),
  ]);
  const teamName = scope.type === "team" ? teams.find((t) => t.id === scope.teamId)?.name : null;
  const persona = isPersonaType(me?.personaType) ? me.personaType : null;
  const stationCount = data.stations?.length ?? 0;

  return (
    <PageShell>
      <PageHeader
        kicker={teamName ? `Engrena · ${teamName}` : "Engrena · Espaço pessoal"}
        title="Banca"
        highlight="da"
        highlightTone="secondary"
        sticker="gear"
        stickerTone="accent"
        description="Sua oficina no RoboStage: o que é para hoje, as ferramentas de cada liga e o trabalho em andamento, tudo à mão."
        actions={<BancadaCustomizer layout={data.layout} />}
      >
        <ShiftBar data={data} />
      </PageHeader>

      <section aria-labelledby="estacoes-titulo" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="stage-kicker text-base-content/45">/ Estações por liga</p>
            <h2 id="estacoes-titulo" className="mt-1 text-2xl font-black tracking-tight">
              {stationCount > 1 ? "Uma estação para cada liga" : "Sua estação de liga"}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-base-content/60">
              O que cada liga ativa no seu perfil libera: testes, calibração, caderno do robô e as ferramentas de arena. Quem só acompanha uma liga vê os protocolos de entrada.
            </p>
          </div>
          <Link href="/dashboard/settings?tab=ligas" className={toolButton({ className: "gap-1.5" })}>
            <Settings2 size={15} /> Gerenciar ligas
          </Link>
        </div>
        <LeagueStations stations={data.stations ?? null} />
      </section>

      <section aria-label="Gavetas da bancada">
        <BancadaGrid data={data} team={scope.type === "team"} persona={persona} />
      </section>
    </PageShell>
  );
}
