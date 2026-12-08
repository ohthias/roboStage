"use client";

import { useSyncExternalStore } from "react";
import { useLowPower } from "@/components/stage";

/*
  "Calma" = sem movimento decorativo nesta página.
  O site força <html data-motion="full">, e o prefersReducedMotion() da
  Stage UI respeita isso. Aqui o pedido do sistema também vale: os enfeites
  (trajetórias que seguem o cursor e a rolagem) são opcionais, a leitura não.
*/

function read() {
  if (typeof window === "undefined") return false;
  if (document.documentElement.dataset.motion === "off") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribe(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return () => {
    mq.removeEventListener("change", cb);
    mo.disconnect();
  };
}

/** true quando a página deve ficar parada (sistema, data-motion="off" ou modo leve). */
export function useCalmMotion() {
  const reduce = useSyncExternalStore(subscribe, read, () => true);
  const lite = useLowPower();
  return reduce || lite;
}
