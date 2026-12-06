"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

export type WakeLockState = "unsupported" | "off" | "on" | "error";

type WakeLockSentinelLike = { released: boolean; release: () => Promise<void>; addEventListener: (t: "release", cb: () => void) => void };
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> } };

/**
 * Mantém a tela acesa com a Screen Wake Lock API enquanto `enabled`.
 * O navegador solta a trava quando a aba fica oculta; ela é pedida de novo
 * quando a aba volta. Sem suporte, negado ou com erro, a ferramenta segue
 * funcionando normalmente — só informa o estado.
 */
const noop = () => () => {};

export function useWakeLock(enabled: boolean): WakeLockState {
  const supported = useSyncExternalStore(noop, () => !!(navigator as WakeLockNavigator).wakeLock, () => true);
  const [state, setState] = useState<Exclude<WakeLockState, "unsupported">>("off");

  useEffect(() => {
    const nav = navigator as WakeLockNavigator;
    if (!nav.wakeLock || !enabled) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (document.visibilityState !== "visible" || (sentinel && !sentinel.released)) return;
      try {
        const s = await nav.wakeLock!.request("screen");
        if (cancelled) {
          void s.release().catch(() => {});
          return;
        }
        sentinel = s;
        setState("on");
        s.addEventListener("release", () => {
          if (!cancelled) setState("off");
        });
      } catch {
        if (!cancelled) setState("error");
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") void acquire();
    };

    void acquire();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (sentinel && !sentinel.released) void sentinel.release().catch(() => {});
      setState("off");
    };
  }, [enabled]);

  if (!supported) return "unsupported";
  return enabled ? state : "off";
}
