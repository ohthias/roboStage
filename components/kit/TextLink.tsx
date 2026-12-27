import type { ComponentProps, ReactNode } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import StageLink from "@robostage/stageui/core/StageLink";
import { cn } from "@robostage/stageui/lib";

/* ------------------------------------------------------------------ */
/*  Link de texto, no padrão da Stage UI (o pacote só tem ButtonLink).  */
/*                                                                      */
/*  inline  no meio de uma frase: sublinhado, na cor do texto           */
/*  quiet   em listas e rodapés: sublinha ao passar o mouse             */
/*  action  sozinho, leva adiante: negrito com seta                     */
/*                                                                      */
/*  `TextLink` decide o resto pelo endereço: de fora do site abre em    */
/*  nova aba, com seta diagonal e aviso para leitor de tela.            */
/*  `textLink()` é só a aparência, para <button> e casos especiais.     */
/* ------------------------------------------------------------------ */

export type TextLinkVariant = "inline" | "quiet" | "action";

const BASE = "cursor-pointer rounded-sm underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const VARIANT: Record<TextLinkVariant, string> = {
  inline: "font-semibold underline decoration-current/45 hover:decoration-current",
  quiet: "hover:underline",
  action: "inline-flex min-h-9 items-center gap-1.5 font-bold hover:underline",
};

export const textLink = (variant: TextLinkVariant = "inline", className?: string) => cn(BASE, VARIANT[variant], className);

export const isExternalHref = (href: string) => /^https?:\/\//i.test(href);
export const NewTabNote = () => <span className="sr-only"> (abre em nova aba)</span>;

type Props = Omit<ComponentProps<typeof StageLink>, "href"> & {
  href: string;
  variant?: TextLinkVariant;
  /** Abre em nova aba mesmo sendo do site. De fora, é sempre assim. */
  newTab?: boolean;
  children: ReactNode;
};

export function TextLink({ href, variant = "inline", newTab, className, children, ...rest }: Props) {
  const outside = newTab ?? isExternalHref(href);
  const cls = textLink(variant, className);
  const content = (
    <>
      {children}
      {outside ? (
        <>
          <ArrowUpRight size="0.95em" aria-hidden className="ml-0.5 inline-block shrink-0 align-[-0.1em] opacity-70" />
          <NewTabNote />
        </>
      ) : (
        variant === "action" && <ArrowRight size={16} aria-hidden className="shrink-0" />
      )}
    </>
  );
  // mailto: e tel: não passam pelo roteador do Next.
  if (/^(mailto|tel):/i.test(href)) {
    return (
      <a href={href} className={cls}>
        {children}
      </a>
    );
  }
  return (
    <StageLink href={href} className={cls} {...rest} {...(outside && { target: "_blank", rel: "noopener noreferrer" })}>
      {content}
    </StageLink>
  );
}
