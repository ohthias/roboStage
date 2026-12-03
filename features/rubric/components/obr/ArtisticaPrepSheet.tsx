"use client";

import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { cn } from "@/components/stage";
import {
  BRING_LIST,
  FEATURE_COUNT,
  FEATURES,
  PRACTICE_QUESTIONS,
  type FeatureId,
} from "@/features/rubric/lib/obr-artistica";

interface ArtisticaPrepSheetProps {
  features: FeatureId[];
  onToggleFeature: (id: FeatureId) => void;
  checklist: Record<string, boolean>;
  onToggleItem: (id: string) => void;
  answers: Record<string, string>;
  onAnswer: (id: string, value: string) => void;
}

const areaCls =
  "w-full resize-none border-0 bg-base-100 px-3 py-2 text-[13px] text-base-content transition-colors placeholder:text-base-content/35 focus:bg-base-200/50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary/20";

function Box({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "mt-0.5 grid size-4 shrink-0 place-items-center rounded-tl-[5px] rounded-br-[5px] border",
        on ? "border-primary bg-primary text-primary-content" : "border-base-content/35",
      )}
    >
      {on && <Check className="size-3" strokeWidth={3} />}
    </span>
  );
}

export default function ArtisticaPrepSheet({
  features,
  onToggleFeature,
  checklist,
  onToggleItem,
  answers,
  onAnswer,
}: ArtisticaPrepSheetProps) {
  const full = features.length >= FEATURE_COUNT;

  return (
    <section className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
      <header className="border-b border-base-300 px-4 py-3 sm:px-5">
        <p className="font-mono text-[11px] font-semibold tracking-wider text-primary">PR</p>
        <h2 className="text-lg font-black tracking-tight">Preparação para a entrevista</h2>
        <p className="mt-1 max-w-3xl text-[13px] leading-6 text-base-content/65">
          Escolham os quatro recursos que a equipe vai destacar, confiram o material que o manual pede para levar e
          ensaiem respostas para perguntas que podem aparecer. No dia, as perguntas não são padronizadas: os juízes
          perguntam o que precisarem para entender as ideias, a construção e a programação de vocês.
        </p>
      </header>

      {/* Recursos */}
      <div className="border-b border-base-300 px-4 py-4 sm:px-5">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
            Os quatro recursos da equipe
          </p>
          <span className={cn("font-mono text-xs", full ? "text-success" : "text-base-content/60")}>
            {features.length}/{FEATURE_COUNT}
          </span>
        </div>
        <p className="mb-3 max-w-3xl text-xs text-base-content/60">
          Os mesmos quatro do Pôster e do Vídeo de Demonstração Técnica. Eles abrem a aba Recursos escolhidos.
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const on = features.includes(f.id);
            const locked = !on && full;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                aria-disabled={locked}
                onClick={() => !locked && onToggleFeature(f.id)}
                title={locked ? "Já há quatro recursos. Desmarque um para trocar." : undefined}
                className={cn(
                  "stage-paper flex items-start gap-2.5 rounded-tl-xl rounded-br-xl border p-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  on
                    ? "stage-shadow-sm -translate-y-0.5 border-transparent bg-secondary text-secondary-content"
                    : "border-base-300 bg-base-100 hover:border-secondary/40",
                  locked && "cursor-not-allowed opacity-45 hover:border-base-300",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-tl-md rounded-br-md font-mono text-[10px] font-bold",
                    on ? "bg-base-100 text-base-content" : "bg-base-200 text-base-content/60",
                  )}
                >
                  {on ? <Check className="size-3.5" strokeWidth={3} /> : f.short}
                </span>
                <span className="text-[13px] font-semibold leading-snug">{f.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* O que levar */}
      <div className="border-b border-base-300 px-4 py-4 sm:px-5">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">O que levar</p>
        <p className="mb-3 max-w-3xl text-xs text-base-content/60">
          O manual pede todos os sistemas robóticos físicos e cópias do trabalho em formato fácil de visualizar.
        </p>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-base-300 bg-base-300 sm:grid-cols-2">
          {BRING_LIST.map((item) => {
            const on = !!checklist[item.id];
            return (
              <label
                key={item.id}
                className="flex cursor-pointer items-start gap-3 bg-base-100 px-3 py-2.5 transition-colors hover:bg-base-200/60 has-[input:focus-visible]:bg-primary/5"
              >
                <input type="checkbox" checked={on} onChange={() => onToggleItem(item.id)} className="peer sr-only" />
                <Box on={on} />
                <span className="text-[13px]">
                  <span className={cn("font-semibold", on && "line-through decoration-base-content/40")}>{item.label}</span>
                  {item.hint && <span className="block text-xs text-base-content/55">{item.hint}</span>}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Perguntas de ensaio */}
      <div className="space-y-3 px-4 py-4 sm:px-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Perguntas para ensaiar</p>
          <p className="mt-1 max-w-3xl text-xs text-base-content/60">
            Exemplos para treinar, não uma lista oficial. Anotem quem responde e os pontos-chave da resposta.
          </p>
          <Link
            href="/obr/recall?tema=robotica-artistica"
            className="no-print mt-2 inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline"
          >
            Treinar mais perguntas em flashcards no Recall <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        {PRACTICE_QUESTIONS.map((q, i) => (
          <div key={q.id} className="overflow-hidden rounded-md border border-l-4 border-base-300 border-l-accent">
            <label htmlFor={`ans-${q.id}`} className="flex gap-2 border-b border-base-300 bg-base-200/50 px-3 py-2 text-[13px]">
              <span className="font-mono text-xs text-base-content/40">{String(i + 1).padStart(2, "0")}</span>
              <span className="font-semibold">{q.text}</span>
            </label>
            <textarea
              id={`ans-${q.id}`}
              value={answers[q.id] ?? ""}
              onChange={(e) => onAnswer(q.id, e.target.value)}
              rows={2}
              placeholder="Quem responde e o que não pode faltar na resposta"
              className={areaCls}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
