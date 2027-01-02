import { ToolFact, ToolHeader } from "@/components/kit/ToolPage";
import { unavailable } from "@/features/account/components/UnavailableArea";
import { LabTestTabs } from "@/features/labtest/components/LabTestTabs";
import { AnatixLabSlots } from "@/features/labtest/anatix/components/AnatixLabSlots";
import { ANATIX_MAX_LABS } from "@/db/schema/anatix";
import type { AnatixTransport } from "@/features/labtest/anatix/types";
import { listAnatixLabs } from "@/features/labtest/anatix/actions";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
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
      <ToolHeader
        title="Anatix"
        description="A telemetria do robô, ao vivo e gravada. Arduino e ESP32 pelo cabo USB; LEGO com Pybricks por Bluetooth ou USB."
        nav={<LabTestTabs active="anatix" counts={{ anatix: labs.length }} />}
      >
        <ToolFact value={`${labs.length} de ${ANATIX_MAX_LABS}`} label="laboratórios em uso" />
        <ToolFact value={sessions} label={sessions === 1 ? "sessão gravada" : "sessões gravadas"} />
        {lastLab?.robotName && <ToolFact value={lastLab.robotName} label={`foi o último robô conectado${lastLab.board ? `, com ${lastLab.board}` : ""}`} />}
      </ToolHeader>

      <section>
        <AnatixLabSlots labs={labs} max={ANATIX_MAX_LABS} createTransport={createTransport} />
      </section>

      <AnatixConnectGuide />
    </PageShell>
  );
}
