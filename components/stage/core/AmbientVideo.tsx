"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./Motion";
import { useLowPower } from "./Perf";

/**
 * AmbientVideo — vídeo de fundo leve: mudo, em loop, sem controles.
 * Só começa a baixar perto da tela, pausa quando sai e, com
 * "reduzir movimento" ou no modo leve, fica parado no poster (e com poster,
 * nem baixa o vídeo: decodificar vídeo é o que mais pesa num celular fraco).
 */
export function AmbientVideo({
  src,
  poster,
  className,
}: {
  src: string;
  poster?: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const lite = useLowPower();
  const reduce = useReducedMotion() || lite;
  const [near, setNear] = useState(false);
  // Parado e com poster: não há por que baixar o arquivo.
  const skipDownload = reduce && Boolean(poster);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true);
          if (!reduce) v.play().catch(() => {});
        } else v.pause();
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(v);
    if (reduce) v.pause();
    return () => io.disconnect();
  }, [reduce]);
  return (
    <video
      ref={ref}
      className={className}
      src={near && !skipDownload ? src : undefined}
      poster={poster}
      preload="none"
      muted
      loop
      playsInline
      aria-hidden
    />
  );
}
