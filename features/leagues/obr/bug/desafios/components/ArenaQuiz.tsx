"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@robostage/stageui/core/Button";
import { cn } from "@robostage/stageui/lib";
import { browserStorage, loadJson, saveJson } from "@/features/leagues/obr/bug/shared/lib/progress";
import { CHAPTERS, QUIZ, QUIZ_KEY } from "../lib/content";
import { ToolRadio } from "@/components/kit";

type Saved = { answers: Record<string, number>; checked: boolean };
const EMPTY: Saved = { answers: {}, checked: false };
const isSaved = (v: unknown): v is Saved => !!v && typeof v === "object" && "answers" in v && typeof (v as Saved).answers === "object";
const LETTERS = ["A", "B", "C", "D"];

/** Quiz com respostas salvas neste navegador e relatório de aprendizagem. */
export function ArenaQuiz() {
  const [saved, setSaved] = useState<Saved>(EMPTY);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o storage só no cliente, depois da hidratação
    setSaved(loadJson(browserStorage(), QUIZ_KEY, EMPTY, isSaved));
  }, []);

  const update = (next: Saved) => {
    setSaved(next);
    saveJson(browserStorage(), QUIZ_KEY, next);
  };

  const answered = QUIZ.filter((q) => saved.answers[q.id] !== undefined).length;
  const correct = QUIZ.filter((q) => saved.answers[q.id] === q.answer).length;
  const review = [...new Set(QUIZ.filter((q) => saved.checked && saved.answers[q.id] !== q.answer).map((q) => q.chapter))];

  return (
    <div className="not-prose my-8">
      <ol className="space-y-4">
        {QUIZ.map((q, n) => {
          const a = saved.answers[q.id];
          const ok = a === q.answer;
          return (
            <li key={q.id} className="rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-4">
              <fieldset disabled={saved.checked}>
                <legend className="font-black">
                  {n + 1}. {q.prompt}
                </legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {q.options.map((o, i) => (
                    <label
                      key={o}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-tl-lg rounded-br-lg border px-3 py-1.5 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                        a === i ? "border-base-content bg-base-200 font-semibold" : "border-base-300",
                        saved.checked && i === q.answer && "border-success bg-success/10",
                      )}
                    >
                      <ToolRadio name={`quiz-${q.id}`} size="xs" checked={a === i} onChange={() => update({ ...saved, answers: { ...saved.answers, [q.id]: i } })} />
                      ({LETTERS[i]}) {o}
                    </label>
                  ))}
                </div>
              </fieldset>
              {saved.checked && (
                <p className="mt-3 flex items-start gap-2 text-sm">
                  {ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <XCircle size={16} className="mt-0.5 shrink-0 text-error" aria-hidden />}
                  <span>
                    <strong>{ok ? "Correto. " : `Resposta ${LETTERS[q.answer]}. `}</strong>
                    {q.explanation}{" "}
                    {!ok && (
                      <a className="font-bold text-primary hover:underline" href={`#${q.chapter}`}>
                        Revisar capítulo
                      </a>
                    )}
                  </span>
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {!saved.checked ? (
          <Button tone="primary" disabled={answered < QUIZ.length} onClick={() => update({ ...saved, checked: true })}>
            Ver resultado ({answered}/{QUIZ.length} respondidas)
          </Button>
        ) : (
          <Button tone="outline" iconLeft={<RotateCcw size={14} />} onClick={() => update(EMPTY)}>
            Refazer quiz
          </Button>
        )}
      </div>
      {saved.checked && (
        <section aria-label="Relatório de aprendizagem" className="mt-5 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-200/40 p-5" role="status">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">Relatório de aprendizagem</p>
          <p className="mt-1 text-2xl font-black">
            {correct} de {QUIZ.length}
          </p>
          <p className="mt-2 text-sm text-base-content/75">
            Cada resposta incorreta é uma oportunidade de revisar um conceito. Volte ao capítulo relacionado e experimente novamente. O resultado é uma
            avaliação de aprendizagem, não uma previsão de pontuação na OBR.
          </p>
          {review.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2 text-sm">
              {review.map((id) => (
                <li key={id}>
                  <a href={`#${id}`} className="rounded-tl-md rounded-br-md border border-base-300 bg-base-100 px-2 py-1 font-semibold hover:border-primary hover:text-primary">
                    {CHAPTERS.find((c) => c.id === id)?.label ?? id}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
