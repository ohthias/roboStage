import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmotionReading } from "@/features/emotions/components/EmotionReading";
import { EMOTION_THEMES, findEmotionTheme } from "@/features/emotions/lib/content";
import { listStoriesByThemes } from "@/features/emotions/lib/queries";

export const revalidate = 300;
export const dynamicParams = false;

export function generateStaticParams() {
  return EMOTION_THEMES.map((t) => ({ tema: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ tema: string }> }): Promise<Metadata> {
  const theme = findEmotionTheme((await params).tema);
  if (!theme) return {};
  return {
    title: `${theme.title} · Faz Parte`,
    description: theme.summary,
    alternates: { canonical: `/faz-parte/emocoes/${theme.slug}` },
    openGraph: { type: "article", title: theme.title, description: theme.lead },
  };
}

export default async function EmotionThemePage({ params }: { params: Promise<{ tema: string }> }) {
  const theme = findEmotionTheme((await params).tema);
  if (!theme) notFound();
  const stories = await listStoriesByThemes(theme.storyThemes, 3);
  return <EmotionReading theme={theme} stories={stories} />;
}
