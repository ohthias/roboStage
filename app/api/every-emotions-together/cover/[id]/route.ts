import { NextResponse } from "next/server";
import { serveStoryCover } from "@/features/emotions/lib/cover-route";

/** Capa de um relato: redireciona para uma URL temporária do R2 (bucket privado). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await serveStoryCover(id);
  if (!result) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(result.url, {
    status: 302,
    headers: { "Cache-Control": result.public ? "public, max-age=600" : "private, no-store" },
  });
}
