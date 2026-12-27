import { asc } from "drizzle-orm";
import { PageHeader, PageShell } from "@robostage/stageui";
import { db } from "@/db/client";
import { folders } from "@/db/schema";
import { unavailable } from "@/features/account/components/UnavailableArea";
import { StaffOnly } from "@/features/ensino/components/ExamListPage";
import QuestionBank from "@/features/ensino/components/QuestionBank";
import { canCreateExams, listQuestions, managesExams } from "@/features/ensino/lib/exams.server";
import { listMilestones } from "@/features/stagebook/actions/milestones";
import { getResourcesTags } from "@/features/stagebook/actions/tags";
import { scopeWhere } from "@/features/stagebook/lib/permissions";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";

export const metadata = { title: "Banco de questões" };

export default async function QuestionsPage({ searchParams }: { searchParams: Promise<{ novo?: string; questao?: string }> }) {
  const sp = await searchParams;
  const scope = await resolveStagebookScope();
  if (!managesExams(scope)) return <StaffOnly />;
  const [rows, canCreate, folderRows, goals] = await Promise.all([
    listQuestions(scope),
    canCreateExams(scope),
    db.select({ id: folders.id, name: folders.name }).from(folders).where(scopeWhere(scope, { userId: folders.userId, teamId: folders.teamId })).orderBy(asc(folders.name)),
    listMilestones(),
  ]);
  if (!canCreate && !rows.length) {
    const blocked = await unavailable("exams.create");
    if (blocked) return blocked;
  }
  const tags = await getResourcesTags("question", rows.map((r) => r.id));
  return (
    <PageShell>
      <PageHeader kicker={scope.type === "team" ? "Ensino · equipe" : "Ensino · espaço pessoal"} title="Banco de " highlight="questões" sticker="sparkle" description={scope.type === "team" ? "As questões da equipe, com gabarito. Só técnicos e mentores veem." : "As suas questões, com gabarito. Só você vê."} />
      <QuestionBank
        key={sp.questao ?? "lista"}
        canCreate={canCreate}
        startNew={!!sp.novo}
        openId={sp.questao ?? null}
        folders={folderRows}
        questions={rows.map((r) => ({
          id: r.id,
          theme: r.theme,
          difficulty: r.difficulty,
          statement: r.statement,
          ...(r.code ? { code: r.code } : {}),
          options: r.options,
          correct: r.correct,
          explanation: r.explanation,
          folderId: r.folderId,
          tags: tags[r.id] ?? [],
          milestone: goals.find((m) => m.id === r.milestoneId) ?? null,
        }))}
      />
    </PageShell>
  );
}
