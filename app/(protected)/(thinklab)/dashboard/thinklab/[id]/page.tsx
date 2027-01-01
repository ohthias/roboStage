import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAccountAccess } from "@/features/account/lib/capabilities.server";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";
import { requireOnboardingComplete } from "@/features/onboarding/lib/status";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { getThinkLabById } from "@/features/thinklab/actions/thinklab";
import { Editor } from "@/features/thinklab/components/Editor";
import { readBoard } from "@/features/thinklab/lib/board";
import { myLeagueKeys } from "@/features/thinklab/lib/my-leagues";

export const metadata: Metadata = { title: "ThinkLab" };

export default async function ThinkLabEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireOnboardingComplete();
  // Endereço que nem id é: página não encontrada, e não erro.
  const found = await getThinkLabById(id).catch((error: unknown) => {
    if (error instanceof ValidationError) return undefined;
    throw error;
  });
  if (!found) notFound();
  const { userId } = await resolveStagebookScope();
  const [{ capabilities }, leagues] = await Promise.all([getAccountAccess(userId), myLeagueKeys(userId)]);
  return (
    <>
      <TrackVisit kind="thinklab" id={id} />
      <Editor key={id} id={id} name={found.name} board={readBoard(found.config)} version={found.updatedAt.toISOString()} canUseLabTest={capabilities.labtest} leagues={leagues} />
    </>
  );
}
