"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleDot, RotateCcw, Timer } from "lucide-react";
import { InlineAlert, Panel, ToolBadge, ToolButton, cn } from "@robostage/stageui";
import type { PadFrame } from "../types";
import type { GamepadStore } from "../hooks/useGamepads";
import { useGamepadListener } from "../hooks/useGamepads";
import {
  addStickSample,
  emptyStickStats,
  reachIndicator,
  restFromSamples,
  restIndicator,
  triggerIndicator,
  type Indicator,
  type RestReading,
  type StickStats,
  type Vec2,
} from "../lib/diagnostics";
import { BUTTON_INPUTS, buttonOf, inputDef, isStandard, stickOf } from "../lib/layout";
import { StickPad, TriggerBar } from "./Readouts";
import { ToolRange } from "@/components/kit";

type Session = {
  tested: Set<number>;
  sticks: { lstick: StickStats; rstick: StickStats };
  triggers: { lt: number; rt: number; ltPressed: boolean; rtPressed: boolean };
  rest: { lstick: RestReading | null; rstick: RestReading | null };
};

const freshSession = (): Session => ({
  tested: new Set(),
  sticks: { lstick: emptyStickStats(), rstick: emptyStickStats() },
  triggers: { lt: 0, rt: 0, ltPressed: false, rtPressed: false },
  rest: { lstick: null, rstick: null },
});

const toneOf = (i: Indicator) => (i.level === "ok" ? "success" : i.level === "warn" ? "warning" : "info");

