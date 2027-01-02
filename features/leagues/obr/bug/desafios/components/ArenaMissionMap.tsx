"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, Pause, Play, RotateCcw, Ruler } from "lucide-react";
import { Button } from "@robostage/stageui/core/Button";
import { cn } from "@robostage/stageui/lib";
import { useAutoplay, useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";
import { COLS, ROOM, ROUTE, ROWS, SECTION_LABEL, TILE, TILE_INFO, TILES, type MapSection, type TileKind } from "../lib/arena-map";
import { ToolSelectBox } from "@/components/kit";

const W = COLS * TILE;
const H = ROWS * TILE;
const LINE = 1.6; // cm (entre 1 e 2)
const INK = "#141210";

type View = "geral" | MapSection;
type Sel = TileKind | "room" | null;

const tx = (c: number) => c * TILE;

/** Desenho de um ladrilho (vista superior, cm). Cores reais da arena em qualquer tema. */
function TileArt({ kind, c, r }: { kind: TileKind; c: number; r: number }) {
  const x = tx(c);
  const y = tx(r);
  const cx = x + 15;
  const cy = y + 15;
  switch (kind) {
    case "gap":
      return <rect x={cx - 7.5} y={cy - 2} width={15} height={4} fill="#fbfaf6" />;
    case "intersection":
      return (
        <g>
          <rect x={cx - LINE / 2} y={y} width={LINE} height={15} fill={INK} />
          <rect x={cx - 0.75 - 0.6 - 2.5 - 3} y={cy - 0.75 - 0.6 - 2.5} width={2.5} height={2.5} fill="#2e9a3f" stroke="#14501f" strokeWidth={0.2} />
        </g>
      );
    case "obstacle":
      return <rect x={cx - 5} y={cy - 5} width={10} height={10} rx={1} fill="#8a8782" stroke={INK} strokeWidth={0.5} />;
    case "checkpoint":
      return (
        <g fill="#f08a24">
          <rect x={x + 1} y={y + 1} width={5} height={1.6} />
          <rect x={x + 1} y={y + 1} width={1.6} height={5} />
          <rect x={x + 24} y={y + 27.4} width={5} height={1.6} />
          <rect x={x + 27.4} y={y + 24} width={1.6} height={5} />
        </g>
      );
    case "ramp":
      return (
        <g>
          <text x={x + 2} y={y + 6} fontSize={3.4} fill={INK} fontFamily="ui-monospace, monospace">▲ ≤25°</text>
        </g>
      );
    case "seesaw":
      return (
        <g>
          <rect x={x + 0.5} y={cy - 0.6} width={29} height={1.2} fill="#cf2a2a" opacity={0.5} />
          <path d={`M ${x + 2} ${cy} l 2 -2 l 2 2 z`} fill="#cf2a2a" />
          <text x={x + 17} y={cy - 1.5} fontSize={3} fill={INK} fontFamily="ui-monospace, monospace">pivô</text>
        </g>
      );
    case "bump":
      return (
        <g fill="#ffffff" stroke={INK} strokeWidth={0.3}>
          <rect x={cx - 6} y={cy - 6} width={12} height={2} rx={1} />
          <rect x={cx - 6} y={cy + 3} width={12} height={2} rx={1} />
        </g>
      );
    case "passage":
      return (
        <g fill="#f08a24" stroke="#8a4a10" strokeWidth={0.3}>
          <rect x={cx - 1.5} y={cy - 13} width={3} height={2} />
          <rect x={cx - 1.5} y={cy + 11} width={3} height={2} />
          <rect x={cx - 0.6} y={cy - 13} width={1.2} height={26} opacity={0.45} />
        </g>
      );
    case "finish":
      return <rect x={x + 6} y={y + 1} width={2.5} height={28} fill="#d32f2f" />;
    case "start":
      return (
        <text x={x + 2} y={y + 6} fontSize={3.4} fill={INK} fontFamily="ui-monospace, monospace">
          PARTIDA
        </text>
      );
    default:
      return null;
  }
}

/** Linha preta do percurso (com a lacuna no ladrilho de gap e sem linha dentro da sala). */
function TrackLines() {
  const y4 = tx(4) + 15;
  const x3 = tx(3) + 15;
  const y1 = tx(1) + 15;
  const x6 = tx(6) + 15;
  return (
    <g fill={INK}>
      <rect x={15} y={y4 - LINE / 2} width={tx(2) + 15 - 7.5 - 15} height={LINE} />
      <rect x={tx(2) + 15 + 7.5} y={y4 - LINE / 2} width={tx(4) + 15 - (tx(2) + 22.5)} height={LINE} />
      <rect x={x3 - LINE / 2} y={y1} width={LINE} height={y4 - y1} />
      <rect x={x3 - LINE / 2} y={y1 - LINE / 2} width={tx(4) - x3} height={LINE} />
      <rect x={x6 - LINE / 2} y={tx(3)} width={LINE} height={y4 - tx(3)} />
      <rect x={x6 - LINE / 2} y={y4 - LINE / 2} width={tx(7) + 15 - x6} height={LINE} />
    </g>
  );
}

function Room() {
  const x = tx(ROOM.c);
  const y = tx(ROOM.r);
  const w = tx(ROOM.w);
  const h = tx(ROOM.h);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#f3f1ea" stroke="#9a958a" strokeWidth={1.2} />
      {/* áreas de resgate: triângulos com catetos de 30 cm em cantos livres */}
      <path d={`M ${x + w} ${y} l -30 0 l 30 30 z`} fill="#2e9a3f" opacity={0.85} />
      <path d={`M ${x} ${y} l 30 0 l -30 30 z`} fill="#d32f2f" opacity={0.85} />
      <text x={x + w - 3} y={y + 9} fontSize={3.4} textAnchor="end" fill="#fff" fontWeight={700}>VERDE</text>
      <text x={x + 2} y={y + 9} fontSize={3.4} fill="#fff" fontWeight={700}>VERMELHA</text>
      {/* entrada (faixa prateada) e saída (faixa preta) */}
      <rect x={x} y={tx(1)} width={2.5} height={30} fill="url(#bug-silver)" stroke="#8a8a8a" strokeWidth={0.2} />
      <rect x={tx(6)} y={y + h - 2.5} width={30} height={2.5} fill={INK} />
      {/* vítimas: duas vivas (prateadas) e uma morta (escura) */}
      <circle cx={x + 40} cy={y + 55} r={2.4} fill="url(#bug-silver)" stroke="#666" strokeWidth={0.3} />
      <circle cx={x + 62} cy={y + 30} r={2.4} fill="url(#bug-silver)" stroke="#666" strokeWidth={0.3} />
      <circle cx={x + 30} cy={y + 75} r={2.4} fill="#1b1b1b" />
      <text x={x + w / 2} y={y + h / 2 + 2} fontSize={4} textAnchor="middle" fill="#6b665c" fontFamily="ui-monospace, monospace">
        SALA DE RESGATE
      </text>
    </g>
  );
}

