"use client";

import { useMemo } from "react";
import { AlertTriangle, Cog, Link2, MousePointer2, Plus, Ruler, Wand2, Zap, Columns2, Flag } from "lucide-react";
import { ListGroup, ToolButton } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import type { ProjectValidation } from "@/features/quickbrick/gear-simulator/lib/graph";
import { fmt } from "@/features/quickbrick/gear-simulator/lib/math";
import type { GearProject } from "@/features/quickbrick/gear-simulator/types";
import type { ToolMode } from "../lib/view";

interface TreeRow {
  id: string;
  depth: number;
  via: "mesh" | "shaft" | null;
}

/** Hierarquia a partir da motora (busca em largura); peças soltas no fim. */
function hierarchy(project: GearProject): TreeRow[] {
  const rows: TreeRow[] = [];
  const seen = new Set<string>();
  const roots = [project.driverId, ...project.gears.map((g) => g.id)].filter((x): x is string => !!x && project.gears.some((g) => g.id === x));
  for (const root of roots) {
    if (seen.has(root)) continue;
    const visit = (id: string, depth: number, via: TreeRow["via"]) => {
      seen.add(id);
      rows.push({ id, depth, via });
      for (const c of project.connections) {
        const other = c.a === id ? c.b : c.b === id ? c.a : null;
        if (other && !seen.has(other)) visit(other, depth + 1, c.type);
      }
    };
    visit(root, 0, null);
  }
  return rows;
}

export function ComponentsPanel({
  project,
  validation,
  selectedId,
  tool,
  onTool,
  onSelect,
  onAdd,
  onAssistant,
}: {
  project: GearProject;
  validation: ProjectValidation;
  selectedId: string | null;
  tool: ToolMode;
  onTool: (t: ToolMode) => void;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onAssistant: () => void;
}) {
  const rows = useMemo(() => hierarchy(project), [project]);
  const errors = validation.issues.filter((i) => i.severity === "error");
  const warnings = validation.issues.filter((i) => i.severity === "warning");
  const tools: { id: ToolMode; label: string; icon: React.ReactNode; key: string }[] = [
    { id: "select", label: "Selecionar e mover", icon: <MousePointer2 />, key: "V" },
    { id: "mesh", label: "Engrenar duas peças", icon: <Link2 />, key: "E" },
    { id: "shaft", label: "Mesmo eixo (solidárias)", icon: <Columns2 />, key: "A" },
    { id: "measure", label: "Medir distância entre eixos", icon: <Ruler />, key: "M" },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-1.5 border-b border-base-300 p-3">
        <ToolButton variant="primary" size="md" className="w-full" icon={<Plus />} onClick={onAdd}>
          Nova engrenagem
        </ToolButton>
        <ToolButton size="sm" className="w-full" icon={<Wand2 />} onClick={onAssistant}>
          Assistente de dimensionamento
        </ToolButton>
      </div>

      <div className="border-b border-base-300 p-2">
        <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/45">Ferramentas</p>
        <div role="radiogroup" aria-label="Ferramenta" className="grid grid-cols-4 gap-1">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={tool === t.id}
              title={`${t.label} (${t.key})`}
              aria-label={t.label}
              onClick={() => onTool(t.id)}
              className={cn(
                "grid h-9 place-items-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-primary [&>svg]:size-4",
                tool === t.id ? "border-primary/40 bg-primary/10 text-primary" : "border-base-300 bg-base-100 text-base-content/70 hover:bg-base-200",
              )}
            >
              {t.icon}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <ListGroup label={`Componentes (${project.gears.length})`}>
          {rows.length === 0 && <p className="px-2 py-3 text-[12px] text-base-content/55">Nenhuma engrenagem ainda. Crie uma, use o assistente ou abra um exemplo.</p>}
          <ul role="tree" aria-label="Hierarquia de conexões" className="space-y-0.5">
            {rows.map((r) => {
              const g = project.gears.find((x) => x.id === r.id)!;
              const dim = validation.dims.get(g.id);
              const bad = validation.invalidGears.has(g.id) || validation.issues.some((i) => i.severity === "error" && i.gearIds?.includes(g.id));
              const sel = selectedId === g.id;
              return (
                <li key={r.id} role="treeitem" aria-selected={sel} aria-level={r.depth + 1}>
                  <button
                    type="button"
                    onClick={() => onSelect(g.id)}
                    className={cn(
                      "group flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                      sel ? "bg-primary/10" : "hover:bg-base-content/[0.05]",
                    )}
                    style={{ paddingLeft: 8 + r.depth * 14 }}
                  >
                    {r.via && <span className="font-mono text-[10px] text-base-content/40">{r.via === "mesh" ? "└⚙" : "└║"}</span>}
                    <span className="grid size-6 shrink-0 place-items-center rounded" style={{ background: `${g.color}22`, color: g.color }}>
                      <Cog size={14} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-[13px] font-semibold", sel && "text-primary")}>{g.name}</span>
                      <span className="block truncate text-[11px] text-base-content/55">
                        z{g.teeth} · m{dim ? fmt(dim.module, 3) : "?"} · Ø{dim ? fmt(dim.outsideDiameter, 1) : "?"}
                      </span>
                    </span>
                    {project.driverId === g.id && <Zap size={13} className="shrink-0 text-warning" aria-label="motora" />}
                    {project.outputId === g.id && <Flag size={13} className="shrink-0 text-success" aria-label="saída" />}
                    {validation.kinematics.idlers.has(g.id) && <span className="shrink-0 rounded bg-base-200 px-1 text-[10px] font-semibold text-base-content/60">louca</span>}
                    {bad && <AlertTriangle size={13} className="shrink-0 text-error" aria-label="com erro" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </ListGroup>
      </div>

      <div className="border-t border-base-300 p-2 text-[12px]" aria-live="polite">
        {errors.length === 0 && warnings.length === 0 ? (
          <p className="flex items-center gap-1.5 px-1 text-success">
            <span className="size-2 rounded-full bg-success" /> Projeto sem problemas
          </p>
        ) : (
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded px-1 py-0.5 hover:bg-base-content/5">
              <span className={cn("size-2 rounded-full", errors.length ? "bg-error" : "bg-warning")} />
              <b>{errors.length}</b> erro(s), <b>{warnings.length}</b> aviso(s)
            </summary>
            <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto">
              {[...errors, ...warnings].map((i, k) => (
                <li key={k}>
                  <button type="button" className={cn("w-full rounded px-1.5 py-1 text-left text-[11px] hover:bg-base-content/5", i.severity === "error" ? "text-error" : "text-base-content/75")} onClick={() => i.gearIds?.[0] && onSelect(i.gearIds[0])}>
                    {i.message}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
