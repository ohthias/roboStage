import type { Metadata } from "next";
import { MyStoriesView } from "@/features/emotions/components/MyStoriesView";
import { isModerator, sessionUserId } from "@/features/emotions/lib/access";
import { listMyStories } from "@/features/emotions/lib/queries";

export const metadata: Metadata = {
  title: "Meus relatos · Faz Parte",
  robots: { index: false },
};

export default async function MyStoriesPage() {
  const userId = await sessionUserId();
  if (!userId) return <MyStoriesView signedIn={false} stories={[]} moderator={false} />;
  const [stories, moderator] = await Promise.all([listMyStories(), isModerator(userId)]);
  return <MyStoriesView signedIn stories={stories} moderator={moderator} />;
}
