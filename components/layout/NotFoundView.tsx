import { Compass, Home, LayoutDashboard } from "lucide-react";
import { ButtonLink } from "@/components/stage/core/Button";
import { BackgroundStars } from "@/components/stage/decor/BackgroundStars";
import { BackButton } from "./NotFoundBack";

type Link = { href: string; label: string };

/**
 * Página 404 do site (componente de servidor).
 *
 * Usada pelo `app/not-found.tsx`, pelo `[competicao]/not-found.tsx` e pelo
 * `dashboard/not-found.tsx`. O status 404 vem do Next (`notFound()` ou URL
 * sem rota); esta tela só precisa ajudar a pessoa a sair dela. Antes o único
 * botão era "Voltar", que não faz nada quando a pessoa chegou por um link
 * externo ou digitou o endereço.
 */
export function NotFoundView({
  variant = "site",
  links,
}: {
  /** "site": tela cheia com estrelas; "inline": dentro de um layout (competição, painel). */
  variant?: "site" | "inline";
  /** Atalhos extras (ex.: a home da competição). */
  links?: Link[];
}) {
  const inline = variant === "inline";
  return (
    <main id="conteudo"
      className={
        inline
          ? "relative isolate flex min-h-[60vh] items-center justify-center px-4 py-16"
          : "relative isolate flex min-h-screen items-center justify-center bg-base-200 px-4 py-16"
      }
    >
      {!inline && <BackgroundStars />}
      <div className="relative z-10 mx-auto max-w-md text-center">
        <p className="stage-kicker text-base-content/45">/ ERRO 404</p>
        <h1 className="mt-2 text-8xl font-black tracking-tight text-base-content sm:text-9xl">404</h1>
        <p className="mt-4 text-2xl font-light text-primary">Página não encontrada</p>
        <p className="mt-4 text-base-content/70">
          O endereço pode estar digitado errado, a página pode ter mudado de lugar ou não existir para esta competição.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href="/" tone="primary" iconLeft={<Home size={16} />}>
            Ir para o início
          </ButtonLink>
          {links?.map((l) => (
            <ButtonLink key={l.href} href={l.href} tone="outline" iconLeft={<Compass size={16} />}>
              {l.label}
            </ButtonLink>
          ))}
          <BackButton />
        </div>
      </div>
    </main>
  );
}

/** 404 dentro do painel: mantém a barra lateral e oferece o início do painel. */
export function DashboardNotFoundView() {
  return (
    <main id="conteudo" className="flex min-h-[60vh] items-center justify-center px-4 py-16">
      <div className="mx-auto max-w-md text-center">
        <p className="stage-kicker text-base-content/45">/ ERRO 404</p>
        <h1 className="mt-2 text-6xl font-black tracking-tight">404</h1>
        <p className="mt-3 text-lg text-base-content/70">
          Esta página do painel não existe ou foi removida.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href="/dashboard" tone="primary" size="sm" iconLeft={<LayoutDashboard size={15} />}>
            Início do painel
          </ButtonLink>
          <BackButton size="sm" />
        </div>
      </div>
    </main>
  );
}
