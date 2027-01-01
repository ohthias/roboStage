"use client";

import { useEffect, useState, type RefObject } from "react";

/** Índice do `[data-parte]` que está no meio da janela. Não mexe na rolagem. */
export function useParte(list: RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(0);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.parte));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    list.current!.querySelectorAll("[data-parte]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [list]);
  return on;
}
