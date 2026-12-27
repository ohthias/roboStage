import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import "katex/dist/katex.min.css";
import "@/features/stagebook/editor/editor-palette.css";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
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
    <>
      <Navbar />
      <main id="conteudo" className="bg-base-200/40 px-4 pb-20 pt-8">
        <style>{fragmentCss(".aula")}</style>
        <article data-theme="light" className="mx-auto max-w-3xl rounded-tl-3xl rounded-br-3xl border border-base-300 bg-white [color-scheme:light] px-5 py-8 text-neutral-900 sm:px-12 sm:py-12">
          <h1 className="stage-display break-words text-4xl leading-tight sm:text-5xl">{lesson.title}</h1>
          <p className="mb-8 mt-3 text-sm text-neutral-600">
            {lesson.by ? `Por ${lesson.by}. ` : ""}Atualizada em {lesson.publishedAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long", year: "numeric" })}.
          </p>
          {/* HTML gerado no servidor a partir dos nós do editor, com todo texto escapado (export-document.ts). */}
          <div className="aula" dangerouslySetInnerHTML={{ __html: lesson.html }} />
        </article>
      </main>
      <Footer />
    </>
  );
}
