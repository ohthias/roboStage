"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Play, RotateCcw } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolRange, ToolSpinner } from "@/components/kit";
import { wheelModels } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { topSpeed } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { MAX_SLOPE, slopeAt, steepest, type SlopeVerdict } from "@/features/quickbrick/shared/lib/robot-core/slope";
import { APPROACH, RAMP, TOP } from "./slope-scene";

const SlopeView = dynamic(() => import("./SlopeView"), {
  ssr: false,
  loading: () => (
    <div className="grid size-full place-items-center">
      <ToolSpinner size="md" aria-label="Carregando a rampa" />
    </div>
  ),
});

const VERDICT: Record<SlopeVerdict, { title: string; why: string }> = {
  sobe: { title: "Sobe", why: "O motor e os pneus têm folga para vencer a rampa." },
  patina: { title: "Patina", why: "Os pneus agarram menos do que a rampa puxa. Ajuda trocar o pneu ou levar peso para as rodas com motor." },
  "sem-forca": { title: "Falta força", why: "O motor trava antes de vencer a rampa. Ajuda um motor com mais torque, roda menor ou robô mais leve." },
  empina: { title: "Empina", why: "O peso passa da roda de trás e o robô vira. Ajuda baixar a bateria ou levá-la para a frente." },
  parado: { title: "Não anda", why: "Falta motor ligado a uma roda de cada lado." },
};
const n = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Rampa de dois ladrilhos: a pessoa muda a inclinação e solta o robô nela. */
export default function SlopeTest({ robot, onClose }: { robot: RobotSpec; onClose: () => void }) {
  const [deg, setDeg] = useState(MAX_SLOPE);
  const [run, setRun] = useState<{ y: number; tip: number; rolled: number } | null>(null);
  const [going, setGoing] = useState(false);
  const f = useMemo(() => slopeAt(robot, deg), [robot, deg]);
  const limit = useMemo(() => steepest(robot), [robot]);
  const v = VERDICT[f.verdict];

  useEffect(() => {
    if (!going) return;
    let raf = 0;
    let last = performance.now();
    const flat = Math.min(420, topSpeed(robot) * 0.7);
    let y = 150;
    let tip = 0;
    let rolled = 0;
    let back = false;
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const onRamp = y > APPROACH - 20 && y < APPROACH + RAMP;
      if (f.verdict === "empina" && y > APPROACH + 90) tip = Math.min(70, tip + (30 + tip * 3) * dt);
      else {
        const speed = back ? -160 : !onRamp ? flat : f.verdict === "sobe" ? Math.max(25, Math.min(flat, f.speed)) : 140;
        y += speed * dt;
        // rodas girando em falso enquanto ele escorrega
        rolled += (back && f.verdict === "patina" ? flat : speed) * dt;
      }
      if ((f.verdict === "patina" || f.verdict === "sem-forca") && y > APPROACH + 130) back = true;
      setRun({ y, tip, rolled });
      if (y >= APPROACH + RAMP + TOP * 0.55 || (back && y < APPROACH - 60) || tip >= 70 || f.verdict === "parado") setGoing(false);
      else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [going, robot, f]);

  const scale = Math.max(f.pull, f.grip, Math.min(f.push, f.grip * 2.2), 0.1) * 1.05;
  const tires = useMemo(() => {
    const seen = new Set<number>();
    return wheelModels()
      .filter((w) => !seen.has(w.wheel!.grip) && seen.add(w.wheel!.grip))
      .sort((a, b) => b.wheel!.grip - a.wheel!.grip);
  }, []);

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="relative h-[46vh] min-h-72 lg:h-[62vh]">
        <SlopeView robot={robot} deg={deg} run={run} />
        <ToolButton className="absolute left-2 top-2" size="sm" icon={<ArrowLeft />} onClick={onClose}>
          Voltar à bancada
        </ToolButton>
      </div>
      <div className="flex flex-col gap-4 border-t border-base-300 p-4 lg:border-l lg:border-t-0">
        <div role="status">
          <p className={`text-2xl font-black tracking-tight ${f.verdict === "sobe" ? "text-success" : "text-error"}`}>{v.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-base-content/70">{v.why}</p>
        </div>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="flex justify-between">
            Inclinação <b className="tabular-nums">{deg}°</b>
          </span>
          <ToolRange
            min={0}
            max={35}
            step={1}
            value={deg}
            aria-valuetext={`${deg} graus`}
            onChange={(e) => {
              setDeg(Number(e.target.value));
              setGoing(false);
              setRun(null);
            }}
          />
          <span className="text-xs text-base-content/60">{`O manual vai até ${MAX_SLOPE}°. Este robô sobe até ${limit.toLocaleString("pt-BR")}°.`}</span>
        </label>
        <dl className="flex flex-col gap-3 text-sm">
          <Force label="A rampa puxa" value={f.pull} of={scale} need={null} />
          <Force label="O motor empurra até" value={f.push} of={scale} need={f.pull} />
          <Force label="Os pneus agarram" value={f.grip} of={scale} need={f.pull} />
        </dl>
        <div className="flex gap-2">
          <ToolButton variant="primary" icon={<Play />} disabled={going} onClick={() => setGoing(true)}>
            Soltar na rampa
          </ToolButton>
          <ToolButton
            icon={<RotateCcw />}
            disabled={!run}
            onClick={() => {
              setGoing(false);
              setRun(null);
            }}
          >
            Voltar
          </ToolButton>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">Com outro pneu</summary>
          <ul className="mt-2">
            {tires.map((w) => {
              const g = slopeAt(robot, deg, w.wheel!.grip);
              return (
                <li key={w.id} className="flex items-baseline justify-between gap-2 border-b border-base-300/70 py-1.5 last:border-0">
                  <span className="min-w-0 truncate">{w.name}</span>
                  <span className={`shrink-0 tabular-nums ${g.grip > g.pull ? "text-base-content/70" : "font-semibold text-error"}`}>{n(g.grip)} N</span>
                </li>
              );
            })}
          </ul>
        </details>
        <p className="text-xs leading-relaxed text-base-content/55">{`Conta com ${Math.round(robot.mass)} g e pista limpa. Poeira no pneu e bateria fraca diminuem os dois últimos valores.`}</p>
      </div>
    </div>
  );
}

function Force({ label, value, of, need }: { label: string; value: number; of: number; need: number | null }) {
  const short = need !== null && value <= need;
  return (
    <div>
      <div className="flex justify-between gap-2">
        <dt>{label}</dt>
        <dd className={`font-semibold tabular-nums ${short ? "text-error" : ""}`}>{n(value)} N</dd>
      </div>
      <div className="relative mt-1 h-2 bg-base-300/70" aria-hidden>
        <div className={`h-full ${need === null ? "bg-base-content/60" : short ? "bg-error" : "bg-success"}`} style={{ width: `${Math.min(100, (value / of) * 100)}%` }} />
        {need !== null && <span className="absolute -inset-y-1 w-0.5 bg-base-content" style={{ left: `${Math.min(100, (need / of) * 100)}%` }} />}
      </div>
    </div>
  );
}
