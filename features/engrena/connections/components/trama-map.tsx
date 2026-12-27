"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { RESOURCE_LABEL, RESOURCE_KINDS, type ResourceKind } from "../../shared/resources";
import { RESOURCE_ICON } from "../../shared/components/resource-icon";
import type { TramaGraph } from "../lib/links.server";

/** Cor de cada tipo no mapa (tema + cores do Engrena). */
const NODE_COLOR: Record<ResourceKind, string> = {
  project: "#D96936",
  document: "var(--color-success)",
  folder: "#82927D",
  board: "var(--color-primary)",
  card: "color-mix(in oklab, var(--color-primary) 70%, var(--color-base-100))",
  event: "var(--color-info)",
  milestone: "var(--color-warning)",
  thinklab: "var(--color-accent)",
  test: "var(--color-secondary)",
  quickbrick: "color-mix(in oklab, var(--color-secondary) 65%, var(--color-base-100))",
  journal: "#82927D",
  decision: "#B4532A",
  cycle: "var(--color-info)",
  asset: "color-mix(in oklab, var(--color-base-content) 45%, var(--color-base-100))",
  anatix: "var(--color-error)",
  exam: "var(--color-primary)",
  mock: "var(--color-info)",
  question: "var(--color-secondary)",
};

const W = 960;
const H = 600;

type Pos = { x: number; y: number };

/**
 * Layout por forças, calculado uma vez (sem animação em laço: leve em
 * qualquer aparelho). Determinístico: o mesmo grafo dá o mesmo desenho.
 */
function layout(graph: TramaGraph): Map<string, Pos> {
  const keys = graph.nodes.map((n) => `${n.kind}:${n.id}`);
  const n = keys.length;
  const pos = new Map<string, Pos>();
  keys.forEach((k, i) => {
    const angle = (i / Math.max(n, 1)) * Math.PI * 2;
    const r = 120 + (i % 5) * 30;
    pos.set(k, { x: W / 2 + Math.cos(angle) * r, y: H / 2 + Math.sin(angle) * r });
  });
  if (n < 2) return pos;
  const k = Math.sqrt((W * H) / n) * 0.55;
  const iterations = n > 120 ? 120 : 260;
  for (let it = 0; it < iterations; it++) {
    const temp = (1 - it / iterations) * 40 + 1;
    const disp = new Map<string, Pos>(keys.map((key) => [key, { x: 0, y: 0 }]));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = pos.get(keys[i])!;
        const b = pos.get(keys[j])!;
        const dx = a.x - b.x || 0.01;
        const dy = a.y - b.y || 0.01;
        const dist = Math.max(Math.hypot(dx, dy), 1);
        const f = (k * k) / dist;
        const da = disp.get(keys[i])!;
        const db = disp.get(keys[j])!;
        da.x += (dx / dist) * f;
        da.y += (dy / dist) * f;
        db.x -= (dx / dist) * f;
        db.y -= (dy / dist) * f;
      }
    }
    for (const e of graph.edges) {
      const a = pos.get(e.source);
      const b = pos.get(e.target);
      if (!a || !b) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dist = Math.max(Math.hypot(dx, dy), 1);
      const f = (dist * dist) / k;
      const da = disp.get(e.source)!;
      const db = disp.get(e.target)!;
      da.x -= (dx / dist) * f;
      da.y -= (dy / dist) * f;
      db.x += (dx / dist) * f;
      db.y += (dy / dist) * f;
    }
    for (const key of keys) {
      const p = pos.get(key)!;
      const d = disp.get(key)!;
      // Gravidade leve para o centro: componentes soltos não fogem da tela.
      d.x += (W / 2 - p.x) * 0.02 * k * 0.05;
      d.y += (H / 2 - p.y) * 0.02 * k * 0.05;
      const len = Math.max(Math.hypot(d.x, d.y), 0.01);
      p.x = Math.min(W - 40, Math.max(40, p.x + (d.x / len) * Math.min(len, temp)));
      p.y = Math.min(H - 30, Math.max(30, p.y + (d.y / len) * Math.min(len, temp)));
    }
  }
  return pos;
}

