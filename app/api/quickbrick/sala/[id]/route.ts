import { requireRoom, roomState } from "@/features/quickbrick/room/lib/room.server";
import { ROOM_PARTS } from "@/features/quickbrick/room/lib/room";
import { StagebookAuthError } from "@/features/stagebook/lib/scope-errors";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { describeError } from "@/lib/security/log";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

/** GET /api/quickbrick/sala/[id]?robot=3&program=1: lugares e o que mudou desde essas versões. Só membros da equipe. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const query = new URL(req.url).searchParams;
    const known = Object.fromEntries(ROOM_PARTS.map((p) => [p, Math.max(0, Number(query.get(p)) || 0)]));
    return Response.json(await roomState(await requireRoom((await params).id), known), { headers });
  } catch (error) {
    if (error instanceof StagebookAuthError || error instanceof ValidationError) return Response.json({ error: error.message }, { status: 404, headers });
    console.error("[sala] não abriu:", describeError(error));
    return Response.json({ error: "Não foi possível falar com a sala agora." }, { status: 500, headers });
  }
}
