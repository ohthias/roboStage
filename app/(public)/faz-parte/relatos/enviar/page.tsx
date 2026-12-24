import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubmitStoryView } from "@/features/emotions/components/SubmitStoryView";
import { sessionUserId } from "@/features/emotions/lib/access";
import { isDeclaredMinor } from "@/features/account/lib/age.server";
import { getMyStoryForEdit } from "@/features/emotions/lib/queries";
import { SUBMIT_INTRO } from "@/features/emotions/lib/content";

export const metadata: Metadata = {
  title: "Envie seu relato · Faz Parte",
  description: SUBMIT_INTRO.text,
  alternates: { canonical: "/faz-parte/relatos/enviar" },
};

type SearchParams = Promise<{ id?: string | string[] }>;

export default async function SubmitStoryPage({ searchParams }: { searchParams: SearchParams }) {
  const userId = await sessionUserId();
  if (!userId) return <SubmitStoryView signedIn={false} story={null} />;

  const raw = (await searchParams).id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  const story = id ? await getMyStoryForEdit(id) : null;
  if (id && !story) notFound();
  return <SubmitStoryView signedIn story={story} accountMinor={await isDeclaredMinor(userId)} />;
}
