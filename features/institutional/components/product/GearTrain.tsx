import type { CSSProperties } from "react";
import { PauseOffscreen, cn, toneVar, type Tone } from "@robostage/stageui";

/* ------------------------------------------------------------------ */
/*  GearTrain — engrenagens que se encaixam de verdade (página Engrena) */
/*                                                                     */
/*  Cada engrenagem é posicionada a partir da anterior (ângulo em      */
/*  graus), com raio = dentes × módulo / 2. A fase inicial é calculada */
/*  para que dente encontre vão, o sentido alterna a cada par e a      */
/*  duração é proporcional ao número de dentes, então as velocidades   */
/*  batem e nada "atravessa" durante o giro.                           */
/*                                                                     */
/*  O giro usa `gear-giro` (site.css) num <span> (HTML), como os stickers */
/*  da Stage UI: respeita data-motion, prefers-reduced-motion e a      */
/*  pausa fora da tela das seções.                                     */
/* ------------------------------------------------------------------ */

export type GearSpec = {
  teeth: number;
  tone?: Tone;
  /** Direção (graus, 0 = direita, 90 = baixo) a partir da engrenagem anterior. */
  angle?: number;
  label?: string;
  sublabel?: string;
};

const MODULE = 10; // unidades do viewBox por dente
const INK = "var(--stage-outline)";
const PAD = 10; // folga para a sombra e o contorno

type Placed = GearSpec & {
  cx: number;
  cy: number;
  r: number;
  ro: number;
  phase: number;
  reverse: boolean;
};

const rad = (deg: number) => (deg * Math.PI) / 180;
const frac = (x: number) => x - Math.floor(x);

function place(specs: GearSpec[]): Placed[] {
  const out: Placed[] = [];
  specs.forEach((g, i) => {
    const r = (g.teeth * MODULE) / 2;
    const ro = r + MODULE * 0.85;
    if (i === 0) {
      out.push({ ...g, cx: 0, cy: 0, r, ro, phase: 0, reverse: false });
      return;
    }
    const prev = out[i - 1];
    const theta = g.angle ?? 0;
    const cx = prev.cx + (prev.r + r) * Math.cos(rad(theta));
    const cy = prev.cy + (prev.r + r) * Math.sin(rad(theta));
    // fração do passo em que a anterior está na linha dos centros;
    // a nova precisa de um vão exatamente oposto (fA + fB = ½).
    const pPrev = 360 / prev.teeth;
    const pCur = 360 / g.teeth;
    const fPrev = frac((theta - prev.phase) / pPrev);
    const phase = theta + 180 - pCur * (0.5 - fPrev);
    out.push({ ...g, cx, cy, r, ro, phase, reverse: !prev.reverse });
  });
  return out;
}

/** Contorno de uma engrenagem centrada em (0,0), dente 0 apontando para a direita. */
function gearPoints(teeth: number) {
  const r = (teeth * MODULE) / 2;
  const ro = r + MODULE * 0.85;
  const rr = r - MODULE * 1.05;
  const p = (Math.PI * 2) / teeth;
  const pts: string[] = [];
  const pt = (rad_: number, a: number) => `${(rad_ * Math.cos(a)).toFixed(2)},${(rad_ * Math.sin(a)).toFixed(2)}`;
  for (let k = 0; k < teeth; k++) {
    const c = k * p;
    pts.push(pt(rr, c - p * 0.5));
    pts.push(pt(rr, c - p * 0.3));
    pts.push(pt(ro, c - p * 0.15));
    pts.push(pt(ro, c + p * 0.15));
    pts.push(pt(rr, c + p * 0.3));
  }
  return pts.join(" ");
}

