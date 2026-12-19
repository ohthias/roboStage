import { NextResponse } from "next/server";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { StagebookAuthError } from "@/features/stagebook/lib/scope-errors";
import { getBlock } from "@/features/engrena/integrations/blocks.server";

/**
 * Bloco de um recurso no espaço ativo (contrato em
 * features/engrena/integrations/blocks.ts). Base para o Bora! e integrações.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "id inválido" }, { status: 400 });
  try {
    const block = await getBlock(await resolveStagebookScope(), kind, id);
    if (!block) return NextResponse.json({ error: "não encontrado" }, { status: 404 });
    return NextResponse.json(block, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof StagebookAuthError) return NextResponse.json({ error: "não autenticado" }, { status: 401 });
    throw error;
  }
}
