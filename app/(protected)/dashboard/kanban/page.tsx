import { listBoardStats, listBoards } from "@/features/stagebook/kanban/actions/boards";
import { BoardList } from "@/features/stagebook/kanban/components/board-list";

export default async function KanbanPage() {
  const boards = await listBoards();
  const stats = await listBoardStats(boards.map((b) => b.id));

  return (
    <div className="bg-base-100">
      <BoardList
        boards={boards.map((b) => ({
          id: b.id,
          name: b.name,
          description: b.description,
          icon: b.icon,
          total: stats[b.id]?.total ?? 0,
          done: stats[b.id]?.done ?? 0,
          overdue: stats[b.id]?.overdue ?? 0,
        }))}
      />
    </div>
  );
}
