import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "katex/dist/katex.min.css";
import "@/features/stagebook/editor/editor-palette.css";
import "@/features/ensino/components/class/slides.css";
import { Presenter } from "@/features/ensino/components/class/Presenter";
import { SlideSheet } from "@/features/ensino/components/class/SlideDeck";
import { managesExams } from "@/features/ensino/lib/exams.server";
import { getPresentation } from "@/features/ensino/lib/lessons.server";
import { requireOnboardingComplete } from "@/features/onboarding/lib/status";
import { fragmentCss } from "@/features/stagebook/editor/export-document";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";

export const metadata: Metadata = { title: "Dar aula" };

/** Fora do painel de propósito: no telão não aparece menu, aviso nem nome de equipe. */
export default async function PresentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ visao?: string }> }) {
  await requireOnboardingComplete();
  const [{ id }, { visao }, scope] = await Promise.all([params, searchParams, resolveStagebookScope()]);
  const lesson = await getPresentation(scope, id);
  if (!lesson) notFound();
  return (
    <>
      <style>{fragmentCss(".aula")}</style>
      {visao === "slides" ? <SlideSheet lesson={lesson} /> : <Presenter lesson={lesson} view={visao === "professor" ? "professor" : "telao"} canGoLive={managesExams(scope)} />}
    </>
  );
}
