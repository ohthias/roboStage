import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader, PageShell } from "@robostage/stageui";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listDecisions } from "@/features/engrena/decisions/lib/decisions.server";
import { DECISION_STATUSES, DECISION_STATUS_META, type DecisionStatus } from "@/features/engrena/decisions/lib/decision-core";
import { EmptyHint, relativeDay } from "@/features/engrena/shared/components/ui";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";
import { ToolSelectBox, toolButton } from "@/components/kit";
import { ToolBadge, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";

export const metadata = { title: "Decisões · Engrena" };

export default async function DecisionsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const status = (DECISION_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as DecisionStatus) : undefined;
  const decisions = await listDecisions(await resolveStagebookScope(), { status, q: sp.q?.slice(0, 80) });

  return (
    <PageShell>
      <PageHeader
        kicker="Engrena · Decisões"
        title="Deci"
        highlight="sões"
        highlightTone="secondary"
        sticker="gear"
        stickerTone="accent"
        description="Registros de decisão: o contexto, as alternativas, o que foi escolhido e por quê. Para que a equipe de hoje — e a do ano que vem — entenda o caminho."
        actions={
          <Link href="/dashboard/engrena/decisoes/nova" className={toolButton({ variant: "primary", className: "gap-1.5" })}>
            <Plus size={16} /> Registrar decisão
          </Link>
        }
      />
      <form action="/dashboard/engrena/decisoes" className="flex flex-wrap items-end gap-2" role="search">
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Buscar</span>
          <ToolInput name="q" defaultValue={sp.q ?? ""} className="w-56" placeholder="Título, problema, justificativa…" />
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Status</span>
          <ToolSelectBox name="status" defaultValue={status ?? ""} className="w-40">
            <option value="">Todos</option>
            {DECISION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {DECISION_STATUS_META[s].label}
              </option>
            ))}
          </ToolSelectBox>
        </label>
        <ToolButton variant="secondary" type="submit">Filtrar</ToolButton>
        <Link href="/dashboard/engrena/decisoes" className={toolButton({ variant: "ghost" })}>
          Limpar
        </Link>
      </form>
      {decisions.length === 0 ? (
        <EmptyHint>
          Nenhuma decisão registrada ainda. Decisões também aparecem no Rastro quando nascem do LabTest (conclusões do tipo “decisão”).
        </EmptyHint>
      ) : (
        <ul className="grid gap-3">
          {decisions.map((d) => (
            <li key={d.id}>
              <Link href={`/dashboard/engrena/decisoes/${d.id}`} className="flex gap-3 rounded-2xl border border-base-300 bg-base-100 p-4 hover:border-[#D96936]/50">
                <ResourceIcon kind="decision" size="size-9" iconSize={16} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold">{d.title}</h2>
                    <ToolBadge className={DECISION_STATUS_META[d.status].tone}>{DECISION_STATUS_META[d.status].label}</ToolBadge>
                  </div>
                  {d.decision && <p className="mt-1 line-clamp-2 text-sm text-base-content/70">{d.decision}</p>}
                  <p className="mt-1 text-xs text-base-content/45">
                    {d.decidedOn ? new Date(`${d.decidedOn}T12:00:00`).toLocaleDateString("pt-BR") : `atualizada ${relativeDay(d.updatedAt)}`}
                    {d.people.length ? ` · ${d.people.map((p) => p.name ?? "?").join(", ")}` : ""}
                    {d.alternatives.length ? ` · ${d.alternatives.length} alternativas` : ""}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
