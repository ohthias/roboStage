import { notFound } from "next/navigation";
import { getBoardDetail, listTeamMembersForAssignment } from "@/features/stagebook/kanban/actions/board";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { BoardView } from "@/features/stagebook/kanban/components/board-view";
import { getBoardSignals } from "@/features/stagebook/kanban/actions/card-extras";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";

export default async function BoardPage({
  params,
}: {
  params: Promise<{ boardId: string }>;
}) {
  const { boardId } = await params;

  let detail;
  try {
    detail = await getBoardDetail(boardId);
  } catch (error) {
    if (error instanceof Error && error.message === "Board não encontrado.") {
      notFound();
    }
    throw error;
  }

  const scope = await resolveStagebookScope();
  const [teamMembers, signals] = await Promise.all([
    scope.type === "team" ? listTeamMembersForAssignment(scope.teamId) : Promise.resolve([]),
    getBoardSignals(boardId),
  ]);

  return (
    <>
    <TrackVisit kind="board" id={boardId} />
    <BoardView
      boardId={boardId}
      boardName={detail.board.name}
      boardDescription={detail.board.description}
      boardIcon={detail.board.icon}
      columns={detail.columns}
      cards={detail.cards.map((c) => ({ ...c, dueAt: c.dueAt ? c.dueAt.toISOString() : null, completedAt: c.completedAt ? c.completedAt.toISOString() : null }))}
      assignees={detail.assignees}
      cardTags={detail.cardTags}
      allTags={detail.allTags}
      milestones={detail.milestones}
      teamMembers={teamMembers}
      isTeamScope={scope.type === "team"}
      canManageLabels={scope.type === "personal" || scope.role === "owner" || scope.role === "mentor"}
      signals={signals}
      currentUserId={scope.userId}
    />
    </>
  );
}
