import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

const RING = ["#CF2A2A", "#E5A52F", "#FABD32", "#4F7A2A", "#3B82B6", "#1E459F"];

/**
 * Imagem de compartilhamento do Faz Parte: papel claro, a marca
 * dos seis círculos e uma frase grande. Gerada no servidor (sem serviço externo).
 */
export function eetOgImage({ kicker, title, footer }: { kicker: string; title: string; footer: string }) {
  const size = title.length > 70 ? 58 : title.length > 44 ? 70 : 88;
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
          background: "#fbf9f4",
          color: "#2b2723",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <svg width="520" height="520" viewBox="0 0 200 200" style={{ position: "absolute", right: -120, top: -90, opacity: 0.55 }}>
          {RING.map((c, i) => {
            const a = (i / RING.length) * Math.PI * 2 - Math.PI / 2;
            return <circle key={c} cx={100 + Math.cos(a) * 34} cy={100 + Math.sin(a) * 34} r={42} fill={c} fillOpacity={0.22} stroke="#2b2723" strokeOpacity={0.6} />;
          })}
          <circle cx="100" cy="100" r="7" fill="#2b2723" />
        </svg>
        <div style={{ display: "flex", fontSize: 22, letterSpacing: 5, opacity: 0.6 }}>{kicker}</div>
        <div style={{ display: "flex", maxWidth: 900, fontSize: size, fontWeight: 900, lineHeight: 1.02, letterSpacing: -2 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 26 }}>
          <span style={{ background: "#2b2723", color: "#fbf9f4", padding: "4px 14px", fontWeight: 900, fontStyle: "italic" }}>
            Faz Parte.
          </span>
          <span style={{ opacity: 0.7 }}>{footer}</span>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
