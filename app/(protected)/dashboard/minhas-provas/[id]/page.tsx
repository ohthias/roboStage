import Link from "next/link";
import { SearchX } from "lucide-react";
import { PageShell, ToolEmpty } from "@robostage/stageui";
import { toolButton } from "@/components/kit";
import { openExam } from "@/features/ensino/actions/answer";
import ExamRunner from "@/features/ensino/components/ExamRunner";

export const metadata = { title: "Prova" };

export default async function AnswerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await openExam({ id });
  return (
    <PageShell density="compact">
      {r.ok ? (
        <ExamRunner initial={r.data} entry={{ id }} guide="/dashboard/minhas-provas" />
      ) : (
        <ToolEmpty
          icon={<SearchX />}
          title="Prova não encontrada"
          description="Ela pode ter sido apagada, voltado para rascunho ou ser de uma equipe da qual você não faz parte."
          action={
            <Link href="/dashboard/minhas-provas" className={toolButton({ variant: "primary" })}>
              Minhas provas
            </Link>
          }
        />
      )}
    </PageShell>
  );
}
