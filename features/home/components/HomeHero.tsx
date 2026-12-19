"use client";
import { asset } from "@/lib/assets";

import { useSyncExternalStore } from "react";
import { ArrowDown, ArrowUpRight, FolderGit2, ShieldCheck, Sparkles } from "lucide-react";
import { ButtonLink, DisplayHeading, Magnetic, MediaHero, Reveal, Sparkle, Starburst } from "@/components/stage";
import { LeagueLauncher } from "./LeagueLauncher";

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
 * Hero da home: a promessa à esquerda e, à direita, o lançador da liga.
 *
 * O competidor que já sabe o que quer (pontuar, cronometrar) resolve aqui,
 * num clique. Quem está chegando lê a promessa e segue para a história
 * (capítulos Treinar → Competir → Fazer parte).
 *
 * Um véu claro da esquerda para a direita garante o contraste do texto
 * sobre qualquer uma das fotos sorteadas.
 */
export default function HomeHero({ scrollTarget = "#treinar" }: { scrollTarget?: string }) {
  const image = heroImages[useSyncExternalStore(subscribe, getPick, getServerPick)];

  return (
    <MediaHero
      image={image}
      minHeight="lg:min-h-[100svh]"
      className="before:absolute before:inset-0 before:-z-10 before:bg-gradient-to-b before:from-base-100/90 before:via-base-100/80 before:to-base-100 lg:before:bg-gradient-to-r lg:before:from-base-100 lg:before:via-base-100/85 lg:before:to-base-100/20"
    >
      {/* Celular: título → lançador → botões (o atalho vem antes do convite).
          Desktop: texto e botões à esquerda, lançador à direita. */}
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
            <p className="mt-6 max-w-[34rem] text-base leading-relaxed text-base-content/80 sm:text-lg">
              Pontuadores, timers, estratégia e testes para a sua equipe, direto no
              navegador. Escolha a liga e comece agora; crie a conta quando quiser
              guardar o progresso.
            </p>
          </Reveal>
        </div>

        <Reveal effect="fade-up" delay={160} className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <LeagueLauncher />
        </Reveal>

        <div className="flex flex-col items-start lg:col-start-1 lg:row-start-2 lg:self-start">
          <Reveal effect="fade-up" delay={220} className="w-full sm:w-auto">
            <div className="flex w-full flex-col gap-3 sm:flex-row">
              {/* Magnetic: o CTA "puxa" para o cursor (só mouse; parado no modo leve). */}
              <Magnetic strength={0.18} className="w-full sm:w-auto">
                <ButtonLink href="/sign-up" size="lg" iconRight={<ArrowUpRight size={18} aria-hidden />} className="w-full sm:w-auto">
                  Criar conta grátis
                </ButtonLink>
              </Magnetic>
              <ButtonLink
                href={scrollTarget}
                tone="ghost"
                size="lg"
                shape="rounded"
                iconRight={<ArrowDown size={18} aria-hidden />}
                className="w-full sm:w-auto"
              >
                Ver como funciona
              </ButtonLink>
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
      </div>
      <Sparkle size={30} tone="secondary" motion="float" className="absolute bottom-24 left-[46%] hidden lg:inline-block" />
    </MediaHero>
  );
}
