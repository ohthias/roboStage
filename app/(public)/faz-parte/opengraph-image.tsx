import { eetOgImage, OG_SIZE } from "@/features/emotions/lib/og";

export const alt = "Faz Parte — sentir também faz parte da jornada";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return eetOgImage({
    kicker: "/ UMA INICIATIVA ROBOSTAGE",
    title: "Sentir também faz parte da jornada.",
    footer: "RoboStage",
  });
}
