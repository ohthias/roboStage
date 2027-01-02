import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { LessonArticle } from "@/features/ensino/components/LessonArticle";
import { TrailList } from "@/features/ensino/components/class/TrailList";
import { getPublicTrail } from "@/features/ensino/lib/lessons.server";

const load = cache(getPublicTrail);
type Props = { params: Promise<{ slug: string }> };

/** Quem tem o link lê; buscadores não listam. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const trail = await load((await params).slug);
  return { title: trail?.title ?? "Trilha", robots: { index: false, follow: false } };
}

export default async function TrailPage({ params }: Props) {
  const trail = await load((await params).slug);
  if (!trail) notFound();
  return (
    <LessonArticle title={trail.title} byline={trail.description ?? "Aulas em sequência. Comece pela primeira e siga a linha."}>
      <TrailList trail={trail} />
    </LessonArticle>
  );
}
