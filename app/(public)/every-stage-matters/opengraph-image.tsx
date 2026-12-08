import { ImageResponse } from "next/og";

export const alt = "Every Stage Matters — a filosofia do RoboStage";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/* Imagem de compartilhamento gerada no build (sem serviço externo). */
export default function OpenGraphImage() {
  const dots = [
    { x: 860, y: 470, r: 16, c: "#CF2A2A" },
    { x: 960, y: 330, r: 10, c: "#FABD32" },
    { x: 1080, y: 400, r: 14, c: "#1E459F" },
    { x: 1010, y: 170, r: 18, c: "#CF2A2A" },
    { x: 1120, y: 240, r: 9, c: "#FABD32" },
  ];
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
          background: "#2b2723",
          color: "#f7f4ef",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
          <path d="M860 470 C900 400 930 350 960 330 S1080 250 1010 170" stroke="#CF2A2A" strokeWidth="5" fill="none" />
          <path d="M1010 170 C1160 180 1180 380 1080 400 C1000 420 960 500 860 470" stroke="#FABD32" strokeWidth="3" fill="none" strokeDasharray="4 10" />
          <path d="M960 330 L1080 400" stroke="#1E459F" strokeWidth="4" fill="none" />
          {dots.map((d) => (
            <circle key={`${d.x}-${d.y}`} cx={d.x} cy={d.y} r={d.r} fill={d.c} />
          ))}
        </svg>
        <div style={{ display: "flex", fontSize: 22, letterSpacing: 6, opacity: 0.6 }}>/ MANIFESTO ROBOSTAGE</div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 120, fontWeight: 900, lineHeight: 0.9, letterSpacing: -4 }}>
          <span>EVERY</span>
          <span style={{ display: "flex" }}>
            <span style={{ background: "#CF2A2A", padding: "0 20px", fontStyle: "italic", transform: "rotate(-1deg)" }}>STAGE</span>
          </span>
          <span>
            MATTERS<span style={{ color: "#FABD32" }}>.</span>
          </span>
        </div>
        <div style={{ display: "flex", fontSize: 26, opacity: 0.75 }}>O palco onde a robótica acontece.</div>
      </div>
    ),
    size,
  );
}
