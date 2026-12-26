import Link from "next/link";
import { PageHeader, PageShell } from "@robostage/stageui";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listCycles } from "@/features/engrena/cycles/lib/cycles.server";
import { CYCLE_STATUS_META } from "@/features/engrena/cycles/lib/cycle-core";
import { NewCycleButton } from "@/features/engrena/cycles/components/cycle-controls";
import { CycleProgress } from "@/features/engrena/cycles/components/cycle-progress";
import { EmptyHint } from "@/features/engrena/shared/components/ui";
import { ToolBadge } from "@robostage/stageui/tool/Tool";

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
      <PageHeader
        kicker="Engrena · Metas"
        title="Ci"
        highlight="clos"
        highlightTone="secondary"
        sticker="gear"
        stickerTone="accent"
        description="Períodos opcionais para juntar o que a equipe faz numa fase: preparação para o regional, semana de testes, nova versão do robô… Sem metodologia obrigatória."
        actions={<NewCycleButton />}
      />
      {cycles.length === 0 ? (
        <EmptyHint>Nenhum ciclo ainda. Use “Novo ciclo” — há sugestões prontas para fases comuns de uma temporada.</EmptyHint>
      ) : (
        groups.filter((g) => g.items.length).map((g) => (
          <section key={g.title} className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-base-content/45">{g.title}</h2>
            <ul className="grid gap-3 md:grid-cols-2">
              {g.items.map((c) => (
                <li key={c.id}>
                  <Link href={`/dashboard/engrena/ciclos/${c.id}`} className="block rounded-2xl border border-base-300 bg-base-100 p-4 hover:border-[#D96936]/50">
                    <div className="flex items-center gap-2">
                      <h3 className="flex-1 truncate font-bold">{c.name}</h3>
                      <ToolBadge className={CYCLE_STATUS_META[c.status].tone}>{CYCLE_STATUS_META[c.status].label}</ToolBadge>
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
