import type { Metadata } from "next";
import { Jornada } from "@/features/emotions/components/Jornada";
import { PageIntro, SupportNote } from "@/features/emotions/components/PageIntro";
import { Bloco } from "@/features/institutional/components/site/Blocos";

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
        title="O que acontece com as pessoas por trás dos robôs"
        lead="Seis experiências da jornada competitiva, na ordem que fizer sentido para você. Cada uma traz uma leitura curta, perguntas para pensar e ideias para conversar com a equipe."
      />
      <Bloco className="[&>div]:pt-4 lg:[&>div]:pt-4">
        <Jornada level={2} />
        <SupportNote className="mt-16" />
      </Bloco>
    </>
  );
}
