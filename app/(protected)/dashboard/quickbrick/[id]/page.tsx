import { unavailable } from "@/features/account/components/UnavailableArea";
import { notFound } from "next/navigation";
import { NotebookStudio } from "@/features/quickbrick/notebook/components/NotebookStudio";
import { getNotebook } from "@/features/quickbrick/shared/actions";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";

export const metadata = { title: "Caderno · QuickBrick Studio" };

export default async function NotebookPage({ params }: { params: Promise<{ id: string }> }) {
  const blocked = await unavailable("quickbrick");
  if (blocked) return blocked;

  const { id } = await params;
  const detail = await getNotebook(id);
  if (!detail) notFound();
  // `key` reinicia o estado local quando outro caderno é aberto.
  return (
    <>
      <TrackVisit kind="quickbrick" id={detail.notebook.id} />
      <NotebookStudio key={detail.notebook.id} detail={detail} />
    </>
  );
}
