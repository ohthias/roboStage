import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { PageIntro, SupportNote } from "@/features/emotions/components/PageIntro";
import { PauseExperience } from "@/features/emotions/components/PauseExperience";
import { sessionUserId } from "@/features/emotions/lib/access";
import { listMyReflections } from "@/features/emotions/lib/queries";

export const metadata: Metadata = {
  title: "Pausa para sentir · Faz Parte",
  description: "Perguntas sem resposta certa para identificar o que você está sentindo. O que você escreve fica guardado só para você.",
  alternates: { canonical: "/faz-parte/pausa" },
};

type SearchParams = Promise<{ pergunta?: string | string[] }>;

export default async function PausePage({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).pergunta;
  const prompt = (Array.isArray(raw) ? raw[0] : raw) ?? null;
  const userId = await sessionUserId();
  const reflections = userId ? await listMyReflections() : [];

  return (
    <>
      <PageIntro
        title="Antes de seguir, perceba"
        lead="Algumas perguntas para identificar o que você está sentindo, sem julgamento e sem resposta certa. Dá para fazer em dois minutos, entre uma partida e outra."
      >
        <p className="mt-7 flex max-w-2xl items-start gap-3 text-lg font-bold leading-7">
          <Lock size={20} aria-hidden className="mt-1 shrink-0" />
          Só você lê. Nada daqui é publicado ou compartilhado com equipe, mentores ou moderação.
        </p>
      </PageIntro>
      <section aria-label="Escrita" className="px-6 pb-20 lg:pb-28">
        <div className="mx-auto max-w-7xl">
          <PauseExperience signedIn={Boolean(userId)} initialPrompt={prompt} initialReflections={reflections} />
          <SupportNote className="mt-24" />
        </div>
      </section>
    </>
  );
}
