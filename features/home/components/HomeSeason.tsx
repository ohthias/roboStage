import type { ReactNode } from "react";
import { cn } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { TimerDemo } from "@/features/guide/components/Demos";
import { Foto } from "@/features/institutional/components/site/Foto";
import { Moldura } from "@/features/institutional/components/site/Moldura";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";

const shot = "overflow-hidden rounded-tl-[2.5rem] rounded-br-[2.5rem]";

const STAGES: { title: string; text: string; links: { label: string; href: string }[]; art: ReactNode }[] = [
  {
    title: "Planeje as saídas",
    text: "Desenhe a trajetória sobre o tapete da temporada, com distâncias em centímetros. Depois decida com a equipe o que vale o risco.",
    links: [
      { label: "Traçar a estratégia", href: "/fll/quickbrick/estrategia" },
      { label: "Montar uma arena da OBR", href: "/obr/quickbrick/criador-de-arenas" },
    ],
    art: <Moldura id="estrategia" base="azura" inclina={-1.5} />,
  },
  {
    title: "Treine no tempo certo",
    text: "O cronômetro segue a duração da sua liga e avisa por som. Este funciona: aperte e deixe a equipe correr.",
    links: [
      { label: "Timer do round da FLL", href: "/fll/timers/robot-game" },
      { label: "Partida da FTC", href: "/ftc/timers/match" },
    ],
    art: <TimerDemo />,
  },
  {
    title: "Meça o que mudou",
    text: "Trocou o motor ou a constante? Repita a saída, registre cada tentativa e compare as duas versões do robô no LabTest.",
    links: [
      { label: "Conhecer o LabTest", href: "/labtest" },
      { label: "Ver sensores ao vivo com o Anatix", href: "/anatix" },
    ],
    art: <Foto id="traco" tom="sol" revela sizes="(min-width: 1024px) 45vw, 100vw" className={cn("aspect-[16/10]", shot)} />,
  },
  {
    title: "Ensaie a avaliação",
    text: "Responda a perguntas de juízes com o tempo correndo e preencha a rubrica da própria equipe antes que alguém de fora faça isso.",
    links: [
      { label: "Treinar com o Recall", href: "/fll/recall" },
      { label: "Abrir a rubrica da FLL", href: "/fll/rubric" },
      { label: "Estudar para a Teórica", href: "/obr/teorica" },
    ],
    art: <Moldura id="rubrica" base="sol" inclina={1.5} />,
  },
  {
    title: "Chegue pronto ao torneio",
    text: "Confira a mala com o checklist. No evento, siga a classificação pelo celular. Depois, guarde resultado e aprendizado para a próxima equipe.",
    links: [
      { label: "Checklist do torneio", href: "/fll/cheklist" },
      { label: "Calendário de eventos", href: "/news?categoria=eventos" },
    ],
    art: <Moldura id="checklist" base="brasa" inclina={-1.5} />,
  },
];

/** As cinco etapas da temporada, ligadas pela pista. Cada uma abre a ferramenta que a resolve. */
export function HomeSeason() {
  return (
    <Pista>
      <Trechos className="gap-y-20 lg:gap-y-28">
        {STAGES.map(({ title, text, links, art }, i) => (
          <Trecho key={title} className="grid items-center gap-x-16 gap-y-8 lg:grid-cols-2 [&>*]:min-w-0">
            <div className={cn("flex gap-5 sm:gap-8", i % 2 === 1 && "lg:order-2")}>
              <Parada className="mt-1.5 sm:mt-3" />
              <div className="min-w-0">
                <h3 className="stage-display text-3xl sm:text-4xl lg:text-5xl">{title}</h3>
                <p className="mt-4 max-w-md text-lg leading-8 text-base-content/85">{text}</p>
                <ul className="mt-4">
                  {links.map((l) => (
                    <li key={l.href}>
                      <TextLink href={l.href} variant="action" className="min-h-11">
                        {l.label}
                      </TextLink>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="relative bg-base-100 sm:ml-15 lg:ml-0">{art}</div>
          </Trecho>
        ))}
      </Trechos>
    </Pista>
  );
}
