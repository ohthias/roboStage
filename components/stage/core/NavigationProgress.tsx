"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Barra fina no topo enquanto a próxima página carrega.
 *
 * Começa no clique de qualquer link interno (antes de o servidor responder,
 * inclusive no modo leve, em que os links não pré-carregam) e termina quando a
 * rota muda. Assim a pessoa vê na hora que o clique foi aceito, mesmo quando
 * a página de destino (ex.: /dashboard) demora para montar.
 */
/** Páginas que já mostram o próprio indicador de navegação. */
const OWN_LOADER = /\/scouting(\/|$)/;

export function NavigationProgress() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const showTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const safety = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef(false);
  const finishRef = useRef<() => void>(() => {});

  useEffect(() => {
    const start = () => {
      pending.current = true;
      clearTimeout(showTimer.current);
      clearTimeout(safety.current);
      // Navegações instantâneas (página já em cache) não piscam a barra.
      showTimer.current = setTimeout(() => pending.current && setPhase("loading"), 120);
      // Nunca fica presa (ex.: navegação cancelada ou erro).
      safety.current = setTimeout(() => finish(), 20_000);
    };
    const finish = () => {
      if (!pending.current) return;
      pending.current = false;
      clearTimeout(showTimer.current);
      clearTimeout(safety.current);
      setPhase((p) => (p === "loading" ? "done" : "idle"));
    };
    finishRef.current = finish;

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || a.hasAttribute("download")) return;
      if (a.target && a.target !== "_self") return;
      let url: URL;
      try {
        url = new URL(a.href, location.href);
      } catch {
        return;
      }
      if (url.origin !== location.origin) return;
      // O QuickScout tem indicador próprio (features/quickscout/components/shared/NavigationLoader.tsx).
      if (OWN_LOADER.test(location.pathname)) return;
      // Só âncora ou mesma página: não há página nova para esperar.
      if (url.pathname === location.pathname) return;
      start();
    };
    const onPop = () => {
      if (!OWN_LOADER.test(location.pathname)) start();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      clearTimeout(showTimer.current);
      clearTimeout(safety.current);
    };
  }, []);

  // A rota mudou: a página nova (ou o loading.tsx dela) já está na tela.
  useEffect(() => {
    finishRef.current();
  }, [pathname]);

  useEffect(() => {
    if (phase !== "done") return;
    const t = setTimeout(() => setPhase("idle"), 350);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "idle") return null;
  return (
    <div
      role="progressbar"
      aria-label="Carregando a página"
      aria-busy={phase === "loading"}
      className="pointer-events-none fixed inset-x-0 top-0 z-[9999] h-[3px]"
    >
      <div
        className={
          phase === "loading"
            ? "h-full w-full origin-left bg-primary shadow-[0_0_8px_var(--color-primary)] [animation:stage-nav-progress_12s_cubic-bezier(0.08,0.8,0.2,1)_forwards] motion-reduce:animate-none motion-reduce:opacity-70"
            : "h-full w-full origin-left bg-primary opacity-0 transition-opacity duration-300"
        }
      />
    </div>
  );
}
