import Link from "next/link";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { and, eq, ne } from "drizzle-orm";
import { ArrowLeft, SearchX, ShieldAlert } from "lucide-react";
import { db } from "@/db/client";
import { exams, teams } from "@/db/schema";
import { PhaseTag } from "@/features/ensino/components/ui";
import { examPhase } from "@/features/ensino/lib/exam-core";
import { requireStagebookAccess, StagebookAuthError } from "@/features/stagebook/lib/scope";
import { canEditRoster, roleCan } from "@/features/stagebook/lib/team-permissions";
import { getTeamMembers } from "@/features/stagebook/lib/team-queries";
import { getTrainingSessionDetail } from "@/features/stagebook/lib/training-queries";
import { LiveRefresh } from "@/features/stagebook/components/live-refresh";
import { SessionView } from "@/features/stagebook/team/components/session/session-view";
import { toolButton } from "@/components/kit";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Página de uma sessão de treino/competição: presença, escala, execuções e resumo. */
export default async function TrainingSessionPage({
  params,
}: {
  params: Promise<{ id: string; sessionId: string }>;
}) {
  const { id, sessionId } = await params;
  if (!UUID_RE.test(id) || !UUID_RE.test(sessionId)) return <NotFound teamId={null} />;

  let scope;
  try {
    scope = await requireStagebookAccess(id);
  } catch (error) {
    if (error instanceof StagebookAuthError) return <NoAccess />;
    throw error;
  }
  if (scope.type !== "team") return <NoAccess />;

  const [detail, members, team, sessionExams] = await Promise.all([
    getTrainingSessionDetail(scope.teamId, sessionId),
    getTeamMembers(scope.teamId, scope.role),
    db
      .select({ name: teams.name })
      .from(teams)
      .where(eq(teams.id, scope.teamId))
      .limit(1)
      .then((rows) => rows[0]),
    db
      .select({ id: exams.id, title: exams.title, status: exams.status, opensAt: exams.opensAt, closesAt: exams.closesAt })
      .from(exams)
      .where(and(eq(exams.sessionId, sessionId), eq(exams.teamId, scope.teamId), roleCan(scope.role, "exam.manage") ? undefined : ne(exams.status, "draft"))),
  ]);
  if (!detail) return <NotFound teamId={scope.teamId} />;

  return (
    <PageShell width="full" density="compact">
      {detail.session.status !== "encerrada" && <LiveRefresh />}
      <div className="breadcrumbs mb-3 text-sm">
        <ul>
          <li>
            <Link href={`/dashboard/team/${scope.teamId}`}>{team?.name ?? "Equipe"}</Link>
          </li>
          <li>
            <Link href={`/dashboard/team/${scope.teamId}?tab=treinos`}>Treinos</Link>
          </li>
          <li className="max-w-[16rem] truncate">{detail.session.title}</li>
        </ul>
      </div>
      {sessionExams.length > 0 && (
        <section aria-label="Provas deste treino" className="mb-4 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-4">
          <h2 className="font-bold">Provas deste treino</h2>
          <ul className="mt-2 space-y-2">
            {sessionExams.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/dashboard/ensino/provas/${e.id}`} className="font-medium hover:text-primary">
                  {e.title}
                </Link>
                <PhaseTag phase={examPhase(e, new Date())} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <SessionView
        detail={detail}
        members={members.map((m) => ({ userId: m.userId, name: m.name, avatarUrl: m.avatarUrl }))}
        viewerId={scope.userId}
        canDelete={detail.session.createdBy === scope.userId || roleCan(scope.role, "session.delete.any")}
        canEditRoster={canEditRoster(scope.role, detail.session.kind)}
        canChangeKindToCompetition={roleCan(scope.role, "roster.manage")}
      />
    </PageShell>
  );
}

function NoAccess() {
  return (
    <div className="mx-auto flex flex-col items-center px-4 py-20 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-error/10 text-error">
        <ShieldAlert size={24} />
      </span>
      <h1 className="text-lg font-bold">Sem acesso a esta equipe</h1>
      <p className="mt-2 text-sm text-base-content/60">Ou essa equipe não existe, ou você não é mais membro dela.</p>
    </div>
  );
}

function NotFound({ teamId }: { teamId: string | null }) {
  return (
    <div className="mx-auto flex flex-col items-center px-4 py-20 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-base-200 text-base-content/50">
        <SearchX size={24} />
      </span>
      <h1 className="text-lg font-bold">Sessão não encontrada</h1>
      <p className="mt-2 text-sm text-base-content/60">Ela pode ter sido excluída.</p>
      {teamId && (
        <Link href={`/dashboard/team/${teamId}?tab=treinos`} className={toolButton({ variant: "ghost", className: "mt-4 gap-1.5" })}>
          <ArrowLeft size={14} /> Voltar aos treinos
        </Link>
      )}
    </div>
  );
}
