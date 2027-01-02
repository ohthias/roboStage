import { NextResponse } from "next/server";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { StagebookAuthError } from "@/features/stagebook/lib/scope-errors";
import { getCollection } from "@/features/engrena/integrations/collections.server";

/** Coleção de blocos de um projeto, ciclo ou recurso + conexões (Bora!). */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "id inválido" }, { status: 400 });
  try {
    const collection = await getCollection(await resolveStagebookScope(), kind, id);
    if (!collection) return NextResponse.json({ error: "não encontrado" }, { status: 404 });
    return NextResponse.json(collection, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof StagebookAuthError) return NextResponse.json({ error: "não autenticado" }, { status: 401 });
    throw error;
  }
}
