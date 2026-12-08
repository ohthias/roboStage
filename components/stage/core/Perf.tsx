"use client";

import { useEffect, useSyncExternalStore } from "react";
import { PERF_PROBE_KEY, PERF_STORAGE_KEY } from "./perf-script";

/* ------------------------------------------------------------------ */
/*  Modo leve (aparelhos com pouca potência)                           */
/*                                                                     */
/*  <html data-perf="lite"> é posto pelo PERF_BOOT_SCRIPT no <head>.   */
/*  No CSS (stage.css) ele tira textura, desfoque (backdrop-filter),   */
/*  filtros SVG dos stickers e enfeites em laço; no JS, TiltCard,      */
/*  Magnetic e Parallax ficam parados, o confete encolhe e o vídeo de  */
/*  fundo fica no poster. Conteúdo, layout e cores não mudam.          */
/* ------------------------------------------------------------------ */

export type PerfPreference = "auto" | "lite" | "full";

/** true quando a página está no modo leve. */
export function isLowPower() {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.perf === "lite";
}

/* Um ouvinte para a página toda. */
const subs = new Set<() => void>();
let cleanup: (() => void) | null = null;
function subscribe(cb: () => void) {
  subs.add(cb);
  if (!cleanup) {
    const fire = () => subs.forEach((f) => f());
    const mo = new MutationObserver(fire);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-perf"] });
    cleanup = () => mo.disconnect();
  }
  return () => {
    subs.delete(cb);
    if (!subs.size && cleanup) {
      cleanup();
      cleanup = null;
    }
  };
}

/** Hook reativo do modo leve (false no servidor). */
export function useLowPower() {
  return useSyncExternalStore(subscribe, isLowPower, () => false);
}

/** Preferência salva neste navegador ("auto" quando não há). */
export function getPerfPreference(): PerfPreference {
  try {
    const v = localStorage.getItem(PERF_STORAGE_KEY);
    return v === "lite" || v === "full" ? v : "auto";
  } catch {
    return "auto";
  }
}

/**
 * Muda a preferência e aplica na hora. "auto" volta para a detecção
 * (RAM, núcleos, economia de dados e o teste de quadros da sessão).
 */
export function setPerfPreference(pref: PerfPreference) {
  const html = document.documentElement;
  try {
    if (pref === "auto") localStorage.removeItem(PERF_STORAGE_KEY);
    else localStorage.setItem(PERF_STORAGE_KEY, pref);
  } catch {
    /* modo privado: vale só nesta página */
  }
  if (pref === "auto") {
    let probe = false;
    try {
      probe = sessionStorage.getItem(PERF_PROBE_KEY) === "lite";
    } catch {}
    html.dataset.perf = probe || detectLowPowerDevice() ? "lite" : "full";
    html.dataset.perfSource = probe ? "probe" : "auto";
  } else {
    html.dataset.perf = pref;
    html.dataset.perfSource = "user";
  }
}

/** Mesma regra do PERF_BOOT_SCRIPT (sem o teste de quadros). */
export function detectLowPowerDevice() {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const m = n.deviceMemory ?? 0;
  const h = n.hardwareConcurrency ?? 0;
  const c = n.connection ?? {};
  return Boolean(
    c.saveData ||
      /(^|-)2g$/.test(c.effectiveType ?? "") ||
      (m && m <= 2) ||
      (h && h <= 2) ||
      (m && m <= 4 && h && h <= 4),
  );
}

/* ------------------------------------------------------------- PROBE */

/** Mediana dos intervalos entre quadros (ms) durante `frames` quadros. */
function sampleFrames(frames: number): Promise<number> {
  return new Promise((resolve) => {
    const deltas: number[] = [];
    let last = 0;
    const tick = (t: number) => {
      if (last) deltas.push(t - last);
      last = t;
      if (deltas.length < frames) requestAnimationFrame(tick);
      else {
        deltas.sort((a, b) => a - b);
        resolve(deltas[Math.floor(deltas.length / 2)]);
      }
    };
    requestAnimationFrame(tick);
  });
}

const idle = (ms: number) =>
  new Promise<void>((resolve) => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(() => resolve(), { timeout: 2000 }) : resolve()), ms);
  });

/** Quadro mais lento que isto (≈ 28 fps) nas duas amostras = aparelho lento. */
const SLOW_FRAME_MS = 36;

/**
 * PerfProbe — para navegadores que não informam RAM (Safari, Firefox):
 * uma vez por sessão, com a página parada e visível, mede a fluidez em duas
 * janelas curtas (~40 quadros cada). Se as duas ficarem abaixo de ~28 fps,
 * liga o modo leve até o fim da sessão. Não roda se a pessoa escolheu um
 * modo nas configurações nem se a página já está no modo leve.
 *
 * Fica no layout raiz; não desenha nada.
 */
export function PerfProbe() {
  useEffect(() => {
    const html = document.documentElement;
    // Páginas de erro/404 montadas no navegador não rodam o script do <head>
    // (React não executa <script> inserido no cliente): aplica aqui.
    if (!html.dataset.perf) setPerfPreference(getPerfPreference());
    if (html.dataset.perfSource === "user" || html.dataset.perf === "lite") return;
    try {
      if (sessionStorage.getItem(PERF_PROBE_KEY)) return; // já medido nesta sessão
    } catch {
      return;
    }

    let cancelled = false;
    (async () => {
      await idle(2500); // depois da hidratação e das primeiras imagens
      const medians: number[] = [];
      for (let i = 0; i < 2 && !cancelled; i++) {
        if (document.visibilityState !== "visible") return; // aba em segundo plano: rAF é limitado
        medians.push(await sampleFrames(40));
        if (i === 0) await idle(1000);
      }
      if (cancelled || medians.length < 2) return;
      const slow = medians.every((ms) => ms > SLOW_FRAME_MS);
      try {
        sessionStorage.setItem(PERF_PROBE_KEY, slow ? "lite" : "full");
      } catch {}
      if (slow && html.dataset.perfSource !== "user") {
        html.dataset.perf = "lite";
        html.dataset.perfSource = "probe";
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
