"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { GamepadSnapshot, PadFrame } from "../types";

/**
 * Leitura dos controles pela Gamepad API.
 *
 * - `gamepadconnected`/`gamepaddisconnected` avisam quando um controle entra
 *   ou sai; `navigator.getGamepads()` é lido a cada requestAnimationFrame
 *   enquanto houver controle conectado (e a aba estiver visível).
 * - Só gera um snapshot novo — e só re-renderiza — quando algum valor muda
 *   (eixos arredondados em 0,005), evitando 60 renders por segundo parado.
 * - Sem controle, uma checagem leve a cada 1 s cobre navegadores que não
 *   disparam o evento até o primeiro botão.
 * - Tudo é limpo quando o último componente deixa de ouvir.
 */

const SERVER: GamepadSnapshot = { supported: false, secure: true, pads: [] };

const roundAxis = (v: number) => Math.round(v * 200) / 200;

function readPads(): PadFrame[] {
  let list: (Gamepad | null)[] = [];
  try {
    list = Array.from(navigator.getGamepads?.() ?? []);
  } catch {
    return [];
  }
  return list
    .filter((g): g is Gamepad => !!g && g.connected)
    .map((g) => ({
      index: g.index,
      id: g.id,
      mapping: g.mapping,
      buttons: g.buttons.map((b) => ({ pressed: b.pressed, value: Math.round(b.value * 100) / 100 })),
      axes: g.axes.map(roundAxis),
      timestamp: g.timestamp,
    }));
}

const signature = (pads: PadFrame[]) =>
  pads.map((p) => `${p.index}|${p.id}|${p.mapping}|${p.buttons.map((b) => (b.pressed ? "1" : "0") + b.value).join(",")}|${p.axes.join(",")}`).join("#");

export function createGamepadStore() {
  const supported = typeof navigator !== "undefined" && typeof navigator.getGamepads === "function";
  const secure = typeof window === "undefined" || window.isSecureContext !== false;
  let snapshot: GamepadSnapshot = { supported, secure, pads: [] };
  let sig = "";
  const listeners = new Set<() => void>();
  let raf: number | null = null;
  let idle: ReturnType<typeof setInterval> | null = null;

  const emit = () => listeners.forEach((l) => l());

  const poll = () => {
    const pads = readPads();
    const s = signature(pads);
    if (s !== sig) {
      sig = s;
      snapshot = { supported, secure, pads };
      emit();
    }
    return pads.length;
  };

  const loop = () => {
    raf = null;
    const n = poll();
    if (n > 0 && !document.hidden) raf = requestAnimationFrame(loop);
    else ensureIdle();
  };

  const ensureLoop = () => {
    if (idle) {
      clearInterval(idle);
      idle = null;
    }
    if (raf == null && !document.hidden) raf = requestAnimationFrame(loop);
  };
  const ensureIdle = () => {
    if (idle || listeners.size === 0) return;
    idle = setInterval(() => {
      if (poll() > 0) ensureLoop();
    }, 1000);
  };

  const onConnect = () => ensureLoop();
  const onDisconnect = () => {
    poll();
    ensureLoop();
  };
  const onVisibility = () => {
    if (document.hidden) {
      if (raf != null) cancelAnimationFrame(raf);
      raf = null;
    } else ensureLoop();
  };

  const start = () => {
    if (!supported) return;
    window.addEventListener("gamepadconnected", onConnect);
    window.addEventListener("gamepaddisconnected", onDisconnect);
    document.addEventListener("visibilitychange", onVisibility);
    ensureLoop();
  };
  const stop = () => {
    window.removeEventListener("gamepadconnected", onConnect);
    window.removeEventListener("gamepaddisconnected", onDisconnect);
    document.removeEventListener("visibilitychange", onVisibility);
    if (raf != null) cancelAnimationFrame(raf);
    if (idle) clearInterval(idle);
    raf = null;
    idle = null;
  };

  return {
    subscribe(l: () => void) {
      listeners.add(l);
      if (listeners.size === 1) start();
      return () => {
        listeners.delete(l);
        if (listeners.size === 0) stop();
      };
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: () => SERVER,
  };
}

export type GamepadStore = ReturnType<typeof createGamepadStore>;

export function useGamepadStore() {
  const [store] = useState(createGamepadStore);
  return store;
}

export function useGamepadSnapshot(store: GamepadStore) {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

/**
 * Chama `onChange(atual, anterior)` a cada snapshot novo, fora do render
 * (para detectar bordas de botão: combinações, teste de botões, seleção).
 */
export function useGamepadListener(store: GamepadStore, onChange: (cur: GamepadSnapshot, prev: GamepadSnapshot) => void) {
  const ref = useRef(onChange);
  useEffect(() => {
    ref.current = onChange;
  });
  useEffect(() => {
    let prev = store.getSnapshot();
    return store.subscribe(() => {
      const cur = store.getSnapshot();
      ref.current(cur, prev);
      prev = cur;
    });
  }, [store]);
}

/** Botões que passaram de solto para pressionado entre dois snapshots. */
export function pressedEdges(cur: PadFrame, prev: PadFrame | undefined): number[] {
  const out: number[] = [];
  cur.buttons.forEach((b, i) => {
    if (b.pressed && !prev?.buttons[i]?.pressed) out.push(i);
  });
  return out;
}
