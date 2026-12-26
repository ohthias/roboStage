import { unavailable } from "@/features/account/components/UnavailableArea";
import { CompetitiveHub } from "@/features/labtest/components/competitive/CompetitiveHub";
import { listTests } from "@/features/labtest/actions/create";
import { getCompetitiveAccess } from "@/features/labtest/competitions/access.server";

export const metadata = { title: "Competitivo · LabTest" };

export default async function CompetitivePage({ searchParams }: { searchParams: Promise<{ competicao?: string | string[] }> }) {
  const blocked = await unavailable("labtest");
  if (blocked) return blocked;

  const [tests, params, access] = await Promise.all([listTests(), searchParams, getCompetitiveAccess()]);
  const selected = typeof params.competicao === "string" ? params.competicao : null;
  return <CompetitiveHub tests={tests.filter((t) => t.mode === "runs")} selected={selected} access={access} />;
}
