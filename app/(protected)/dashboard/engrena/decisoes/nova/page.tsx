import { PageHeader, PageShell } from "@/components/stage";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { decisionPeople } from "@/features/engrena/decisions/lib/decisions.server";
import { DecisionForm, EMPTY_DECISION } from "@/features/engrena/decisions/components/decision-form";
import { resolveRef } from "@/features/engrena/shared/lib/resources.server";
import { isResourceKind, RESOURCE_LABEL } from "@/features/engrena/shared/resources";

export const metadata = { title: "Registrar decisão · Engrena" };

/** `?sobre=tipo:id` liga a decisão ao recurso de onde ela nasceu. */
export default async function NewDecisionPage({ searchParams }: { searchParams: Promise<{ sobre?: string }> }) {
  const { sobre } = await searchParams;
  const scope = await resolveStagebookScope();
  const people = await decisionPeople(scope);
  const [kind, id] = (sobre ?? "").split(":");
  const about = isResourceKind(kind) && /^[0-9a-f-]{36}$/i.test(id ?? "") ? await resolveRef(scope, kind, id) : null;

  return (
    <PageShell>
      <PageHeader
        kicker="Engrena · Decisões"
        title="Registrar "
        highlight="decisão"
        sticker={false}
        description={about ? `Sobre ${RESOURCE_LABEL[about.kind].toLowerCase()} “${about.title}”: a decisão já nasce conectada a ele.` : "Preencha o que fizer sentido: só o título é obrigatório."}
      />
      <DecisionForm initial={{ ...EMPTY_DECISION, participants: [scope.userId], decidedOn: new Date().toISOString().slice(0, 10) }} people={people} about={about ? { kind: about.kind, id: about.id } : undefined} />
    </PageShell>
  );
}
