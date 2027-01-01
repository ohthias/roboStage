import { ToolHeader } from "@/components/kit/ToolPage";
import { PageShell } from "@robostage/stageui";
import LessonsView from "@/features/ensino/components/LessonsView";
import { managesExams } from "@/features/ensino/lib/exams.server";
import { dayKey } from "@/lib/day";
import { listTeachingDocs, listTrails } from "@/features/ensino/lib/lessons.server";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";

export const metadata = { title: "Planos e aulas" };

export default async function PlansPage({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const scope = await resolveStagebookScope();
  const [docs, trails] = await Promise.all([listTeachingDocs(scope), listTrails(scope)]);
  return (
    <PageShell>
      <ToolHeader
        title="Planos e aulas"
        description="O plano fica com você. A aula vai para a turma: no telão, com o modo Dar aula, ou no celular, pelo link."
      />
      <LessonsView docs={docs} trails={trails} today={dayKey(new Date())} canPublish={managesExams(scope)} startOpen={!!(await searchParams).novo} />
    </PageShell>
  );
}
