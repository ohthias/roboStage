import type { Metadata } from "next";
import { TorquePage } from "@/features/torque/components/TorquePage";
import { WordList } from "@/features/torque/components/WordList";
import { pastWords } from "@/features/torque/lib/daily.server";

/** A lista cresce à meia-noite. */
export const dynamic = "force-dynamic";

const title = "Palavras que já saíram no Torque";
const description = "Os termos de robótica dos dias anteriores do Torque, com a definição de cada um.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/torque/palavras" },
  openGraph: { title: `${title} | RoboStage`, description, url: "/torque/palavras", type: "website" },
};

export default function Page() {
  return (
    <TorquePage path="/torque/palavras" title="Palavras que já saíram" intro="Os termos de todos os modos até ontem. A data é a da última vez em que a palavra apareceu.">
      <WordList words={pastWords()} />
    </TorquePage>
  );
}
