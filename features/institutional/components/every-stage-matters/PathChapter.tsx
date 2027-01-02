import { Repeat2, Shuffle, SlidersHorizontal } from "lucide-react";
import { Chapter } from "./Chapter";
import { MethodologyCycle } from "./MethodologyCycle";

const freedom = [
  { icon: SlidersHorizontal, title: "Adapte", text: "ao tempo, à modalidade e aos recursos da equipe." },
  { icon: Repeat2, title: "Volte", text: "a uma etapa quando aprender algo novo. Não é retrocesso." },
  { icon: Shuffle, title: "Use em partes", text: "uma etapa sozinha já ajuda." },
];

/**
 * Capítulo 02 · O caminho.
 *
 * Uma só representação das oito etapas: o ciclo interativo (abas). A lista
 * completa e estática fica nos cartões para imprimir, no capítulo 03.
 * Fecha com o "Evolve. Repeat." numa faixa curta: Share leva a um novo
 * Discover, e a metodologia é mapa, não trilho.
 */
export function PathChapter() {
  return (
    <Chapter id="caminho" tone="muted">
      <div id="metodologia" className="scroll-mt-28">
        <MethodologyCycle />
      </div>

      <div className="mt-16 grid gap-8 border-t-2 border-base-content pt-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div>
          <p className="stage-display text-4xl sm:text-5xl">
            Evolve<span className="text-accent">.</span> Repeat<span className="text-primary">.</span>
          </p>
          <p className="mt-3 max-w-md text-base leading-7 text-base-content/75">
            Quando uma equipe compartilha o que aprendeu, alguém ganha uma pergunta nova: <strong>Share</strong> vira um novo{" "}
            <strong>Discover</strong>. A metodologia é um mapa, não um trilho.
          </p>
        </div>
        <ul className="grid gap-6 sm:grid-cols-3">
          {freedom.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3 sm:block">
              <Icon size={20} strokeWidth={1.8} aria-hidden className="mt-0.5 shrink-0 text-secondary" />
              <p className="text-sm leading-6 text-base-content/75 sm:mt-2">
                <strong className="block text-base font-black text-base-content">{title}</strong>
                {text}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </Chapter>
  );
}
