import Link from "@robostage/stageui/core/StageLink";
import { EmotionsMark } from "@/features/emotions/components/Glyphs";
import { EsmMark } from "@/features/institutional/components/every-stage-matters/EsmMark";
import { RoboticarMark } from "@/features/institutional/components/roboticar/RoboticarMark";

const ITEMS = [
  { href: "/every-stage-matters", name: "Every Stage Matters", text: "O trabalho: cada etapa da temporada importa.", Mark: EsmMark },
  { href: "/faz-parte", name: "Faz Parte", text: "As pessoas: sentir também faz parte da jornada.", Mark: EmotionsMark },
  { href: "/roboticar", name: "Roboticar", text: "A rede: projetos de robótica feitos por outras equipes.", Mark: RoboticarMark },
];

/** Os movimentos do RoboStage, com o símbolo de cada um. Passe o endereço da página atual para tirá-lo da lista. */
export function Familia({ atual }: { atual: string }) {
  return (
    <ul className="grid gap-x-16 md:grid-cols-2">
      {ITEMS.filter((i) => i.href !== atual).map(({ href, name, text, Mark }) => (
        <li key={href} className="group relative flex items-center gap-6 border-t-2 border-base-content py-7">
          <Mark size={92} className="shrink-0" />
          <div>
            <h3 className="stage-display text-2xl sm:text-3xl">
              <Link href={href} className="underline-offset-4 after:absolute after:inset-0 group-hover:underline focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-primary">
                {name}
              </Link>
            </h3>
            <p className="mt-1.5 text-lg leading-7">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
