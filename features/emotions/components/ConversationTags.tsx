"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/stage/core/StageLink";
import { ArrowUpRight, Check, Scissors } from "lucide-react";
import { cn, useReducedMotion } from "@/components/stage";
import { CONVERSATIONS, eetHref, type Conversation } from "../lib/content";
import { toneVarOf } from "./Glyphs";
import "./faz-parte.css";

/** Texto legível sobre a faixa de cada tom. */
const BAND_TEXT: Record<string, string> = {
  primary: "text-white",
  secondary: "text-white",
  info: "text-white",
  success: "text-white",
  accent: "text-[oklch(20%_0.015_60)]",
  warning: "text-[oklch(20%_0.015_60)]",
};

/** Inclinações fixas (sem Math.random: servidor e navegador desenham igual). */
const TILT = [-2.2, 1.6, -1, 2, -1.6, 1.2];

/** Tempos do recorte: a tesoura corre, o canhoto cai, a página abre. */
const CUT_MS = 460;
const NAVIGATE_MS = 1050;

/** Borda serrilhada do papel rasgado (embaixo da parte de cima, em cima do canhoto). */
const TEETH = 18;
const DEPTH = "7px";
const zigBottom = `polygon(0 0, 100% 0, ${Array.from({ length: TEETH + 1 }, (_, k) => {
  const i = TEETH - k;
  return `${(i / TEETH) * 100}% ${i % 2 ? `calc(100% - ${DEPTH})` : "100%"}`;
}).join(", ")})`;
const zigTop = `polygon(${Array.from({ length: TEETH + 1 }, (_, k) => `${(k / TEETH) * 100}% ${k % 2 ? DEPTH : "0"}`).join(", ")}, 100% 100%, 0 100%)`;

type Stage = "idle" | "cutting" | "torn";

/**
 * A Stage UI anima tudo com `data-motion="full"`, mas aqui o pedido do
 * sistema vale (como no Every Stage Matters): o recorte atrasa a navegação.
 */
const wantsLessMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "off";

