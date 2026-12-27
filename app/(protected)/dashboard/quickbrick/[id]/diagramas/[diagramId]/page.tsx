import { unavailable } from "@/features/account/components/UnavailableArea";
import { notFound } from "next/navigation";
import { DiagramEditor } from "@/features/quickbrick/notebook/components/DiagramEditor";
import { getDiagram } from "@/features/quickbrick/shared/actions";

export const metadata = { title: "Diagrama · QuickBrick Studio" };

export default async function DiagramPage({
  params,
}: {
  params: Promise<{ id: string; diagramId: string }>;
}) {
  const blocked = await unavailable("quickbrick");
  if (blocked) return blocked;

  const { id, diagramId } = await params;
  const diagram = await getDiagram(diagramId);
  if (!diagram || diagram.notebookId !== id) notFound();
  // `key` recria o editor se outro diagrama for aberto na mesma rota.
  return (
    <>
      {/* O plano da rodada já tem o próprio título. */}
      {diagram.kind !== "plano-rodada" && <h1 className="sr-only">{diagram.title}</h1>}
      <DiagramEditor key={diagram.id} diagram={diagram} />
    </>
  );
}
