"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { DriveStep, Driver } from "driver.js";
import "driver.js/dist/driver.css";
import "./dashboard-tour.css";
import type { NavContext } from "../nav-model";
import { markDashboardTourSeen } from "@/features/stagebook/actions/tour";
import {
  DASHBOARD_TOUR_VERSION,
  buildTourSteps,
  tourSelector,
  type TourMode,
} from "./tour-model";
import { DASHBOARD_TOUR_EVENT } from "./tour-events";


const STORAGE_KEY = `rs:dashboard-tour:${DASHBOARD_TOUR_VERSION}`;

function readSeenLocally(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSeenLocally() {
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    /* modo privado / storage bloqueado: o banco já guarda */
  }
}

/** Visível e dentro da janela (o drawer fechado do celular fica fora da tela). */
function isOnScreen(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  if (rect.right <= 0 || rect.left >= window.innerWidth) return false;
  const style = window.getComputedStyle(el);
  return style.visibility !== "hidden" && style.display !== "none";
}

function prefersLessMotion(): boolean {
  const html = document.documentElement;
  if (html.dataset.motion === "off" || html.dataset.perf === "lite") return true;
  if (html.dataset.motion === "full") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Algum diálogo, menu ou o drawer do celular aberto: não abre o tour por cima. */
function somethingIsOpen(): boolean {
  if (document.querySelector("dialog[open], [role='dialog'][aria-modal='true']")) return true;
  const drawer = document.getElementById("lt-drawer") as HTMLInputElement | null;
  return Boolean(drawer?.checked && !window.matchMedia("(min-width: 1024px)").matches);
}

/**
 * Tour do painel com driver.js. Abre sozinho uma vez por versão
 * (`initialMode` vem do servidor) e sempre que alguém dispara
 * `DASHBOARD_TOUR_EVENT`.
 */
export function DashboardTour({
  initialMode,
  context,
  userName,
}: {
  initialMode: Exclude<TourMode, "replay"> | null;
  context: NavContext;
  userName: string | null;
}) {
  const pathname = usePathname();
  const driverRef = useRef<Driver | null>(null);
  const autoHandled = useRef(false);
  // Valores atuais sem recriar o callback a cada navegação.
  const latest = useRef({ context, userName, pathname });
  useEffect(() => {
    latest.current = { context, userName, pathname };
  }, [context, userName, pathname]);

  const start = useCallback(async (mode: TourMode) => {
    driverRef.current?.destroy();
    // driver.js só é baixado quando o tour abre (não pesa nas outras visitas).
    const { driver } = await import("driver.js");

    const { context: ctx, userName: name, pathname: path } = latest.current;
    const steps = buildTourSteps({
      mode,
      context: ctx,
      userName: name,
      onHome: path === "/dashboard",
    });

    // Só os passos com alvo na tela (desktop × celular, sidebar recolhida etc.).
    const driveSteps: DriveStep[] = [];
    for (const step of steps) {
      const found = step.target ? document.querySelector(tourSelector(step.target)) : null;
      const el = isOnScreen(found) ? found : null;
      if (step.target && !el && !step.fallbackCentered) continue;
      driveSteps.push({
        element: el ?? undefined,
        popover: {
          title: step.title,
          description: step.description,
          side: step.side,
          align: step.align,
        },
      });
    }
    if (driveSteps.length === 0) return;

    const shouldPersist = mode !== "replay";
    let persisted = false;
    const persist = () => {
      if (!shouldPersist || persisted) return;
      persisted = true;
      writeSeenLocally();
      void markDashboardTourSeen().catch(() => {});
    };

    const instance = driver({
      steps: driveSteps,
      animate: !prefersLessMotion(),
      smoothScroll: !prefersLessMotion(),
      showProgress: true,
      progressText: "{{current}} de {{total}}",
      nextBtnText: "Próximo",
      prevBtnText: "Voltar",
      doneBtnText: mode === "welcome" ? "Começar" : "Entendi",
      closeBtnLabel: "Fechar tour",
      allowClose: true,
      allowKeyboardControl: true,
      overlayClickBehavior: "none",
      overlayOpacity: 0.55,
      stagePadding: 6,
      stageRadius: 10,
      popoverOffset: 12,
      popoverClass: "rs-tour",
      // O usuário só olha: clicar no item destacado no meio do tour o tiraria do passo.
      disableActiveInteraction: true,
      onPopoverRender: (popover, { state }) => {
        // "Pular" no primeiro passo, para quem já conhece o painel.
        if (state.activeIndex === 0 && driveSteps.length > 1) {
          const skip = document.createElement("button");
          skip.type = "button";
          skip.className = "rs-tour-skip";
          skip.textContent = "Pular tour";
          skip.addEventListener("click", () => instance.destroy());
          popover.footerButtons.prepend(skip);
        }
      },
      onDestroyed: () => {
        persist();
        driverRef.current = null;
      },
    });

    driverRef.current = instance;
    instance.drive();
  }, []);

  // Abertura automática: uma vez por versão, depois que a página assenta.
  useEffect(() => {
    if (!initialMode || autoHandled.current || readSeenLocally()) return;

    let cancelled = false;
    let attempts = 0;
    let timer: number | undefined;
    const tryStart = () => {
      if (cancelled) return;
      // Espera um diálogo ou o drawer fecharem (até ~10 s); depois desiste nesta visita.
      if (somethingIsOpen()) {
        if (++attempts < 20) timer = window.setTimeout(tryStart, 500);
        return;
      }
      // Marcado só aqui (e não no início do efeito) para o StrictMode, que
      // monta, desmonta e monta de novo, não cancelar a única abertura.
      autoHandled.current = true;
      void start(initialMode);
    };
    timer = window.setTimeout(tryStart, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [initialMode, start]);

  // Abertura manual.
  useEffect(() => {
    const onOpen = () => void start("replay");
    window.addEventListener(DASHBOARD_TOUR_EVENT, onOpen);
    return () => window.removeEventListener(DASHBOARD_TOUR_EVENT, onOpen);
  }, [start]);

  // Trocar de página fecha o tour (os alvos podem ter sumido).
  useEffect(() => {
    return () => {
      driverRef.current?.destroy();
    };
  }, [pathname]);

  // Desmontar fecha.
  useEffect(() => () => driverRef.current?.destroy(), []);

  return null;
}