function TagCard({ c, index, total }: { c: Conversation; index: number; total: string }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<Stage>("idle");
  const timers = useRef<number[]>([]);
  const href = eetHref.conversation(c.slug);

  useEffect(() => {
    const list = timers.current;
    // Voltar pelo histórico (bfcache) traz o crachá inteiro de novo.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setStage("idle");
    };
    window.addEventListener("pageshow", onShow);
    return () => {
      list.forEach(clearTimeout);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    // Nova aba, janela ou download: comportamento normal do link.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (reduce || wantsLessMotion()) return; // menos movimento: abre direto
    e.preventDefault();
    if (stage !== "idle") return;
    router.prefetch(href);
    setStage("cutting");
    timers.current.push(
      window.setTimeout(() => setStage("torn"), CUT_MS),
      window.setTimeout(() => router.push(href), NAVIGATE_MS),
    );
  };

  const active = stage !== "idle";
  const torn = stage === "torn";

  return (
    <li className="relative w-[78%] shrink-0 snap-center sm:w-auto">
      {/* alfinete e cordão */}
      <span aria-hidden="true" className="absolute -top-12 left-1/2 z-10 -translate-x-1/2">
        <span className="block size-3.5 rounded-full border-2 border-base-content bg-base-100 shadow-[2px_2px_0_0_var(--color-base-content)]" />
      </span>
      <span aria-hidden="true" className="absolute -top-10 left-1/2 h-10 w-[3px] -translate-x-1/2 rounded-full" style={{ background: toneVarOf[c.tone] }} />

      <Link
        href={href}
        onClick={onClick}
        onPointerEnter={() => router.prefetch(href)}
        aria-busy={active || undefined}
        data-stage={stage}
        style={{ rotate: active ? "0deg" : `${TILT[index % TILT.length]}deg` }}
        className="group relative block origin-top transition-[rotate,translate] duration-300 ease-out hover:!rotate-0 hover:-translate-y-1 focus-visible:!rotate-0 focus-visible:outline-none motion-reduce:transition-none"
      >
        {/* a sombra dura vem de um filtro, para seguir o recorte serrilhado */}
        <div className="eet-tag-shadow relative rounded-[1.4rem] group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-primary">
          {/* parte que fica: a credencial */}
          <div
            className={cn(
              "stage-paper relative flex min-h-56 flex-col overflow-hidden rounded-t-[1.4rem] border-2 border-b-0 border-base-content bg-base-100",
              torn && "eet-tug",
            )}
            style={torn ? { clipPath: zigBottom } : undefined}
          >
            <span aria-hidden="true" className="mx-auto mt-3 block h-2.5 w-14 shrink-0 rounded-full border-2 border-base-content bg-base-200" />
            <div className={cn("mt-3 flex items-center justify-between px-5 py-2 font-mono text-[11px] font-bold", BAND_TEXT[c.tone])} style={{ background: toneVarOf[c.tone] }}>
              <span className="uppercase tracking-[0.2em]">Faz Parte.</span>
              <span>
                {String(index + 1).padStart(2, "0")}/{total}
              </span>
            </div>
            <div className="relative flex-1 px-5 pb-6 pt-6">
              <span aria-hidden="true" className="absolute right-4 top-1 text-[5.5rem] font-black leading-none text-base-content/10">
                “
              </span>
              <h3 className="relative text-[1.55rem] font-black leading-[1.08] tracking-tight">{c.title}</h3>
            </div>
          </div>

          {/* canhoto: é ele que é recortado e cai */}
          <div
            className={cn(
              "stage-paper relative rounded-b-[1.4rem] border-2 border-t-0 border-base-content bg-base-100 px-5 pb-5 pt-5",
              "origin-[30%_0] transition-[translate,rotate,opacity] duration-[600ms] ease-[cubic-bezier(.55,0,.85,.35)]",
              torn && "translate-y-[160%] rotate-[11deg] opacity-0",
            )}
            style={torn ? { clipPath: zigTop } : undefined}
          >
            {/* picote, com os meios-círculos das laterais */}
            <span aria-hidden="true" className="absolute inset-x-4 top-0 border-t-2 border-dashed border-base-content/35" />
            <span aria-hidden="true" className="eet-notch-left absolute -left-[12px] top-0 size-5 -translate-y-1/2 rounded-full border-2 border-base-content bg-base-200" />
            <span aria-hidden="true" className="eet-notch-right absolute -right-[12px] top-0 size-5 -translate-y-1/2 rounded-full border-2 border-base-content bg-base-200" />

            {/* tesoura correndo pelo picote */}
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-0 z-10 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-base-content text-base-100 transition-[left,opacity] ease-linear",
                active ? "opacity-100" : "opacity-0",
              )}
              style={{ left: active ? "calc(100% - 0.5rem)" : "0.5rem", transitionDuration: active ? `${CUT_MS}ms` : "0ms" }}
            >
              <Scissors size={15} className="rotate-180" />
            </span>

            <span className="flex items-center justify-between text-sm font-bold">
              <span className="text-base-content/55">{active ? "Recortando…" : "Para levar"}</span>
              <span className="inline-flex items-center gap-1 text-primary">
                {active ? (
                  <>
                    Levado <Check size={15} aria-hidden />
                  </>
                ) : (
                  <>
                    Recortar e ler{" "}
                    <ArrowUpRight size={15} aria-hidden className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </>
                )}
              </span>
            </span>
          </div>
        </div>
      </Link>
    </li>
  );
}

/**
 * "Continue a conversa" como credenciais presas na parede do box: cada frase
 * é um crachá pendurado por um cordão. Ao clicar, uma tesoura corre pelo
 * picote, o canhoto se solta e cai, e a página da frase abre. Com "reduzir
 * movimento", o link abre direto. No celular, a fileira rola na horizontal.
 */
export function ConversationTags({ className }: { className?: string }) {
  const total = String(CONVERSATIONS.length).padStart(2, "0");
  return (
    <ul
      className={cn(
        "-mx-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-6 pb-8 pt-14 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-x-8 sm:gap-y-20 sm:overflow-visible sm:px-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {CONVERSATIONS.map((c, i) => (
        <TagCard key={c.slug} c={c} index={i} total={total} />
      ))}
    </ul>
  );
}
