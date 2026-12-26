import { NextResponse } from "next/server";
import { play, today } from "@/features/torque/lib/daily.server";

/** A palavra muda à meia-noite de Brasília: nada aqui pode ficar em cache. */
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const MAX_BODY = 500;

/** o jogo de hoje: dia, número e quantidade de letras, nunca a palavra */
export function GET() {
  return NextResponse.json(today(), { headers });
}

const MESSAGES = {
  invalid: "Tentativa inválida.",
  day: "Este jogo já acabou. Recarregue para jogar a palavra de hoje.",
  unknown: "Essa palavra não está na lista.",
} as const;

export async function POST(req: Request) {
  const text = await req.text();
  let body: unknown = null;
  try {
    if (text.length <= MAX_BODY) body = JSON.parse(text);
  } catch {
    // cai na validação
  }
  const r = play(body);
  if (r.ok) return NextResponse.json(r.reply, { headers });
  return NextResponse.json({ error: r.error, message: MESSAGES[r.error] }, { status: r.error === "unknown" ? 422 : 400, headers });
}
