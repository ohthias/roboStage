import { HAZARD_SPOTS, isBuiltinHazard, markSlots } from "@/features/quickbrick/arena-builder/lib/tiles";
import { LINE_W, TILE_PATHS } from "@/features/quickbrick/arena-builder/lib/tile-lines";
import type { Shape, Tile } from "@/features/quickbrick/arena-builder/lib/types";

const INK = "#0f172a";

export function SvgDefs() {
  return (
    <defs>
      <linearGradient id="rampGrad" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#e2e8f0" />
        <stop offset="1" stopColor="#94a3b8" />
      </linearGradient>
      <radialGradient id="silverBall" cx="35%" cy="35%" r="70%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#94a3b8" />
      </radialGradient>
      <radialGradient id="darkBall" cx="35%" cy="35%" r="70%">
        <stop offset="0" stopColor="#64748b" />
        <stop offset="1" stopColor="#0f172a" />
      </radialGradient>
    </defs>
  );
}

function LineArt({ shape, stroke = INK, width = LINE_W }: { shape: Shape; stroke?: string; width?: number }) {
  const d = TILE_PATHS[shape];
  return d ? <path d={d} stroke={stroke} strokeWidth={width} fill="none" /> : null;
}

/** gap: trecho sem linha, apagado ao longo da direção da linha no ponto do formato */
function GapArt({ shape }: { shape: Shape }) {
  const g = HAZARD_SPOTS[shape]?.gap;
  if (!g) return null;
  const w = g.w ?? 6;
  const h = g.len / 2;
  return (
    <g transform={`translate(${g.x} ${g.y}) rotate(${g.a})`}>
      <rect x={-h} y={-w / 2} width={g.len} height={w} fill="#fff" />
      <path
        d={`M${-h} ${-w / 2 + 0.3}V${w / 2 - 0.3}M${h} ${-w / 2 + 0.3}V${w / 2 - 0.3}`}
        stroke="#94a3b8"
        strokeWidth=".3"
        strokeDasharray="1 .8"
      />
    </g>
  );
}

/** lombada: duas faixas atravessando a linha no ponto do formato */
function BumpArt({ shape }: { shape: Shape }) {
  const b = HAZARD_SPOTS[shape]?.bump;
  if (!b) return null;
  const f = { fill: "#f59e0b", stroke: "#b45309", strokeWidth: 0.3 } as const;
  const y = (b.off ?? 0) - b.len / 2;
  return (
    <g transform={`translate(${b.x} ${b.y}) rotate(${b.a})`}>
      <rect x="-2.6" y={y} width="2" height={b.len} rx="1" {...f} />
      <rect x="0.6" y={y} width="2" height={b.len} rx="1" {...f} />
    </g>
  );
}

