import { unavailable } from "@/features/account/components/UnavailableArea";
import { Activity, Cable, Database, Radio } from "lucide-react";
import { StatCard } from "@/features/labtest/components/shared";
import { LabTestTabs } from "@/features/labtest/components/LabTestTabs";
import { AnatixLabSlots } from "@/features/labtest/anatix/components/AnatixLabSlots";
import { ANATIX_MAX_LABS } from "@/db/schema/anatix";
import type { AnatixTransport } from "@/features/labtest/anatix/types";
import { listAnatixLabs } from "@/features/labtest/anatix/actions";
import { PageHeader, PageShell } from "@robostage/stageui/platform/PageHeader";
import { AnatixConnectGuide } from "@/features/labtest/anatix/components/AnatixConnectGuide";

export const metadata = { title: "Anatix · LabTest" };

export default async function AnatixPage({
  searchParams,
}: {
  searchParams: Promise<{ novo?: string }>;
}) {
  const blocked = await unavailable("labtest");
  if (blocked) return blocked;

  const { novo } = await searchParams;
  const labs = await listAnatixLabs();
  // `?novo=pybricks` (vindo da página do Anatix na FLL) abre o formulário já em LEGO/Pybricks.
  const createTransport: AnatixTransport | undefined =
    novo === "pybricks" || novo === "serial" ? novo : undefined;
  const sessions = labs.reduce((sum, lab) => sum + lab.sessionCount, 0);
  const lastLab = labs
    .filter((l) => l.lastConnectedAt)
    .sort((a, b) => (b.lastConnectedAt ?? "").localeCompare(a.lastConnectedAt ?? ""))[0];

  return (
    <PageShell width="full" className="min-h-full">
      <PageHeader
        kicker="LabTest · Telemetria"
        title="Anatix"
        highlightTone="secondary"
        description="Conecte o robô e acompanhe a telemetria ao vivo: métricas, eventos, estados e tempos. Arduino e placas Serial pelo cabo USB; LEGO com Pybricks (FLL) por Bluetooth ou USB."
        sticker="sparkle"
        stickerTone="secondary"
        actions={<LabTestTabs active="anatix" counts={{ anatix: labs.length }} />}
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Resumo Anatix">
        <StatCard label="Laboratórios" value={`${labs.length}/${ANATIX_MAX_LABS}`} sub="espaços disponíveis" icon={Radio} accent="primary" />
        <StatCard label="Sessões gravadas" value={sessions} sub="conexões salvas no banco" icon={Database} accent="secondary" />
        <StatCard label="Último robô" value={lastLab?.robotName ?? "—"} sub={lastLab?.board ?? "nenhuma conexão ainda"} icon={Cable} accent="info" />
        <StatCard label="Protocolo" value="v1" sub="USB · Bluetooth" icon={Activity} accent="accent" />
      </section>

      <section>
        <AnatixLabSlots labs={labs} max={ANATIX_MAX_LABS} createTransport={createTransport} />
      </section>

      <AnatixConnectGuide />
    </PageShell>
  );
}
