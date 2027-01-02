import type { ReactNode } from "react";
import { ClerkLoading } from "@clerk/nextjs";
import { ArrowLeft } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { Logo } from "@robostage/stageui/layout/Brand";
import { ThemeController } from "@/components/providers/ThemeController";
import { Kicker } from "@robostage/stageui/core/Heading";
import { StickerTag } from "@robostage/stageui/core/Tag";
import { Marquee } from "@robostage/stageui/decor/Marquee";
import { Gear, Mascot, Sparkle, Starburst } from "@robostage/stageui/decor/Stickers";
import { AuthTips } from "./AuthTips";

/* ------------------------------------------------------------------ */
/*  AuthShell — moldura Stage UI das telas /sign-in e /sign-up.        */
/*                                                                     */
/*  Desktop: vitrine da marca à esquerda (texto, stickers, Bit e uma   */
/*  faixa em marquee) e o formulário do Clerk à direita.               */
/*  Celular: só a coluna do formulário, com um cabeçalho curto.        */
/* ------------------------------------------------------------------ */

type Mode = "sign-in" | "sign-up";

const COPY: Record<
  Mode,
  {
    tag: string;
    title: string;
    highlight: string;
    text: string;
    mobileKicker: string;
  }
> = {
  "sign-in": {
    tag: "Bem-vindo de volta",
    title: "De volta ao",
    highlight: "palco.",
    text: "Entre para continuar de onde parou: os testes da equipe, os documentos da temporada e o progresso até a próxima competição.",
    mobileKicker: "Entrar",
  },
  "sign-up": {
    tag: "Grátis para equipes",
    title: "Seu robô merece um",
    highlight: "palco.",
    text: "Crie sua conta em menos de um minuto. Depois, conte em quais competições você está e o RoboStage monta o seu painel.",
    mobileKicker: "Criar conta",
  },
};

const MARQUEE = ["FIRST LEGO League", "OBR", "FTC", "LabTest", "StageBook", "QuickBrick"];

export function AuthShell({ mode, children }: { mode: Mode; children: ReactNode }) {
  const copy = COPY[mode];

  return (
    <main id="conteudo" className="relative isolate min-h-dvh bg-base-200 lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* ---------- Vitrine (desktop) ---------- */}
      <aside
        className="stage-texture relative hidden min-h-dvh flex-col overflow-hidden border-r-2 border-[color:var(--stage-outline)] bg-neutral text-neutral-content lg:flex"
        aria-label="Sobre o RoboStage"
      >
        <div className="flex items-center justify-between px-10 pt-8 xl:px-14">
          <Logo logoSize="2xl" redirectIndex />
          <BackLink className="text-neutral-content/70 hover:text-neutral-content" />
        </div>

        <div className="relative flex flex-1 flex-col justify-center px-10 py-12 xl:px-14 [@media(max-height:800px)]:py-6">
          {/* stickers de acento */}
          <Starburst
            size={92}
            tone="accent"
            motion="spin"
            className="pointer-events-none absolute right-10 top-6 xl:right-16"
          />
          <Sparkle
            size={40}
            tone="secondary"
            motion="float"
            className="pointer-events-none absolute right-36 top-4 xl:right-44"
          />

          <div className="relative max-w-xl">
            <StickerTag tone="accent" rotate={-3}>
              {copy.tag}
            </StickerTag>

            <h1 className="stage-display mt-5 text-5xl text-neutral-content xl:text-6xl">
              {copy.title}{" "}
              <span className="mt-2 inline-block -rotate-1 bg-primary px-3 py-1 italic text-primary-content">
                {copy.highlight}
              </span>
            </h1>

            <p className="mt-6 max-w-md text-base leading-relaxed text-neutral-content/75 xl:text-lg [@media(max-height:800px)]:hidden">
              {copy.text}
            </p>

            <AuthTips />
          </div>
        </div>

        <div className="relative pb-10 [@media(max-height:800px)]:pb-6">
          <Mascot
            size={104}
            tone="paper"
            motion="float"
            rotate={-8}
            className="pointer-events-none absolute -top-24 right-10 z-10 xl:right-16 [@media(max-height:800px)]:hidden"
          />
          <Gear
            size={64}
            tone="secondary"
            motion="spin"
            className="pointer-events-none absolute -top-14 right-36 xl:right-44 [@media(max-height:800px)]:hidden"
          />
          <Marquee items={MARQUEE} tone="paper" tilt={-2} speed={40} />
        </div>
      </aside>

      {/* ---------- Formulário ---------- */}
      <section className="relative flex min-h-dvh flex-col px-4 py-5 sm:px-8">
        <header className="flex items-center justify-between gap-4">
          <div className="lg:hidden">
            <Logo logoSize="xl" redirectIndex />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <BackLink className="text-base-content/60 hover:text-base-content lg:hidden" />
            <ThemeController />
          </div>
        </header>

        <div className="flex flex-1 flex-col items-center justify-center py-8">
          {/* Cabeçalho curto do celular */}
          <div className="mb-6 w-full max-w-[27rem] lg:hidden">
            <Kicker>{copy.mobileKicker}</Kicker>
            <p className="stage-display mt-2 text-3xl text-base-content">
              {copy.title}{" "}
              <span className="inline-block -rotate-1 bg-primary px-2 italic text-primary-content">
                {copy.highlight}
              </span>
            </p>
          </div>

          {/* Enquanto o Clerk carrega, o cartão já aparece no lugar certo. */}
          <ClerkLoading>
            <AuthCardSkeleton />
          </ClerkLoading>
          {children}
        </div>

        <footer className="mx-auto w-full max-w-[27rem] text-center text-xs leading-relaxed text-base-content/50">
          Ao continuar, você concorda com os{" "}
          <Link href="/legal/terms" className="font-semibold text-base-content/70 underline-offset-4 hover:underline">
            Termos de Uso
          </Link>{" "}
          e a{" "}
          <Link href="/legal/privacy" className="font-semibold text-base-content/70 underline-offset-4 hover:underline">
            Política de Privacidade
          </Link>
          .
        </footer>
      </section>
    </main>
  );
}

function BackLink({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`inline-flex items-center gap-1.5 text-sm font-semibold transition-colors ${className ?? ""}`}
    >
      <ArrowLeft size={16} aria-hidden="true" />
      Voltar ao site
    </Link>
  );
}

/** Esqueleto com a mesma moldura do cartão do Clerk (clerk-appearance.ts). */
function AuthCardSkeleton() {
  return (
    <div
      className="w-full max-w-[27rem] overflow-hidden stage-corner-lg border-2 border-base-content bg-base-100 stage-shadow-lg"
      role="status"
      aria-busy="true"
      aria-label="Carregando formulário"
    >
      <div className="space-y-6 px-10 py-8">
        <div className="space-y-2.5">
          <div className="mx-auto h-7 w-3/5 animate-pulse rounded-md bg-base-300" />
          <div className="mx-auto h-4 w-4/5 animate-pulse rounded-md bg-base-300/70" />
        </div>
        <div className="h-10 animate-pulse rounded-lg bg-base-200" />
        <div className="h-px bg-base-300" />
        <div className="space-y-2">
          <div className="h-4 w-1/3 animate-pulse rounded-md bg-base-300/70" />
          <div className="h-10 animate-pulse rounded-lg bg-base-200" />
        </div>
        <div className="h-10 stage-corner bg-primary/30" />
      </div>
      <div className="h-14 border-t border-base-300 bg-base-200" />
    </div>
  );
}
