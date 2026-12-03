"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Play, XCircle } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { ChoiceGroup, LabFrame, Readout } from "@/features/leagues/obr/bug/shared/components/ui";
import { useBugReducedMotion, useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";
import { buildLedger } from "../lib/ledger";
import { OBSTACLE_TRAJECTORIES, type ObstacleTrajectory } from "../lib/scenes";

type Layout = "reta" | "curva";

const PATHS: Record<Layout, Record<ObstacleTrajectory, string>> = {
  reta: {
    A: "M100 190 L100 138 C 52 132, 52 70, 100 60 L100 8",
    B: "M100 190 L100 138 C 52 132, 40 70, 30 42 L 6 42",
    C: "M100 190 L100 92",
  },
  curva: {
    A: "M100 190 L100 140 C 54 136, 58 46, 120 52 C 142 58, 148 96, 162 100 L 194 100",
    B: "M100 190 L100 140 C 54 136, 52 60, 80 34 L 194 34",
    C: "M100 190 L100 110",
  },
};

export function ObstacleLab() {
  const [layout, setLayout] = useState<Layout>("reta");
  const [traj, setTraj] = useState<ObstacleTrajectory | null>(null);
  const [showPath, setShowPath] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [anim, setAnim] = useState({ playing: false, t: 0 });
  const reduce = useBugReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const robotRef = useRef<SVGGElement>(null);
  const d = traj ? PATHS[layout][traj] : "M100 190 L100 170";

  const place = useCallback((t: number) => {
    const p = pathRef.current;
    const r = robotRef.current;
    if (!p || !r) return;
    const L = p.getTotalLength();
    const s = Math.max(0, Math.min(1, t)) * L;
    const q = p.getPointAtLength(s);
    const a = p.getPointAtLength(Math.min(L, s + 1));
    const b = p.getPointAtLength(Math.max(0, s - 1));
    r.setAttribute("transform", `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${((Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI).toFixed(1)})`);
  }, []);
  useEffect(() => place(anim.t), [place, anim.t, d]);

  const { ref } = useLoop<HTMLDivElement>(anim.playing, (dt) =>
    setAnim((a) => {
      const t = a.t + dt / 2.4;
      return t >= 1 ? { playing: false, t: 1 } : { playing: true, t };
    }),
  );
  const play = () => setAnim(reduce ? { playing: false, t: 1 } : { playing: true, t: 0 });
  const reset = () => {
    setTraj(null);
    setConfirmed(false);
    setAnim({ playing: false, t: 0 });
  };

  const info = traj ? OBSTACLE_TRAJECTORIES[traj] : null;
  const ledger = buildLedger(confirmed && traj ? [{ kind: "obstacle", hazardId: `obs-${layout}`, direction: "ida", success: OBSTACLE_TRAJECTORIES[traj].valid }] : []);
  const pushed = confirmed && traj === "C" && anim.t > 0.85;
  const obs = layout === "reta" ? { x: 86, y: 74 } : { x: 88, y: 82 };

  return (
    <LabFrame
      title="Desvie sem se perder"
      objective="Compare três trajetórias em uma cena com mais de uma linha: desvio com retorno correto; desvio com retorno a outra linha; trajetória que desloca o obstáculo."
      onReset={() => {
        setLayout("reta");
        setShowPath(true);
        reset();
      }}
      legend="Trajetórias desenhadas para demonstração (não são um controlador). Critério do manual (pp. 27–28): voltar à linha correta no ladrilho seguinte, com mais da metade do robô dentro dele e no sentido desejado, sem deslocar a barreira."
      status={
        confirmed && info ? (
          <p className="flex items-start gap-2 text-sm" role="status">
            {info.valid ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <XCircle size={18} className="mt-0.5 shrink-0 text-error" aria-hidden />}
            <span>
              <strong>{info.valid ? "Perigo superado: 20 pontos. " : `Falha de Progresso (${info.failure}). `}</strong>
              {info.feedback}
            </span>
          </p>
        ) : (
          <p className="text-sm text-base-content/65">Escolha uma trajetória e confirme antes de reproduzir.</p>
        )
      }
      controls={
        <div ref={ref} className="space-y-4">
          <ChoiceGroup<Layout>
            label="Cena"
            value={layout}
            onChange={(v) => {
              setLayout(v);
              reset();
            }}
            options={[
              { value: "reta", label: "Obstáculo em reta" },
              { value: "curva", label: "Obstáculo em curva" },
            ]}
          />
          <fieldset disabled={confirmed}>
            <legend className="mb-2 text-sm font-semibold">Trajetória</legend>
            <div className="space-y-1.5">
              {(Object.keys(OBSTACLE_TRAJECTORIES) as ObstacleTrajectory[]).map((k) => (
                <label key={k} className="flex cursor-pointer items-start gap-2 rounded-tl-lg rounded-br-lg border border-base-300 p-2 text-sm has-[:checked]:border-base-content has-[:checked]:bg-base-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary">
                  <input type="radio" name="bug-obstacle" className="radio radio-xs mt-0.5" checked={traj === k} onChange={() => setTraj(k)} />
                  <span>
                    <strong>Trajetória {k}</strong> — {OBSTACLE_TRAJECTORIES[k].label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
            Mostrar caminho
            <input type="checkbox" className="toggle toggle-sm toggle-primary" checked={showPath} onChange={(e) => setShowPath(e.target.checked)} />
          </label>
          <div className="flex flex-wrap gap-2">
            {!confirmed ? (
              <Button tone="primary" size="sm" disabled={!traj} onClick={() => { setConfirmed(true); play(); }}>
                Confirmar
              </Button>
            ) : (
              <Button tone="outline" size="sm" iconLeft={<Play size={14} />} onClick={play}>
                Reproduzir
              </Button>
            )}
          </div>
          <dl>
            <Readout label="Pontos do perigo" value={confirmed ? ledger.points : "—"} tone={confirmed ? (ledger.points ? "ok" : "bad") : undefined} />
          </dl>
        </div>
      }
    >
      <svg viewBox="0 0 200 200" role="img" aria-labelledby="obs-t obs-d" className="mx-auto h-auto w-full max-w-[420px]">
        <title id="obs-t">{`Obstáculo ${layout === "reta" ? "em reta" : "em curva"}`}</title>
        <desc id="obs-d">{`Linha do percurso com um obstáculo fixo e outra linha de outra parte da arena. ${traj ? `Trajetória ${traj}: ${OBSTACLE_TRAJECTORIES[traj].label}.` : ""}`}</desc>
        <rect width="200" height="200" rx="8" fill="#fbfaf6" stroke="#1b150f" strokeOpacity="0.25" />
        {/* ladrilho seguinte */}
        <line x1="0" x2="200" y1={layout === "reta" ? 60 : 60} y2={layout === "reta" ? 60 : 60} stroke="#1e459f" strokeDasharray="4 4" strokeOpacity="0.5" />
        <text x="4" y="56" fontSize="7" fill="#1e459f" fontFamily="ui-monospace, monospace">ladrilho seguinte</text>
        {layout === "reta" ? (
          <>
            <line x1="100" y1="200" x2="100" y2="0" stroke="#141210" strokeWidth="6" />
            <line x1="0" y1="42" x2="34" y2="42" stroke="#141210" strokeWidth="6" />
          </>
        ) : (
          <>
            <path d="M100 200 L100 100 L200 100" fill="none" stroke="#141210" strokeWidth="6" />
            <line x1="70" y1="34" x2="200" y2="34" stroke="#141210" strokeWidth="6" />
          </>
        )}
        <text x={layout === "reta" ? 4 : 140} y={layout === "reta" ? 32 : 26} fontSize="7" fill="#6b665c" fontFamily="ui-monospace, monospace">outra linha</text>
        <g transform={pushed ? "translate(0 -14) rotate(-8 100 90)" : undefined} style={{ transition: "transform 300ms" }}>
          <rect x={obs.x} y={obs.y} width="28" height="28" rx="3" fill="#8a8782" fillOpacity="0.85" stroke="#141210" strokeWidth="1.4" />
          <text x={obs.x + 14} y={obs.y + 17} textAnchor="middle" fontSize="6.5" fill="#fff" fontWeight="800">≥15 cm</text>
        </g>
        <path ref={pathRef} d={d} fill="none" stroke={showPath && traj ? "#1e459f" : "none"} strokeWidth="1.4" strokeDasharray="3 3" />
        <g ref={robotRef}>
          <rect x="-9" y="-8" width="16" height="16" rx="3" fill="#cf2a2a" stroke="#141210" />
          <rect x="7" y="-6" width="3" height="12" fill="#141210" />
        </g>
      </svg>
    </LabFrame>
  );
}
