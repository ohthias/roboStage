"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ExternalLink, Play, Printer, Radio, X } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { toolButton } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";
import type { LessonSection } from "../../lib/lessons.server";
import { loadProgress, NO_PROGRESS, partKey, saveProgress, toggle, type Progress } from "../../lib/progress";
import { LessonHtml } from "./LessonHtml";
import { LessonTrack } from "./LessonTrack";

/** Pergunta ao site em que parte o professor está. Aba escondida não pergunta. */
function useLive(slug: string | null, following: boolean) {
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    if (!slug) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      if (!document.hidden) {
        try {
          const res = await fetch(`/api/aula/${slug}/ao-vivo`);
          const body = (await res.json()) as { step?: unknown };
          if (!stop && res.ok) setStep(typeof body.step === "number" ? body.step : null);
        } catch {
          /* sem rede: fica na última parte conhecida */
        }
      }
      if (!stop) timer = setTimeout(ask, following ? 4000 : 20_000);
    };
    void ask();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [slug, following]);
  return step;
}

export type NextLesson = { href: string; title: string } | null;

/** A aula publicada: leitura corrida ou uma parte por vez, com o andamento na pista. */
export function LessonReader({ slug, title, html, sections, next = null, trail = null }: { /** nulo na aula de exemplo */ slug: string | null; title: string; html: string; sections: LessonSection[]; next?: NextLesson; trail?: { href: string; title: string } | null }) {
  const [progress, setProgress] = useState<Progress>(NO_PROGRESS);
  const [step, setStep] = useState<number | null>(null);
  const [following, setFollowing] = useState(false);
  const live = useLive(slug, following);
  const id = slug ?? "exemplo";
  const titles = useMemo(() => sections.map((s) => s.title), [sections]);
  const steps = sections.length > 1;

  // Só depois de montar: o servidor não conhece o andamento de quem lê.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProgress(loadProgress(id));
  }, [id]);
  const update = useCallback(
    (change: (p: Progress) => Progress) =>
      setProgress((p) => {
        const n = change(p);
        saveProgress(id, n);
        return n;
      }),
    [id],
  );
  const checks = useMemo(() => new Set(progress.checks), [progress.checks]);
  const done = useMemo(() => new Set(titles.flatMap((t, i) => (progress.done.includes(partKey(t, i, titles)) ? [i] : []))), [progress.done, titles]);
  const onCheck = useCallback((key: string, on: boolean) => update((p) => ({ ...p, checks: toggle(p.checks, key, on) })), [update]);
  const finish = (i: number) => update((p) => ({ ...p, done: toggle(p.done, partKey(titles[i], i, titles), true), finished: p.finished || i === titles.length - 1 }));

  // Acompanhando, a parte do telão é a parte da tela.
  const shown = following && live !== null ? Math.min(live, sections.length - 1) : step;
  const firstOpen = titles.findIndex((_, i) => !done.has(i));

  return (
    <>
      {steps && (
        <div className="mb-10 border-y border-neutral-300 py-5 print:hidden">
          <LessonTrack titles={titles} current={firstOpen < 0 ? titles.length - 1 : firstOpen} done={done} onGo={setStep} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ToolButton variant="primary" size="md" icon={<Play />} onClick={() => setStep(Math.max(0, firstOpen))}>
              {done.size === 0 ? "Começar, uma parte por vez" : firstOpen < 0 ? "Rever as partes" : `Continuar na parte ${firstOpen + 1}`}
            </ToolButton>
            <ToolButton size="md" icon={<Printer />} onClick={() => window.print()}>
              Imprimir
            </ToolButton>
            <p className="text-sm">
              {done.size} de {titles.length} concluídas. Fica guardado só neste navegador.
            </p>
          </div>
        </div>
      )}
      {live !== null && steps && (
        <p role="status" className="mb-8 flex flex-wrap items-center gap-3 rounded-lg bg-secondary px-4 py-3 text-secondary-content print:hidden">
          <Radio className="size-5" aria-hidden />
          <span className="min-w-40 flex-1 font-semibold">A aula está ao vivo, na parte {Math.min(live, titles.length - 1) + 1}.</span>
          <ToolButton size="md" className="text-base-content" onClick={() => setFollowing(true)}>
            Acompanhar o professor
          </ToolButton>
        </p>
      )}
      <LessonHtml html={html} checks={checks} onCheck={onCheck} className="aula" />
      {trail && (
        <p className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-neutral-300 pt-5 print:hidden">
          <Link href={trail.href} className="underline underline-offset-4">
            Trilha: {trail.title}
          </Link>
          {next && (
            <Link href={next.href} className={toolButton({ variant: "primary", size: "md" })}>
              Próxima aula: {next.title} <ArrowRight />
            </Link>
          )}
        </p>
      )}
      {shown !== null && (
        <StepDialog
          title={title}
          sections={sections}
          step={shown}
          done={done}
          checks={checks}
          following={following && live !== null}
          canFollow={live !== null}
          next={next}
          onCheck={onCheck}
          onFollow={() => setFollowing(true)}
          onGo={(i) => {
            setFollowing(false);
            setStep(i);
          }}
          onDone={finish}
          onClose={() => {
            setFollowing(false);
            setStep(null);
          }}
        />
      )}
    </>
  );
}

