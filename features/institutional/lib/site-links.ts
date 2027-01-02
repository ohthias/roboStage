/** Endereços do RoboStage fora deste site. Mude aqui, não nas páginas. */
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";

export const EXTERNAL_LINKS = {
  github: "https://github.com/ohthias/roboStage",
  issues: "https://github.com/ohthias/roboStage/issues/new/choose",
  instagram: "https://www.instagram.com/robo.stage",
  docs: "https://docs.robostage.com.br",
  necta: "https://necta.robostage.com.br",
  email: "mailto:robostage.dev@gmail.com",
  event: `${SHOWLIVE_URL}/entrar`,
  newEvent: `${SHOWLIVE_URL}/hub`,
} as const;
