import { cn } from "@/components/stage";

/*
  Símbolo do Roboticar: "robótica se faz em rede".

  Da mesma família da metodologia (pontos e trajetórias) e do Faz Parte
  (círculos de traço fino com cor a 22%):

  · a ENGRENAGEM (contorno fino) é a robótica;
  · os 8 DENTES viram NÓS: equipes, projetos e comunidades, cada um de um
    tamanho e de uma cor, nenhum igual ao outro;
  · as CORDAS que ligam cada nó ao terceiro vizinho formam uma estrela
    ({8/3}): a rede que atravessa a engrenagem, não só a borda;
  · o HUB no centro é o Roboticar, o ponto de encontro;
  · um nó ACESO (cheio) é o projeto que acabou de entrar na rede.

  Movimento (só com `animated`): a engrenagem gira devagar, sinais correm
  pelas cordas (colaboração) e o nó aceso pulsa. É só CSS (roboticar.css):
  funciona sem JS e para com menos movimento, data-motion="off", modo leve
  e fora da tela (data-paused).
  Decorativo: aria-hidden; o nome "Roboticar" sempre aparece em texto.
*/

const C = 100; // centro do viewBox 200×200
const TEETH = 8;
const R_OUT = 76; // ponta do dente
const R_IN = 62; // vale entre dentes
const R_NODE = 76; // nós na ponta dos dentes

const fmt = (n: number) => n.toFixed(2);
const at = (r: number, a: number) => [C + Math.cos(a) * r, C + Math.sin(a) * r] as const;

/** Contorno da engrenagem: dentes trapezoidais, calculados uma vez. */
const GEAR_PATH = (() => {
  const step = (Math.PI * 2) / TEETH;
  const parts: string[] = [];
  for (let i = 0; i < TEETH; i++) {
    const a = i * step - Math.PI / 2;
    const pts = [at(R_IN, a - step * 0.5), at(R_IN, a - step * 0.28), at(R_OUT, a - step * 0.16), at(R_OUT, a + step * 0.16), at(R_IN, a + step * 0.28)];
    pts.forEach(([x, y], j) => parts.push(`${i === 0 && j === 0 ? "M" : "L"}${fmt(x)} ${fmt(y)}`));
  }
  return `${parts.join(" ")} Z`;
})();

const TONES = ["primary", "secondary", "accent", "success", "primary", "info", "accent", "secondary"] as const;
const TONE_VAR: Record<(typeof TONES)[number], string> = {
  primary: "var(--color-primary)",
  secondary: "var(--color-secondary)",
  accent: "var(--color-accent)",
  success: "var(--color-success)",
  info: "var(--color-info)",
};

const NODES = Array.from({ length: TEETH }, (_, i) => {
  const a = (i / TEETH) * Math.PI * 2 - Math.PI / 2;
  const [x, y] = at(R_NODE, a);
  return { x, y, r: 11 + ((i * 5) % 3) * 2.5, tone: TONES[i] };
});

/** Cordas {8/3}: cada nó ligado ao terceiro vizinho. */
const CHORDS = NODES.map((n, i) => {
  const m = NODES[(i + 3) % TEETH];
  return `M${fmt(n.x)} ${fmt(n.y)} L${fmt(m.x)} ${fmt(m.y)}`;
});

/** Nó aceso: "o projeto que acabou de entrar na rede". */
const LIT = 1;

export function RoboticarMark({
  size = 160,
  animated = false,
  surface = "var(--color-base-100)",
  className,
}: {
  size?: number;
  /** Gira a engrenagem e faz sinais correrem pela rede. */
  animated?: boolean;
  /** Cor do fundo onde o símbolo está (base opaca dos nós e do hub). */
  surface?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      aria-hidden="true"
      data-roboticar-mark={animated ? "animated" : undefined}
      className={cn("shrink-0 overflow-visible text-base-content", className)}
    >
      <g className="roboticar-spin" style={{ transformOrigin: "100px 100px" }}>
        {/* engrenagem */}
        <path d={GEAR_PATH} fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" opacity="0.55" />

        {/* rede */}
        {CHORDS.map((d) => (
          <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="0.9" opacity="0.4" />
        ))}

        {/* sinais correndo pela rede (só com animated) */}
        {animated &&
          [0, 3, 5].map((i, k) => (
            <path
              key={`sig-${i}`}
              d={CHORDS[i]}
              pathLength={100}
              fill="none"
              stroke={TONE_VAR[NODES[i].tone]}
              strokeWidth="2.4"
              strokeLinecap="round"
              className="roboticar-signal"
              style={{ animationDelay: `${k * 1.1}s` }}
            />
          ))}

        {/* nós */}
        {NODES.map((n, i) => (
          <g key={i}>
            {/* base opaca: as linhas param na borda do nó */}
            <circle cx={fmt(n.x)} cy={fmt(n.y)} r={n.r} fill={surface} />
            <circle cx={fmt(n.x)} cy={fmt(n.y)} r={n.r} fill={TONE_VAR[n.tone]} opacity={i === LIT ? 1 : 0.22} />
            <circle cx={fmt(n.x)} cy={fmt(n.y)} r={n.r} fill="none" stroke="currentColor" strokeWidth="1.1" opacity={i === LIT ? 0.9 : 0.7} />
          </g>
        ))}
        {animated && (
          <circle
            cx={fmt(NODES[LIT].x)}
            cy={fmt(NODES[LIT].y)}
            r={NODES[LIT].r}
            fill="none"
            stroke={TONE_VAR[NODES[LIT].tone]}
            strokeWidth="1.5"
            className="roboticar-ping"
            style={{ transformOrigin: `${fmt(NODES[LIT].x)}px ${fmt(NODES[LIT].y)}px` }}
          />
        )}
      </g>

      {/* hub (não gira: o ponto de encontro fica parado) */}
      <circle cx={C} cy={C} r="21" fill={surface} stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.6" />
      <circle cx={C} cy={C} r="8" fill="currentColor" />
    </svg>
  );
}

/** Marca + nome, para cabeçalhos e cards: [símbolo] Roboticar. */
export function RoboticarLockup({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <RoboticarMark size={size} />
      <span className="stage-display text-xl leading-none">
        Roboticar<span className="text-primary">.</span>
      </span>
    </span>
  );
}
