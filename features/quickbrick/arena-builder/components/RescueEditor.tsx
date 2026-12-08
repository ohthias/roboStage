"use client";

import { useRef } from "react";
import { Dices, LocateFixed } from "lucide-react";
import { Segmented, ToolButton, ToolSection, ToolSelect, cn } from "@/components/stage";
import {
  clampVictim,
  CORNER_LABEL,
  CORNERS,
  doorBlocksCorner,
  randomVictims,
  roomH,
  roomW,
  WALL_LABEL,
  wallCells,
  defaultRescue,
} from "@/features/quickbrick/arena-builder/lib/rescue";
import { findRoomSpot } from "@/features/quickbrick/arena-builder/lib/project";
import type { Door, Project, Rescue, Wall } from "@/features/quickbrick/arena-builder/lib/types";
import RescueArt from "./RescueArt";
import { SvgDefs } from "./TileSvg";

interface Props {
  project: Project;
  commit: (p: Project) => void;
  live: (p: Project) => void;
  checkpoint: () => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
}

const PAD = 22;
const PAD_X = 40;
const WALLS: Wall[] = ["N", "E", "S", "W"];

export default function RescueEditor({ project, commit, live, checkpoint, svgRef }: Props) {
  const r = project.rescue;
  const W = roomW(r);
  const H = roomH(r);
  const dragId = useRef<string | null>(null);

  const setRescue = (next: Rescue) => commit({ ...project, rescue: next });

  function svgPoint(e: React.PointerEvent) {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  }

  function onVictimDown(e: React.PointerEvent, id: string) {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    checkpoint();
    dragId.current = id;
  }
  function onVictimMove(e: React.PointerEvent) {
    const id = dragId.current;
    if (!id) return;
    const p = svgPoint(e);
    const c = clampVictim(r, p.x, p.y);
    live({
      ...project,
      rescue: { ...r, victims: r.victims.map((v) => (v.id === id ? { ...v, x: c.x, y: c.y } : v)) },
    });
  }
  function onVictimUp() {
    dragId.current = null;
  }

  function changeSize(size: Rescue["size"]) {
    const next: Rescue = { ...r, size };
    // ajusta portas e vítimas ao novo tamanho
    const fix = (d: Door): Door => ({ ...d, cell: Math.min(d.cell, wallCells(next, d.wall) - 1) });
    next.entrance = fix(next.entrance);
    next.exit = fix(next.exit);
    next.victims = next.victims.map((v) => ({ ...v, ...clampVictim(next, v.x, v.y) }));
    const roomPos = findRoomSpot({ ...project, rescue: next }, next, project.roomPos);
    commit({ ...project, rescue: next, roomPos });
  }

  function setDoor(which: "entrance" | "exit", patch: Partial<Door>) {
    const d = { ...r[which], ...patch };
    d.cell = Math.min(d.cell, wallCells(r, d.wall) - 1);
    setRescue({ ...r, [which]: d });
  }

  function setZone(which: "green" | "red", corner: Rescue["green"]) {
    const other = which === "green" ? "red" : "green";
    const next = { ...r, [which]: corner };
    if (next[other] === corner) next[other] = CORNERS.find((c) => c !== corner && c !== r[which]) ?? r[which];
    setRescue(next);
  }

  const cornerBlocked = (c: Rescue["green"]) =>
    doorBlocksCorner(r, r.entrance, c) || doorBlocksCorner(r, r.exit, c);

  // Função de render (e não componente): evita recriar um componente a cada render.
  function doorControl(label: string, which: "entrance" | "exit") {
    const d = r[which];
    return (
      <ToolSection key={which} title={label}>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <ToolSelect aria-label={`${label}: parede`} value={d.wall} onChange={(e) => setDoor(which, { wall: e.target.value as Wall })}>
              {WALLS.map((w) => (
                <option key={w} value={w}>
                  Parede: {WALL_LABEL[w]}
                </option>
              ))}
            </ToolSelect>
          </div>
          <div role="radiogroup" aria-label={`${label}: ladrilho`} className="inline-flex rounded-md border border-base-300 bg-base-200/60 p-0.5">
            {Array.from({ length: wallCells(r, d.wall) }, (_, i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={d.cell === i}
                className={cn(
                  "h-7 min-w-7 rounded-[5px] px-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                  d.cell === i ? "bg-primary text-primary-content shadow-sm" : "text-base-content/60 hover:text-base-content",
                )}
                onClick={() => setDoor(which, { cell: i })}
                title={`Ladrilho ${i + 1} da parede`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      </ToolSection>
    );
  }

  const zoneSelect = (zone: "green" | "red", label: string) => (
    <ToolSection title={label}>
      <ToolSelect aria-label={label} value={r[zone]} onChange={(e) => setZone(zone, e.target.value as Rescue["green"])}>
        {CORNERS.map((c) => (
          <option key={c} value={c} disabled={cornerBlocked(c)}>
            {CORNER_LABEL[c]}
            {cornerBlocked(c) ? " (porta)" : ""}
          </option>
        ))}
      </ToolSelect>
    </ToolSection>
  );

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="h-fit overflow-hidden rounded-lg border border-base-300 bg-base-100">
        <div className="flex flex-col gap-1 p-3">
          <ToolSection title="Tamanho da sala">
            <Segmented
              label="Tamanho da sala"
              value={r.size}
              onChange={(v) => changeSize(v)}
              className="flex w-full [&>button]:flex-1"
              options={[
                { value: "3x3", label: "90 × 90 cm (3×3)" },
                { value: "3x4", label: "120 × 90 cm (3×4)" },
              ]}
            />
          </ToolSection>

          {doorControl("Entrada (fita prata)", "entrance")}
          {doorControl("Saída (fita preta)", "exit")}

          <ToolSection title={`Largura do vão · ${String(r.doorWidth).replace(".", ",")} cm`}>
            <input
              type="range"
              min={25}
              max={30}
              step={0.5}
              value={r.doorWidth}
              aria-label="Largura do vão em centímetros"
              onChange={(e) => setRescue({ ...r, doorWidth: Number(e.target.value) })}
              className="range range-xs range-primary w-full"
            />
            <p className="text-[11px] text-base-content/55">O manual prevê de 25 a 30 cm.</p>
          </ToolSection>

          {zoneSelect("green", "Área de resgate verde (vivas)")}
          {zoneSelect("red", "Área de resgate vermelha (mortas)")}

          <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-base-300 pt-3">
            <ToolButton icon={<Dices />} onClick={() => setRescue({ ...r, victims: randomVictims(r) })}>
              Sortear vítimas
            </ToolButton>
            <ToolButton
              variant="ghost"
              icon={<LocateFixed />}
              onClick={() => setRescue({ ...r, victims: defaultRescue().victims.map((v) => ({ ...v, ...clampVictim(r, v.x, v.y) })) })}
            >
              Reposicionar
            </ToolButton>
          </div>
          <p className="mt-1 text-[11px] leading-4 text-base-content/55">
            Arraste as vítimas no mapa. As áreas ficam nos cantos sem entrada/saída; no Nível 2 a borda é uma barreira de 6 cm.
          </p>
        </div>
      </aside>

      <div className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
        <div className="p-3">
          <svg
            ref={svgRef}
            viewBox={`${-PAD_X} ${-PAD} ${W + PAD_X * 2} ${H + PAD * 2}`}
            className="arena-canvas mx-auto block w-full max-w-[860px]"
            role="img"
            aria-label="Sala de resgate"
          >
            <SvgDefs />
            <rect x={-PAD_X} y={-PAD} width={W + PAD_X * 2} height={H + PAD * 2} fill="#e8edf3" />

            <RescueArt rescue={r} level={project.level} labels victimHandlers={{ onDown: onVictimDown, onMove: onVictimMove, onUp: onVictimUp }} />
          </svg>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-4 border-t border-base-300 pt-3 text-[12px] text-base-content/70">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-full border border-slate-500 bg-slate-300" /> Vítima viva (prata) ×2
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-full bg-slate-900" /> Vítima morta (preta) ×1
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-5 border border-slate-500 bg-slate-300" /> Fita prata (entrada)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-5 bg-slate-900" /> Fita preta (saída)
            </span>
            <span className="font-mono text-[11px] text-base-content/50">Sala: {W} × {H} cm</span>
          </div>
        </div>
      </div>
    </div>
  );
}
