import Image from "next/image";
import { asset } from "@/lib/assets";
import { cn } from "@robostage/stageui/lib";

/**
 * Logo oficial da competição (seletor de competições).
 * FLL, FTC e FRC usam o logo da FIRST: versão normal no tema claro e a "reverse"
 * (texto branco) no tema escuro. A OBR tem um logo só para os dois temas.
 * O da WRO Brasil tem texto preto: no tema escuro ganha uma placa branca.
 */
const LOGOS = {
  fll: { light: asset("/images/competitions/logo/first-logo.png"), dark: asset("/images/competitions/logo/first-logo-reverse.png"), w: 256, h: 192 },
  ftc: { light: asset("/images/competitions/logo/first-logo.png"), dark: asset("/images/competitions/logo/first-logo-reverse.png"), w: 256, h: 192 },
  frc: { light: asset("/images/competitions/logo/first-logo.png"), dark: asset("/images/competitions/logo/first-logo-reverse.png"), w: 256, h: 192 },
  obr: { light: asset("/images/competitions/logo/obr-logo.png"), dark: asset("/images/competitions/logo/obr-logo.png"), w: 213, h: 192 },
  wro: { light: asset("/images/competitions/logo/wro-brasil-logo.png"), dark: asset("/images/competitions/logo/wro-brasil-logo.png"), w: 800, h: 217 },
} as const;

export type CompetitionKey = keyof typeof LOGOS;

export const hasCompetitionLogo = (key: string): key is CompetitionKey => Object.prototype.hasOwnProperty.call(LOGOS, key);

export function CompetitionLogo({ competition, className }: { competition: CompetitionKey; className?: string }) {
  const l = LOGOS[competition];
  const plate = competition === "wro" && "[[data-theme=darkScheme]_&]:rounded-sm [[data-theme=darkScheme]_&]:bg-white [[data-theme=darkScheme]_&]:p-0.5";
  const img = cn("h-full w-auto object-fit", plate);
  return (
    <span className={cn("inline-flex h-8 shrink-0 items-center justify-center", className)} aria-hidden="true">
      {l.light === l.dark ? (
        <Image src={l.light} alt="" width={l.w} height={l.h} sizes={competition === "wro" ? "180px" : "64px"} className={img} />
      ) : (
        <>
          <Image src={l.light} alt="" width={l.w} height={l.h} sizes="64px" className={cn(img, "[[data-theme=darkScheme]_&]:hidden")} />
          <Image src={l.dark} alt="" width={l.w} height={l.h} sizes="64px" className={cn(img, "hidden [[data-theme=darkScheme]_&]:block")} />
        </>
      )}
    </span>
  );
}
