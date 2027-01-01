import type { Metadata } from "next";
import { PageIntro } from "@/features/emotions/components/PageIntro";
import { Bloco } from "@/features/institutional/components/site/Blocos";
import { ConversationTags } from "@/features/emotions/components/ConversationTags";

export const metadata: Metadata = {
  title: "Continue a conversa · Faz Parte",
  description: "Textos curtos para levar para o box, para a equipe e para quem precisa ouvir.",
  alternates: { canonical: "/faz-parte/conversa" },
};

export default function ConversationsPage() {
  return (
    <>
      <PageIntro
        title="Frases curtas para conversas longas"
        lead="Para mandar para alguém da equipe, colocar no caderno ou ler de novo antes da próxima partida. Cada uma tem um link próprio."
      />
      <Bloco tom="muted" bordaTopo="torn">
        <h2 className="sr-only">As frases</h2>
        <ConversationTags />
      </Bloco>
    </>
  );
}
