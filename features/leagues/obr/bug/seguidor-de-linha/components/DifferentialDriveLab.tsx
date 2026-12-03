"use client";

import { useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { DEFAULT_DRIVE, describeMotion, MOTION_LABEL, predictTrajectory } from "@/features/leagues/obr/bug/seguidor-de-linha/lib/drive";
import { LabFrame, RangeField, Readout } from "@/features/leagues/obr/bug/shared/components/ui";
import { useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";

const SECONDS = 2.5;
const K = 1.6; // px por cm
const ORIGIN = { x: 180, y: 220 };
const INITIAL = { left: 150, right: 150 };

const toScreen = (p: { x: number; y: number }) => ({ x: ORIGIN.x + p.x * K, y: ORIGIN.y - p.y * K });
const fmtPwm = (v: number) => (v > 0 ? `+${v}` : String(v));
const dirLabel = (v: number) => (v > 0 ? "frente" : v < 0 ? "ré" : "parado");

function WheelArrow({ x, y, pwm }: { x: number; y: number; pwm: number }) {
  if (pwm === 0) return <circle cx={x} cy={y} r="2.5" fill="currentColor" opacity="0.5" />;
  const len = 6 + (Math.abs(pwm) / 255) * 18;
  const s = Math.sign(pwm);
  // robô desenhado olhando para +x: frente = +x
  return (
    <path
      d={`M ${x} ${y} l ${s * len} 0 m ${-s * 5} -4 l ${s * 5} 4 l ${-s * 5} 4`}
      stroke={pwm > 0 ? "var(--color-success)" : "var(--color-error)"}
      strokeWidth="2.5"
      fill="none"
      strokeLinecap="round"
    />
  );
}

export function DifferentialDriveLab() {
  const [cmd, setCmd] = useState(INITIAL);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const traj = useMemo(() => predictTrajectory(cmd.left, cmd.right, SECONDS, DEFAULT_DRIVE, 1 / 60), [cmd]);
  const tRef = useRef(0);

  const { ref } = useLoop<HTMLDivElement>(playing, (dt) => {
    tRef.current = Math.min(SECONDS, tRef.current + dt);
    setT(tRef.current);
    if (tRef.current >= SECONDS) setPlaying(false);
  });

  const reset = () => {
    setPlaying(false);
    tRef.current = 0;
    setT(0);
  };
  const change = (next: typeof cmd) => {
    setCmd(next);
    reset();
  };

  const idx = Math.min(traj.length - 1, Math.round((t / SECONDS) * (traj.length - 1)));
  const pose = traj[idx];
  const sp = toScreen(pose);
  const path = traj.map((p, i) => `${i ? "L" : "M"} ${toScreen(p).x.toFixed(1)} ${toScreen(p).y.toFixed(1)}`).join(" ");
  const motion = describeMotion(cmd.left, cmd.right);

  return (
    <LabFrame
      title="Mova seu robô"
      objective="Ajuste os comandos das rodas e observe a trajetória prevista."
      onReset={() => {
        setCmd(INITIAL);
        reset();
      }}
      legend={`Valores negativos indicam marcha a ré no modelo. A simulação considera motores ideais (v = PWM/255 · ${DEFAULT_DRIVE.vMax} cm/s, rodas a ${DEFAULT_DRIVE.wheelBase} cm); a velocidade real depende da carga, da alimentação e do atrito.`}
      controls={
        <div ref={ref} className="space-y-5">
          <RangeField label="Motor esquerdo" value={cmd.left} min={-255} max={255} step={5} onChange={(v) => change({ ...cmd, left: v })} format={fmtPwm} />
          <RangeField label="Motor direito" value={cmd.right} min={-255} max={255} step={5} onChange={(v) => change({ ...cmd, right: v })} format={fmtPwm} tone="secondary" />
          <div className="flex flex-wrap gap-2">
            <Button
              tone="ink"
              size="sm"
              iconLeft={playing ? <Pause size={14} /> : <Play size={14} />}
              onClick={() => {
                if (!playing && tRef.current >= SECONDS) tRef.current = 0;
                setPlaying(!playing);
              }}
              aria-pressed={playing}
            >
              {playing ? "Pausar" : "Reproduzir"}
            </Button>
          </div>
          <dl>
            <Readout label="Comando PWM" value={`E ${fmtPwm(cmd.left)} · D ${fmtPwm(cmd.right)}`} />
            <Readout label="Sentido de rotação" value={`E ${dirLabel(cmd.left)} · D ${dirLabel(cmd.right)}`} />
            <Readout label="Trajetória" value={MOTION_LABEL[motion]} tone="info" />
          </dl>
        </div>
      }
    >
      <svg viewBox="0 0 360 260" role="img" aria-labelledby="dd-t dd-d" className="h-auto w-full rounded-xl bg-base-200/40">
        <title id="dd-t">Trajetória prevista do robô</title>
        <desc id="dd-d">{`Motor esquerdo ${fmtPwm(cmd.left)}, motor direito ${fmtPwm(cmd.right)}: ${MOTION_LABEL[motion].toLowerCase()}.`}</desc>
        <defs>
          <pattern id="dd-grid" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M 16 0 L 0 0 0 16" fill="none" stroke="currentColor" strokeOpacity="0.07" />
          </pattern>
        </defs>
        <rect width="360" height="260" fill="url(#dd-grid)" />
        <path d={path} fill="none" stroke="var(--color-secondary)" strokeWidth="2.5" strokeDasharray="6 5" />
        <circle cx={ORIGIN.x} cy={ORIGIN.y} r="3" fill="currentColor" opacity="0.4" />
        <g transform={`translate(${sp.x.toFixed(1)} ${sp.y.toFixed(1)}) rotate(${((-pose.theta * 180) / Math.PI).toFixed(1)})`}>
          <rect x="-14" y="-12" width="28" height="24" rx="5" fill="var(--color-primary)" stroke="currentColor" strokeWidth="1.5" />
          <rect x="-8" y="-17" width="14" height="5" rx="1.5" fill="currentColor" />
          <rect x="-8" y="12" width="14" height="5" rx="1.5" fill="currentColor" />
          <rect x="12" y="-9" width="4" height="18" rx="1" fill="currentColor" />
          {/* setas: esquerda fica em −y (acima) no desenho olhando para +x */}
          <WheelArrow x={-1} y={-24} pwm={cmd.left} />
          <WheelArrow x={-1} y={24} pwm={cmd.right} />
        </g>
        <text x="10" y="18" fontSize="10" fontFamily="ui-monospace, monospace" fill="currentColor" opacity="0.6">
          {`trajetória prevista · ${SECONDS.toLocaleString("pt-BR")} s`}
        </text>
      </svg>
    </LabFrame>
  );
}
