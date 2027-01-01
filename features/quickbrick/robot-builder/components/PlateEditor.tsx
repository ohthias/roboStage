"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowLeft, Cable, Circle, CircleDot, Feather, Layers, Magnet, MousePointer2, Plus, RectangleHorizontal, Scissors, Shapes, Trash2, TriangleAlert } from "lucide-react";
import { IconButton, Segmented, ToolButton, ToolEmpty, ToolMenu, ToolSwitch } from "@robostage/stageui";
import { ToolSelectBox } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { NumField } from "@/features/quickbrick/shared/components/stage/fields";
import { newPart } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotPart, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { addFloor, applyPlate, blankPlate, cableSlots, checkPlate, clearWheels, feetOf, fitOutline, fixPlate, floorGap, GRID_LABEL, lighten, OUTLINES, PLATE_LIMITS, plateBox, plateRef, platesOf, toDesign, twinIndex, validOutline, type Foot, type PlateDesign } from "@/features/quickbrick/shared/lib/robot-core/plate";
import { drawing, svgPath } from "@/features/quickbrick/shared/lib/stage3d/cut-files";
import { plateFlat, plateMounts } from "@/features/quickbrick/shared/lib/stage3d/flat";

type Tool = "move" | "hole" | "slot";
type Pick = { kind: "point" | "hole" | "slot"; i: number } | null;
const HOLES = [
  { d: 2.7, label: "M2,5 (Raspberry Pi)" },
  { d: 3.2, label: "M3 (o mais comum)" },
  { d: 4.3, label: "M4 (servo grande)" },
  { d: 4.9, label: "Pino LEGO" },
  { d: 8, label: "Cabo, 8 mm" },
];
const STEPS = [1, 2, 5, 8] as const;
const LIST = { point: "points", hole: "holes", slot: "slots" } as const;
const NAME = { point: "Canto", hole: "Furo", slot: "Abertura" } as const;

/** Desenha cada chapa do robô vendo o que está preso nela. */
export default function PlateEditor({ robot, selected, onSelect, commit, onClose }: { robot: RobotSpec; selected: string | null; onSelect: (id: string | null) => void; commit: (parts: RobotPart[]) => void; onClose: () => void }) {
  const { parts } = robot;
  const plates = useMemo(() => platesOf(parts), [parts]);
  const plate = plates.find((p) => p.part.id === selected) ?? plates[0] ?? null;
  return (
    <section aria-label="Chapas" className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
      <div className="flex flex-wrap items-center gap-2 border-b border-base-300 px-3 py-2">
        <ToolButton size="sm" icon={<ArrowLeft />} onClick={onClose}>
          Voltar às peças
        </ToolButton>
        {plates.length > 0 && (
          <Segmented
            label="Chapa"
            value={plate!.part.id}
            onChange={onSelect}
            options={plates.map((p, i) => ({ value: p.part.id, label: p.part.name || `Andar ${i + 1}`, title: `${p.def.name}, a ${Math.round(p.part.z)} mm do chão` }))}
          />
        )}
        <span className="flex-1" />
        <ToolMenu
          label="Nova chapa"
          icon={<Plus />}
          align="end"
          items={OUTLINES.map((o) => ({
            label: o.label,
            onSelect: () => {
              const top = plates[plates.length - 1];
              const { w, l } = top ? { w: top.box[0], l: top.box[1] } : { w: 110, l: 160 };
              const p = newPart(plateRef(blankPlate(w, l, o.id)), { x: top?.part.x ?? 0, y: top?.part.y ?? 0, z: top ? Math.max(...parts.map((x) => x.z)) + 30 : 40 });
              commit([...parts, p]);
              onSelect(p.id);
            },
          }))}
        />
      </div>
      {plate ? <Editor key={plate.part.id} parts={parts} part={plate.part} commit={commit} onSelect={onSelect} /> : <ToolEmpty title="Este robô não tem chapa" description="Toque em “Nova chapa” e escolha um contorno." />}
    </section>
  );
}