export function ArenaMissionMap({ variant = "explorer" }: { variant?: "hero" | "explorer" }) {
  const [view, setView] = useState<View>("geral");
  const [selected, setSelected] = useState<Sel>(null);
  const [dims, setDims] = useState(false);
  const [playing, setPlaying] = useAutoplay(variant === "hero");
  const robotRef = useRef<SVGGElement>(null);
  const routeRef = useRef<SVGPathElement>(null);
  const s = useRef(0);

  const draw = useCallback(() => {
    const path = routeRef.current;
    const robot = robotRef.current;
    if (!path || !robot) return;
    const L = path.getTotalLength();
    const d = ((s.current % L) + L) % L;
    const p = path.getPointAtLength(d);
    const a = path.getPointAtLength(Math.min(L, d + 1));
    const b = path.getPointAtLength(Math.max(0, d - 1));
    robot.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${((Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI).toFixed(1)})`);
  }, []);

  useEffect(() => {
    s.current = variant === "hero" ? 40 : 0;
    draw();
  }, [draw, variant]);

  const { ref } = useLoop<HTMLDivElement>(variant === "hero" && playing, (dt) => {
    s.current += dt * 28;
    draw();
  });

  const dim = (sec: MapSection) => view !== "geral" && view !== sec;
  const routeD = ROUTE.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");
  const info = selected ? TILE_INFO[selected] : null;

  const activate = (k: Sel) => setSelected(k);
  const onKey = (k: Sel) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activate(k);
    }
  };

  const svg = (
    <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} role={variant === "explorer" ? "group" : "img"} aria-labelledby={`map-t-${variant} map-d-${variant}`} className="h-auto w-full">
      <title id={`map-t-${variant}`}>Mapa ilustrativo de uma arena de Resgate</title>
      <desc id={`map-d-${variant}`}>
        Percurso inicial com partida, passagem, gap, interseção com marcação verde, obstáculo, checkpoint e rampa; sala de resgate com áreas verde e
        vermelha, duas vítimas vivas e uma morta; trajeto final com gangorra, lombada e chegada com faixa vermelha.
      </desc>
      <defs>
        <linearGradient id="bug-silver" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f4f4f4" />
          <stop offset="0.5" stopColor="#a9a9a9" />
          <stop offset="1" stopColor="#e2e2e2" />
        </linearGradient>
        <linearGradient id="bug-ramp" x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stopColor="#fbfaf6" />
          <stop offset="1" stopColor="#b9b3a6" />
        </linearGradient>
      </defs>
      {/* ladrilhos vazios da grade */}
      {Array.from({ length: COLS * ROWS }, (_, i) => (
        <rect key={i} x={tx(i % COLS)} y={tx(Math.floor(i / COLS))} width={TILE} height={TILE} fill="none" stroke="currentColor" strokeOpacity={0.08} strokeWidth={0.4} />
      ))}
      {TILES.map((t) => (
        <g
          key={`${t.c}-${t.r}`}
          opacity={dim(t.section) ? 0.25 : 1}
          role={variant === "explorer" ? "button" : undefined}
          tabIndex={variant === "explorer" ? 0 : undefined}
          aria-label={variant === "explorer" ? `${TILE_INFO[t.kind].name}. ${SECTION_LABEL[t.section]}.` : undefined}
          aria-pressed={variant === "explorer" ? selected === t.kind : undefined}
          onClick={variant === "explorer" ? () => activate(t.kind) : undefined}
          onKeyDown={variant === "explorer" ? onKey(t.kind) : undefined}
          className={cn(variant === "explorer" && "cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-[#1e459f]")}
        >
          <rect x={tx(t.c) + 0.3} y={tx(t.r) + 0.3} width={TILE - 0.6} height={TILE - 0.6} rx={1} fill={t.kind === "ramp" ? "url(#bug-ramp)" : "#fbfaf6"} stroke={selected === t.kind ? "#fabd32" : "#d9d4c8"} strokeWidth={selected === t.kind ? 1.4 : 0.5} />
        </g>
      ))}
      <g opacity={view !== "geral" && view === "sala" ? 0.25 : 1}>
        <TrackLines />
      </g>
      {TILES.map((t) => (
        <g key={`a-${t.c}-${t.r}`} opacity={dim(t.section) ? 0.25 : 1} pointerEvents="none">
          <TileArt kind={t.kind} c={t.c} r={t.r} />
        </g>
      ))}
      <g
        opacity={dim("sala") ? 0.25 : 1}
        role={variant === "explorer" ? "button" : undefined}
        tabIndex={variant === "explorer" ? 0 : undefined}
        aria-label={variant === "explorer" ? "Sala de Resgate" : undefined}
        onClick={variant === "explorer" ? () => activate("room") : undefined}
        onKeyDown={variant === "explorer" ? onKey("room") : undefined}
        className={cn(variant === "explorer" && "cursor-pointer")}
      >
        <Room />
        {selected === "room" && <rect x={tx(ROOM.c)} y={0} width={tx(ROOM.w)} height={tx(ROOM.h)} fill="none" stroke="#fabd32" strokeWidth={1.4} />}
      </g>
      <path ref={routeRef} d={routeD} fill="none" stroke={variant === "hero" ? "#1e459f" : "none"} strokeWidth={0.6} strokeDasharray="2 2" opacity={0.6} />
      <g ref={robotRef} pointerEvents="none">
        <rect x={-5} y={-4.5} width={9} height={9} rx={1.5} fill="#cf2a2a" stroke={INK} strokeWidth={0.4} />
        <rect x={4} y={-3.5} width={1.6} height={7} fill={INK} />
        <rect x={-3.5} y={-2} width={4} height={4} fill="#1e459f" />
      </g>
      {dims && (
        <g fontFamily="ui-monospace, monospace" fontSize={3.4} fill="#1e459f" stroke="none">
          <path d={`M 0 ${H + 2} h ${TILE}`} stroke="#1e459f" strokeWidth={0.4} />
          <text x={2} y={H + 0.8}>30 cm (±2)</text>
          <path d={`M ${tx(ROOM.c)} ${tx(ROOM.h) + 3} h ${tx(ROOM.w)}`} stroke="#1e459f" strokeWidth={0.4} />
          <text x={tx(ROOM.c) + 2} y={tx(ROOM.h) + 7.5}>90 cm (sala 90 × 90 ou 120 × 90)</text>
          <text x={tx(1) + 1} y={tx(4) - 2}>linha 1–2 cm</text>
          <text x={tx(2) + 1} y={tx(4) + 28}>gap ≤15/20 cm</text>
        </g>
      )}
    </svg>
  );

  if (variant === "hero") {
    return (
      <div ref={ref} className="relative">
        <div className="rounded-2xl bg-[#fbfaf6] p-2 text-[#1b150f]">{svg}</div>
        <button
          type="button"
          onClick={() => setPlaying(!playing)}
          aria-pressed={playing}
          className="absolute bottom-3 right-3 inline-flex min-h-9 items-center gap-1.5 rounded-tl-lg rounded-br-lg border border-base-content/15 bg-base-100/95 px-3 text-xs font-bold shadow-sm hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          {playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
          {playing ? "Pausar demonstração" : "Reproduzir demonstração"}
        </button>
      </div>
    );
  }

  return (
    <div className="not-prose my-10 overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 shadow-[6px_6px_0_0_var(--color-secondary)]">
      <div className="border-b border-base-300 bg-base-200/50 px-5 py-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">Mapa interativo</p>
        <h4 className="mt-1 text-xl font-black tracking-tight">Explore a missão</h4>
        <p className="mt-1 text-sm text-base-content/70">Selecione um elemento para descobrir o que ele representa.</p>
      </div>
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 p-4 sm:p-6">
          <div className="rounded-2xl bg-[#fbfaf6] p-2 text-[#1b150f]">{svg}</div>
        </div>
        <div className="min-w-0 space-y-4 border-t border-base-300 p-4 sm:p-5 lg:border-l lg:border-t-0">
          <div role="group" aria-label="Visualização" className="flex flex-wrap gap-1.5">
            {(["geral", "inicial", "sala", "final"] as View[]).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={cn(
                  "min-h-9 rounded-tl-lg rounded-br-lg border px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-primary",
                  view === v ? "border-base-content bg-base-content text-base-100" : "border-base-300 hover:border-primary hover:text-primary",
                )}
              >
                {v === "geral" ? "Visão geral" : SECTION_LABEL[v]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button tone="outline" size="sm" iconLeft={<Ruler size={14} />} aria-pressed={dims} onClick={() => setDims(!dims)}>
              Mostrar dimensões
            </Button>
            <Button tone="ghost" size="sm" iconLeft={<RotateCcw size={14} />} onClick={() => { setView("geral"); setSelected(null); setDims(false); }}>
              Reiniciar visualização
            </Button>
          </div>
          <label className="block text-sm font-semibold">
            Elemento
            <ToolSelectBox className="mt-2 w-full" value={selected ?? ""} onChange={(e) => setSelected((e.target.value || null) as Sel)}>
              <option value="">Escolha um elemento…</option>
              {[...new Set(TILES.map((t) => t.kind))].map((k) => (
                <option key={k} value={k}>{TILE_INFO[k].name}</option>
              ))}
              <option value="room">{TILE_INFO.room.name}</option>
            </ToolSelectBox>
          </label>
          <div className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/40 p-4" aria-live="polite">
            {info ? (
              <>
                <p className="font-black">{info.name}</p>
                <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.12em] text-base-content/60">Pontos: {info.points}</p>
                <p className="mt-2 text-sm leading-6 text-base-content/75">{info.text}</p>
                <a href={`#${info.anchor}`} className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
                  Ir para o capítulo <ArrowRight size={14} aria-hidden />
                </a>
              </>
            ) : (
              <p className="text-sm text-base-content/65">Selecione um ladrilho no mapa (clique, toque ou Tab + Enter) ou escolha na lista.</p>
            )}
          </div>
        </div>
      </div>
      <p className="border-t border-dashed border-base-300 bg-base-200/30 px-5 py-3 text-xs text-base-content/60">
        Legenda: este mapa representa uma configuração ilustrativa, não a arena oficial de uma rodada.
      </p>
    </div>
  );
}
