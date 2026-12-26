import Link from "next/link";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { notFound } from "next/navigation";
import { ArrowLeft, Settings2 } from "lucide-react";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { requireUuid } from "@/features/stagebook/lib/validation";
import { getCycle } from "@/features/engrena/cycles/lib/cycles.server";
import { CYCLE_STATUS_META } from "@/features/engrena/cycles/lib/cycle-core";
import { AddToCycle, CycleEditor, RemoveFromCycle } from "@/features/engrena/cycles/components/cycle-controls";
import { CycleProgress } from "@/features/engrena/cycles/components/cycle-progress";
import { RESOURCE_LABEL, RESOURCE_PLURAL, type ResourceKind } from "@/features/engrena/shared/resources";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";
import { EmptyHint, EngrenaKicker, Widget, relativeDay } from "@/features/engrena/shared/components/ui";
import { CollaborationPanel } from "@/features/engrena/collaboration/components/collaboration-panel";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";
import { ToolBadge } from "@robostage/stageui/tool/Tool";

const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });

export default async function CyclePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    requireUuid(id);
  } catch {
    notFound();
  }
  const cycle = await getCycle(await resolveStagebookScope(), id);
  if (!cycle) notFound();
  const byKind = new Map<ResourceKind, typeof cycle.resources>();
  for (const r of cycle.resources) byKind.set(r.kind, [...(byKind.get(r.kind) ?? []), r]);

  return (
    <PageShell width="wide" density="compact">
      <TrackVisit kind="cycle" id={cycle.id} />
      <Link href="/dashboard/engrena/ciclos" className="inline-flex items-center gap-1 text-xs text-base-content/55 hover:text-primary">
        <ArrowLeft size={12} /> Ciclos
      </Link>
      <header className="flex flex-col gap-4 border-b border-base-300 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <EngrenaKicker>
            Ciclo · {fmt(cycle.startsOn)} – {fmt(cycle.endsOn)}
          </EngrenaKicker>
          <h1 className="mt-1 text-3xl font-black tracking-tight">{cycle.name}</h1>
          {cycle.goal && <p className="mt-2 max-w-2xl text-sm text-base-content/70">{cycle.goal}</p>}
        </div>
        <ToolBadge className={CYCLE_STATUS_META[cycle.status].tone}>{CYCLE_STATUS_META[cycle.status].label}</ToolBadge>
      </header>
      <div className="max-w-xl">
        <CycleProgress cycle={cycle} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-base-content/70">O que entra neste ciclo</h2>
            <AddToCycle cycleId={cycle.id} existing={cycle.resources.map((r) => `${r.kind}:${r.id}`)} />
          </div>
          {cycle.resources.length === 0 ? (
            <EmptyHint>Junte as tarefas, testes, eventos e páginas desta fase. O progresso das tarefas aparece aqui automaticamente.</EmptyHint>
          ) : (
            [...byKind.entries()].map(([kind, list]) => (
              <div key={kind}>
                <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-base-content/45">{RESOURCE_PLURAL[kind]}</h3>
                <ul className="grid gap-1.5 md:grid-cols-2">
                  {list.map((r) => (
                    <li key={r.linkId} className="flex items-center gap-2 rounded-xl border border-base-300 bg-base-100 pr-2">
                      <Link href={r.href} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 hover:text-primary">
                        <ResourceIcon kind={r.kind} emoji={r.icon} />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{r.title}</span>
                          <span className="block truncate text-xs text-base-content/50">
                            {RESOURCE_LABEL[r.kind]}
                            {r.context ? ` · ${r.context}` : ""} · {relativeDay(r.updatedAt)}
                          </span>
                        </span>
                      </Link>
                      <RemoveFromCycle linkId={r.linkId} title={r.title} />
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
        <div className="space-y-4">
          <Widget title="Ajustes e retrospectiva" Icon={Settings2}>
            <CycleEditor cycle={cycle} />
          </Widget>
          <CollaborationPanel kind="cycle" id={cycle.id} />
        </div>
      </div>
    </PageShell>
  );
}
