import { ClipboardCheck, Presentation, Radio, type LucideIcon } from "lucide-react";
import { NewTabNote, TextLink } from "@/components/kit/TextLink";
import { Logo } from "@robostage/stageui/layout/Brand";
import { ButtonLink, buttonClasses } from "@robostage/stageui/core/Button";
import { Mascot } from "@robostage/stageui/decor/Stickers";
import { FooterAccount } from "./FooterAccount";
import { FooterGroup } from "./FooterGroup";
import {
  FOOTER_COMMUNITY,
  FOOTER_ENTRIES,
  FOOTER_GROUPS,
  FOOTER_LEGAL,
  FOOTER_SOCIAL,
  type FooterEntry,
} from "./footer-links";

/* ------------------------------------------------------------------ */
/*  Rodapé do site, no desenho do `Footer` da Stage UI (papel, colunas, */
/*  marca gigante e o Bit). O do pacote só aceita listas simples; este  */
/*  soma as entradas por código, links por liga, conta e parte legal.   */
/*  Para mudar um link: footer-links.ts.                                */
/* ------------------------------------------------------------------ */

const ENTRY_ICON: LucideIcon[] = [Radio, Presentation, ClipboardCheck];
const ENTRY_TONE = ["primary", "secondary", "outline"] as const;

function Entry({ entry }: { entry: FooterEntry }) {
  if ("leagues" in entry) {
    return (
      <span className="flex flex-wrap items-center gap-x-2.5">
        <span>{entry.label}</span>
        {/* As três siglas quebram juntas, nunca uma sozinha na linha de baixo. */}
        <span className="flex gap-x-2.5">
          {entry.leagues.map((l) => (
            <TextLink key={l.href} href={l.href} variant="quiet" aria-label={`${entry.label} da ${l.label}`} className="min-w-9 py-2.5 text-sm font-bold sm:min-w-0 sm:py-1.5 sm:text-xs text-base-content">
              {l.label}
            </TextLink>
          ))}
        </span>
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      <TextLink href={entry.href} variant="quiet" className="py-1 hover:text-base-content">
        {entry.label}
      </TextLink>
      {entry.badge && <span className="rounded-tl-md rounded-br-md bg-base-200 px-1.5 py-0.5 text-xs text-base-content/75">{entry.badge}</span>}
    </span>
  );
}

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-base-300 bg-base-100 text-base-content">
      <div className="mx-auto max-w-7xl px-6 pt-10 sm:pt-14">
        <div className="flex flex-col gap-8 pb-9 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-md">
            <Logo logoSize="3xl" redirectIndex />
            <p className="mb-5 mt-3 leading-7 text-base-content/75">Do primeiro treino ao dia do torneio, para equipes, professores e organizadores de robótica.</p>
            <FooterAccount />
          </div>
          <nav aria-label="Entrar com código ou link">
            <p className="mb-3 font-black">Recebeu um código ou link?</p>
            <ul className="flex flex-wrap gap-2.5">
              {FOOTER_ENTRIES.map((e, i) => {
                const Icon = ENTRY_ICON[i];
                return (
                  <li key={e.href}>
                    <ButtonLink href={e.href} tone={ENTRY_TONE[i]} size="sm" iconLeft={<Icon size={15} aria-hidden />}>
                      {e.label}
                    </ButtonLink>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <nav aria-label="Rodapé" className="border-t border-base-300 sm:grid sm:grid-cols-3 sm:gap-x-6 sm:gap-y-10 sm:py-12 lg:grid-cols-5">
          {FOOTER_GROUPS.map((g) => (
            <FooterGroup key={g.title} title={g.title}>
              <ul className="space-y-0.5 text-base text-base-content/80 sm:mt-3 sm:text-sm">
                {g.links.map((l) => (
                  <li key={l.label} className="flex min-h-11 items-center sm:min-h-8">
                    <Entry entry={l} />
                  </li>
                ))}
              </ul>
            </FooterGroup>
          ))}
        </nav>

        <div className="flex flex-col gap-x-8 gap-y-5 border-t border-base-300 py-6 text-sm text-base-content/75 lg:flex-row lg:items-center lg:justify-between">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>© {new Date().getFullYear()} RoboStage</span>
            <TextLink href="/changelog" variant="quiet" aria-label={`v${process.env.NEXT_PUBLIC_APP_VERSION}, ver o que mudou`}>
              v{process.env.NEXT_PUBLIC_APP_VERSION}
            </TextLink>
            {FOOTER_COMMUNITY.length > 0 && (
              <span>
                Feito com{" "}
                {FOOTER_COMMUNITY.map((c, i) => (
                  <span key={c.href}>
                    {i > 0 && (i === FOOTER_COMMUNITY.length - 1 ? " e " : ", ")}
                    <TextLink href={c.href}>{c.label}</TextLink>
                  </span>
                ))}
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <ul className="flex flex-wrap gap-x-5 gap-y-1" aria-label="Informações legais">
              {FOOTER_LEGAL.map((l) => (
                <li key={l.href}>
                  <TextLink href={l.href} variant="quiet" className="inline-block py-1">
                    {l.label}
                  </TextLink>
                </li>
              ))}
            </ul>
            <ul className="flex gap-1" aria-label="Redes sociais">
              {FOOTER_SOCIAL.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className={buttonClasses({ tone: "ghost", size: "sm", shape: "circle", className: "px-0" })}>
                    <s.icon size={18} aria-hidden />
                    <span className="sr-only">{s.label}</span>
                    <NewTabNote />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* A assinatura da Stage UI: a marca cortada pela borda, com o Bit em cima. */}
      <div aria-hidden className="relative mx-auto mt-12 max-w-[1400px] select-none px-2">
        <Mascot size={76} className="absolute left-[47%] top-0 z-10 -translate-y-1/2" />
        <p className="whitespace-nowrap pr-[0.08em] text-center text-[17vw] font-black uppercase italic leading-[0.78] tracking-tighter text-base-content/[0.08] [margin-bottom:-0.1em] xl:text-[15rem]">
          Robo<span className="text-primary/25">Stage</span>
        </p>
      </div>
    </footer>
  );
}