function Editor({ parts, part, commit, onSelect }: { parts: RobotPart[]; part: RobotPart; commit: (parts: RobotPart[]) => void; onSelect: (id: string) => void }) {
  const stored = useMemo(() => toDesign(part.ref), [part.ref]);
  /** desenho durante um arraste; fora dele vale o do robô */
  const [draft, setDraft] = useState<PlateDesign | null>(null);
  const [tool, setTool] = useState<Tool>("move");
  const [pick, setPick] = useState<Pick>(null);
  const [both, setBoth] = useState(true);
  const [ghosts, setGhosts] = useState(true);
  const [step, setStep] = useState<(typeof STEPS)[number]>(1);
  const [dia, setDia] = useState(3.2);
  const [gap, setGap] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ kind: "point" | "hole" | "slot"; i: number; twin: number; dx: number; dy: number; moved: boolean } | null>(null);
  const { addToast } = useToast();
  const feet = useMemo(() => feetOf(parts, part.id), [parts, part.id]);
  const mounts = useMemo(() => plateMounts(parts).get(part.id) ?? [], [parts, part.id]);
  const d = draft ?? stored;
  // o que vai para o laser: malha, furos desenhados e os das peças
  const cut = useMemo(() => {
    if (!d) return "";
    const def = partDef(plateRef(d));
    if (!def) return "";
    return drawing(plateFlat(def, draft ? [] : mounts).shape).contours.map(svgPath).join("");
  }, [d, draft, mounts]);
  const issues = useMemo(() => (stored ? checkPlate(stored, feet, mounts) : []), [stored, feet, mounts]);
  if (!d || !stored) return <ToolEmpty title="Esta chapa não abre no editor" description="Use “Nova chapa” para desenhar outra." />;

  const box = plateBox(d.points);
  const half = Math.max(box.w / 2 + 34, box.l / 2 + 22, ...(ghosts ? feet.filter((f) => f.held || f.kind === "wheel").map((f) => Math.max(Math.abs(f.x) + f.w / 2, Math.abs(f.y) + f.l / 2) + 6) : [0]));
  const u = half / 150;

  const save = (next: PlateDesign, keep = false) => {
    if (!validOutline(next.points)) return addToast("Assim o contorno se cruza. Tente outro lugar.", "error");
    if (!keep) setPick(null);
    commit(parts.map((p) => (p.id === part.id ? applyPlate(p, next) : p)));
  };
  /** aplica uma ferramenta e avisa se não mudou nada */
  const run = (next: PlateDesign, none: string) => (plateRef(next) === plateRef(stored) ? addToast(none) : save(next));

  function at(e: { clientX: number; clientY: number }) {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: -p.y };
  }
  const snap = (v: number) => Math.round(v / step) * step;
  const spot = (q: { x: number; y: number }) => ({ x: Math.abs(q.x) < 2.5 ? 0 : snap(q.x), y: snap(q.y) });

  /** põe a mesma coisa do outro lado, se o espelho estiver ligado */
  function add(q: { x: number; y: number }) {
    const { x, y } = spot(q);
    const twins = both && x ? [x, -x] : [x];
    if (tool === "hole") {
      if (stored!.holes.length + twins.length > PLATE_LIMITS.holes) return addToast(`São no máximo ${PLATE_LIMITS.holes} furos por chapa.`, "error");
      save({ ...stored!, holes: [...stored!.holes, ...twins.map((v) => ({ x: v, y, d: dia }))] }, true);
      setPick({ kind: "hole", i: stored!.holes.length });
    } else if (tool === "slot") {
      if (stored!.slots.length + twins.length > PLATE_LIMITS.slots) return addToast(`São no máximo ${PLATE_LIMITS.slots} aberturas por chapa.`, "error");
      save({ ...stored!, slots: [...stored!.slots, ...twins.map((v) => ({ x: v, y, w: 26, l: 8, cable: true }))] }, true);
      setPick({ kind: "slot", i: stored!.slots.length });
    } else setPick(null);
  }
  /** novo canto no meio de um lado */
  function split(i: number) {
    const pts = stored!.points;
    const mid = (k: number) => ({ x: (pts[k].x + pts[(k + 1) % pts.length].x) / 2, y: (pts[k].y + pts[(k + 1) % pts.length].y) / 2, r: 6 });
    const here = mid(i);
    const other = both && Math.abs(here.x) > 0.6 ? pts.findIndex((_, k) => k !== i && Math.abs(mid(k).x + here.x) < 0.6 && Math.abs(mid(k).y - here.y) < 0.6) : -1;
    if (stored!.points.length + (other >= 0 ? 2 : 1) > PLATE_LIMITS.points) return addToast(`S�o no m�ximo ${PLATE_LIMITS.points} cantos.`, "error");
    save({ ...stored!, points: pts.flatMap((p, k) => (k === i || k === other ? [p, mid(k)] : [p])) });
  }
  const change = (kind: keyof typeof LIST, i: number, q: Record<string, number | boolean>, base = stored!): PlateDesign => {
    const list = base[LIST[kind]] as { x: number; y: number }[];
    const twin = both ? twinIndex(list, i) : -1;
    return { ...base, [LIST[kind]]: list.map((v, k) => (k === i ? { ...v, ...q } : k === twin ? { ...v, ...q, ...("x" in q ? { x: -(q.x as number) } : {}) } : v)) };
  };
  function remove() {
    if (!pick) return;
    const list = stored![LIST[pick.kind]] as { x: number; y: number }[];
    const twin = both ? twinIndex(list, pick.i) : -1;
    const left = list.filter((_, k) => k !== pick.i && k !== twin);
    if (pick.kind === "point" && left.length < 3) return addToast("A chapa precisa de pelo menos três cantos.", "error");
    save({ ...stored!, [LIST[pick.kind]]: left });
  }
  const grab = (kind: "point" | "hole" | "slot", i: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    const list = stored![LIST[kind]] as { x: number; y: number }[];
    const q = at(e);
    setPick({ kind, i });
    drag.current = { kind, i, twin: both ? twinIndex(list, i) : -1, dx: q.x - list[i].x, dy: q.y - list[i].y, moved: false };
    svg.current?.setPointerCapture(e.pointerId);
  };
  const drop = () => {
    const g = drag.current;
    drag.current = null;
    if (g?.moved && draft) save(draft, true);
    setDraft(null);
  };
  function nudge(kind: "point" | "hole" | "slot", i: number, e: React.KeyboardEvent) {
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      return remove();
    }
    if (!m) return;
    e.preventDefault();
    const v = (stored![LIST[kind]] as { x: number; y: number }[])[i];
    save(change(kind, i, { x: v.x + m[0] * step, y: v.y + m[1] * step }), true);
  }
  const chosen = pick && (d[LIST[pick.kind]] as { x: number; y: number }[])[pick.i];
  const handle = { onFocus: undefined as undefined, className: "cursor-move outline-none focus-visible:stroke-primary" };

  return (
    <div className="grid lg:h-[68vh] lg:min-h-[34rem] lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="relative h-[56vh] min-h-80 bg-base-200/50 lg:h-full">
        <svg
          ref={svg}
          viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`}
          className={`size-full touch-none select-none ${tool === "move" ? "" : "cursor-crosshair"}`}
          role="group"
          aria-label="Desenho da chapa, vista de cima, com a frente do robô para cima"
          onPointerDown={(e) => e.button === 0 && add(at(e))}
          onPointerMove={(e) => {
            const g = drag.current;
            if (!g) return;
            const q = at(e);
            const next = spot({ x: q.x - g.dx, y: q.y - g.dy });
            const cur = (stored[LIST[g.kind]] as { x: number; y: number }[])[g.i];
            if (!g.moved && next.x === cur.x && next.y === cur.y) return;
            g.moved = true;
            setDraft(change(g.kind, g.i, next));
          }}
          onPointerUp={drop}
          onPointerCancel={() => {
            drag.current = null;
            setDraft(null);
          }}
        >
          <Ruler half={half} u={u} />
          <path d={cut} fill={part.color ?? "#2563eb"} fillOpacity={0.3} stroke={part.color ?? "#2563eb"} strokeWidth={1.1 * u} fillRule="evenodd" pointerEvents="none" />
          {ghosts && feet.filter((f) => f.held || f.kind === "wheel").map((f) => <Ghost key={f.id} f={f} u={u} />)}
          {both && <path d={`M0 ${-half}V${half}`} className="stroke-base-content/40" strokeWidth={0.6 * u} strokeDasharray={`${4 * u} ${3 * u}`} />}
          {issues.map((i) => i.at && <circle key={i.id} cx={i.at.x} cy={-i.at.y} r={9 * u} fill="none" className={i.level === "error" ? "stroke-error" : "stroke-warning"} strokeWidth={1.8 * u} pointerEvents="none" />)}
          {d.slots.map((s, i) => (
            <rect key={`s${i}`} {...handle} tabIndex={0} role="button" aria-label={`${s.cable ? "Passagem de cabos" : "Janela"} de ${s.w} por ${s.l} mm`} x={s.x - s.w / 2} y={-s.y - s.l / 2} width={s.w} height={s.l} rx={s.cable ? Math.min(s.w, s.l) / 2 : 4} fill="#ffffff" fillOpacity={0.01} stroke={pick?.kind === "slot" && pick.i === i ? "#f59e0b" : s.cable ? "#16a34a" : "#64748b"} strokeWidth={(pick?.kind === "slot" && pick.i === i ? 2.4 : 1.2) * u} onPointerDown={grab("slot", i)} onFocus={() => setPick({ kind: "slot", i })} onKeyDown={(e) => nudge("slot", i, e)} />
          ))}
          {d.holes.map((h, i) => (
            <circle key={`h${i}`} {...handle} tabIndex={0} role="button" aria-label={`Furo de ${h.d} mm`} cx={h.x} cy={-h.y} r={Math.max(h.d / 2 + 0.6, 4 * u)} fill="#ffffff" fillOpacity={0.35} stroke={pick?.kind === "hole" && pick.i === i ? "#f59e0b" : "#d3262b"} strokeWidth={(pick?.kind === "hole" && pick.i === i ? 2.2 : 1.1) * u} onPointerDown={grab("hole", i)} onFocus={() => setPick({ kind: "hole", i })} onKeyDown={(e) => nudge("hole", i, e)} />
          ))}
          {tool === "move" &&
            d.points.map((p, i) => {
              const q = d.points[(i + 1) % d.points.length];
              if (Math.hypot(q.x - p.x, q.y - p.y) < 16 * u) return null;
              return (
                <g key={`m${i}`} role="button" tabIndex={-1} aria-label="Novo canto aqui" className="cursor-pointer opacity-55 hover:opacity-100" onPointerDown={(e) => { e.stopPropagation(); split(i); }}>
                  <circle cx={(p.x + q.x) / 2} cy={-(p.y + q.y) / 2} r={4.4 * u} className="fill-base-100 stroke-base-content/60" strokeWidth={0.8 * u} />
                  <path d={`M${(p.x + q.x) / 2 - 2.2 * u} ${-(p.y + q.y) / 2}h${4.4 * u}m${-2.2 * u} ${-2.2 * u}v${4.4 * u}`} className="stroke-base-content" strokeWidth={0.9 * u} />
                </g>
              );
            })}
          {tool === "move" &&
            d.points.map((p, i) => (
              <circle key={`p${i}`} {...handle} tabIndex={0} role="button" aria-label={`Canto ${i + 1}: ${Math.round(p.x)} mm para a direita, ${Math.round(p.y)} para a frente`} cx={p.x} cy={-p.y} r={5.4 * u} fill={pick?.kind === "point" && pick.i === i ? "#f59e0b" : "#ffffff"} stroke="#0f172a" strokeWidth={1.4 * u} onPointerDown={grab("point", i)} onFocus={() => setPick({ kind: "point", i })} onKeyDown={(e) => nudge("point", i, e)} />
            ))}
        </svg>
        <div className="absolute left-2 top-2 flex flex-col gap-2">
          <Segmented<Tool>
            label="Ferramenta"
            value={tool}
            onChange={setTool}
            options={[
              { value: "move", label: "Contorno", icon: <MousePointer2 />, title: "Arraste os cantos. O + cria outro." },
              { value: "hole", label: "Furar", icon: <CircleDot />, title: "Toque na chapa para furar" },
              { value: "slot", label: "Abrir", icon: <RectangleHorizontal />, title: "Toque para abrir uma passagem" },
            ]}
          />
          {tool === "hole" && (
            <ToolSelectBox className="h-8 w-48 text-xs" aria-label="Tamanho do furo" value={dia} onChange={(e) => setDia(Number(e.target.value))}>
              {HOLES.map((h) => (
                <option key={h.d} value={h.d}>
                  {`${h.d.toLocaleString("pt-BR")} mm: ${h.label}`}
                </option>
              ))}
            </ToolSelectBox>
          )}
        </div>
        <p className="absolute bottom-2 left-2 rounded bg-base-100/90 px-2 py-1 text-xs tabular-nums" aria-live="polite">
          {`${Math.round(box.w)} × ${Math.round(box.l)} mm`}
          {!draft && `, ${partDef(plateRef(d))?.mass.toLocaleString("pt-BR") ?? 0} g`}
        </p>
      </div>

      <div className="flex min-h-0 flex-col gap-4 overflow-auto border-t border-base-300 p-3 text-sm lg:border-l lg:border-t-0">
        {pick && chosen && (
          <section aria-label="Selecionado" className="flex flex-col gap-2 rounded-md border border-warning/60 bg-warning/5 p-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold">{NAME[pick.kind]}</h3>
              <IconButton size="xs" label={`Excluir ${NAME[pick.kind].toLowerCase()} (Delete)`} icon={<Trash2 />} variant="danger" onClick={remove} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumField label="Direita" unit="mm" min={-PLATE_LIMITS.half} max={PLATE_LIMITS.half} digits={1} value={chosen.x} onChange={(x) => save(change(pick.kind, pick.i, { x }), true)} />
              <NumField label="Frente" unit="mm" min={-PLATE_LIMITS.half} max={PLATE_LIMITS.half} digits={1} value={chosen.y} onChange={(y) => save(change(pick.kind, pick.i, { y }), true)} />
              {pick.kind === "point" && <NumField label="Arredondar" unit="mm" min={0} max={100} value={d.points[pick.i].r} onChange={(r) => save(change("point", pick.i, { r }), true)} />}
              {pick.kind === "hole" && <NumField label="Diâmetro" unit="mm" min={1} max={40} step={0.1} digits={1} value={d.holes[pick.i].d} onChange={(v) => save(change("hole", pick.i, { d: v }), true)} />}
              {pick.kind === "slot" && (
                <>
                  <NumField label="Largura" unit="mm" min={2} max={300} value={d.slots[pick.i].w} onChange={(w) => save(change("slot", pick.i, { w }), true)} />
                  <NumField label="Comprimento" unit="mm" min={2} max={300} value={d.slots[pick.i].l} onChange={(l) => save(change("slot", pick.i, { l }), true)} />
                </>
              )}
            </div>
            {pick.kind === "slot" && <ToolSwitch label="Passar os cabos por aqui" className="gap-2" checked={d.slots[pick.i].cable} onChange={(cable) => save(change("slot", pick.i, { cable }), true)} />}
          </section>
        )}

        <section aria-labelledby="chapa-sozinha">
          <h3 id="chapa-sozinha" className="mb-2 font-bold">
            Deixe o editor fazer
          </h3>
          <div className="grid grid-cols-2 gap-1.5 [&>button]:justify-start">
            <ToolButton size="sm" icon={<Magnet />} title="O contorno abraça o que está preso na chapa" onClick={() => run(fitOutline(stored, feet), "Não há peça presa para ajustar.")}>
              Ajustar às peças
            </ToolButton>
            <ToolButton size="sm" icon={<Scissors />} title="Tira a chapa do caminho das rodas" onClick={() => run(clearWheels(stored, feet), "Nenhuma roda encosta nesta chapa.")}>
              Abrir para as rodas
            </ToolButton>
            <ToolButton size="sm" icon={<Cable />} title="Abre rasgos livres na frente e atrás; os fios em 3D passam por eles" onClick={() => run(cableSlots(stored, feet, mounts), "Não achei espaço livre para os cabos.")}>
              Passar os cabos
            </ToolButton>
            <ToolButton size="sm" icon={<Feather />} title="Abre janelas longe dos furos e da borda" onClick={() => run(lighten(stored, feet, mounts), "Não sobrou espaço para janelas.")}>
              Aliviar o peso
            </ToolButton>
          </div>
        </section>

        <section aria-labelledby="chapa-andar">
          <h3 id="chapa-andar" className="mb-2 font-bold">
            Novo andar
          </h3>
          <div className="flex items-end gap-2">
            <label className="flex flex-1 flex-col gap-1 text-xs">
              Espaçadores
              <ToolSelectBox className="h-9 w-full" value={gap ?? 0} onChange={(e) => setGap(Number(e.target.value) || null)}>
                <option value={0}>{`Do tamanho certo (${floorGap(feet)} mm)`}</option>
                {[15, 20, 25, 30, 40, 50, 60].map((h) => (
                  <option key={h} value={h}>
                    {`${h} mm`}
                  </option>
                ))}
              </ToolSelectBox>
            </label>
            <ToolButton
              icon={<Layers />}
              onClick={() => {
                const next = addFloor(parts, part.id, gap ?? undefined);
                if (!next) return addToast("Não há quatro cantos livres para os espaçadores, ou o robô já tem peças demais.", "error");
                commit(next.parts);
                onSelect(next.id);
              }}
            >
              Pôr em cima
            </ToolButton>
          </div>
        </section>

        <section aria-labelledby="chapa-confere">
          <h3 id="chapa-confere" className="mb-2 font-bold">
            Conferir
          </h3>
          {issues.length ? (
            <ul className="flex flex-col gap-2">
              {issues.slice(0, 8).map((i) => (
                <li key={i.id} className="flex items-start gap-2">
                  <TriangleAlert className={`mt-0.5 size-4 shrink-0 ${i.level === "error" ? "text-error" : "text-warning"}`} aria-hidden />
                  <span className="min-w-0 flex-1 leading-snug">{i.text}</span>
                  {i.fix && (
                    <ToolButton size="xs" onClick={() => run(fixPlate(stored, feet, i.fix!), "Não deu para resolver sozinho. Mude o contorno à mão.")}>
                      Resolver
                    </ToolButton>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-success">Pronta para cortar.</p>
          )}
        </section>

        <section aria-label="Medidas e malha" className="grid grid-cols-2 gap-2 border-t border-base-300 pt-3">
          <NumField label="Espessura" unit="mm" min={1.2} max={10} step={0.1} digits={1} value={d.t} onChange={(t) => save({ ...stored, t }, true)} />
          <label className="flex flex-col gap-1 text-xs">
            Malha de furos
            <ToolSelectBox className="h-8 w-full text-xs" value={d.grid} onChange={(e) => save({ ...stored, grid: Number(e.target.value) as PlateDesign["grid"] }, true)}>
              {GRID_LABEL.map((g, i) => (
                <option key={g} value={i}>
                  {g}
                </option>
              ))}
            </ToolSelectBox>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            Passo do arraste
            <ToolSelectBox className="h-8 w-full text-xs" value={step} onChange={(e) => setStep(Number(e.target.value) as (typeof STEPS)[number])}>
              {STEPS.map((s) => (
                <option key={s} value={s}>
                  {`${s} mm`}
                </option>
              ))}
            </ToolSelectBox>
          </label>
          <div className="flex items-end">
            <ToolMenu label="Trocar forma" icon={<Shapes />} align="end" items={OUTLINES.map((o) => ({ label: o.label, onSelect: () => save({ ...stored, points: o.make(box.w, box.l), holes: stored.holes, slots: [] }) }))} />
          </div>
          <ToolSwitch label="Igual dos dois lados" className="col-span-2 gap-2" checked={both} onChange={setBoth} />
          <ToolSwitch label="Mostrar as peças" className="col-span-2 gap-2" checked={ghosts} onChange={setGhosts} />
        </section>
        <p className="text-xs leading-relaxed text-base-content/65">
          <Circle className="mr-1 inline size-3" aria-hidden />
          Os furos das placas eletrônicas, dos suportes e dos espaçadores entram sozinhos. As setas do teclado movem o que estiver marcado.
        </p>
      </div>
    </div>
  );
}

function Ruler({ half, u }: { half: number; u: number }) {
  const lines = Array.from({ length: Math.floor(half / 10) * 2 + 1 }, (_, i) => (i - Math.floor(half / 10)) * 10);
  return (
    <g pointerEvents="none">
      <g className="stroke-base-content/10">
        {lines.map((n) => (
          <path key={n} d={`M${n} ${-half}V${half}M${-half} ${n}H${half}`} strokeWidth={(n % 50 ? 0.35 : 0.9) * u} />
        ))}
      </g>
      {lines.filter((n) => n && n % 50 === 0).map((n) => (
        <text key={n} x={n} y={half - 3 * u} fontSize={6 * u} textAnchor="middle" className="fill-base-content/50">
          {n}
        </text>
      ))}
      <text x={half - 5 * u} y={-half + 12 * u} fontSize={7 * u} fontWeight={700} textAnchor="end" className="fill-base-content/60">
        FRENTE ↑
      </text>
    </g>
  );
}

/** sombra da peça: cheia em cima da chapa, tracejada embaixo */
function Ghost({ f, u }: { f: Foot; u: number }) {
  const wheel = f.kind === "wheel";
  return (
    <g pointerEvents="none" className={wheel ? "stroke-error" : "stroke-base-content"}>
      <rect x={f.x - f.w / 2} y={-f.y - f.l / 2} width={f.w} height={f.l} rx={f.kind === "post" ? f.w / 2 : 2} fill={wheel ? "#dc2626" : "#64748b"} fillOpacity={wheel ? 0.12 : f.face > 0 ? 0.16 : 0.05} strokeOpacity={0.55} strokeWidth={0.7 * u} strokeDasharray={f.face > 0 ? undefined : `${3 * u} ${2 * u}`} />
      {f.kind !== "post" && f.w > f.name.length * 2.6 * u && f.l > 9 * u && (
        <text x={f.x} y={-f.y + 2 * u} fontSize={5 * u} textAnchor="middle" stroke="none" className="fill-base-content/80">
          {f.name}
        </text>
      )}
    </g>
  );
}
