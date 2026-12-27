"use client";
import { asset } from "@/lib/assets";

import { useSyncExternalStore } from "react";
import { FolderGit2, Presentation, Radio, ShieldCheck, Sparkles } from "lucide-react";
import { ButtonLink, DisplayHeading, MediaHero, Reveal } from "@robostage/stageui";
import Link from "@robostage/stageui/core/StageLink";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import { StartConversation } from "./StartConversation";

const heroImages = [
  asset("/images/home/banner_hero_fll.webp"),
  asset("/images/home/banner_hero_fll2.webp"),
  asset("/images/home/banner_hero_ftc.webp"),
  asset("/images/home/banner_hero_obr.webp"),
  asset("/images/home/banner_hero_obr2.webp"),
  asset("/images/home/banner_hero_obr_art.webp"),
];

// Sorteada uma vez por carregamento, no cliente. O servidor (e a hidratação)
// usam a primeira imagem, então não há divergência no HTML.
let clientPick: number | null = null;
const subscribe = () => () => {};
const getPick = () => (clientPick ??= Math.floor(Math.random() * heroImages.length));
const getServerPick = () => 0;

const proof = [
  { icon: Sparkles, text: "Grátis" },
  { icon: ShieldCheck, text: "Regras oficiais de cada liga" },
  { icon: FolderGit2, text: "Código aberto" },
];

/**
 * Hero da home: a promessa e as duas entradas por código ou link (evento e aula) à esquerda; à
 * direita, a conversa com o Bit, que leva cada um dos seis públicos ao seu
 * caminho. Quem já sabe o que quer usa os links rápidos do rodapé da conversa.
 *
 * Um véu claro da esquerda para a direita garante o contraste do texto
 * sobre qualquer uma das fotos sorteadas.
 */
export default function HomeHero() {
  const image = heroImages[useSyncExternalStore(subscribe, getPick, getServerPick)];

  return (
    <MediaHero
      image={image}
      minHeight="lg:min-h-[100svh]"
      className="before:absolute before:inset-0 before:-z-10 before:bg-gradient-to-b before:from-base-100/90 before:via-base-100/80 before:to-base-100 lg:before:bg-gradient-to-r lg:before:from-base-100 lg:before:via-base-100/85 lg:before:to-base-100/20"
    >
      {/* Celular: título → botões → conversa.
          Desktop: texto e botões à esquerda, conversa à direita. */}
      <div className="grid items-center gap-x-14 gap-y-8 lg:grid-cols-[1.05fr_1fr] [&>*]:min-w-0">
        <div className="relative flex flex-col items-start lg:col-start-1 lg:row-start-1 lg:self-end">
          <Reveal effect="fade-up">
            <DisplayHeading
              as="h1"
              size="xl"
              tag="Plataforma de robótica · FLL · OBR · FTC"
              highlight="ao dia do torneio."
              className="[&_h1]:leading-[0.95]"
            >
              Do primeiro treino
            </DisplayHeading>
          </Reveal>

          <Reveal effect="fade-up" delay={120}>
            <p className="mt-6 max-w-[34rem] text-pretty text-base leading-relaxed text-base-content/80 sm:text-lg">
              Treine com as regras da sua competição e acompanhe o placar ao vivo
              no dia do evento. Tudo no navegador, e boa parte sem criar conta.
            </p>
          </Reveal>
        </div>

        <div className="flex flex-col items-start lg:col-start-1 lg:row-start-2 lg:self-start">
          <Reveal effect="fade-up" delay={220} className="w-full sm:w-auto">
            <div className="flex w-full flex-col gap-3 sm:flex-row">
              <ButtonLink href={`${SHOWLIVE_URL}/entrar`} size="lg" iconLeft={<Radio size={19} aria-hidden />} className="w-full sm:w-auto">
                Acessar um evento
              </ButtonLink>
              <ButtonLink href="/aula" tone="secondary" size="lg" iconLeft={<Presentation size={19} aria-hidden />} className="w-full sm:w-auto">
                Entrar em uma aula
              </ButtonLink>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1">
              {[
                { href: "/sign-up", label: "Criar conta grátis" },
                { href: "/recursos", label: "Ver como cada recurso funciona" },
              ].map((l) => (
                <Link key={l.href} href={l.href} className="inline-flex min-h-9 items-center font-semibold underline decoration-base-content/40 underline-offset-4 hover:decoration-current">
                  {l.label}
                </Link>
              ))}
            </div>
          </Reveal>

          <Reveal effect="fade" delay={320}>
            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-base-content/70" aria-label="Por que o RoboStage">
              {proof.map(({ icon: Icon, text }) => (
                <li key={text} className="inline-flex items-center gap-1.5">
                  <Icon size={15} aria-hidden className="text-primary" />
                  {text}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal effect="fade-up" delay={160} className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <StartConversation />
        </Reveal>
      </div>
    </MediaHero>
  );
}
