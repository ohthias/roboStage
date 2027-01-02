import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModerationDetail } from "@/features/emotions/components/moderation/ModerationDetail";
import { isModerator, requireUser } from "@/features/emotions/lib/access";
import { getModerationStory } from "@/features/emotions/lib/queries";

export const metadata: Metadata = { title: "Relato · Moderação", robots: { index: false } };

export default async function ModerationStoryPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isModerator(await requireUser()))) notFound();
  const story = await getModerationStory((await params).id);
  if (!story) notFound();
  return <ModerationDetail story={story} />;
}
