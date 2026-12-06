"use client";

import { memo, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/components/stage";
import type { InputId, MappingEntry, PadFrame } from "../types";
import { buttonOf, inputDef, stickOf } from "../lib/layout";

/* Geometria do controle (viewBox 640 × 400) — layout F310/PlayStation. */
export const CTRL = {
  dpad: { x: 175, y: 190 },
  face: { x: 465, y: 190, off: 38, r: 17 },
  lstick: { x: 250, y: 288 },
  rstick: { x: 390, y: 288 },
  stickR: 42,
  capR: 19,
  travel: 24,
  back: { x: 272, y: 172 },
  start: { x: 368, y: 172 },
  guide: { x: 320, y: 212 },
  lb: { x: 118, y: 64, w: 122, h: 22 },
  rb: { x: 400, y: 64, w: 122, h: 22 },
  lt: { x: 138, y: 8, w: 84, h: 48 },
  rt: { x: 418, y: 8, w: 84, h: 48 },
} as const;

/** Ponto de ancoragem de cada entrada (para as chamadas da ficha). */
export const ANCHORS: Record<InputId, { x: number; y: number }> = {
  lt: { x: CTRL.lt.x + CTRL.lt.w / 2, y: CTRL.lt.y + 20 },
  rt: { x: CTRL.rt.x + CTRL.rt.w / 2, y: CTRL.rt.y + 20 },
  lb: { x: CTRL.lb.x + 30, y: CTRL.lb.y + 11 },
  rb: { x: CTRL.rb.x + CTRL.rb.w - 30, y: CTRL.rb.y + 11 },
  up: { x: CTRL.dpad.x, y: CTRL.dpad.y - 30 },
  down: { x: CTRL.dpad.x, y: CTRL.dpad.y + 30 },
  left: { x: CTRL.dpad.x - 30, y: CTRL.dpad.y },
  right: { x: CTRL.dpad.x + 30, y: CTRL.dpad.y },
  y: { x: CTRL.face.x, y: CTRL.face.y - CTRL.face.off },
  b: { x: CTRL.face.x + CTRL.face.off, y: CTRL.face.y },
  a: { x: CTRL.face.x, y: CTRL.face.y + CTRL.face.off },
  x: { x: CTRL.face.x - CTRL.face.off, y: CTRL.face.y },
  back: CTRL.back,
  start: CTRL.start,
  guide: CTRL.guide,
  lstick: { x: CTRL.lstick.x - 28, y: CTRL.lstick.y + 10 },
  ls: { x: CTRL.lstick.x, y: CTRL.lstick.y + 20 },
  rstick: { x: CTRL.rstick.x + 28, y: CTRL.rstick.y + 10 },
  rs: { x: CTRL.rstick.x, y: CTRL.rstick.y + 20 },
};

const FACE_COLORS: Record<"a" | "b" | "x" | "y", string> = { a: "#22c55e", b: "#ef4444", x: "#3b82f6", y: "#eab308" };

type Props = {
  pad: PadFrame | null;
  mode?: "live" | "map" | "static";
  selected?: InputId | null;
  mapped?: Partial<Record<InputId, MappingEntry>>;
  onSelectInput?: (id: InputId) => void;
  className?: string;
  /** desenha dentro de outro SVG (ficha) */
  embedded?: boolean;
  title?: string;
};

/**
 * Controle vetorial que reage em tempo real: botões acendem e afundam,
 * gatilhos enchem conforme a intensidade e as tampas dos analógicos se
 * deslocam dentro do círculo. No modo "map" cada entrada vira um botão.
 */
export const ControllerSvg = memo(function ControllerSvg({ pad, mode = "live", selected, mapped, onSelectInput, className, embedded, title = "Controle" }: Props) {
  const interactive = mode === "map" && !!onSelectInput;

  const hit = (id: InputId, children: ReactNode, extra?: string) => {
    const def = inputDef(id);
    const on = selected === id;
    const isMapped = !!mapped?.[id];
    const pressed = def.button != null ? buttonOf(pad, id).pressed : false;
    const props = interactive
      ? {
          role: "button",
          tabIndex: 0,
          "aria-label": `${def.label}${isMapped ? ` — ${mapped![id]!.action}` : " — sem ação"}`,
          "aria-pressed": on,
          onClick: () => onSelectInput!(id),
          onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectInput!(id);
            }
          },
        }
      : {};
    return (
      <g
        key={id}
        data-input={id}
        data-on={on || undefined}
        data-pressed={pressed || undefined}
        data-mapped={isMapped || undefined}
        className={cn("np-input", interactive && "cursor-pointer outline-none", extra)}
        {...props}
      >
        {children}
      </g>
    );
  };

  const btnFill = (id: InputId, base: string) => {
    const b = buttonOf(pad, id);
    return b.pressed ? "var(--color-primary)" : base;
  };

  const face = (id: "a" | "b" | "x" | "y") => {
    const p = ANCHORS[id];
    const pressed = buttonOf(pad, id).pressed;
    return hit(
      id,
      <>
        <circle cx={p.x} cy={p.y} r={CTRL.face.r + 6} className="np-ring" />
        <circle cx={p.x} cy={p.y} r={CTRL.face.r} fill={pressed ? FACE_COLORS[id] : "var(--np-key)"} stroke={FACE_COLORS[id]} strokeWidth={3} className="np-press" />
        <text x={p.x} y={p.y + 1} textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={900} fill={pressed ? "#fff" : FACE_COLORS[id]} pointerEvents="none">
          {id.toUpperCase()}
        </text>
      </>,
    );
  };

  const dpadArm = (id: "up" | "down" | "left" | "right") => {
    const { x, y } = CTRL.dpad;
    const w = 26;
    const l = 34;
    const r = {
      up: { x: x - w / 2, y: y - l - w / 2 + 6, w, h: l },
      down: { x: x - w / 2, y: y + w / 2 - 6, w, h: l },
      left: { x: x - l - w / 2 + 6, y: y - w / 2, w: l, h: w },
      right: { x: x + w / 2 - 6, y: y - w / 2, w: l, h: w },
    }[id];
    return hit(
      id,
      <>
        <rect x={r.x - 4} y={r.y - 4} width={r.w + 8} height={r.h + 8} rx={8} className="np-ring" />
        <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={5} fill={btnFill(id, "var(--np-key)")} stroke="var(--np-edge)" strokeWidth={2} className="np-press" />
      </>,
    );
  };

  const trigger = (id: "lt" | "rt") => {
    const g = CTRL[id];
    const v = buttonOf(pad, id).value;
    return hit(
      id,
      <>
        <rect x={g.x - 4} y={g.y - 4} width={g.w + 8} height={g.h + 8} rx={14} className="np-ring" />
        <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={12} fill="var(--np-key)" stroke="var(--np-edge)" strokeWidth={2} />
        <clipPath id={`np-clip-${id}`}>
          <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={12} />
        </clipPath>
        <rect x={g.x} y={g.y + g.h * (1 - v)} width={g.w} height={g.h * v} fill="var(--color-primary)" clipPath={`url(#np-clip-${id})`} className="np-fill" />
        <text x={g.x + g.w / 2} y={g.y + g.h / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={800} fill={v > 0.5 ? "var(--color-primary-content)" : "var(--np-label)"} pointerEvents="none">
          {id.toUpperCase()} {v > 0 ? `${Math.round(v * 100)}%` : ""}
        </text>
      </>,
    );
  };

  const bumper = (id: "lb" | "rb") => {
    const g = CTRL[id];
    return hit(
      id,
      <>
        <rect x={g.x - 4} y={g.y - 4} width={g.w + 8} height={g.h + 8} rx={12} className="np-ring" />
        <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={10} fill={btnFill(id, "var(--np-key)")} stroke="var(--np-edge)" strokeWidth={2} className="np-press" />
        <text x={g.x + g.w / 2} y={g.y + g.h / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={800} fill={buttonOf(pad, id).pressed ? "var(--color-primary-content)" : "var(--np-label)"} pointerEvents="none">
          {id.toUpperCase()}
        </text>
      </>,
    );
  };

  const stick = (id: "lstick" | "rstick", click: "ls" | "rs") => {
    const c = CTRL[id];
    const v = stickOf(pad, id);
    const mag = Math.min(1, Math.hypot(v.x, v.y));
    const k = mag > 0 ? Math.min(1, mag) / Math.max(mag, 1e-6) : 0;
    const dx = v.x * k * CTRL.travel;
    const dy = v.y * k * CTRL.travel;
    const pressed = buttonOf(pad, click).pressed;
    return (
      <g key={id}>
        {hit(
          id,
          <>
            <circle cx={c.x} cy={c.y} r={CTRL.stickR + 6} className="np-ring" />
            <circle cx={c.x} cy={c.y} r={CTRL.stickR} fill="var(--np-well)" stroke="var(--np-edge)" strokeWidth={2} />
            {mag > 0.1 && <line x1={c.x} y1={c.y} x2={c.x + dx} y2={c.y + dy} stroke="var(--color-primary)" strokeWidth={3} strokeLinecap="round" opacity={0.6} />}
          </>,
        )}
        {hit(
          click,
          <>
            <circle cx={c.x + dx} cy={c.y + dy} r={CTRL.capR + 5} className="np-ring" />
            <circle cx={c.x + dx} cy={c.y + dy} r={CTRL.capR} fill={pressed ? "var(--color-primary)" : "var(--np-key)"} stroke={mag > 0.1 ? "var(--color-primary)" : "var(--np-edge)"} strokeWidth={3} className="np-cap" />
            <circle cx={c.x + dx} cy={c.y + dy} r={CTRL.capR - 7} fill="none" stroke="var(--np-edge)" strokeOpacity={0.5} strokeWidth={2} pointerEvents="none" />
          </>,
        )}
      </g>
    );
  };

  const center = (id: "back" | "start" | "guide") => {
    const p = CTRL[id];
    if (id === "guide")
      return hit(
        id,
        <>
          <circle cx={p.x} cy={p.y} r={20} className="np-ring" />
          <circle cx={p.x} cy={p.y} r={14} fill={btnFill(id, "var(--np-key)")} stroke="var(--np-edge)" strokeWidth={2} className="np-press" />
        </>,
      );
    return hit(
      id,
      <>
        <rect x={p.x - 22} y={p.y - 12} width={44} height={24} rx={12} className="np-ring" />
        <rect x={p.x - 16} y={p.y - 7} width={32} height={14} rx={7} fill={btnFill(id, "var(--np-key)")} stroke="var(--np-edge)" strokeWidth={2} className="np-press" />
        <text x={p.x} y={p.y + 24} textAnchor="middle" fontSize={10} fontWeight={700} fill="var(--np-label)" pointerEvents="none">
          {id === "back" ? "BACK" : "START"}
        </text>
      </>,
    );
  };

  const mappedDots = mapped
    ? (Object.keys(mapped) as InputId[]).map((id) => {
        const a = ANCHORS[id];
        return <circle key={`m-${id}`} cx={a.x + 14} cy={a.y - 14} r={5} fill="var(--color-secondary)" stroke="var(--color-base-100)" strokeWidth={2} pointerEvents="none" />;
      })
    : null;

  const body = (
    <g className="np-root">
      <style>{`
        .np-root { --np-body: color-mix(in oklab, var(--color-base-content) 10%, var(--color-base-100)); --np-key: var(--color-base-100); --np-well: color-mix(in oklab, var(--color-base-content) 6%, var(--color-base-100)); --np-edge: color-mix(in oklab, var(--color-base-content) 55%, transparent); --np-label: color-mix(in oklab, var(--color-base-content) 70%, transparent); }
        .np-ring { fill: transparent; stroke: transparent; stroke-width: 3; }
        .np-input[data-on] .np-ring { stroke: var(--color-primary); stroke-dasharray: 5 4; }
        .np-input[role="button"]:hover .np-ring, .np-input[role="button"]:focus-visible .np-ring { stroke: var(--color-primary); fill: color-mix(in oklab, var(--color-primary) 10%, transparent); }
        .np-press, .np-cap { transform-box: fill-box; transform-origin: center; transition: transform 80ms ease-out, fill 80ms ease-out; }
        .np-input[data-pressed] .np-press { transform: scale(0.9); filter: drop-shadow(0 0 6px color-mix(in oklab, var(--color-primary) 70%, transparent)); }
        .np-fill { transition: y 60ms linear, height 60ms linear; }
        @media (prefers-reduced-motion: reduce) { .np-press, .np-cap, .np-fill { transition: none; } .np-input[data-pressed] .np-press { transform: none; } }
      `}</style>
      {trigger("lt")}
      {trigger("rt")}
      {bumper("lb")}
      {bumper("rb")}
      <path
        d="M 180 92 H 460 C 532 92 572 128 588 200 L 616 318 C 626 364 586 392 548 370 L 470 312 H 170 L 92 370 C 54 392 14 364 24 318 L 52 200 C 68 128 108 92 180 92 Z"
        fill="var(--np-body)"
        stroke="var(--np-edge)"
        strokeWidth={3}
      />
      {/* LED de conexão */}
      <circle cx={320} cy={120} r={5} fill={pad ? "#22c55e" : "var(--np-edge)"} className={pad ? "motion-safe:animate-pulse" : undefined} />
      <circle cx={CTRL.dpad.x} cy={CTRL.dpad.y} r={52} fill="var(--np-well)" />
      <circle cx={CTRL.face.x} cy={CTRL.face.y} r={64} fill="var(--np-well)" />
      {dpadArm("up")}
      {dpadArm("down")}
      {dpadArm("left")}
      {dpadArm("right")}
      {face("y")}
      {face("b")}
      {face("a")}
      {face("x")}
      {center("back")}
      {center("start")}
      {center("guide")}
      {stick("lstick", "ls")}
      {stick("rstick", "rs")}
      {mappedDots}
    </g>
  );

  if (embedded) return body;
  return (
    <svg viewBox="0 0 640 400" className={className} role={interactive ? "group" : "img"} aria-label={title}>
      {body}
    </svg>
  );
});
