import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LessonArticle } from "@/features/ensino/components/LessonArticle";
import { SIMULATOR_CHALLENGES, challengeHref } from "@/features/leagues/obr/simulador/lib/challenges";
import { textLink } from "@/components/kit/TextLink";

export const metadata: Metadata = {
  title: "Aula de exemplo: seguir a linha",
  description: "Veja como uma aula do RoboStage aparece para a turma.",
  robots: { index: false, follow: true },
};

const h2 = "mt-10 text-2xl font-black tracking-tight";

/** Mesma página e mesma estrutura do modelo "Aula", com conteúdo fixo: não passa pelo banco. */
export default function SampleLesson() {
  return (
    <LessonArticle
      title="Como um robô segue a linha?"
      byline="Aula de exemplo do RoboStage."
      before={
        <p className="mx-auto mb-5 flex max-w-3xl flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-base-content/75">
          <span>É assim que a turma vê uma aula publicada. Só leitura, sem login.</span>
          <Link href="/recursos#aulas" className={textLink("inline", "text-base-content")}>
            Ver como se faz uma
          </Link>
        </p>
      }
    >
      <div className="text-base leading-7 sm:text-lg sm:leading-8">
        <p className="rounded-tl-xl rounded-br-xl bg-[#e6f3ea] px-5 py-4">
          Nesta aula você vai entender o que o sensor de cor enxerga e fazer um robô acompanhar uma linha preta.
        </p>

        <h2 className={h2}>Para começar</h2>
        <p className="mt-3">
          Ande de olhos fechados com um pé em cima de uma corda esticada no chão. Quando você sente que saiu da corda, volta um pouco para o lado. O robô faz a mesma coisa, só que com luz.
        </p>

        <h2 className={h2}>Como funciona</h2>
        <p className="mt-3">
          O sensor ilumina o chão e mede quanta luz volta. O branco devolve muita, o preto devolve pouca. Na borda da linha, o valor fica no meio dos dois.
        </p>
        <div tabIndex={0} role="region" aria-label="O que o robô faz com cada leitura" className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[26rem] border-collapse text-left text-base">
            <thead>
              <tr className="border-b-2 border-neutral-900">
                <th className="py-2 pr-4">O sensor lê</th>
                <th className="py-2 pr-4">O robô está</th>
                <th className="py-2">Então ele</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Muita luz", "No branco", "Vira para a linha"],
                ["Pouca luz", "Em cima do preto", "Vira para fora da linha"],
                ["Um valor no meio", "Na borda", "Segue reto"],
              ].map((row) => (
                <tr key={row[0]} className="border-b border-neutral-300">
                  {row.map((cell) => (
                    <td key={cell} className="py-2 pr-4">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className={h2}>Agora é com você</h2>
        <p className="mt-3">Escolha um desafio. Tudo roda no navegador, sem conta e sem robô. Para programar, use um computador.</p>
        <ul className="mt-4 space-y-4">
          {SIMULATOR_CHALLENGES.map((c) => (
            <li key={c.id}>
              <a href={challengeHref(c)} target="_blank" rel="noopener" className={textLink("inline", "inline-flex items-center gap-1 font-bold text-[#1e459f]")}>
                Abrir o desafio “{c.label}” no simulador
                <ArrowUpRight size={16} aria-hidden />
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
              <br />
              {c.level}. {c.goal}
            </li>
          ))}
        </ul>

        <h2 className={h2}>Para pensar</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>O que o robô fez que você não esperava?</li>
          <li>O que muda se a sala estiver mais clara?</li>
          <li>O que você ajustou primeiro, e por quê?</li>
        </ul>
      </div>
    </LessonArticle>
  );
}
