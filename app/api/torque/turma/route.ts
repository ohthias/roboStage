import { NextResponse } from "next/server";
import { sealWord } from "@/features/torque/lib/class-word.server";
import { classWordError } from "@/features/torque/lib/game";

const MAX_BODY = 1000;

/** Devolve o código do link. A palavra fica só nele: nada é guardado aqui. */
export async function POST(req: Request) {
  const text = await req.text();
  let body: { word?: unknown; definition?: unknown } | null = null;
  try {
    if (text.length <= MAX_BODY) body = JSON.parse(text);
  } catch {
    // corpo que não é JSON cai na validação
  }
  if (typeof body?.word !== "string" || typeof body.definition !== "string") return NextResponse.json({ message: "Escreva a palavra." }, { status: 400 });
  const word = body.word.trim().normalize("NFC").toLowerCase();
  const definition = body.definition.trim().normalize("NFC").replace(/\s+/g, " ");
  const message = classWordError(word, definition);
  if (message) return NextResponse.json({ message }, { status: 422 });
  return NextResponse.json({ code: sealWord({ word, definition }) }, { headers: { "Cache-Control": "no-store" } });
}