function StepDialog({ title, sections, step, done, checks, following, canFollow, next, onCheck, onFollow, onGo, onDone, onClose }: { title: string; sections: LessonSection[]; step: number; done: ReadonlySet<number>; checks: ReadonlySet<string>; following: boolean; canFollow: boolean; next: NextLesson; onCheck: (key: string, on: boolean) => void; onFollow: () => void; onGo: (i: number) => void; onDone: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const [seen, setSeen] = useState(step);
  if (seen !== step) {
    setSeen(step);
    setChallenge(null);
    setEnded(false);
  }
  const s = sections[step];
  const last = step === sections.length - 1;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    const page = document.documentElement;
    const before = page.style.overflow;
    page.style.overflow = "hidden";
    return () => {
      page.style.overflow = before;
    };
  }, []);
  useEffect(() => {
    top.current?.focus({ preventScroll: true });
    ref.current?.querySelector("[data-scroll]")?.scrollTo({ top: 0 });
  }, [step, ended]);

  const advance = () => {
    onDone(step);
    if (last) setEnded(true);
    else onGo(step + 1);
  };

  return (
    <dialog
      ref={ref}
      data-theme="lightScheme"
      aria-label={`${title}, uma parte por vez`}
      onClose={onClose}
      onCancel={(e) => {
        // O Esc fecha primeiro o simulador, depois a aula.
        if (challenge) {
          e.preventDefault();
          setChallenge(null);
        }
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0 text-neutral-900 [color-scheme:light] print:hidden"
    >
      <div className="flex h-full flex-col">
        <header className="border-b border-neutral-300 px-4 pt-3 sm:px-8">
          <div className="flex items-center justify-between gap-4">
            <p className="min-w-0 truncate text-sm font-semibold">{title}</p>
            <ToolButton icon={<X />} onClick={onClose}>
              Sair
            </ToolButton>
          </div>
          <LessonTrack titles={sections.map((x) => x.title)} current={step} done={done} onGo={onGo} className="mx-auto h-[4.5rem] max-w-5xl" />
        </header>

        {challenge ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-wrap items-center gap-2 px-4 py-2 sm:px-8">
              <ToolButton icon={<ArrowLeft />} onClick={() => setChallenge(null)}>
                Voltar para a aula
              </ToolButton>
              <a href={challenge} target="_blank" rel="noopener" className={toolButton({})}>
                <ExternalLink /> Abrir em outra aba
              </a>
            </div>
            <iframe src={challenge} title="Simulador do resgate" className="w-full flex-1 border-t border-neutral-300" />
          </div>
        ) : (
          <div data-scroll className="min-h-0 flex-1 overflow-y-auto px-5 py-8 sm:px-8 sm:py-12">
            <div className="mx-auto max-w-3xl">
              {ended ? (
                <div className="py-10 text-center">
                  <h2 ref={top} tabIndex={-1} className="text-4xl font-black tracking-tight outline-none sm:text-5xl">
                    Chegou ao fim da pista
                  </h2>
                  <p className="mt-4 text-lg">
                    {done.size === sections.length ? `Você concluiu as ${sections.length} partes.` : `Você concluiu ${done.size} de ${sections.length} partes. As que faltam estão na linha, em cima.`}
                  </p>
                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    {next && (
                      <Link href={next.href} className={toolButton({ variant: "primary", size: "md" })}>
                        Próxima aula: {next.title}
                      </Link>
                    )}
                    <ToolButton size="md" onClick={onClose}>
                      Ler a aula inteira
                    </ToolButton>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-base font-semibold text-neutral-600">
                    Parte {step + 1} de {sections.length}
                    {s.minutes && `, ${s.minutes} minutos`}
                  </p>
                  <h2 ref={top} tabIndex={-1} className="mb-6 mt-1 text-4xl font-black leading-tight tracking-tight outline-none [overflow-wrap:anywhere] sm:text-5xl">
                    {s.title}
                  </h2>
                  <LessonHtml html={s.html} checks={checks} onCheck={onCheck} onChallenge={setChallenge} className="aula text-lg sm:text-xl [&_.sb-checklist_li]:cursor-pointer [&_.sb-checklist_li]:border-b [&_.sb-checklist_li]:border-neutral-300 [&_.sb-checklist_li]:py-3 [&_.sb-checklist_input]:mr-2 [&_.sb-checklist_input]:size-5 [&_.sb-checklist_input]:align-[-0.15em]" />
                </>
              )}
            </div>
          </div>
        )}

        {!challenge && !ended && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-300 px-4 py-3 sm:px-8">
            <ToolButton size="md" icon={<ArrowLeft />} disabled={step === 0} onClick={() => onGo(step - 1)}>
              Voltar
            </ToolButton>
            {canFollow && (
              <button type="button" onClick={following ? undefined : onFollow} disabled={following} className={cn("flex items-center justify-center gap-2 text-sm font-semibold max-sm:order-first max-sm:w-full", !following && "underline underline-offset-4")}>
                <Radio className="size-4" aria-hidden />
                {following ? "Acompanhando o professor" : "Voltar para a parte do professor"}
              </button>
            )}
            <ToolButton size="md" variant="primary" icon={<Check />} onClick={advance}>
              {last ? "Concluir a aula" : "Concluir e seguir"}
            </ToolButton>
          </footer>
        )}
      </div>
    </dialog>
  );
}
