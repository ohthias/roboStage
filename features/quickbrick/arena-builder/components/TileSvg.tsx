import { HAZARD_SPOTS, isBuiltinHazard, markSlots, OBSTACLE_SPOTS } from "@/features/quickbrick/arena-builder/lib/tiles";
import { LINE_W, TILE_PATHS } from "@/features/quickbrick/arena-builder/lib/tile-lines";
import type { Shape, Tile } from "@/features/quickbrick/arena-builder/lib/types";

const INK = "#1c1c1b";
/** mesmas cores do 3D: madeira, tijolo, tinta */
const PLY = "#dcbc8a";
const PLY_EDGE = "#8a6a3a";

export function SvgDefs() {
  return (
    <defs>
      <linearGradient id="rampGrad" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#f1ede3" />
        <stop offset="1" stopColor="#c9c1af" />
      </linearGradient>
      <radialGradient id="silverBall" cx="35%" cy="35%" r="70%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#9a9ea2" />
      </radialGradient>
      <radialGradient id="darkBall" cx="35%" cy="35%" r="70%">
        <stop offset="0" stopColor="#5c5b57" />
        <stop offset="1" stopColor="#171716" />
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
      <rect x={-h} y={-w / 2} width={g.len} height={w} fill="#fbf9f4" />
      <path
        d={`M${-h} ${-w / 2 + 0.3}V${w / 2 - 0.3}M${h} ${-w / 2 + 0.3}V${w / 2 - 0.3}`}
        stroke="#a39c8b"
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
  const f = { fill: "#ffffff", stroke: "#8b8473", strokeWidth: 0.35 } as const;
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
            <rect width="1.4" height="30" fill={PLY} />
            <rect x="28.6" width="1.4" height="30" fill={PLY} />
            <path d="M10 8L15 3L20 8M10 27L15 22L20 27" stroke="#6b6350" strokeWidth=".7" fill="none" />
          </g>
        )}
        {has("seesaw") && (
          <g>
            <rect y="0" width="30" height="15" fill="#efeade" />
            <rect y="15" width="30" height="15" fill="#d8d0bf" />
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
            stroke="#8b8473"
            strokeWidth=".5"
            strokeDasharray="1.2 1"
          />
        )}
        {shape === "finish" && <rect x="0" y="13.75" width="30" height="2.5" fill="#b9322b" />}
        {shape === "silver" && (
          <rect x="2.5" y="0" width="25" height="2.5" fill="#c6cacd" stroke="#7d8286" strokeWidth=".25" />
        )}
        {shape === "black" && <rect x="2.5" y="0" width="25" height="2.5" fill={INK} />}

        {has("gap") && !isBuiltinHazard(shape, "gap") && <GapArt shape={shape} />}
        {has("bump") && <BumpArt shape={shape} />}
        {has("obstacle") && (
          // três meios tijolos empilhados, vistos de cima
          <g transform={`translate(${OBSTACLE_SPOTS[shape]?.x ?? 15} ${OBSTACLE_SPOTS[shape]?.y ?? 15}) rotate(${shape === "curve" ? 45 : 0})`} stroke="#5f2f20" strokeWidth=".35">
            <rect x="-5.1" y="-4.8" width="10" height="10" rx=".4" fill="#7e4431" transform="rotate(4)" />
            <rect x="-5" y="-5" width="10" height="10" rx=".4" fill="#a9573a" />
          </g>
        )}
        {markSlots(shape).map(
          (m) => tile[m.key] && <rect key={m.key} x={m.x} y={m.y} width="2.5" height="2.5" fill="#2b8a4b" />,
        )}
        {has("seesaw") && <rect y="14.2" width="30" height="1.6" fill={PLY} stroke={PLY_EDGE} strokeWidth=".25" />}
        {has("passage") && (
          <g fill="#e06a1c" stroke="#8f3a06" strokeWidth=".3">
            <rect x=".5" y="12" width="29" height="6" />
            <path d="M2.5 12V18M27.5 12V18" />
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
          {shape === "start" ? "Partida" : shape === "finish" ? "Chegada" : shape === "silver" ? "Prata" : "Preta"}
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
          <LineArt shape={over.shape} stroke={PLY_EDGE} width={12} />
          <LineArt shape={over.shape} stroke="#fbf9f4" width={10.8} />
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
      <rect x="0" y="0" width="30" height="30" fill="#fbf9f4" stroke="#cbb68f" strokeWidth=".8" />
      <TileArt tile={tile} />
    </svg>
  );
}