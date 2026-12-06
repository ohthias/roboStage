import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ALLIANCE_STRATEGY_PATH } from "@/features/quickscout/lib/teleop-link";

type Params = {
  params: Promise<{ competicao: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = {
  title: { absolute: "Estratégia da Aliança | FTC | RoboStage" },
  alternates: { canonical: ALLIANCE_STRATEGY_PATH },
  robots: { index: false },
};

/**
 * Rota antiga do montador de estratégia do TELEOP. A ferramenta virou a
 * Estratégia da Aliança no QuickBrick Studio; links salvos (inclusive os do
 * QuickScout, com ?from=quickscout&…) continuam funcionando com os mesmos
 * parâmetros. Planos salvos pelo montador antigo neste aparelho são
 * convertidos na primeira abertura.
 */
export default async function EstrategiaPage({ params, searchParams }: Params) {
  const { competicao } = await params;
  if (competicao !== "ftc") notFound();
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) {
    if (typeof v === "string") query.set(k, v);
    else if (Array.isArray(v) && v[0]) query.set(k, v[0]);
  }
  const qs = query.toString();
  permanentRedirect(qs ? `${ALLIANCE_STRATEGY_PATH}?${qs}` : ALLIANCE_STRATEGY_PATH);
}
