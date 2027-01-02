import { eetOgImage, OG_SIZE } from "@/features/emotions/lib/og";
import { CONVERSATIONS, findConversation } from "@/features/emotions/lib/content";

export const alt = "Continue a conversa — Faz Parte";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return CONVERSATIONS.map((c) => ({ slug: c.slug }));
}

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const c = findConversation((await params).slug);
  return eetOgImage({ kicker: "/ CONTINUE A CONVERSA", title: c?.title ?? "Continue a conversa.", footer: "robostage.com.br" });
}
