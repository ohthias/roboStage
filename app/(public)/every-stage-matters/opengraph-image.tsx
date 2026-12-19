import { ImageResponse } from "next/og";

export const alt = "Every Stage Matters — a filosofia do RoboStage";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/*
  Imagem de compartilhamento gerada no build (sem serviço externo), com o
  símbolo do ciclo (mesma geometria do EsmMark, em hex: o next/og não lê
  variáveis de CSS).
*/
const NIGHT = "#2b2723";
const PAPER = "#f7f4ef";
const RED = "#CF2A2A";
const BLUE = "#1E459F";
const GOLD = "#FABD32";

const S = 2.1; // escala do viewBox 200 → ~420 px
const OX = 740; // posição do símbolo
const OY = 120;
const N = 8;
const R = 62;
const GAP = (70 * Math.PI) / 180;
const START = -Math.PI / 2 + GAP / 2;
const STEP = (Math.PI * 2 - GAP) / (N - 1);
const TONES = [RED, BLUE, GOLD, RED, BLUE, GOLD, RED, BLUE];
const X = (v: number) => OX + v * S;
const Y = (v: number) => OY + v * S;
const nodes = Array.from({ length: N }, (_, i) => {
  const a = START + i * STEP;
  return { x: 100 + Math.cos(a) * R, y: 100 + Math.sin(a) * R, a, r: i === 0 ? 12 : 8 + (i % 3) * 1.6, c: TONES[i] };
});
const first = nodes[0];
const last = nodes[N - 1];
const mid = (last.a + first.a + Math.PI * 2) / 2;
const ring = `M${X(first.x)} ${Y(first.y)} A${R * S} ${R * S} 0 1 1 ${X(last.x)} ${Y(last.y)}`;
const ret = `M${X(last.x)} ${Y(last.y)} Q${X(100 + Math.cos(mid) * (R + 34))} ${Y(100 + Math.sin(mid) * (R + 34))} ${X(first.x)} ${Y(first.y)}`;
const leap = `M${X(nodes[2].x)} ${Y(nodes[2].y)} Q${X(100)} ${Y(56)} ${X(nodes[5].x)} ${Y(nodes[5].y)}`;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: NIGHT,
          color: PAPER,
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
          <path d={ring} stroke={PAPER} strokeOpacity="0.6" strokeWidth="2.4" fill="none" />
          <path d={leap} stroke={PAPER} strokeOpacity="0.5" strokeWidth="2" strokeDasharray="2 8" strokeLinecap="round" fill="none" />
          <path d={ret} stroke={GOLD} strokeWidth="4.5" strokeDasharray="10 10" strokeLinecap="round" fill="none" />
          {nodes.map((n, i) => (
            <g key={i}>
              <circle cx={X(n.x)} cy={Y(n.y)} r={n.r * S} fill={NIGHT} />
              <circle cx={X(n.x)} cy={Y(n.y)} r={n.r * S} fill={n.c} fillOpacity={i === 0 ? 1 : 0.3} />
              <circle cx={X(n.x)} cy={Y(n.y)} r={n.r * S} fill="none" stroke={PAPER} strokeOpacity="0.8" strokeWidth="2.2" />
            </g>
          ))}
          <circle cx={X(100)} cy={Y(100)} r={7 * S} fill={PAPER} />
        </svg>
        <div style={{ display: "flex", fontSize: 22, letterSpacing: 6, opacity: 0.6 }}>/ MANIFESTO ROBOSTAGE</div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 120, fontWeight: 900, lineHeight: 0.9, letterSpacing: -4 }}>
          <span>EVERY</span>
          <span style={{ display: "flex" }}>
            <span style={{ background: RED, padding: "0 20px", fontStyle: "italic", transform: "rotate(-1deg)" }}>STAGE</span>
          </span>
          <span>
            MATTERS<span style={{ color: GOLD }}>.</span>
          </span>
        </div>
        <div style={{ display: "flex", fontSize: 26, opacity: 0.75 }}>Cada etapa importa. Evolve. Repeat.</div>
      </div>
    ),
    size,
  );
}
