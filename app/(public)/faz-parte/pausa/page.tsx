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
        label="Pausa para sentir"
        title="Antes de seguir,"
        highlight="perceba."
        lead="Algumas perguntas para identificar o que você está sentindo, sem julgamento e sem resposta certa. Dá para fazer em dois minutos, entre uma partida e outra."
      >
        <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-base-300 bg-base-100 px-4 py-2 text-sm font-semibold">
          <Lock size={15} aria-hidden className="text-primary" />
          Só você lê. Nada daqui é publicado ou compartilhado com equipe, mentores ou moderação.
        </p>
      </PageIntro>
      <section aria-label="Escrita" className="px-6 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl">
          <PauseExperience signedIn={Boolean(userId)} initialPrompt={prompt} initialReflections={reflections} />
          <SupportNote className="mt-20 max-w-3xl" />
        </div>
      </section>
    </>
  );
}