export function TramaMap({ graph }: { graph: TramaGraph }) {
  const positions = useMemo(() => layout(graph), [graph]);
  const [hover, setHover] = useState<string | null>(null);

  const degree = useMemo(() => {
    const d = new Map<string, number>();
    for (const e of graph.edges) {
      d.set(e.source, (d.get(e.source) ?? 0) + 1);
      d.set(e.target, (d.get(e.target) ?? 0) + 1);
    }
    return d;
  }, [graph]);

  const neighbors = useMemo(() => {
    if (!hover) return null;
    const s = new Set([hover]);
    for (const e of graph.edges) {
      if (e.source === hover) s.add(e.target);
      if (e.target === hover) s.add(e.source);
    }
    return s;
  }, [hover, graph]);

  const hovered = hover ? graph.nodes.find((n) => `${n.kind}:${n.id}` === hover) : null;
  const kindsPresent = RESOURCE_KINDS.filter((k) => graph.nodes.some((n) => n.kind === k));

  return (
    <div className="relative overflow-hidden rounded-2xl border border-base-300 bg-base-100">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Mapa da Trama com ${graph.nodes.length} recursos e ${graph.edges.length} conexões`}>
        <defs>
          <pattern id="trama-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="currentColor" className="text-base-content/10" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#trama-grid)" />
        <g>
          {graph.edges.map((e) => {
            const a = positions.get(e.source);
            const b = positions.get(e.target);
            if (!a || !b) return null;
            const dim = neighbors && !(neighbors.has(e.source) && neighbors.has(e.target));
            const active = hover && (e.source === hover || e.target === hover);
            return (
              <g key={e.id} opacity={dim ? 0.12 : 1}>
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={active ? "#D96936" : "currentColor"}
                  className={active ? "" : "text-base-content/25"}
                  strokeWidth={active ? 2 : 1.25}
                  strokeDasharray={e.relation === "contem" ? "4 4" : undefined}
                />
                {active && (
                  <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 4} textAnchor="middle" className="fill-base-content/70 text-[11px]">
                    {e.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
        <g>
          {graph.nodes.map((n) => {
            const key = `${n.kind}:${n.id}`;
            const p = positions.get(key);
            if (!p) return null;
            const r = 9 + Math.min(degree.get(key) ?? 0, 8) * 1.5;
            const dim = neighbors && !neighbors.has(key);
            const Icon = RESOURCE_ICON[n.kind];
            return (
              <Link
                key={key}
                href={n.href}
                onMouseEnter={() => setHover(key)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(key)}
                onBlur={() => setHover(null)}
                aria-label={`${RESOURCE_LABEL[n.kind]}: ${n.title}`}
              >
                <g opacity={dim ? 0.25 : 1} className="cursor-pointer">
                  <circle cx={p.x} cy={p.y} r={r + 3} fill="var(--color-base-100)" />
                  <circle cx={p.x} cy={p.y} r={r} fill={NODE_COLOR[n.kind]} stroke={hover === key ? "var(--color-base-content)" : "none"} strokeWidth={2} />
                  <Icon x={p.x - 6} y={p.y - 6} width={12} height={12} color="white" strokeWidth={2.4} />
                  {(hover === key || (degree.get(key) ?? 0) >= 3 || graph.nodes.length <= 24) && (
                    <text x={p.x} y={p.y + r + 13} textAnchor="middle" className="pointer-events-none fill-base-content text-[11px] font-medium">
                      {n.title.length > 28 ? `${n.title.slice(0, 27)}…` : n.title}
                    </text>
                  )}
                </g>
              </Link>
            );
          })}
        </g>
      </svg>

      {hovered && (
        <div className="pointer-events-none absolute right-3 top-3 w-64 rounded-xl border border-base-300 bg-base-100/95 p-3 text-sm shadow-lg">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-base-content/45">{RESOURCE_LABEL[hovered.kind]}</p>
          <p className="mt-0.5 font-semibold">{hovered.title}</p>
          {hovered.context && <p className="text-xs text-base-content/55">{hovered.context}</p>}
          <p className="mt-1 text-xs text-base-content/55">
            {degree.get(hover!) ?? 0} {(degree.get(hover!) ?? 0) === 1 ? "conexão" : "conexões"} · clique para abrir
          </p>
        </div>
      )}

      <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-base-300 px-4 py-2 text-xs text-base-content/60" aria-label="Legenda">
        {kindsPresent.map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: NODE_COLOR[k] }} aria-hidden="true" />
            {RESOURCE_LABEL[k]}
          </li>
        ))}
        <li className="ml-auto flex items-center gap-1.5">
          <span className="inline-block w-5 border-t border-dashed border-base-content/40" aria-hidden="true" /> faz parte do projeto
        </li>
      </ul>
    </div>
  );
}
