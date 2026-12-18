import { PageHeader, PageShell } from "@/components/stage";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listMyTeams } from "@/features/stagebook/actions/teams";
import { getBancadaData } from "@/features/engrena/overview/lib/bancada.server";
import { BancadaGrid } from "@/features/engrena/overview/components/bancada-view";
import { BancadaCustomizer } from "@/features/engrena/overview/components/bancada-customizer";

export const metadata = {
  title: "Bancada · Engrena",
  description: "Sua bancada no Engrena: o que continuar, tarefas, prazos, projetos e o que a equipe anda fazendo.",
};

/**
 * Bancada: a página inicial do Engrena (antiga home do Stagebook). Tudo vem
 * das ferramentas de verdade, no espaço ativo (pessoal ou equipe).
 */
export default async function BancadaPage() {
  const scope = await resolveStagebookScope();
  const [data, teams] = await Promise.all([getBancadaData(scope), scope.type === "team" ? listMyTeams() : Promise.resolve([])]);
  const teamName = scope.type === "team" ? teams.find((t) => t.id === scope.teamId)?.name : null;

  return (
    <PageShell>
      <PageHeader
        kicker={teamName ? `Engrena · ${teamName}` : "Engrena · Espaço pessoal"}
        title="Banca"
        highlight="da"
        highlightTone="secondary"
        sticker="gear"
        stickerTone="accent"
        description="Tudo se conecta. Continue o trabalho de onde parou, veja o que vence logo e o que a equipe está construindo."
        actions={<BancadaCustomizer layout={data.layout} />}
      />
      <BancadaGrid data={data} team={scope.type === "team"} />
    </PageShell>
  );
}
