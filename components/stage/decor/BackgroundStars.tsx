import type { CSSProperties } from "react";

/* ------------------------------------------------------------------ */
/*  BackgroundStars — céu de pontinhos piscando (páginas de erro/404). */
/*                                                                     */
/*  Antes: 100 <div> com Math.random() num componente cliente. Cada    */
/*  ponto era uma animação própria e as posições sorteadas no servidor */
/*  e no navegador não batiam (erro de hidratação). Agora: posições    */
/*  fixas (sorteio com semente), três camadas com box-shadow e só três */
/*  animações de opacidade. Componente de servidor, sem JS. No modo    */
/*  leve e com "reduzir movimento" as estrelas ficam paradas.          */
/* ------------------------------------------------------------------ */

/** Sorteio determinístico (mulberry32): mesmo resultado no servidor e no navegador. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uma camada: `count` pontos como box-shadow de um único elemento de 1 px. */
function layerShadow(seed: number, count: number, size: number) {
  const rand = seeded(seed);
  const spread = Math.max(0, (size - 1) / 2).toFixed(1);
  return Array.from(
    { length: count },
    () => `${(rand() * 100).toFixed(2)}vw ${(rand() * 100).toFixed(2)}vh 0 ${spread}px currentColor`,
  ).join(",");
}

const LAYERS = [
  { shadow: layerShadow(7, 40, 1), delay: "0s" },
  { shadow: layerShadow(19, 34, 2), delay: "1.6s" },
  { shadow: layerShadow(41, 26, 3), delay: "3.2s" },
];

export function BackgroundStars({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={["pointer-events-none fixed inset-0 z-0 overflow-hidden text-primary/50", className].filter(Boolean).join(" ")}
    >
      {LAYERS.map(({ shadow, delay }, i) => (
        <span
          key={i}
          className="absolute left-0 top-0 block size-px rounded-full opacity-70 motion-safe:animate-pulse"
          style={{ boxShadow: shadow, animationDelay: delay, animationDuration: "4s" } as CSSProperties}
        />
      ))}
    </div>
  );
}
