import { PageHeader, PageShell } from "@robostage/stageui";
import LessonsView from "@/features/ensino/components/LessonsView";
import { managesExams } from "@/features/ensino/lib/exams.server";
import { listTeachingDocs } from "@/features/ensino/lib/lessons.server";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";

export const metadata = { title: "Planos e aulas" };

export default async function PlansPage({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const scope = await resolveStagebookScope();
  return (
    <PageShell>
      <PageHeader kicker={scope.type === "team" ? "Ensino · equipe" : "Ensino · espaço pessoal"} title="Planos e " highlight="aulas" sticker="flower" description="O plano organiza a sua aula e fica com você. A aula é o que a turma lê: publique quando estiver pronta e envie o link." />
      <LessonsView docs={await listTeachingDocs(scope)} canPublish={managesExams(scope)} startOpen={!!(await searchParams).novo} />
    </PageShell>
  );
}
