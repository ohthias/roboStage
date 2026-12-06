"use client";

import { forwardRef } from "react";
import type { GamepadProfile, InputId, Slot } from "../types";
import { inputDef } from "../lib/layout";
import { ANCHORS, ControllerSvg } from "./ControllerSvg";

const LEFT: InputId[] = ["lt", "lb", "up", "left", "down", "right", "back", "lstick", "ls"];
const RIGHT: InputId[] = ["rt", "rb", "y", "b", "a", "x", "start", "guide", "rstick", "rs"];
const W = 1200;
const H = 720;
const OX = 280;
const OY = 190;

/* Paleta fixa (impressão/PNG): independe do tema da tela. */
const PALETTE = `.sheet-root { --color-primary: #e11d48; --color-primary-content: #ffffff; --color-secondary: #2563eb; --color-base-100: #ffffff; --color-base-200: #f3f4f6; --color-base-300: #d1d5db; --color-base-content: #111827; }`;

/**
 * Ficha visual dos comandos de um gamepad: o controle no centro e cada ação
 * ligada à entrada por uma linha. É um SVG autossuficiente (cores fixas),
 * pronto para imprimir ou virar PNG.
 */
export const CommandSheet = forwardRef<SVGSVGElement, { profile: GamepadProfile; slot: Slot; className?: string }>(function CommandSheet({ profile, slot, className }, ref) {
  const map = profile.gamepads[slot];
  const side = (ids: InputId[], left: boolean) => {
    const items = ids.filter((id) => map[id]);
    const top = OY - 20;
    const span = 520;
    const step = items.length > 1 ? Math.min(64, span / (items.length - 1)) : 0;
    return items.map((id, i) => {
      const e = map[id]!;
      const y = top + i * step + (items.length === 1 ? span / 2 : 0);
      const a = ANCHORS[id];
      const ax = OX + a.x;
      const ay = OY + a.y;
      const lx = left ? 262 : W - 262;
      return (
        <g key={id}>
          <path d={`M ${lx} ${y} L ${left ? lx + 18 : lx - 18} ${y} L ${ax} ${ay}`} fill="none" stroke="#9ca3af" strokeWidth={1.5} />
          <circle cx={ax} cy={ay} r={4} fill="#e11d48" />
          <text x={left ? lx - 6 : lx + 6} y={y - 4} textAnchor={left ? "end" : "start"} fontSize={17} fontWeight={800} fill="#111827">
            {e.action}
          </text>
          <text x={left ? lx - 6 : lx + 6} y={y + 14} textAnchor={left ? "end" : "start"} fontSize={12} fill="#6b7280">
            {inputDef(id).label}
            {e.note ? ` · ${e.note.slice(0, 48)}` : ""}
          </text>
        </g>
      );
    });
  };
  const count = Object.keys(map).length;
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={`Ficha de comandos do Gamepad ${slot === "g1" ? 1 : 2}`} fontFamily="Roboto, system-ui, sans-serif">
      <style>{PALETTE}</style>
      <g className="sheet-root">
        <rect width={W} height={H} fill="#ffffff" />
        <rect x={0} y={0} width={W} height={8} fill="#e11d48" />
        <text x={40} y={60} fontSize={30} fontWeight={900} fill="#111827">
          Gamepad {slot === "g1" ? 1 : 2} {slot === "g1" ? "· Piloto" : "· Operador"}
        </text>
        <text x={40} y={88} fontSize={15} fill="#4b5563">
          {profile.name}
          {profile.team ? ` · Equipe ${profile.team}` : ""} · {count} comando{count === 1 ? "" : "s"}
        </text>
        <text x={W - 40} y={60} textAnchor="end" fontSize={13} fontWeight={700} fill="#9ca3af">
          RoboStage · Na Mão · FTC
        </text>
        <g transform={`translate(${OX} ${OY})`}>
          <ControllerSvg pad={null} mode="static" mapped={map} embedded />
        </g>
        {side(LEFT, true)}
        {side(RIGHT, false)}
        {count === 0 && (
          <text x={W / 2} y={H - 60} textAnchor="middle" fontSize={16} fill="#6b7280">
            Nenhum comando mapeado neste gamepad.
          </text>
        )}
        {profile.notes.trim() && (
          <text x={40} y={H - 28} fontSize={13} fill="#374151">
            Obs.: {profile.notes.trim().slice(0, 150)}
          </text>
        )}
      </g>
    </svg>
  );
});
