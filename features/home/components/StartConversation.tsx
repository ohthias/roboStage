"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "@robostage/stageui/core/StageLink";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { Mascot, cn, toneSoft } from "@robostage/stageui";
import { AUDIENCES, QUICK_LINKS, audienceById, startsFor, type AudienceId } from "../lib/audiences";
import { setStoredAudience, useStoredAudience } from "../lib/audience-store";
import { LEAGUES, LEAGUE_ENTRIES, leaguePath } from "../lib/home-data";
import { setStoredLeague, useStoredLeague } from "../lib/league-store";

/* ------------------------------------------------------------------ */
/*  A conversa do hero: o Bit pergunta quem é a pessoa e devolve só os   */
/*  caminhos que servem para ela.                                       */
/*                                                                      */
/*  · 6 respostas (audiences.ts): 5 tipos de conta + aluno sem conta.    */
/*  · Competidor e mentor também escolhem a liga (league-store, a mesma  */
/*    do filtro de ferramentas).                                         */
/*  · Antes de responder, os 3 links mais abertos já estão no rodapé.    */
/*  · Trocar de etapa leva o foco para a fala do Bit, que é lida.        */
/*  · Nada anima no carregamento; só depois de um clique.                */
/* ------------------------------------------------------------------ */

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function StartConversation({ className }: { className?: string }) {
  const who = useStoredAudience();
  const league = useStoredLeague() ?? "fll";
  const id = useId();
  const speech = useRef<HTMLHeadingElement>(null);
  // Passos dados pela pessoa: 0 = carregamento, nada anima nem rouba o foco.
  const [steps, setSteps] = useState(0);

  useEffect(() => {
    if (steps > 0) speech.current?.focus({ preventScroll: true });
  }, [steps]);

  const answer = (a: AudienceId | null) => {
    setStoredAudience(a);
    setSteps((n) => n + 1);
  };

  const audience = who ? audienceById(who) : null;
  const byLeague = !!audience && !Array.isArray(audience.starts);

  return (
    <section
      aria-labelledby={`${id}-speech`}
      className={cn("stage-paper relative rounded-tl-[1.75rem] rounded-br-[1.75rem] border border-base-300 bg-base-100 p-4 stage-shadow-lg sm:p-6", className)}
    >
      {/* A fala do Bit */}
      <div className="flex items-end gap-3">
        <span key={steps} aria-hidden className={cn("shrink-0", steps > 0 && "motion-safe:animate-[stage-launcher-hop_520ms_var(--ease-stage)]")}>
          <Mascot size={56} tone="neutral" />
        </span>
        <div className="relative min-w-0 flex-1 rounded-tl-xl rounded-tr-xl rounded-br-xl bg-base-200 px-4 py-3">
          <h2 ref={speech} id={`${id}-speech`} tabIndex={-1} className="text-lg font-black leading-snug tracking-tight outline-none">
            {audience ? `Boas-vindas, ${audience.label.toLowerCase()}!` : "Oi, eu sou o Bit. Quem é você por aqui?"}
          </h2>
          <p className="mt-0.5 text-sm leading-5 text-base-content/75">{audience ? audience.reply : "Eu mostro por onde começar."}</p>
        </div>
      </div>

      {!audience ? (
        <>
          <ul className="mt-4 grid grid-cols-2 gap-2">
            {AUDIENCES.map(({ id: key, label, self, icon: Icon, tone }) => (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => answer(key)}
                  className={cn(
                    "group flex h-full w-full cursor-pointer flex-col items-start gap-2 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3 text-left transition-colors duration-200 hover:border-base-content/50 sm:flex-row sm:items-center sm:gap-3",
                    FOCUS,
                  )}
                >
                  <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-tl-lg rounded-br-lg sm:size-10", toneSoft[tone])}>
                    <Icon size={19} strokeWidth={2} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold leading-tight">{label}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-base-content/70">{self}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-base-300 pt-3 text-sm">
            <span className="text-base-content/70">Com pressa?</span>
            {QUICK_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={cn("inline-flex min-h-9 items-center font-semibold underline decoration-base-content/30 underline-offset-4 hover:decoration-current", FOCUS)}>
                {l.label}
              </Link>
            ))}
          </div>
        </>
      ) : (
        <div className={cn(steps > 0 && "motion-safe:animate-[stage-rise_0.35s_var(--ease-out)_both]")}>
          {byLeague && (
            <div role="group" aria-label="Liga" className="mt-4 grid grid-cols-3 gap-1 rounded-tl-xl rounded-br-xl bg-base-200 p-1">
              {LEAGUES.map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={l === league}
                  onClick={() => setStoredLeague(l)}
                  className={cn(
                    "min-h-11 cursor-pointer rounded-tl-lg rounded-br-lg text-sm font-black transition-colors duration-200",
                    FOCUS,
                    l === league ? "bg-base-content text-base-100" : "text-base-content/70 hover:text-base-content",
                  )}
                >
                  {LEAGUE_ENTRIES[l].short}
                </button>
              ))}
            </div>
          )}

          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {startsFor(audience, league).map(({ icon: Icon, label, hint, href, account }) => (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    "group flex h-full min-h-14 items-center gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3 transition-colors duration-200 hover:border-base-content/50",
                    FOCUS,
                  )}
                >
                  <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-tl-lg rounded-br-lg", toneSoft[audience.tone])}>
                    <Icon size={19} strokeWidth={2} />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-bold leading-tight">
                      {label}
                      {account && (
                        <>
                          <Lock size={12} aria-hidden className="shrink-0 text-base-content/60" />
                          <span className="sr-only">(pede login)</span>
                        </>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-base-content/70">{hint}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {audience.account && (
            <p className="mt-4 text-sm leading-6 text-base-content/75">
              {audience.account}{" "}
              <Link href="/sign-up" className={cn("font-bold text-base-content underline underline-offset-4", FOCUS)}>
                Criar conta
              </Link>
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-base-300 pt-3 text-sm">
            <button type="button" onClick={() => answer(null)} className={cn("inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-base-content/75 hover:text-base-content", FOCUS)}>
              <ArrowLeft size={15} aria-hidden />
              Não sou {audience.label.toLowerCase()}
            </button>
            <Link href={byLeague ? leaguePath(league) : "/recursos"} className={cn("inline-flex min-h-9 items-center gap-1.5 font-bold hover:underline", FOCUS)}>
              {byLeague ? `Tudo da ${LEAGUE_ENTRIES[league].short}` : "Todos os recursos"}
              <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
