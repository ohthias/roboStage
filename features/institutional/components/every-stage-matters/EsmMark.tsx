import { cn } from "@/components/stage";

/*
  Símbolo do Every Stage Matters: o ciclo das oito etapas.

  Família dos símbolos do RoboStage (Faz Parte: círculos sobrepostos;
  Roboticar: engrenagem em rede): traço fino de tinta, nós com cor a 22%,
  um nó aceso e um ponto central.

  · 8 NÓS num anel = as oito etapas, na ordem e nas cores da metodologia
    (Discover logo à direita do topo, no sentido horário até Share, logo à
    esquerda);
  · o ANEL contínuo de Discover a Share = a jornada;
  · o ARCO TRACEJADO dourado, por cima, de Share de volta a Discover =
    "Evolve. Repeat.": o que uma equipe compartilha vira a descoberta de
    outra;
  · a CORDA que cruza o centro (Build → Prepare) = o caminho não é linear,
    dá para saltar e voltar;
  · o NÓ ACESO é Discover: toda jornada começa com uma pergunta;
  · o PONTO central é o palco, onde tudo se encontra.

  Animado (`animated`): as etapas acendem uma de cada vez, em ordem, e um
  cometa percorre o arco de volta ao começo. Só CSS (esm.css); para com
  menos movimento, data-motion="off", modo leve e fora da tela.
  Decorativo: aria-hidden; o nome aparece sempre em texto.
*/

const C = 100;
const R = 62;
const N = 8;
const GAP = (70 * Math.PI) / 180; // abertura no alto, por onde passa o retorno Share → Discover
const START = -Math.PI / 2 + GAP / 2; // Discover logo à direita do topo
const STEP = (Math.PI * 2 - GAP) / (N - 1); // sentido horário até Share, logo à esquerda do topo

const TONES = ["primary", "secondary", "accent", "primary", "secondary", "accent", "primary", "secondary"] as const;
const TONE_VAR = { primary: "var(--color-primary)", secondary: "var(--color-secondary)", accent: "var(--color-accent)" } as const;

const fmt = (n: number) => n.toFixed(2);
const pt = (r: number, a: number) => [C + Math.cos(a) * r, C + Math.sin(a) * r] as const;

/** Etapas na ordem: 01 Discover … 08 Share. */
const NODES = Array.from({ length: N }, (_, i) => {
  const a = START + i * STEP;
  const [x, y] = pt(R, a);
  return { x, y, a, r: i === 0 ? 12 : 8 + (i % 3) * 1.6, tone: TONES[i] };
});

/** Anel de Discover até Share, no sentido horário (arco grande). */
const RING = `M${fmt(NODES[0].x)} ${fmt(NODES[0].y)} A${R} ${R} 0 1 1 ${fmt(NODES[N - 1].x)} ${fmt(NODES[N - 1].y)}`;

/** Retorno Share → Discover, por fora do anel. */
const RETURN = (() => {
  const s = NODES[N - 1];
  const e = NODES[0];
  const mid = (s.a + e.a + Math.PI * 2) / 2; // ponto médio da abertura (no alto)
  const [cx, cy] = pt(R + 34, mid);
  return `M${fmt(s.x)} ${fmt(s.y)} Q${fmt(cx)} ${fmt(cy)} ${fmt(e.x)} ${fmt(e.y)}`;
})();

/** Salto que cruza o centro: Build (03) → Prepare (06). */
const LEAP = `M${fmt(NODES[2].x)} ${fmt(NODES[2].y)} Q${C} ${C - 44} ${fmt(NODES[5].x)} ${fmt(NODES[5].y)}`;

export function EsmMark({
  size = 160,
  animated = false,
  surface = "var(--color-base-100)",
  className,
}: {
  size?: number;
  /** Etapas acendem em sequência e um cometa faz o retorno Share → Discover. */
  animated?: boolean;
  /** Cor do fundo onde o símbolo está (base opaca dos nós). Em fundo noite: "var(--stage-night)". */
  surface?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      aria-hidden="true"
      data-esm-mark={animated ? "animated" : undefined}
      className={cn("shrink-0 overflow-visible text-base-content", className)}
    >
      {/* jornada */}
      <path d={RING} fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      {/* o caminho não é linear */}
      <path d={LEAP} fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1 4" strokeLinecap="round" opacity="0.5" />
      {/* Evolve. Repeat. */}
      <path d={RETURN} fill="none" stroke="var(--color-accent)" strokeWidth="2.2" strokeDasharray="5 5" strokeLinecap="round" />
      {animated && (
        <path d={RETURN} pathLength={100} fill="none" stroke="var(--color-accent)" strokeWidth="4" strokeLinecap="round" className="esm-mark-comet" />
      )}

      {/* etapas */}
      {NODES.map((n, i) => (
        <g key={i}>
          <circle cx={fmt(n.x)} cy={fmt(n.y)} r={n.r} fill={surface} />
          <circle cx={fmt(n.x)} cy={fmt(n.y)} r={n.r} fill={TONE_VAR[n.tone]} opacity={i === 0 ? 1 : 0.22} />
          {animated && i > 0 && (
            <circle
              cx={fmt(n.x)}
              cy={fmt(n.y)}
              r={n.r}
              fill={TONE_VAR[n.tone]}
              className="esm-mark-step"
              style={{ animationDelay: `${i * 0.45}s`, transformOrigin: `${fmt(n.x)}px ${fmt(n.y)}px` }}
            />
          )}
          <circle cx={fmt(n.x)} cy={fmt(n.y)} r={n.r} fill="none" stroke="currentColor" strokeWidth="1.1" opacity={i === 0 ? 0.9 : 0.7} />
        </g>
      ))}
      {animated && (
        <circle
          cx={fmt(NODES[0].x)}
          cy={fmt(NODES[0].y)}
          r={NODES[0].r}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="1.6"
          className="esm-mark-ping"
          style={{ transformOrigin: `${fmt(NODES[0].x)}px ${fmt(NODES[0].y)}px` }}
        />
      )}

      {/* o palco */}
      <circle cx={C} cy={C} r="7" fill="currentColor" />
    </svg>
  );
}
