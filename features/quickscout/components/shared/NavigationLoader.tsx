"use client";

/**
 * Indicador de navegação do QuickScout.
 *
 * As páginas da competição, da equipe e do comparador são dinâmicas e não
 * são pré-carregadas (seriam centenas de links no radar). Sem retorno visual,
 * o clique parecia não ter efeito enquanto o servidor montava a próxima
 * página. Agora todo clique interno liga uma barra no topo e, se a espera
 * passar de um instante, um aviso "Abrindo a competição…". Tudo some quando
 * o endereço muda (ou depois de um tempo máximo, para nunca travar a tela).
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { withDemo } from "@/features/quickscout/lib/client/demo";
import { ToolSpinner } from "@/components/kit";

type Pending = { label: string; startedAt: number; from: string } | null;

let pending: Pending = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Rótulo pelo destino. */
export function navigationLabel(href: string): string {
  const path = href.split("?")[0];
  if (/\/event\//.test(path)) return "Abrindo a competição…";
  if (/\/team\//.test(path)) return "Abrindo o perfil da equipe…";
  if (/\/compare$/.test(path)) return "Abrindo o comparador…";
  if (/\/estrategia$/.test(path)) return "Abrindo a estratégia…";
  return "Carregando…";
}

const currentUrl = () => (typeof window === "undefined" ? "" : window.location.pathname + window.location.search);

/** Marca o início de uma navegação interna (ignorada se o destino é a página atual). */
export function startNavigation(href: string) {
  if (typeof window === "undefined") return;
  const target = new URL(href, window.location.href);
  if (target.origin !== window.location.origin) return;
  if (target.pathname + target.search === currentUrl()) return;
  pending = { label: navigationLabel(target.pathname), startedAt: Date.now(), from: currentUrl() };
  emit();
}

export function endNavigation() {
  if (!pending) return;
  pending = null;
  emit();
}

/** Clique "normal" (sem nova aba, sem tecla modificadora): o que de fato navega aqui. */
export function isPlainClick(e: React.MouseEvent<HTMLElement>) {
  return !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/** `router.push` que liga o indicador e preserva o modo demonstração. */
export function useQsNavigate() {
  const router = useRouter();
  return useCallback(
    (href: string) => {
      const url = withDemo(href);
      startNavigation(url);
      router.push(url);
    },
    [router],
  );
}

const MAX_WAIT_MS = 25_000;
const SHOW_CARD_AFTER_MS = 250;
const SLOW_AFTER_MS = 6_000;

/** Monte uma vez (layout do QuickScout). */
export function NavigationLoader() {
  const state = useSyncExternalStore(subscribe, () => pending, () => null);
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [clock, setClock] = useState({ at: 0, ms: 0 });

  // O endereço mudou: a próxima página chegou.
  useEffect(() => {
    endNavigation();
  }, [pathname, search]);

  // Relógio só enquanto há navegação pendente (para o aviso e o tempo máximo).
  useEffect(() => {
    if (!state) return;
    const id = window.setInterval(() => {
      const ms = Date.now() - state.startedAt;
      if (ms > MAX_WAIT_MS) endNavigation();
      else setClock({ at: state.startedAt, ms });
    }, 250);
    // Voltar/avançar do navegador também encerra.
    const onPop = () => endNavigation();
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("popstate", onPop);
    };
  }, [state]);

  if (!state) return null;
  const elapsed = clock.at === state.startedAt ? clock.ms : 0;

  return (
    <>
      <style>{`
        @keyframes qs-nav-bar { 0% { transform: translateX(-100%); } 100% { transform: translateX(250%); } }
        @media (prefers-reduced-motion: reduce) { .qs-nav-bar-fill { animation: none !important; width: 100% !important; opacity: .6; } }
      `}</style>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-primary/20" aria-hidden>
        <div className="qs-nav-bar-fill h-full w-2/5 bg-primary" style={{ animation: "qs-nav-bar 1.1s ease-in-out infinite" }} />
      </div>
      {elapsed >= SHOW_CARD_AFTER_MS && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-base-100/55 backdrop-blur-[2px]">
          <div
            role="status"
            aria-live="polite"
            className="stage-paper flex max-w-xs items-center gap-3 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 px-5 py-4 shadow-xl"
          >
            <ToolSpinner size="md" className="text-primary" aria-hidden />
            <div>
              <p className="font-semibold">{state.label}</p>
              <p className="text-xs text-base-content/60">
                {elapsed >= SLOW_AFTER_MS ? "O primeiro acesso a um evento pode levar alguns segundos. Quase lá." : "Buscando os dados mais recentes."}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
