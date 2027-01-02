import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { PageShell } from "@robostage/stageui";
import { db } from "@/db/client";
import { boards, calendarEvents, folders, trainingSessions } from "@/db/schema";
import ExamEditor from "@/features/ensino/components/ExamEditor";
import { ExamActions, ExamResultsView } from "@/features/ensino/components/ExamControl";
import { PhaseTag } from "@/features/ensino/components/ui";
import { examPhase } from "@/features/ensino/lib/exam-core";
import { canCreateExams, examResults, findManagedExam, managesExams } from "@/features/ensino/lib/exams.server";
import { CollaborationPanel } from "@/features/engrena/collaboration/components/collaboration-panel";
import { ConnectionsPanel } from "@/features/engrena/connections/components/connections-panel";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";
import { getResourcesTags } from "@/features/stagebook/actions/tags";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import { LiveRefresh } from "@/features/stagebook/components/live-refresh";
import { PinToggle } from "@/features/stagebook/components/pin-toggle";
import { listMilestones } from "@/features/stagebook/actions/milestones";
import { scopeWhere } from "@/features/stagebook/lib/permissions";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";

export const metadata = { title: "Prova" };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const day = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" });

/** Página do autor. Um competidor que chega por busca, bloco ou Trama vai para a página de responder. */
export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const scope = await resolveStagebookScope();
  if (!managesExams(scope)) redirect(`/dashboard/minhas-provas/${id}`);
  const exam = await findManagedExam(scope, id);
  if (!exam) notFound();

  const now = new Date();
  const soon = new Date(now.getTime() - 86_400_000);
  const draft = exam.status === "draft";
  const [canCreate, results, folderRows, boardRows, sessions, events, tagMap, goals] = await Promise.all([
    canCreateExams(scope),
    draft ? null : examResults(exam),
    db.select({ id: folders.id, name: folders.name }).from(folders).where(scopeWhere(scope, { userId: folders.userId, teamId: folders.teamId })).orderBy(asc(folders.name)),
    db.select({ id: boards.id, label: boards.name }).from(boards).where(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId })).orderBy(asc(boards.position)),
    scope.type === "team"
      ? db.select({ id: trainingSessions.id, title: trainingSessions.title, at: trainingSessions.scheduledFor }).from(trainingSessions).where(and(eq(trainingSessions.teamId, scope.teamId), ne(trainingSessions.status, "encerrada"))).orderBy(asc(trainingSessions.scheduledFor)).limit(40)
      : [],
    db.select({ id: calendarEvents.id, title: calendarEvents.title, at: calendarEvents.startAt }).from(calendarEvents).where(and(scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }), gte(calendarEvents.startAt, soon))).orderBy(asc(calendarEvents.startAt)).limit(40),
    getResourcesTags("exam", [exam.id]),
    exam.milestoneId ? listMilestones() : ([] as Awaited<ReturnType<typeof listMilestones>>),
  ]);
  const phase = examPhase(exam, now);
  const info = { id: exam.id, kind: exam.kind, title: exam.title, phase, code: phase === "encerrada" ? null : exam.code, team: !!exam.teamId, sessionId: exam.sessionId, canCreate };
  const answered = results ? results.people.length + results.running : 0;
  const mock = exam.kind === "simulado";

  return (
    <PageShell density="compact">
      <TrackVisit kind={mock ? "mock" : "exam"} id={exam.id} />
      {phase === "aberta" && <LiveRefresh />}
      <Link href={`/dashboard/ensino/${mock ? "simulados" : "provas"}`} className="inline-flex items-center gap-1 text-sm text-base-content/65 hover:text-primary">
        <ArrowLeft size={14} aria-hidden /> {mock ? "Simulados" : "Provas"}
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-base-300 pb-4">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-black tracking-tight">{exam.title}</h1>
          <p className="mt-2">
            <PhaseTag phase={phase} />
          </p>
        </div>
        <PinToggle kind="exam" resourceId={exam.id} />
      </header>

      <ExamActions exam={info} answered={answered} sessions={sessions.map((s) => ({ id: s.id, label: s.at ? `${s.title}, ${day(s.at)}` : s.title }))} events={events.map((e) => ({ id: e.id, label: `${e.title}, ${day(e.at)}` }))} />

      {results && <ExamResultsView exam={info} items={exam.items} results={results} boards={boardRows} />}

      {canCreate && exam.status !== "closed" && (
        <details open={draft} className={draft ? "[&>summary]:hidden" : "rounded-xl border border-base-300 p-4"}>
          <summary className="cursor-pointer font-semibold">Configurações</summary>
          <div className={draft ? "" : "mt-4"}>
            <ExamEditor
              key={exam.updatedAt.toISOString()}
              id={exam.id}
              kind={exam.kind}
              team={!!exam.teamId}
              live={!draft}
              folders={folderRows}
              initial={{
                title: exam.title,
                description: exam.description ?? "",
                durationMinutes: exam.durationMinutes,
                maxAttempts: exam.maxAttempts,
                shuffleQuestions: exam.shuffleQuestions,
                shuffleOptions: exam.shuffleOptions,
                reveal: exam.reveal,
                requireLogin: exam.requireLogin,
                opensAt: exam.opensAt?.toISOString() ?? null,
                closesAt: exam.closesAt?.toISOString() ?? null,
                folderId: exam.folderId,
                items: exam.items,
              }}
            />
          </div>
        </details>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <ResourceLabels kind="exam" resourceId={exam.id} initialTags={tagMap[exam.id] ?? []} initialMilestone={goals.find((m) => m.id === exam.milestoneId) ?? null} />
          <ConnectionsPanel kind={mock ? "mock" : "exam"} id={exam.id} className="rounded-xl border border-base-300 px-4 py-3" />
        </div>
        <CollaborationPanel kind={mock ? "mock" : "exam"} id={exam.id} />
      </div>
    </PageShell>
  );
}
