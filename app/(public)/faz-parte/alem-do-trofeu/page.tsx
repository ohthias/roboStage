import type { Metadata } from "next";
import { BeyondTrophyPage } from "@/features/emotions/components/BeyondTrophyPage";
import { listStoriesByThemes } from "@/features/emotions/lib/queries";
import { BEYOND_QUOTE } from "@/features/emotions/lib/content";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Além do troféu · Faz Parte",
  description: `${BEYOND_QUOTE} O que aprendemos com os erros, as pessoas que conhecemos e o que levamos para a vida depois da competição.`,
  alternates: { canonical: "/faz-parte/alem-do-trofeu" },
};

export default async function BeyondPage() {
  const stories = await listStoriesByThemes(["conquistas-superacao", "aprendizados-para-vida", "despedidas-encerramentos"], 4);
  return <BeyondTrophyPage stories={stories} />;
}
