"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, CheckCircle2, Play, RotateCcw, RotateCw, XCircle } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { cn } from "@/components/stage/lib";
import { LabFrame } from "@/features/leagues/obr/bug/shared/components/ui";
import { useBugReducedMotion, useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";
import { ACTION_LABEL, exitHeading, markersBefore, rotate, rotateJunction, type Action, type Heading } from "../lib/intersection";
import { expectedAction, INTERSECTION_SCENES, WRONG_BRANCH } from "../lib/scenes";

const U: Record<Heading, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const HEADING_PT: Record<Heading, string> = { N: "norte", E: "leste", S: "sul", W: "oeste" };
const C = 100;
const LEN = 92;
const LINE = 7;

export function IntersectionLab() {
  const [index, setIndex] = useState(0);
  const [turns, setTurns] = useState(0);
  const [choice, setChoice] = useState<Action | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [anim, setAnim] = useState({ playing: false, t: 0 });
  const reduce = useBugReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const robotRef = useRef<SVGGElement>(null);

  const scene = INTERSECTION_SCENES[index];
  const j = rotateJunction(scene.geometry, turns);
  const expected = expectedAction(scene);
  const before = markersBefore(j);
  const from = rotate(j.arrival, 2);
  const shown = confirmed && choice ? choice : null;

  const start: [number, number] = [C + U[from][0] * (LEN - 6), C + U[from][1] * (LEN - 6)];
  const pathD = (() => {
    if (!shown) return `M ${start[0]} ${start[1]} L ${C + U[from][0] * 60} ${C + U[from][1] * 60}`;
    if (shown === "uturn") return `M ${start[0]} ${start[1]} L ${C + U[from][0] * 14} ${C + U[from][1] * 14} L ${C + U[from][0] * 15} ${C + U[from][1] * 15} L ${start[0]} ${start[1]}`;
    const out = exitHeading(j.arrival, shown);
    return `M ${start[0]} ${start[1]} L ${C} ${C} L ${C + U[out][0] * (LEN - 6)} ${C + U[out][1] * (LEN - 6)}`;
  })();

  const place = useCallback((t: number) => {
    const p = pathRef.current;
    const r = robotRef.current;
    if (!p || !r) return;
    const L = p.getTotalLength();
    const d = Math.max(0, Math.min(1, t)) * L;
    const a = p.getPointAtLength(Math.min(L, d + 1));
    const b = p.getPointAtLength(Math.max(0, d - 1));
    const q = p.getPointAtLength(d);
    r.setAttribute("transform", `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${((Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI).toFixed(1)})`);
  }, []);

  useEffect(() => place(anim.t), [place, anim.t, pathD]);

  const { ref } = useLoop<HTMLDivElement>(anim.playing, (dt) =>
    setAnim((a) => {
      const t = a.t + dt / 2;
      return t >= 1 ? { playing: false, t: 1 } : { playing: true, t };
    }),
  );

  const play = () => setAnim(reduce ? { playing: false, t: 1 } : { playing: true, t: 0 });
  const clear = () => {
    setChoice(null);
    setConfirmed(false);
    setAnim({ playing: false, t: 0 });
  };
  const go = (i: number) => {
    setIndex((i + INTERSECTION_SCENES.length) % INTERSECTION_SCENES.length);
    clear();
  };
  const ok = choice === expected;

  const markerPos = (a: Heading, b: Heading) => {
    const x = C + (U[a][0] + U[b][0]) * 12 - 5;
    const y = C + (U[a][1] + U[b][1]) * 12 - 5;
    return { x, y };
  };
  const markerLabel = (a: Heading, b: Heading) => {
    const isBefore = a === from || b === from;
    const side = a === from ? b : a;
    const rel = side === rotate(j.arrival, -1) ? "à esquerda" : side === rotate(j.arrival, 1) ? "à direita" : "";
    return `${isBefore ? "antes" : "depois"} ${rel}`.trim();
  };

  return (
    <LabFrame
      title="Decodificador de cruzamentos"
      objective="Observe a direção de chegada e escolha o movimento. Depois, compare sua hipótese com a trajetória esperada."
      onReset={() => {
        setTurns(0);
        go(0);
      }}
      legend="Excertos didáticos baseados nas pp. 32–34 do manual 2026 v1.0. A animação é uma trilha desenhada (modo demonstração), não um controlador; o critério oficial é mais da metade do robô no ladrilho seguinte, seguindo a linha no sentido correto."
      status={
        confirmed && choice ? (
          <p className="flex items-start gap-2 text-sm" role="status">
            {ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <XCircle size={18} className="mt-0.5 shrink-0 text-error" aria-hidden />}
            <span>
              <strong>{ok ? "Correto. " : "Ação incorreta: "}</strong>
              {ok ? scene.feedback : WRONG_BRANCH}
            </span>
          </p>
        ) : (
          <p className="text-sm text-base-content/65">Primeiro escolha e confirme; depois veja a trajetória.</p>
        )
      }
      controls={
        <div ref={ref} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Button tone="outline" size="xs" iconLeft={<ChevronLeft size={14} />} onClick={() => go(index - 1)}>
              Cenário anterior
            </Button>
            <Button tone="outline" size="xs" iconRight={<ChevronRight size={14} />} onClick={() => go(index + 1)}>
              Próximo cenário
            </Button>
          </div>
          <p className="text-sm font-black">
            {index + 1}/{INTERSECTION_SCENES.length} · {scene.title}
          </p>
          <Button tone="ghost" size="sm" iconLeft={<RotateCw size={14} />} onClick={() => { setTurns((t) => (t + 1) % 4); setAnim({ playing: false, t: confirmed ? 1 : 0 }); }}>
            Girar arena
          </Button>
          <fieldset disabled={confirmed}>
            <legend className="mb-2 text-sm font-semibold">Movimento do robô</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {(["left", "right", "straight", "uturn"] as Action[]).map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={choice === a}
                  onClick={() => setChoice(a)}
                  className={cn(
                    "min-h-9 rounded-tl-lg rounded-br-lg border px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60",
                    choice === a ? "border-base-content bg-base-content text-base-100" : "border-base-300 hover:border-primary hover:text-primary",
                    confirmed && a === expected && "ring-2 ring-success",
                  )}
                >
                  {ACTION_LABEL[a]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            {!confirmed ? (
              <Button tone="primary" size="sm" disabled={!choice} onClick={() => { setConfirmed(true); play(); }}>
                Confirmar
              </Button>
            ) : (
              <>
                <Button tone="outline" size="sm" iconLeft={<Play size={14} />} onClick={play}>
                  Ver trajetória
                </Button>
                <Button tone="ghost" size="sm" iconLeft={<RotateCcw size={14} />} onClick={clear}>
                  Tentar novamente
                </Button>
              </>
            )}
          </div>
        </div>
      }
    >
      <svg viewBox="0 0 200 200" role="img" aria-labelledby="int-t int-d" className="mx-auto h-auto w-full max-w-[420px]">
        <title id="int-t">{scene.title}</title>
        <desc id="int-d">
          {`O robô chega movendo-se para o ${HEADING_PT[j.arrival]}. ${scene.geometry.branches.length >= 3 ? `Cruzamento com ${j.branches.length} ramos.` : "Curva simples, não é cruzamento."} Marcação verde antes à esquerda: ${before.left ? "sim" : "não"}; antes à direita: ${before.right ? "sim" : "não"}.${scene.greenAfter ? " Há verde somente depois do cruzamento." : ""}`}
        </desc>
        <rect width="200" height="200" rx="8" fill="#fbfaf6" stroke="#1b150f" strokeOpacity="0.25" />
        {j.branches.map((b) => (
          <line key={b} x1={C} y1={C} x2={C + U[b][0] * LEN} y2={C + U[b][1] * LEN} stroke="#141210" strokeWidth={LINE} strokeLinecap="square" />
        ))}
        {j.markers.map((m, i) => {
          const p = markerPos(m.a, m.b);
          const lbl = markerLabel(m.a, m.b);
          return (
            <g key={i}>
              <rect x={p.x} y={p.y} width={10} height={10} fill="#2e9a3f" stroke="#14501f" />
              <text x={p.x + 5} y={p.y + 7.5} textAnchor="middle" fontSize="7" fontWeight="800" fill="#fff">V</text>
              <title>{`Marcação verde ${lbl}`}</title>
            </g>
          );
        })}
        {/* seta de chegada */}
        <g transform={`translate(${C + U[from][0] * 70 + U[rotate(from, 1)][0] * 22} ${C + U[from][1] * 70 + U[rotate(from, 1)][1] * 22}) rotate(${{ N: -90, E: 0, S: 90, W: 180 }[j.arrival]})`}>
          <path d="M -10 0 L 8 0 M 2 -5 L 8 0 L 2 5" stroke="#cf2a2a" strokeWidth="2.4" fill="none" />
          <text x="-10" y="-6" fontSize="7" fill="#cf2a2a" fontFamily="ui-monospace, monospace">chegada</text>
        </g>
        <path ref={pathRef} d={pathD} fill="none" stroke={confirmed ? "#1e459f" : "none"} strokeWidth="1.4" strokeDasharray="3 3" />
        <g ref={robotRef}>
          <rect x="-9" y="-8" width="16" height="16" rx="3" fill="#cf2a2a" stroke="#141210" />
          <rect x="7" y="-6" width="3" height="12" fill="#141210" />
        </g>
      </svg>
    </LabFrame>
  );
}