/** Desenha um ladrilho em coordenadas locais de 30 x 30 (cm). */
export function TileArt({ tile, labels = true }: { tile: Tile; /** nomes e marcas que só existem no mapa; no 3D, o ladrilho é o de verdade */ labels?: boolean }) {
  const { shape, rot, hazards } = tile;
  if (shape === "empty") return null;
  const has = (h: string) => hazards.includes(h as never);

  return (
    <g>
      <g transform={`rotate(${rot * 90} 15 15)`}>
        {/* base inclinada */}
        {has("ramp") && (
          <g>
            <rect width="30" height="30" fill="url(#rampGrad)" />
            <rect width="1.4" height="30" fill="#64748b" />
            <rect x="28.6" width="1.4" height="30" fill="#64748b" />
            <path d="M10 8L15 3L20 8M10 27L15 22L20 27" stroke="#475569" strokeWidth=".6" fill="none" />
          </g>
        )}
        {has("seesaw") && (
          <g>
            <rect y="0" width="30" height="15" fill="#bae6fd" />
            <rect y="15" width="30" height="15" fill="#7dd3fc" />
          </g>
        )}

        <LineArt shape={shape} />

        {labels && shape === "start" && (
          <rect
            x="8.5"
            y="14"
            width="13"
            height="14"
            rx="1.5"
            fill="none"
            stroke="#2563eb"
            strokeWidth=".5"
            strokeDasharray="1.2 1"
          />
        )}
        {shape === "finish" && <rect x="0" y="13.75" width="30" height="2.5" fill="#dc2626" />}
        {shape === "silver" && (
          <rect x="2.5" y="0" width="25" height="2.5" fill="#cbd5e1" stroke="#64748b" strokeWidth=".25" />
        )}
        {shape === "black" && <rect x="2.5" y="0" width="25" height="2.5" fill={INK} />}

        {has("gap") && !isBuiltinHazard(shape, "gap") && <GapArt shape={shape} />}
        {has("bump") && <BumpArt shape={shape} />}
        {has("obstacle") && (
          <g>
            <rect x="9.5" y="9.5" width="11" height="11" rx="1" fill="#b45309" stroke="#78350f" strokeWidth=".4" />
            <path d="M9.5 15H20.5M15 9.5V15M12.2 15V20.5M17.8 15V20.5" stroke="#78350f" strokeWidth=".3" />
          </g>
        )}
        {markSlots(shape).map(
          (m) => tile[m.key] && <rect key={m.key} x={m.x} y={m.y} width="2.5" height="2.5" fill="#16a34a" />,
        )}
        {has("seesaw") && <rect y="14" width="30" height="2" fill="#0369a1" />}
        {has("passage") && (
          <g fill="#f97316" stroke="#c2410c" strokeWidth=".3">
            <rect x="2" y="11" width="8" height="8" rx=".8" />
            <rect x="11" y="11" width="8" height="8" rx=".8" />
            <rect x="20" y="11" width="8" height="8" rx=".8" />
          </g>
        )}
      </g>

      {labels && (shape === "start" || shape === "finish" || shape === "silver" || shape === "black") && (
        <text
          x={shape === "start" ? 2 : 28}
          y={shape === "start" ? 5.5 : 5.5}
          textAnchor={shape === "start" ? "start" : "end"}
          fontSize="3.4"
          fontWeight="700"
          fill={INK}
          stroke="#fff"
          strokeWidth=".8"
          paintOrder="stroke"
        >
          {shape === "start" ? "INÍCIO" : shape === "finish" ? "CHEGADA" : shape === "silver" ? "PRATA" : "PRETA"}
        </text>
      )}
    </g>
  );
}

/**
 * Posição do mapa: o ladrilho de baixo e, se houver, o que passa por cima.
 * O de cima aparece como uma ponte estreita, para os dois caminhos ficarem visíveis.
 */
export function CellArt({ tile, dim = null, labels }: { tile: Tile; labels?: boolean; /** andar apagado enquanto o outro é editado */ dim?: 0 | 1 | null }) {
  const { over } = tile;
  if (!over) return <TileArt tile={tile} labels={labels} />;
  return (
    <g>
      <g opacity={dim === 0 ? 0.35 : 1}>
        <TileArt tile={tile} />
      </g>
      <g opacity={dim === 1 ? 0.35 : 1}>
        <g transform={`rotate(${over.rot * 90} 15 15)`}>
          <LineArt shape={over.shape} stroke="#475569" width={12} />
          <LineArt shape={over.shape} stroke="#fefce8" width={10.6} />
        </g>
        <TileArt tile={over} />
      </g>
    </g>
  );
}

/** miniatura para a paleta */
export function TilePreview({ tile, className }: { tile: Tile; className?: string }) {
  return (
    <svg viewBox="-1 -1 32 32" className={className} aria-hidden>
      <SvgDefs />
      <rect x="0" y="0" width="30" height="30" fill="#fff" stroke="#cbd5e1" strokeWidth=".8" />
      <TileArt tile={tile} />
    </svg>
  );
}