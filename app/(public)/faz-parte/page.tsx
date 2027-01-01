import type { Metadata } from "next";
import { ButtonLink } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { Chegada } from "@/features/emotions/components/home/Chegada";
import { BeyondTeaser, Closing, ConversationStrip, PauseTeaser, StoriesTeaser } from "@/features/emotions/components/home/HomeSections";
import { Jornada } from "@/features/emotions/components/Jornada";
import { Bloco, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { listRecentStories } from "@/features/emotions/lib/queries";
import { EET_HERO, EET_TAGLINE, eetHref } from "@/features/emotions/lib/content";

/** Os relatos novos entram na hora da publicação (revalidatePath) ou, no máximo, em 5 minutos. */
export const revalidate = 300;

const TITLE = `Faz Parte. ${EET_TAGLINE}`;
const DESCRIPTION = `${EET_HERO.subtitle} O Faz Parte é um espaço de reflexão e de histórias sobre a dimensão emocional da robótica competitiva.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["Faz Parte", "sentir faz parte da jornada", "emoções", "robótica competitiva", "relatos", "equipes de robótica", "FLL", "OBR", "FTC"],
  openGraph: { type: "website", title: `${TITLE} | RoboStage`, description: DESCRIPTION, url: "/faz-parte" },
  twitter: { card: "summary_large_image", title: `${TITLE} | RoboStage`, description: DESCRIPTION },
};

export default async function EveryEmotionsTogetherPage() {
  const stories = await listRecentStories(3);
  return (
    <>
      <Topo
        title={
          <>
            Sentir também <span className="text-primary">faz parte</span>
          </>
        }
        lead={`${EET_HERO.subtitle} Aqui há textos para ler, perguntas para responder só para você e histórias de outras equipes.`}
        actions={
          <>
            <ButtonLink href={eetHref.submit} size="lg">Contar a minha história</ButtonLink>
            <TextLink href={eetHref.stories} variant="action" className="min-h-11">Ler relatos</TextLink>
          </>
        }
        aside={<Chegada />}
      />
      <Bloco id="por-tras" className="scroll-mt-28">
        <Titulo className="mb-16" lead="Seis experiências que quase toda pessoa da robótica competitiva já viveu. Cada uma tem um texto, perguntas e ideias para conversar com a equipe.">
          O que a pontuação não mostra
        </Titulo>
        <Jornada />
      </Bloco>
      <PauseTeaser />
      <StoriesTeaser stories={stories} />
      <BeyondTeaser />
      <ConversationStrip />
      <Closing />
    </>
  );
}