function GearSvg({ teeth, fill, phase, hub }: { teeth: number; fill: string; phase: number; hub: number }) {
  const r = (teeth * MODULE) / 2;
  const ro = r + MODULE * 0.85;
  return (
    <svg viewBox={`${-ro - 3} ${-ro - 3} ${(ro + 3) * 2} ${(ro + 3) * 2}`} className="block size-full overflow-visible">
      <g transform={`rotate(${phase.toFixed(3)})`} strokeLinejoin="round">
        <polygon points={gearPoints(teeth)} fill={fill} stroke={INK} strokeWidth={3.5} />
        {/* raios: mostram que a peça está girando */}
        {[0, 120, 240].map((a) => (
          <line
            key={a}
            x1={0}
            y1={0}
            x2={(r - MODULE * 1.9) * Math.cos(rad(a))}
            y2={(r - MODULE * 1.9) * Math.sin(rad(a))}
            stroke={INK}
            strokeOpacity={0.35}
            strokeWidth={3}
            strokeLinecap="round"
          />
        ))}
        {hub > 0 && <circle r={hub} fill="var(--color-base-100)" stroke={INK} strokeWidth={3.5} />}
      </g>
    </svg>
  );
}

export function GearTrain({
  gears,
  secondsPerTooth = 2.4,
  still = false,
  className,
  label,
}: {
  gears: GearSpec[];
  /** Quanto maior, mais devagar. A duração de cada peça = dentes × este valor. */
  secondsPerTooth?: number;
  /** Sem giro (estado "parado"). */
  still?: boolean;
  className?: string;
  /** Texto para leitores de tela; sem ele o desenho é decorativo. */
  label?: string;
}) {
  const placed = place(gears);
  const minX = Math.min(...placed.map((g) => g.cx - g.ro)) - PAD;
  const minY = Math.min(...placed.map((g) => g.cy - g.ro)) - PAD;
  const maxX = Math.max(...placed.map((g) => g.cx + g.ro)) + PAD;
  const maxY = Math.max(...placed.map((g) => g.cy + g.ro)) + PAD;
  const W = maxX - minX;
  const H = maxY - minY;
  const pct = (v: number, total: number) => `${((v / total) * 100).toFixed(3)}%`;

  return (
    <div
      className={cn("relative w-full select-none", className)}
      style={{ aspectRatio: `${W} / ${H}` }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <PauseOffscreen className="absolute inset-0">
      {placed.map((g, i) => {
        const size = (g.ro + 3) * 2;
        const box: CSSProperties = {
          left: pct(g.cx - g.ro - 3 - minX, W),
          top: pct(g.cy - g.ro - 3 - minY, H),
          width: pct(size, W),
          height: pct(size, H),
        };
        const spin: CSSProperties | undefined = still
          ? undefined
          : {
              animationDuration: `${(g.teeth * secondsPerTooth).toFixed(2)}s`,
              animationDirection: g.reverse ? "reverse" : "normal",
            };
        const hub = Math.max(g.r * (g.label ? 0.64 : 0.3), MODULE * 1.2);
        return (
          <span key={i} className="pointer-events-none absolute" style={box}>
            {/* sombra dura fixa embaixo, girando junto */}
            <span className="absolute inset-0 translate-x-1 translate-y-1">
              <span className={cn("block size-full", !still && "gear-giro")} style={spin}>
                <GearSvg teeth={g.teeth} fill="var(--stage-shadow)" phase={g.phase} hub={0} />
              </span>
            </span>
            <span className={cn("absolute inset-0 block", !still && "gear-giro")} style={spin}>
              <GearSvg teeth={g.teeth} fill={toneVar[g.tone ?? "paper"]} phase={g.phase} hub={hub} />
            </span>
          </span>
        );
      })}
      </PauseOffscreen>

      {/* rótulos parados por cima, no mesmo sistema de coordenadas */}
      <svg viewBox={`${minX} ${minY} ${W} ${H}`} className="pointer-events-none absolute inset-0 size-full overflow-visible">
        {placed.map(
          (g, i) =>
            g.label && (
              <g key={i} textAnchor="middle" className="fill-base-content">
                <text
                  x={g.cx}
                  y={g.cy + (g.sublabel ? -2 : 5)}
                  fontSize={Math.min(g.r * 0.26, 17)}
                  fontWeight={800}
                  letterSpacing="-0.02em"
                >
                  {g.label}
                </text>
                {g.sublabel && (
                  <text
                    x={g.cx}
                    y={g.cy + Math.min(g.r * 0.24, 13) + 2}
                    fontSize={Math.min(g.r * 0.14, 9)}
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    opacity={0.6}
                  >
                    {g.sublabel}
                  </text>
                )}
              </g>
            ),
        )}
      </svg>
    </div>
  );
}
