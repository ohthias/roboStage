"use client";

import { useEffect, useState } from "react";
import { Gear, Sparkle, cn, prefersReducedMotion } from "@robostage/stageui";

/*
 * Monitor ATP simulado do topo da página: pacotes JSON chegando, variáveis em
 * lote, um evento com nível e o painel de saúde da conexão (latência, perdas,
 * buffer). Os números são inventados; a forma dos pacotes segue o ATP 1.0.
 */

const DEVICE = "Seguidor-OBR";
const SESSION = "3E91-1";

type Packet = { seq: number; type: string; body: string };

const TYPE_TONE: Record<string, string> = {
  telemetry: "text-[color-mix(in_oklab,var(--color-secondary)_14%,var(--color-neutral-content))]",
  event: "text-[color-mix(in_oklab,var(--color-warning)_14%,var(--color-neutral-content))]",
  heartbeat: "text-[color-mix(in_oklab,var(--color-info)_14%,var(--color-neutral-content))]",
  pong: "text-[color-mix(in_oklab,var(--color-success)_14%,var(--color-neutral-content))]",
  session_start: "text-[color-mix(in_oklab,var(--color-primary)_14%,var(--color-neutral-content))]",
};

function packetAt(k: number): Packet {
  const t = 2840 + k * 50;
  const left = Math.round(48 + 30 * Math.sin(k / 4));
  const right = Math.round(52 - 28 * Math.sin(k / 4));
  const err = left - right;
  if (k % 9 === 4)
    return { seq: k, type: "event", body: `"level":"warning","name":"linha","message":"perdida","timestamp":${t}` };
  if (k % 9 === 7)
    return { seq: k, type: "heartbeat", body: `"loop":{"hz":${526 + (k % 5)},"maxUs":1930},"drops":0,"buffer":{"used":40,"size":512}` };
  if (k % 9 === 1)
    return { seq: k, type: "pong", body: `"id":${17 + Math.floor(k / 9)},"timestamp":${t}` };
  return {
    seq: k,
    type: "telemetry",
    body: `"data":{"sensor.left":${left},"sensor.right":${right},"line.error":${err},"pid.output":${(err * 0.42).toFixed(2)}}`,
  };
}

function useTick(ms: number) {
  const [tick, setTick] = useState(30);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const id = setInterval(() => setTick((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return tick;
}

export function AtpStream() {
  const tick = useTick(650);
  const packets = Array.from({ length: 5 }, (_, i) => packetAt(tick - 4 + i));
  const errs = Array.from({ length: 32 }, (_, i) => {
    const k = tick - 31 + i;
    return Math.round(48 + 30 * Math.sin(k / 4)) - Math.round(52 - 28 * Math.sin(k / 4));
  });
  const last = errs[errs.length - 1];
  const latency = 11 + Math.round(4 * Math.abs(Math.sin(tick / 5)));
  const lost = tick % 23 === 0 ? 1 : 0;

  return (
    <div className="relative">
      <Gear size={72} tone="accent" motion="spin" className="absolute -bottom-9 -right-8 z-10" />
      <Sparkle size={40} tone="secondary" motion="float" className="absolute -left-5 -top-6 z-10" />

      <div className="stage-paper stage-shadow-lg relative overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100">
        {/* cabeçalho */}
        <div className="flex items-center justify-between gap-3 border-b border-base-300 px-5 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex size-2 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative size-2 rounded-full bg-success" />
            </span>
            <span className="truncate font-mono text-xs text-base-content/60">
              {DEVICE} · sessão {SESSION}
            </span>
          </div>
          <span className="shrink-0 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-primary">
            ATP 1.0
          </span>
        </div>

        {/* saúde da conexão */}
        <div className="grid grid-cols-3 divide-x divide-base-300 border-b border-base-300">
          {[
            ["LATÊNCIA", `${latency}`, "ms", "text-success"],
            ["PERDAS", `${lost}`, "pacotes", lost ? "text-[color-mix(in_oklab,var(--color-warning)_30%,var(--color-base-content))]" : "text-secondary"],
            ["ERRO PID", `${last > 0 ? "+" : ""}${last}`, "", "text-primary"],
          ].map(([label, value, unit, cls]) => (
            <div key={label} className="px-4 py-3">
              <p className={cn("text-[10px] font-bold tracking-[0.15em]", cls)}>{label}</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {value}
                {unit && <span className="ml-1 text-xs font-normal text-base-content/50">{unit}</span>}
              </p>
            </div>
          ))}
        </div>

        {/* line.error no tempo, centrado em zero */}
        <div className="relative h-24 px-5 pt-3" aria-hidden="true">
          <div className="relative flex h-full items-center gap-[3px]">
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-base-300" />
            {errs.map((v, i) => {
              const h = Math.max(4, Math.min(100, Math.abs(v) * 1.6));
              const bar = (
                <div
                  className={cn(
                    "w-full rounded-sm transition-all duration-500",
                    i === errs.length - 1 ? "bg-primary" : "bg-primary/30",
                  )}
                  style={{ height: `${h}%` }}
                />
              );
              return (
                <div key={i} className="flex h-full flex-1 flex-col">
                  <div className="flex h-1/2 items-end">{v >= 0 && bar}</div>
                  <div className="flex h-1/2 items-start">{v < 0 && bar}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* pacotes */}
        <div className="mt-3 bg-neutral px-5 py-4 font-mono text-[11px] leading-6 text-neutral-content sm:text-xs">
          {packets.map((p, i) => (
            <div key={p.seq} className="truncate">
              <span>{`{"seq":${p.seq},`}</span>
              <span className={TYPE_TONE[p.type] ?? ""}>{`"type":"${p.type}"`}</span>
              <span>{`,${p.body}}`}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
