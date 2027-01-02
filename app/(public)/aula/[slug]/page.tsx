import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import "katex/dist/katex.min.css";
import "@/features/stagebook/editor/editor-palette.css";
import { LessonArticle } from "@/features/ensino/components/LessonArticle";
import { fragmentCss } from "@/features/stagebook/editor/export-document";
import { LessonReader } from "@/features/ensino/components/class/LessonReader";
import { getPublicLesson, getPublicTrail } from "@/features/ensino/lib/lessons.server";

const load = cache(getPublicLesson);
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ trilha?: string }> };

/** Quem tem o link lê; buscadores não listam. */
export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const lesson = await load((await params).slug);
  return { title: lesson?.title ?? "Aula", robots: { index: false, follow: false } };
}

export default async function LessonPage({ params, searchParams }: Props) {
  const [{ slug }, { trilha }] = await Promise.all([params, searchParams]);
  const [lesson, trail] = await Promise.all([load(slug), typeof trilha === "string" ? getPublicTrail(trilha) : null]);
  if (!lesson) notFound();
  // A trilha vem do endereço: só vale se a aula estiver mesmo nela.
  const at = trail?.lessons.findIndex((l) => l.slug === slug) ?? -1;
  const next = at >= 0 ? trail!.lessons[at + 1] : undefined;
  return (
    <LessonArticle
      title={lesson.title}
      byline={`${lesson.by ? `Por ${lesson.by}. ` : ""}Atualizada em ${lesson.publishedAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long", year: "numeric" })}.`}
      before={<style>{fragmentCss(".aula")}</style>}
    >
      <LessonReader
        key={slug}
        slug={slug}
        title={lesson.title}
        html={lesson.html}
        sections={lesson.sections}
        trail={at >= 0 ? { href: `/aula/trilha/${trail!.slug}`, title: trail!.title } : null}
        next={next ? { href: `/aula/${next.slug}?trilha=${trail!.slug}`, title: next.title } : null}
      />
    </LessonArticle>
  );
}
