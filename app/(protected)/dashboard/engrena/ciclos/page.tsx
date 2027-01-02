import { ToolHeader } from "@/components/kit/ToolPage";
import { EngrenaNav } from "@/features/engrena/shared/components/engrena-nav";
import Link from "next/link";
import { PageShell } from "@robostage/stageui";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listCycles } from "@/features/engrena/cycles/lib/cycles.server";
import { CYCLE_STATUS_META } from "@/features/engrena/cycles/lib/cycle-core";
import { NewCycleButton } from "@/features/engrena/cycles/components/cycle-controls";
import { CycleProgress } from "@/features/engrena/cycles/components/cycle-progress";
import { EmptyHint } from "@/features/engrena/shared/components/ui";
import { ToolTag } from "@/components/kit";

export const metadata = { title: "Ciclos · Engrena" };

const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

export default async function CyclesPage() {
  const cycles = await listCycles(await resolveStagebookScope());
  const groups = [
    { title: "Em andamento", items: cycles.filter((c) => c.status === "ativo") },
    { title: "Planejados", items: cycles.filter((c) => c.status === "planejado") },
    { title: "Concluídos", items: cycles.filter((c) => c.status === "concluido") },
  ];
  return (
    <PageShell>
      <ToolHeader
        title="Ciclos"
        description="Fases da equipe, como a preparação para o regional, com objetivo, progresso e retrospectiva."
        actions={<NewCycleButton />}
        nav={<EngrenaNav />}
      />
      {cycles.length === 0 ? (
        <EmptyHint>Nenhum ciclo ainda. Use “Novo ciclo” — há sugestões prontas para fases comuns de uma temporada.</EmptyHint>
      ) : (
        groups.filter((g) => g.items.length).map((g) => (
          <section key={g.title} className="space-y-3">
            <h2 className="text-lg font-black tracking-tight">{g.title}</h2>
            <ul className="grid gap-3 md:grid-cols-2">
              {g.items.map((c) => (
                <li key={c.id}>
                  <Link href={`/dashboard/engrena/ciclos/${c.id}`} className="block rounded-2xl border border-base-300 bg-base-100 p-4 hover:border-base-content/40">
                    <div className="flex items-center gap-2">
                      <h3 className="flex-1 truncate font-bold">{c.name}</h3>
                      <ToolTag tone={CYCLE_STATUS_META[c.status].tone}>{CYCLE_STATUS_META[c.status].label}</ToolTag>
                    </div>
                    <p className="mb-3 text-xs text-base-content/50">
                      {fmt(c.startsOn)} – {fmt(c.endsOn)} · {c.total} {c.total === 1 ? "recurso" : "recursos"}
                    </p>
                    {c.goal && <p className="mb-3 line-clamp-2 text-sm text-base-content/70">{c.goal}</p>}
                    <CycleProgress cycle={c} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </PageShell>
  );
}
