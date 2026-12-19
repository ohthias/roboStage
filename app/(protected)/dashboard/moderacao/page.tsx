import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModerationQueue } from "@/features/emotions/components/moderation/ModerationQueue";
import { isModerator, requireUser } from "@/features/emotions/lib/access";
import { listModerationQueue } from "@/features/emotions/lib/queries";
import { STORY_STATUSES, type StoryStatus } from "@/features/emotions/lib/story-rules";

export const metadata: Metadata = { title: "Moderação de relatos", robots: { index: false } };

type SearchParams = Promise<{ status?: string | string[] }>;

const FILTERS = ["all", "requests", ...STORY_STATUSES.filter((s) => s !== "draft")] as const;
type Filter = (typeof FILTERS)[number];

export default async function ModerationPage({ searchParams }: { searchParams: SearchParams }) {
  // Fora da moderação a área nem existe: 404, sem revelar que há algo aqui.
  if (!(await isModerator(await requireUser()))) notFound();
  const raw = (await searchParams).status;
  const value = Array.isArray(raw) ? raw[0] : raw;
  const filter: Filter = (FILTERS as readonly string[]).includes(value ?? "") ? (value as Filter) : "all";
  const { items, counts } = await listModerationQueue(filter as StoryStatus | "requests" | "all");
  return <ModerationQueue items={items} counts={counts} filter={filter} />;
}
