import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import "katex/dist/katex.min.css";
import "@/features/stagebook/editor/editor-palette.css";
import { LessonArticle } from "@/features/ensino/components/LessonArticle";
import { fragmentCss } from "@/features/stagebook/editor/export-document";
import { getPublicLesson } from "@/features/ensino/lib/lessons.server";

const load = cache(getPublicLesson);
type Props = { params: Promise<{ slug: string }> };

/** Quem tem o link lê; buscadores não listam. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await load((await params).slug);
  return { title: lesson?.title ?? "Aula", robots: { index: false, follow: false } };
}

export default async function LessonPage({ params }: Props) {
  const lesson = await load((await params).slug);
  if (!lesson) notFound();
  return (
    <LessonArticle
      title={lesson.title}
      byline={`${lesson.by ? `Por ${lesson.by}. ` : ""}Atualizada em ${lesson.publishedAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long", year: "numeric" })}.`}
      before={<style>{fragmentCss(".aula")}</style>}
    >
      {/* HTML gerado no servidor a partir dos nós do editor, com todo texto escapado (export-document.ts). */}
      <div className="aula" dangerouslySetInnerHTML={{ __html: lesson.html }} />
    </LessonArticle>
  );
}
