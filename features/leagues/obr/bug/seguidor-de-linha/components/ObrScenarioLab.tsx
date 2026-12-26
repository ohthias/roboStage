"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Play, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@robostage/stageui/core/Button";
import { cn } from "@robostage/stageui/lib";
import { ARENA_SPECS, GAP_MAX_CM, SCENARIOS, WRONG_FEEDBACK, type Scenario, type ScenarioOption } from "@/features/leagues/obr/bug/seguidor-de-linha/lib/arena";
import { LabFrame } from "@/features/leagues/obr/bug/shared/components/ui";
import { useBugReducedMotion, useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";
import { ToolRadio, ToolSelectBox } from "@/components/kit";

const LINE = 8;
const GREEN = 11;

const MOTION_PATH: Record<ScenarioOption["motion"], string> = {
  left: "M100 182 L100 100 L6 100",
  right: "M100 182 L100 100 L194 100",
  straight: "M100 182 L100 6",
  uturn: "M100 182 L100 116 L100 117 L100 182",
  "follow-curve": "M100 182 L100 116 Q100 100 116 100 L194 100",
  "straight-off": "M100 182 L100 6",
  stop: "M100 182 L100 150",
  spin: "M100 182 L100 134 L36 112",
  search: "M100 182 L100 6",
  around: "M100 182 L100 128 C 52 124, 52 64, 100 58 L100 6",
  push: "M100 182 L100 92",
  "wrong-line": "M100 182 L100 146 L6 146",
  climb: "M8 172 L70 172 L150 92 L194 92",
};

function Board({ sc }: { sc: Scenario }) {
  const v = <rect x={100 - LINE / 2} y="0" width={LINE} height="200" fill="#141210" />;
  const h = <rect x="0" y={100 - LINE / 2} width="200" height={LINE} fill="#141210" />;
  const g = (x: number, y: number, label: string) => (
    <g>
      <rect x={x} y={y} width={GREEN} height={GREEN} fill="#2e9a3f" stroke="#14501f" />
      <title>{label}</title>
    </g>
  );
  const leftBefore = g(100 - LINE / 2 - GREEN - 1, 100 + LINE / 2 + 2, "marcação verde antes, à esquerda");
  const rightBefore = g(100 + LINE / 2 + 1, 100 + LINE / 2 + 2, "marcação verde antes, à direita");
  switch (sc.kind) {
    case "curve":
      return (
        <path d={`M100 200 L100 116 Q100 100 116 100 L200 100`} fill="none" stroke="#141210" strokeWidth={LINE} />
      );
    case "green-left":
      return (<>{v}{h}{leftBefore}</>);
    case "green-right":
      return (<>{v}{h}{rightBefore}</>);
    case "green-after":
      return (<>{v}{h}{g(100 - LINE / 2 - GREEN - 1, 100 - LINE / 2 - GREEN - 2, "marcação verde depois do cruzamento")}</>);
    case "dead-end":
      return (<>{v}{h}{leftBefore}{rightBefore}</>);
    case "gap":
      return (
        <>
          <rect x={100 - LINE / 2} y="134" width={LINE} height="66" fill="#141210" />
          <rect x={100 - LINE / 2} y="0" width={LINE} height="66" fill="#141210" />
          <path d="M120 70 v60 M115 70 h10 M115 130 h10" stroke="#1e459f" strokeWidth="1.5" />
          <text x="128" y="104" fontSize="8" fill="#1e459f" fontFamily="ui-monospace, monospace">{`gap ≤ ${GAP_MAX_CM[1]} cm (N1)`}</text>
          <text x="128" y="114" fontSize="8" fill="#1e459f" fontFamily="ui-monospace, monospace">{`gap ≤ ${GAP_MAX_CM[2]} cm (N2)`}</text>
        </>
      );
    case "obstacle":
      return (
        <>
          {v}
          <rect x="0" y={146 - LINE / 2} width="96" height={LINE} fill="#141210" opacity="0.35" />
          <rect x="84" y="70" width="32" height="32" rx="3" fill="#8a8782" stroke="#1b150f" strokeWidth="1.5" />
          <text x="120" y="90" fontSize="8" fill="#1b150f" fontFamily="ui-monospace, monospace">obstáculo fixo</text>
        </>
      );
    case "ramp":
      return (
        <>
          <path d="M0 180 L70 180 L150 100 L200 100 L200 200 L0 200 Z" fill="#e9e6dd" stroke="#1b150f" strokeOpacity="0.4" />
          <path d="M0 180 L70 180 L150 100 L200 100" fill="none" stroke="#141210" strokeWidth="3" />
          <text x="96" y="160" fontSize="8" fill="#1b150f" fontFamily="ui-monospace, monospace">rampa (vista lateral)</text>
        </>
      );
  }
}

export function ObrScenarioLab() {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [anim, setAnim] = useState({ playing: false, t: 0 });
  const reduce = useBugReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const robotRef = useRef<SVGGElement>(null);
  const sc = SCENARIOS[index];
  const option = sc.options.find((o) => o.id === choice) ?? null;
  const motionPath = option ? MOTION_PATH[option.motion] : sc.side ? "M8 172 L70 172" : "M100 182 L100 150";

  const place = useCallback(
    (t: number) => {
      const path = pathRef.current;
      const robot = robotRef.current;
      if (!path || !robot) return;
      const L = path.getTotalLength();
      const d = Math.max(0, Math.min(1, t)) * L;
      const p = path.getPointAtLength(d);
      const a = path.getPointAtLength(Math.min(L, d + 1));
      const b = path.getPointAtLength(Math.max(0, d - 1));
      const angle = (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI;
      robot.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${angle.toFixed(1)})`);
    },
    [],
  );

  useEffect(() => {
    place(anim.t);
  }, [place, anim.t, motionPath]);

  const DURATION = 2.2;
  const { ref } = useLoop<HTMLDivElement>(anim.playing, (dt) => {
    setAnim((a) => {
      const t = a.t + dt / DURATION;
      return t >= 1 ? { playing: false, t: 1 } : { playing: true, t };
    });
  });

  const play = () => setAnim(reduce ? { playing: false, t: 1 } : { playing: true, t: 0 });
  const tryAgain = () => {
    setChoice(null);
    setConfirmed(false);
    setAnim({ playing: false, t: 0 });
  };
  const goTo = (i: number) => {
    setIndex(i);
    tryAgain();
  };

  return (
    <LabFrame
      title="Arena de decisões"
      objective="Escolha um cenário, indique o que o robô deve fazer, confirme sua decisão e acompanhe a animação."
      onReset={() => goTo(0)}
      legend={`Demonstração didática, não simulador oficial de arbitragem. Medidas do Manual Nacional OBR Resgate 2026 v1.0: linha de ${ARENA_SPECS.lineWidthCm[0]} a ${ARENA_SPECS.lineWidthCm[1]} cm, marcação verde de ${String(ARENA_SPECS.greenMarkerCm).replace(".", ",")} × ${String(ARENA_SPECS.greenMarkerCm).replace(".", ",")} cm.`}
      controls={
        <div className="space-y-4">
          <label className="block text-sm font-semibold">
            Cenário
            <ToolSelectBox className="mt-2 w-full" value={index} onChange={(e) => goTo(Number(e.target.value))}>
              {SCENARIOS.map((s, i) => (
                <option key={s.kind} value={i}>{`${i + 1}. ${s.title}`}</option>
              ))}
            </ToolSelectBox>
          </label>
          <fieldset disabled={confirmed}>
            <legend className="text-sm font-semibold">Escolher ação</legend>
            <p className="mt-1 text-sm text-base-content/70">{sc.prompt}</p>
            <div className="mt-3 space-y-2">
              {sc.options.map((o) => (
                <label
                  key={o.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded-tl-lg rounded-br-lg border p-2.5 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                    choice === o.id ? "border-base-content bg-base-200" : "border-base-300 hover:border-base-content/40",
                    confirmed && o.correct && "border-success bg-success/10",
                  )}
                >
                  <ToolRadio name="bug-arena" size="xs" className="mt-0.5" checked={choice === o.id} onChange={() => setChoice(o.id)} />
                  <span>{o.label}</span>
                </label>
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
                <Button tone="outline" size="sm" iconLeft={<RotateCcw size={14} />} onClick={tryAgain}>
                  Tentar novamente
                </Button>
                <Button tone="outline" size="sm" iconLeft={<Play size={14} />} onClick={play}>
                  Reproduzir animação
                </Button>
              </>
            )}
            <Button tone="ghost" size="sm" iconRight={<ArrowRight size={14} />} onClick={() => goTo((index + 1) % SCENARIOS.length)}>
              Próximo cenário
            </Button>
          </div>
        </div>
      }
      status={
        confirmed && option ? (
          <div className="flex items-start gap-2 text-sm" role="status">
            {option.correct ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <XCircle size={18} className="mt-0.5 shrink-0 text-error" aria-hidden />}
            <p>
              <span className="font-black">{option.correct ? "Correto. " : "Ainda não. "}</span>
              {option.correct ? sc.feedback : WRONG_FEEDBACK}
            </p>
          </div>
        ) : (
          <p className="text-sm text-base-content/65">Primeiro preveja a ação; a animação aparece depois de confirmar.</p>
        )
      }
    >
      <div ref={ref}>
        <svg viewBox="0 0 200 200" role="img" aria-labelledby="arena-t arena-d" className="mx-auto h-auto w-full max-w-[420px]">
          <title id="arena-t">{sc.title}</title>
          <desc id="arena-d">{`${sc.side ? "Vista lateral" : "Vista superior"}. O robô chega ${sc.side ? "pela esquerda" : "por baixo, seguindo para cima"}. ${sc.prompt}`}</desc>
          <rect width="200" height="200" rx="8" fill="#f7f6f2" stroke="#1b150f" strokeOpacity="0.25" />
          <Board sc={sc} />
          {!sc.side && (
            <g>
              <path d="M178 194 L178 166 M172 172 L178 164 L184 172" stroke="#cf2a2a" strokeWidth="2" fill="none" />
              <text x="174" y="160" fontSize="7" textAnchor="end" fill="#cf2a2a" fontFamily="ui-monospace, monospace">chegada</text>
            </g>
          )}
          <path ref={pathRef} d={motionPath} fill="none" stroke={confirmed ? "#1e459f" : "none"} strokeWidth="1.2" strokeDasharray="3 3" />
          <g ref={robotRef}>
            {sc.side ? (
              <g>
                <rect x="-12" y="-14" width="24" height="10" rx="2" fill="#cf2a2a" stroke="#1b150f" />
                <circle cx="-7" cy="-3" r="3.5" fill="#1b150f" />
                <circle cx="7" cy="-3" r="3.5" fill="#1b150f" />
              </g>
            ) : (
              <g>
                <rect x="-10" y="-9" width="18" height="18" rx="3" fill="#cf2a2a" stroke="#1b150f" />
                <rect x="8" y="-7" width="3" height="14" fill="#1b150f" />
              </g>
            )}
          </g>
        </svg>
      </div>
    </LabFrame>
  );
}
