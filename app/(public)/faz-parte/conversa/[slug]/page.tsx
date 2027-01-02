import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConversationPage } from "@/features/emotions/components/ConversationPage";
import { CONVERSATIONS, findConversation } from "@/features/emotions/lib/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return CONVERSATIONS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = findConversation((await params).slug);
  if (!c) return {};
  return {
    title: `${c.title.replace(/\.$/, "")} · Faz Parte`,
    description: c.share,
    alternates: { canonical: `/faz-parte/conversa/${c.slug}` },
    openGraph: { type: "article", title: c.title, description: c.share },
    twitter: { card: "summary_large_image", title: c.title, description: c.share },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const c = findConversation((await params).slug);
  if (!c) notFound();
  return <ConversationPage conversation={c} />;
}
