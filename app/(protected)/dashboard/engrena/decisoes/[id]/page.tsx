import Link from "next/link";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { notFound } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { requireUuid } from "@/features/stagebook/lib/validation";
import { decisionPeople, getDecision } from "@/features/engrena/decisions/lib/decisions.server";
import { DECISION_STATUS_META } from "@/features/engrena/decisions/lib/decision-core";
import { DecisionForm } from "@/features/engrena/decisions/components/decision-form";
import { ConnectionsPanel } from "@/features/engrena/connections/components/connections-panel";
import { CollaborationPanel } from "@/features/engrena/collaboration/components/collaboration-panel";
import { EngrenaKicker } from "@/features/engrena/shared/components/ui";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";
import { ToolBadge } from "@robostage/stageui/tool/Tool";

export default async function DecisionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    requireUuid(id);
  } catch {
    notFound();
  }
  const scope = await resolveStagebookScope();
  const [d, people] = await Promise.all([getDecision(scope, id), decisionPeople(scope)]);
  if (!d) notFound();
  const canDelete = scope.type === "personal" || canDeleteResource(scope.role, d.createdBy, scope.userId);

  const section = (title: string, body: string | null) =>
    body ? (
      <section>
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-base-content/45">{title}</h2>
        <p className="whitespace-pre-line text-sm leading-relaxed">{body}</p>
      </section>
    ) : null;

  return (
    <PageShell density="compact">
      <TrackVisit kind="decision" id={d.id} />
      <Link href="/dashboard/engrena/decisoes" className="inline-flex items-center gap-1 text-xs text-base-content/55 hover:text-primary">
        <ArrowLeft size={12} /> Decisões
      </Link>
      <header className="border-b border-base-300 pb-5">
        <EngrenaKicker>Registro de decisão</EngrenaKicker>
        <h1 className="mt-1 text-3xl font-black tracking-tight">{d.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-base-content/55">
          <ToolBadge className={DECISION_STATUS_META[d.status].tone}>{DECISION_STATUS_META[d.status].label}</ToolBadge>
          {d.decidedOn && <span>{new Date(`${d.decidedOn}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}</span>}
          {d.people.length > 0 && <span>· {d.people.map((p) => p.name ?? "?").join(", ")}</span>}
        </p>
      </header>

      <article className="stage-paper grid gap-5 rounded-2xl border border-base-300 bg-base-100 p-5">
        {section("Contexto", d.context)}
        {section("Problema", d.problem)}
        {d.alternatives.length > 0 && (
          <section>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-base-content/45">Alternativas</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {d.alternatives.map((a) => (
                <li key={a.id} className={`rounded-xl border p-3 text-sm ${a.chosen ? "border-success/60 bg-success/5" : "border-base-300"}`}>
                  <p className="flex items-center gap-1.5 font-semibold">
                    {a.chosen && <Check size={14} className="text-success" aria-label="escolhida" />} {a.title}
                  </p>
                  {a.pros && <p className="mt-1 text-xs"><b className="text-success">Prós:</b> {a.pros}</p>}
                  {a.cons && <p className="mt-0.5 text-xs"><b className="text-error">Contras:</b> {a.cons}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {section("Decisão", d.decision)}
        {section("Justificativa", d.justification)}
        {section("Evidências", d.evidence)}
      </article>

      <ConnectionsPanel kind="decision" id={d.id} className="rounded-xl border border-base-300 px-4 py-3" />
      <CollaborationPanel kind="decision" id={d.id} />

      <details className="rounded-2xl border border-base-300 bg-base-100 p-4">
        <summary className="cursor-pointer text-sm font-semibold">Editar registro</summary>
        <div className="mt-4">
          <DecisionForm
            id={d.id}
            canDelete={canDelete}
            people={people}
            initial={{
              title: d.title,
              status: d.status,
              context: d.context ?? "",
              problem: d.problem ?? "",
              alternatives: d.alternatives,
              decision: d.decision ?? "",
              justification: d.justification ?? "",
              evidence: d.evidence ?? "",
              participants: d.participants,
              decidedOn: d.decidedOn ?? "",
            }}
          />
        </div>
      </details>
    </PageShell>
  );
}
