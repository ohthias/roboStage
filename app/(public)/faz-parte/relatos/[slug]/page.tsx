import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedStory } from "@/features/emotions/lib/queries";
import { StoryArticle } from "@/features/emotions/components/StoryArticle";
import { storyTheme } from "@/features/emotions/lib/content";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const data = await getPublishedStory((await params).slug);
  if (!data) return { title: "Relato não encontrado", robots: { index: false } };
  const { story } = data;
  return {
    title: `${story.title} · Relatos`,
    description: story.excerpt,
    alternates: { canonical: `/faz-parte/relatos/${story.slug}` },
    openGraph: {
      type: "article",
      title: story.title,
      description: story.excerpt,
      publishedTime: story.publishedAt,
      section: storyTheme(story.theme).label,
    },
  };
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const data = await getPublishedStory((await params).slug);
  if (!data) notFound();
  return <StoryArticle story={data.story} related={data.related} />;
}
