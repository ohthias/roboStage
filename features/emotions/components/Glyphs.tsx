import { cn } from "@/components/stage";
import type { EmotionShape, EmotionTone } from "../lib/content";

/**
 * Ilustrações geométricas do Faz Parte. Traço de tinta fino,
 * uma única cor de tema por desenho e nenhuma figura humana: as emoções viram
 * formas (pressão que aperta, fratura, comparação, trama, órbita, espiral).
 * SVG estático e determinístico.
 */

export const toneVarOf: Record<EmotionTone, string> = {
  primary: "var(--color-primary)",
  secondary: "var(--color-secondary)",
  accent: "var(--color-accent)",
  info: "var(--color-info)",
  success: "var(--color-success)",
  warning: "var(--color-warning)",
};

const INK = "currentColor";

function Shape({ shape, fill }: { shape: EmotionShape; fill: string }) {
  switch (shape) {
    case "pressure":
      return (
        <>
          {[54, 42, 32, 24, 18].map((r, i) => (
            <circle key={r} cx="60" cy="60" r={r} fill="none" stroke={INK} strokeWidth={i === 0 ? 1.4 : 1} opacity={0.35 + i * 0.13} />
          ))}
          <circle cx="60" cy="60" r="11" fill={fill} />
          <path d="M8 60h12M100 60h12M60 8v12M60 100v12" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case "fracture":
      return (
        <>
          <path d="M60 14a46 46 0 0 0 0 92l-8-20 10-12-9-14 11-14-8-16z" fill={fill} />
          <path d="M68 14a46 46 0 0 1 0 92l-8-20 10-12-9-14 11-14-8-16z" fill="none" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" transform="translate(6 -3)" />
          <path d="M18 112h84" stroke={INK} strokeWidth="1" strokeDasharray="2 5" strokeLinecap="round" />
        </>
      );
    case "compare":
      return (
        <>
          <rect x="22" y="58" width="30" height="48" rx="3" fill={fill} />
          <rect x="68" y="18" width="30" height="88" rx="3" fill="none" stroke={INK} strokeWidth="1.4" strokeDasharray="4 4" />
          <path d="M37 50V30m0 0-6 6m6-6 6 6" stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 106h96" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case "weave":
      return (
        <>
          <path d="M8 40c26 0 26 40 52 40s26-40 52-40" fill="none" stroke={fill} strokeWidth="9" strokeLinecap="round" />
          <path d="M8 80c26 0 26-40 52-40s26 40 52 40" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M8 60h104" fill="none" stroke={INK} strokeWidth="1" strokeDasharray="2 5" strokeLinecap="round" />
        </>
      );
    case "orbit":
      return (
        <>
          <ellipse cx="60" cy="60" rx="50" ry="22" fill="none" stroke={INK} strokeWidth="1.2" transform="rotate(-18 60 60)" />
          <ellipse cx="60" cy="60" rx="50" ry="22" fill="none" stroke={INK} strokeWidth="1" opacity="0.5" transform="rotate(42 60 60)" />
          <circle cx="60" cy="60" r="16" fill={fill} />
          <circle cx="15" cy="72" r="6" fill={INK} />
          <circle cx="102" cy="44" r="5" fill="none" stroke={INK} strokeWidth="1.4" />
          <circle cx="78" cy="101" r="4" fill={fill} />
        </>
      );
    case "spiral":
      return (
        <>
          <path
            d="M60 62c0-3 4-4 6-2 4 3 2 10-3 12-8 3-15-4-14-12 1-11 13-17 23-14 14 4 19 21 13 33-8 15-29 19-43 10C26 79 22 52 34 36c14-19 44-22 61-6"
            fill="none"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="97" cy="31" r="8" fill={fill} />
        </>
      );
  }
}

export function ThemeGlyph({
  shape,
  tone,
  size = 96,
  className,
}: {
  shape: EmotionShape;
  tone: EmotionTone;
  size?: number;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" className={cn("shrink-0 text-base-content", className)}>
      <Shape shape={shape} fill={toneVarOf[tone]} />
    </svg>
  );
}

/**
 * Marca da iniciativa: seis círculos que se sobrepõem (uma emoção por tema),
 * nenhum igual ao outro, todos no mesmo anel.
 */
export function EmotionsMark({ size = 160, className, spin = false }: { size?: number; className?: string; spin?: boolean }) {
  const tones: EmotionTone[] = ["primary", "warning", "accent", "success", "info", "secondary"];
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true" className={cn("text-base-content", className)}>
      <g className={cn(spin && "perf-full:animate-spin-slow motion-reduce:animate-none")} style={{ transformOrigin: "100px 100px" }}>
        {tones.map((tone, i) => {
          const a = (i / tones.length) * Math.PI * 2 - Math.PI / 2;
          const cx = 100 + Math.cos(a) * 34;
          const cy = 100 + Math.sin(a) * 34;
          const r = 40 + (i % 3) * 4;
          return (
            <g key={tone}>
              <circle cx={cx.toFixed(2)} cy={cy.toFixed(2)} r={r} fill={toneVarOf[tone]} opacity="0.22" />
              <circle cx={cx.toFixed(2)} cy={cy.toFixed(2)} r={r} fill="none" stroke="currentColor" strokeWidth="1.1" opacity="0.7" />
            </g>
          );
        })}
      </g>
      <circle cx="100" cy="100" r="7" fill="currentColor" />
    </svg>
  );
}

/** Numeração editorial: "03 ——— / RELATOS". */
export function Mark({ number, label, className }: { number?: string; label: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {number && <span className="stage-display text-2xl text-primary">{number}</span>}
      <span aria-hidden="true" className="h-px w-12 bg-current opacity-25" />
      <span className="stage-kicker opacity-60">/ {label}</span>
    </div>
  );
}
