import type { Metadata } from "next";
import { PageIntro } from "@/features/emotions/components/PageIntro";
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
        label="Continue a conversa"
        title="Frases curtas para"
        highlight="conversas longas."
        lead="Para mandar para alguém da equipe, colocar no caderno ou ler de novo antes da próxima partida. Cada uma tem um link próprio para compartilhar."
      />
      <section aria-label="Textos" className="relative isolate overflow-hidden bg-base-200/70 px-6 py-16 sm:py-24">
        <div aria-hidden="true" className="stage-dots absolute inset-0 -z-10 opacity-60" />
        <ConversationTags className="mx-auto max-w-7xl" />
      </section>
    </>
  );
}
