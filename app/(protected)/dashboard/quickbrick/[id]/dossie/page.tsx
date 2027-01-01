import { notFound } from "next/navigation";
import { unavailable } from "@/features/account/components/UnavailableArea";
import { NotebookDossier } from "@/features/quickbrick/notebook/components/NotebookDossier";
import { getNotebook, getNotebookTeamName, listDiagramContents } from "@/features/quickbrick/shared/actions";

export const metadata = { title: "Dossiê do robô · QuickBrick Studio" };

export default async function DossierPage({ params }: { params: Promise<{ id: string }> }) {
  const blocked = await unavailable("quickbrick");
  if (blocked) return blocked;

  const { id } = await params;
  const detail = await getNotebook(id);
  if (!detail) notFound();
  const [diagrams, teamName] = await Promise.all([listDiagramContents(id), getNotebookTeamName(id)]);
  return <NotebookDossier notebook={detail.notebook} photos={detail.photos} diagrams={diagrams} teamName={teamName} />;
}
