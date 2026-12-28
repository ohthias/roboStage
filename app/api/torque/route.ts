import { NextResponse } from "next/server";
import { play, today, type PlayError } from "@/features/torque/lib/daily.server";

/** As palavras mudam à meia-noite de Brasília: nada aqui pode ficar em cache. */
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const MAX_BODY = 700;

/** O dia de hoje e quantas letras tem cada modo. Nunca as palavras. */
export function GET() {
  return NextResponse.json(today(), { headers });
}

const ERRORS: Record<PlayError, { status: number; message: string }> = {
  invalid: { status: 400, message: "Tentativa inválida." },
  day: { status: 400, message: "Este jogo já acabou. Recarregue para jogar as palavras de hoje." },
  link: { status: 400, message: "Este link não está completo. Peça outro a quem enviou." },
  unknown: { status: 422, message: "Essa palavra não está na lista." },
};

export async function POST(req: Request) {
  const text = await req.text();
  let body: unknown = null;
  try {
    if (text.length <= MAX_BODY) body = JSON.parse(text);
  } catch {
    // corpo que não é JSON cai na validação
  }
  const result = play(body);
  if (result.ok) return NextResponse.json(result.reply, { headers });
  const { status, message } = ERRORS[result.error];
  return NextResponse.json({ error: result.error, message }, { status, headers });
}