export default function DiagnoseView({
  pad,
  store,
  deadzone,
  onDeadzone,
}: {
  pad: PadFrame;
  store: GamepadStore;
  deadzone: number;
  onDeadzone: (v: number) => void;
}) {
  const [session, setSession] = useState<Session>(freshSession);
  const [measuring, setMeasuring] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const standard = isStandard(pad);

  useGamepadListener(store, (cur) => {
    const now = cur.pads.find((p) => p.index === pad.index);
    if (!now) return;
    // conta tudo que está pressionado (inclusive o que já estava apertado ao abrir)
    const down = now.buttons.flatMap((b, i) => (b.pressed ? [i] : []));
    setSession((s) => {
      const fresh = down.filter((i) => !s.tested.has(i));
      const tested = fresh.length ? new Set([...s.tested, ...fresh]) : s.tested;
      if (!standard) return tested === s.tested ? s : { ...s, tested };
      const l = stickOf(now, "lstick");
      const r = stickOf(now, "rstick");
      const lt = buttonOf(now, "lt");
      const rt = buttonOf(now, "rt");
      return {
        ...s,
        tested,
        sticks: { lstick: addStickSample(s.sticks.lstick, l), rstick: addStickSample(s.sticks.rstick, r) },
        triggers: {
          lt: Math.max(s.triggers.lt, lt.value),
          rt: Math.max(s.triggers.rt, rt.value),
          ltPressed: s.triggers.ltPressed || lt.pressed,
          rtPressed: s.triggers.rtPressed || rt.pressed,
        },
      };
    });
  });

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  /** Amostra os dois analógicos por 1,5 s com o controle em repouso. */
  const measureRest = () => {
    if (timer.current) clearInterval(timer.current);
    const samples: { lstick: Vec2[]; rstick: Vec2[] } = { lstick: [], rstick: [] };
    const started = performance.now();
    setMeasuring(true);
    timer.current = setInterval(() => {
      const p = store.getSnapshot().pads.find((x) => x.index === pad.index);
      if (p) {
        samples.lstick.push(stickOf(p, "lstick"));
        samples.rstick.push(stickOf(p, "rstick"));
      }
      if (performance.now() - started >= 1500) {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        setMeasuring(false);
        setSession((s) => ({ ...s, rest: { lstick: restFromSamples(samples.lstick), rstick: restFromSamples(samples.rstick) } }));
      }
    }, 40);
  };

  const buttons = standard ? BUTTON_INPUTS.map((d) => ({ index: d.button!, label: d.label, sdk: d.sdk })) : pad.buttons.map((_, i) => ({ index: i, label: `Botão ${i}`, sdk: `buttons[${i}]` }));
  const testedCount = buttons.filter((b) => session.tested.has(b.index)).length;
  const pct = Math.round((testedCount / Math.max(1, buttons.length)) * 100);

  return (
    <div className="space-y-4">
      <Panel
        title="Teste de botões"
        icon={<CircleDot />}
        actions={
          <ToolButton size="xs" variant="ghost" icon={<RotateCcw />} onClick={() => setSession(freshSession())}>
            Reiniciar sessão
          </ToolButton>
        }
      >
        <div className="mb-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-base-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Botões testados">
            <div className="h-full rounded-full bg-success transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
          </div>
          <span className="font-mono text-[12px] tabular-nums">
            {testedCount}/{buttons.length}
          </span>
        </div>
        <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-6">
          {buttons.map((b) => {
            const now = pad.buttons[b.index]?.pressed;
            const seen = session.tested.has(b.index);
            return (
              <li
                key={b.index}
                className={cn(
                  "flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[12px] transition-colors duration-100",
                  now ? "border-primary bg-primary text-primary-content" : seen ? "border-success/40 bg-success/10" : "border-base-300 bg-base-100 text-base-content/60",
                )}
              >
                <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border", now ? "border-primary-content" : seen ? "border-success bg-success text-success-content" : "border-base-300")}>
                  {seen && !now && <Check size={10} />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{b.label}</span>
                  <span className={cn("block truncate font-mono text-[9px]", now ? "text-primary-content/80" : "text-base-content/45")}>
                    {now ? "pressionado agora" : seen ? "acionamento registrado" : "ainda não testado"}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
        {testedCount < buttons.length && testedCount > 0 && <p className="mt-2 text-[12px] text-base-content/55">Faltam {buttons.length - testedCount}. Se algum não registrar depois de várias tentativas, verificação recomendada.</p>}
        {testedCount === buttons.length && <p className="mt-2 text-[12px] font-semibold text-success">Todos os botões registraram acionamento.</p>}
      </Panel>

      {standard ? (
        <>
          <Panel title="Analógicos" icon={<CircleDot />}>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <label className="flex flex-1 items-center gap-3 text-[13px]">
                <span className="shrink-0 font-semibold">Deadzone virtual</span>
                <ToolRange min={0} max={0.3} step={0.01} value={deadzone} onChange={(e) => onDeadzone(Number(e.target.value))} className="min-w-32 flex-1" aria-label="Deadzone virtual" />
                <span className="w-10 text-right font-mono tabular-nums">{Math.round(deadzone * 100)}%</span>
              </label>
              <ToolButton size="sm" icon={<Timer />} onClick={measureRest} disabled={measuring}>
                {measuring ? "Medindo… solte os analógicos" : "Medir repouso (1,5 s)"}
              </ToolButton>
            </div>
            <p className="mb-3 text-[11px] text-base-content/50">A deadzone só muda esta simulação: não altera o controle, o robô nem o FTC SDK.</p>
            <div className="grid gap-4 md:grid-cols-2">
              {(["lstick", "rstick"] as const).map((id) => {
                const rest = restIndicator(session.rest[id], deadzone);
                const reach = reachIndicator(session.sticks[id]);
                const s = session.sticks[id];
                const r = session.rest[id];
                return (
                  <div key={id} className="flex flex-col gap-3 rounded-lg border border-base-300 p-3 sm:flex-row">
                    <StickPad label={inputDef(id).label} value={stickOf(pad, id)} deadzone={deadzone} stats={s} />
                    <div className="min-w-0 flex-1 space-y-2 text-[12px]">
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono text-[11px]">
                        <dt className="text-base-content/50">X observado</dt>
                        <dd className="tabular-nums">
                          {s.minX.toFixed(2)} … {s.maxX.toFixed(2)}
                        </dd>
                        <dt className="text-base-content/50">Y observado</dt>
                        <dd className="tabular-nums">
                          {s.minY.toFixed(2)} … {s.maxY.toFixed(2)}
                        </dd>
                        <dt className="text-base-content/50">centro (repouso)</dt>
                        <dd className="tabular-nums">{r ? `${r.x.toFixed(3)}, ${r.y.toFixed(3)}` : "—"}</dd>
                        <dt className="text-base-content/50">oscilação</dt>
                        <dd className="tabular-nums">{r ? r.jitter.toFixed(3) : "—"}</dd>
                      </dl>
                      <p className="flex items-start gap-1.5">
                        <ToolBadge tone={toneOf(rest)} dot>
                          {rest.level === "ok" ? "ok" : rest.level === "warn" ? "atenção" : "info"}
                        </ToolBadge>
                        <span className="text-base-content/75">{rest.text}</span>
                      </p>
                      <p className="flex items-start gap-1.5">
                        <ToolBadge tone={toneOf(reach)} dot>
                          {reach.level === "ok" ? "ok" : reach.level === "warn" ? "atenção" : "info"}
                        </ToolBadge>
                        <span className="text-base-content/75">{reach.text}</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel title="Gatilhos" icon={<CircleDot />}>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["lt", "rt"] as const).map((id) => {
                const max = session.triggers[id];
                const ind = triggerIndicator(max, id === "lt" ? session.triggers.ltPressed : session.triggers.rtPressed);
                return (
                  <div key={id} className="space-y-2">
                    <TriggerBar label={`${inputDef(id).label} · ${inputDef(id).sdk}`} value={buttonOf(pad, id).value} max={max} />
                    <p className="flex items-start gap-1.5 text-[12px]">
                      <ToolBadge tone={toneOf(ind)} dot>
                        {ind.level === "ok" ? "ok" : ind.level === "warn" ? "atenção" : "info"}
                      </ToolBadge>
                      <span className="text-base-content/75">{ind.text}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          </Panel>
        </>
      ) : (
        <InlineAlert type="info">Este controle não usa o mapeamento padrão: o teste de analógicos e gatilhos fica disponível só no teste de botões e nos valores brutos.</InlineAlert>
      )}
      <p className="text-[11px] text-base-content/45">
        O Na Mão não classifica o controle como defeituoso: os indicadores são pistas para conferir com calma (cabo, pilhas, outro computador, outro navegador).
      </p>
    </div>
  );
}
