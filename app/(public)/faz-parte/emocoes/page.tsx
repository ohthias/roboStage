import type { Metadata } from "next";
import { PageIntro } from "@/features/emotions/components/PageIntro";
import { ThemeIndex } from "@/features/emotions/components/ThemeIndex";

export const metadata: Metadata = {
  title: "Emoções · Faz Parte",
  description:
    "A pressão de competir, a frustração do resultado, o medo de não ser suficiente, a convivência, a alegria de pertencer e a vontade de continuar.",
  alternates: { canonical: "/faz-parte/emocoes" },
};

export default function EmotionsPage() {
  return (
    <>
      <PageIntro
        label="Por trás da competição"
        title="O que acontece com as pessoas"
        highlight="por trás dos robôs."
        lead="Seis experiências da jornada competitiva. Leia na ordem que fizer sentido para você: cada uma traz uma leitura curta, perguntas para pensar e ideias para conversar com a equipe."
      />
      <section aria-label="Temas" className="px-6 py-16 sm:py-24">
        <ThemeIndex detailed className="mx-auto max-w-7xl" />
      </section>
    </>
  );
}
