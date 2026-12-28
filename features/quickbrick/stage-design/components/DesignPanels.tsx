"use client";

import { useMemo, useState } from "react";
import { Search,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  AlertTriangle,
  Copy,
  Eye,
  EyeOff,
  Group,
  Info,
  Lock,
  LockOpen,
  Plus,
  Ruler,
  Trash2,
  Ungroup,
  XCircle,
} from "lucide-react";
import { ScreenImageField } from "@/features/quickbrick/shared/components/stage/StillScreen";
import RobotPicker from "@/features/quickbrick/shared/components/stage/RobotPicker";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { ColorField, NumField, Section, TextField } from "@/features/quickbrick/shared/components/stage/fields";
import { DRAG_TYPE, ObjectThumb } from "@/features/quickbrick/shared/components/stage/EditorShell";
import { OBR_STAGE_SIZES, officialStage, refitStage } from "@/features/quickbrick/shared/lib/stage-core/spec";
import type { LightKind, MaterialKind, StageObject, StageSpec, TextureKind } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { buildPiece, cutList, THICKNESS_LABEL } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { exportCutCsv, exportPieceStl } from "@/features/quickbrick/stage-design/lib/exports";
import { isZone, LIBRARY_CATEGORIES, MATERIAL_LABEL, OBJECT_KIND_LABEL, OBJECT_LIBRARY, type ObjectTemplate } from "@/features/quickbrick/shared/lib/stage-core/library";
import { objectSize, uid } from "@/features/quickbrick/shared/lib/stage-core/spec";
import type { StageCheck } from "@/features/quickbrick/shared/lib/stage-core/verify";
import type { Sel } from "@/features/quickbrick/stage-design/components/PlanEditor2D";
import { IconButton, ToolBadge, ToolButton, ToolDialog, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolSelectBox, ToolTable } from "@/components/kit";

type Edit = { spec: StageSpec; commit: (s: StageSpec) => void; live: (s: StageSpec) => void; checkpoint: () => void };

/* ------------------------------------------------------------------ */
/*                              biblioteca                            */
/* ------------------------------------------------------------------ */

export function LibraryPanel({ armed, onArm, onAddCenter }: { armed: string | null; onArm: (t: ObjectTemplate | null) => void; onAddCenter: (t: ObjectTemplate) => void }) {
  const [query, setQuery] = useState("");
  const plain = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const found = OBJECT_LIBRARY.filter((t) => plain(t.label).includes(plain(query.trim())));
  const cats = LIBRARY_CATEGORIES.map((c) => ({ ...c, items: found.filter((t) => t.category === c.id) })).filter((c) => c.items.length);
  return (
    <div className="space-y-3 px-3 pb-3">
      <ToolInput type="search" icon={<Search />} placeholder="Buscar item" aria-label="Buscar item" value={query} onChange={(e) => setQuery(e.target.value)} />
      <p className="text-xs text-base-content/60">Arraste para o palco, ou toque no item e depois no lugar.</p>
      {cats.map((c) => (
        <section key={c.id} aria-label={c.label}>
          <h3 className="mb-1.5 text-xs font-bold">{c.label}</h3>
          <div className="grid grid-cols-2 gap-1.5">
            {c.items.map((t) => (
              <button
                key={t.key}
                type="button"
                draggable
                aria-pressed={armed === t.key}
                onDragStart={(e) => {
                  e.dataTransfer.setData(DRAG_TYPE, t.key);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                className={`cursor-grab rounded-lg border p-1.5 text-center text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing ${armed === t.key ? "border-primary bg-primary/10" : "border-transparent bg-base-200/70 hover:border-base-content/25"}`}
                onClick={() => onArm(armed === t.key ? null : t)}
                onDoubleClick={() => onAddCenter(t)}
                title={`${t.label} · ${t.w} × ${t.d} × ${t.h} mm`}
              >
                <ObjectThumb item={t} />
                <span className="mt-1 block truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {!cats.length && <p className="py-6 text-center text-[13px] text-base-content/60">Nada com “{query}”.</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                         camadas e hierarquia                       */
/* ------------------------------------------------------------------ */

export function LayersPanel({ spec, commit, selection, setSelection }: Edit & { selection: Sel[]; setSelection: (s: Sel[]) => void }) {
  const isSel = (id: string) => selection.some((s) => s.id === id);
  const groups = [...new Set(spec.objects.map((o) => o.groupId).filter(Boolean))] as string[];
  return (
    <div className="flex flex-col gap-1 p-2 text-xs">
      {spec.layers.map((l) => {
        const objs = spec.objects.filter((o) => o.layerId === l.id);
        return (
          <div key={l.id} className="rounded-lg border border-base-300">
            <div className="flex items-center gap-1 bg-base-200/60 px-2 py-1">
              <ToolInput
                className="text-xs border-transparent bg-transparent h-6 flex-1 px-1 font-semibold"
                value={l.name}
                aria-label="Nome da camada"
                onChange={(e) => commit({ ...spec, layers: spec.layers.map((x) => (x.id === l.id ? { ...x, name: e.target.value } : x)) })}
              />
              <IconButton label={l.visible ? "Ocultar camada" : "Mostrar camada"} icon={l.visible ? <Eye size={12} /> : <EyeOff size={12} />} size="xs" onClick={() => commit({ ...spec, layers: spec.layers.map((x) => (x.id === l.id ? { ...x, visible: !x.visible } : x)) })} />
              <IconButton label={l.locked ? "Desbloquear" : "Bloquear"} icon={l.locked ? <Lock size={12} /> : <LockOpen size={12} />} size="xs" onClick={() => commit({ ...spec, layers: spec.layers.map((x) => (x.id === l.id ? { ...x, locked: !x.locked } : x)) })} />
            </div>
            <ul className="max-h-48 overflow-auto py-0.5">
              {objs.length === 0 && <li className="px-2 py-0.5 opacity-40">vazia</li>}
              {objs.map((o) => (
                <li key={o.id}>
                  <button
                    className={`flex w-full items-center gap-1.5 px-2 py-0.5 text-left hover:bg-base-200 ${isSel(o.id) ? "bg-primary/10 font-semibold" : ""}`}
                    onClick={(e) => setSelection(e.shiftKey ? [...selection, { kind: "object", id: o.id }] : [{ kind: "object", id: o.id }])}
                  >
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: o.color }} />
                    <span className={`flex-1 truncate ${o.visible ? "" : "line-through opacity-50"}`}>{o.name}</span>
                    {o.groupId && <ToolBadge tone="paper" className="h-4 px-1 text-[10px]">G{groups.indexOf(o.groupId) + 1}</ToolBadge>}
                    {o.locked && <Lock size={10} className="opacity-50" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <ToolButton variant="ghost" size="xs" onClick={() => commit({ ...spec, layers: [...spec.layers, { id: uid("layer-"), name: `Camada ${spec.layers.length + 1}`, visible: true, locked: false }] })}>
        <Plus size={12} /> Nova camada
      </ToolButton>
      {(spec.startPositions.length > 0 || spec.lights.length > 0) && (
        <div className="mt-1 rounded-lg border border-base-300 p-1">
          {spec.startPositions.map((s) => (
            <button key={s.id} className={`flex w-full items-center gap-1.5 px-1 py-0.5 text-left hover:bg-base-200 ${isSel(s.id) ? "bg-primary/10" : ""}`} onClick={() => setSelection([{ kind: "start", id: s.id }])}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} /> {s.label} <span className="opacity-50">(início)</span>
            </button>
          ))}
          {spec.lights.map((l) => (
            <button key={l.id} className={`flex w-full items-center gap-1.5 px-1 py-0.5 text-left hover:bg-base-200 ${isSel(l.id) ? "bg-primary/10" : ""}`} onClick={() => setSelection([{ kind: "light", id: l.id }])}>
              💡 {l.name} <span className="opacity-50">({l.kind})</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                              propriedades                          */
/* ------------------------------------------------------------------ */

const MATERIALS = Object.keys(MATERIAL_LABEL) as MaterialKind[];
const TEXTURES: { id: TextureKind; label: string }[] = [
  { id: "none", label: "Lisa" },
  { id: "wood", label: "Madeira" },
  { id: "checker", label: "Xadrez" },
  { id: "stripes", label: "Listras" },
  { id: "grid", label: "Grade" },
  { id: "noise", label: "Granulada" },
];

export function PropertiesPanel(p: Edit & { selection: Sel[]; setSelection: (s: Sel[]) => void; onDuplicate: () => void; onDelete: () => void }) {
  const { spec, commit, live, checkpoint, selection } = p;
  const single = selection.length === 1 ? selection[0] : null;
  const patchObj = (id: string, patch: Partial<StageObject>, mode: "live" | "commit" = "live") => {
    const next = { ...spec, objects: spec.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)) };
    if (mode === "live") live(next);
    else commit(next);
  };

  if (selection.length > 1) return <MultiPanel {...p} />;

  if (single?.kind === "object") {
    const o = spec.objects.find((x) => x.id === single.id);
    if (!o) return null;
    const s = objectSize(o);
    return (
      <div className="flex flex-col">
        <Section title={OBJECT_KIND_LABEL[o.kind]}>
          <TextField label="Nome" value={o.name} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { name: v })} />
          <div className="grid grid-cols-3 gap-1.5">
            <NumField label="Largura" unit="mm" value={o.w} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { w: Math.max(1, v) })} />
            <NumField label="Compr." unit="mm" value={o.d} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { d: Math.max(1, v) })} />
            <NumField label="Altura" unit="mm" value={o.h} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { h: Math.max(0, v) })} />
            <NumField label="X" unit="mm" value={o.x} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { x: v })} />
            <NumField label="Y" unit="mm" value={o.y} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { y: v })} />
            <NumField label="Z (base)" unit="mm" value={o.z} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { z: v })} />
            <NumField label="Giro" unit="°" value={o.rot} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { rot: v })} />
            <NumField label="Escala" value={o.scale} step={0.05} digits={2} min={0.01} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { scale: v })} />
            {THICKNESS_LABEL[o.kind] && <NumField label={THICKNESS_LABEL[o.kind]!} unit="mm" value={o.thickness} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { thickness: Math.max(1, v) })} />}
          </div>
          {!isZone(o.kind) && o.kind !== "model" && <PieceInfo o={o} stage={spec.name} />}
          {o.scale !== 1 && <p className="text-[11px] opacity-60">Tamanho real: {Math.round(s.w)} × {Math.round(s.d)} × {Math.round(s.h)} mm</p>}
        </Section>
        {o.kind === "screen" && (
          <Section title="Telão">
            <ScreenImageField value={spec.screenImage} onChange={(screenImage) => commit({ ...spec, screenImage })} />
          </Section>
        )}
        <Section title="Aparência">
          <div className="grid grid-cols-3 gap-1.5">
            <ColorField label="Cor" value={o.color} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { color: v })} />
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">Material</span>
              <ToolSelectBox className="h-7 text-xs max-w-xs" value={o.material} onChange={(e) => patchObj(o.id, { material: e.target.value as MaterialKind }, "commit")}>
                {MATERIALS.map((m) => (
                  <option key={m} value={m}>
                    {MATERIAL_LABEL[m]}
                  </option>
                ))}
              </ToolSelectBox>
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">Textura</span>
              <ToolSelectBox className="h-7 text-xs max-w-xs" value={o.texture} onChange={(e) => patchObj(o.id, { texture: e.target.value as TextureKind }, "commit")}>
                {TEXTURES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </ToolSelectBox>
            </label>
          </div>
        </Section>
        <Section title="Comportamento" defaultOpen={false}>
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">Camada</span>
            <ToolSelectBox className="h-7 text-xs max-w-xs" value={o.layerId} onChange={(e) => patchObj(o.id, { layerId: e.target.value }, "commit")}>
              {spec.layers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </ToolSelectBox>
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">Volume de colisão</span>
            <ToolSelectBox className="h-7 text-xs max-w-xs" value={o.collision} onChange={(e) => patchObj(o.id, { collision: e.target.value as StageObject["collision"] }, "commit")}>
              <option value="box">Caixa (retângulo orientado)</option>
              <option value="cylinder">Cilindro</option>
              <option value="none">Nenhum</option>
            </ToolSelectBox>
          </label>
          {(
            [
              ["walkable", "Pode ser atravessado/pisado (rampa, tapete)"],
              ["movable", "Móvel durante a apresentação (vira participante no Criador de Cenas)"],
              ["visible", "Visível"],
              ["locked", "Bloqueado para edição"],
            ] as [keyof StageObject, string][]
          ).map(([k, label]) => (
            <label key={k} className="flex cursor-pointer items-center gap-2 text-xs">
              <ToolCheckbox size="xs" checked={!!o[k]} onChange={(e) => patchObj(o.id, { [k]: e.target.checked }, "commit")} />
              {label}
            </label>
          ))}
          <TextField label="Observações" multiline value={o.notes} onFocus={checkpoint} onChange={(v) => patchObj(o.id, { notes: v })} />
        </Section>
        <ActionsRow onDuplicate={p.onDuplicate} onDelete={p.onDelete} />
      </div>
    );
  }

  if (single?.kind === "marking") {
    const m = spec.markings.find((x) => x.id === single.id);
    if (!m) return null;
    const patch = (q: Partial<typeof m>) => live({ ...spec, markings: spec.markings.map((x) => (x.id === m.id ? { ...x, ...q } : x)) });
    return (
      <div className="flex flex-col">
        <Section title="Marcação no chão">
          <TextField label={m.kind === "text" ? "Texto" : "Rótulo"} value={m.label} onFocus={checkpoint} onChange={(v) => patch({ label: v })} />
          <div className="grid grid-cols-2 gap-1.5">
            <ColorField label="Cor" value={m.color} onFocus={checkpoint} onChange={(v) => patch({ color: v })} />
            <NumField label={m.kind === "text" ? "Tamanho" : "Largura da fita"} unit="mm" value={m.width} onFocus={checkpoint} onChange={(v) => patch({ width: Math.max(1, v) })} />
          </div>
        </Section>
        <ActionsRow onDuplicate={p.onDuplicate} onDelete={p.onDelete} />
      </div>
    );
  }

  if (single?.kind === "drawing") {
    const d = spec.drawings.find((x) => x.id === single.id);
    if (!d) return null;
    const patch = (q: Partial<typeof d>) => live({ ...spec, drawings: spec.drawings.map((x) => (x.id === d.id ? { ...x, ...q } : x)) });
    return (
      <div className="flex flex-col">
        <Section title="Desenho livre">
          <div className="grid grid-cols-2 gap-1.5">
            <ColorField label="Cor" value={d.color} onFocus={checkpoint} onChange={(v) => patch({ color: v })} />
            <NumField label="Traço" unit="mm" value={d.width} onFocus={checkpoint} onChange={(v) => patch({ width: Math.max(1, v) })} />
          </div>
        </Section>
        <ActionsRow onDuplicate={p.onDuplicate} onDelete={p.onDelete} />
      </div>
    );
  }

  if (single?.kind === "start") {
    const s = spec.startPositions.find((x) => x.id === single.id);
    if (!s) return null;
    const patch = (q: Partial<typeof s>) => live({ ...spec, startPositions: spec.startPositions.map((x) => (x.id === s.id ? { ...x, ...q } : x)) });
    return (
      <div className="flex flex-col">
        <Section title="Posição inicial">
          <TextField label="Rótulo" value={s.label} onFocus={checkpoint} onChange={(v) => patch({ label: v })} />
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">Para</span>
            <ToolSelectBox className="h-7 text-xs max-w-xs" value={s.kind} onChange={(e) => commit({ ...spec, startPositions: spec.startPositions.map((x) => (x.id === s.id ? { ...x, kind: e.target.value as typeof s.kind } : x)) })}>
              <option value="robot">Robô</option>
              <option value="actor">Ator</option>
              <option value="object">Objeto</option>
            </ToolSelectBox>
          </label>
          {s.kind === "robot" && (
            <RobotPicker
              value={s.robot ?? null}
              onChange={(r) => {
                const f = r && robotFootprint(r);
                commit({
                  ...spec,
                  startPositions: spec.startPositions.map((x) => (x.id === s.id ? { ...x, robot: r, ...(r && f ? { size: Math.max(f.w, f.d), color: r.appearance.body } : {}) } : x)),
                });
              }}
            />
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <NumField label="X" unit="mm" value={s.x} onFocus={checkpoint} onChange={(v) => patch({ x: v })} />
            <NumField label="Y" unit="mm" value={s.y} onFocus={checkpoint} onChange={(v) => patch({ y: v })} />
            <NumField label="Orientação" unit="°" value={s.angle} onFocus={checkpoint} onChange={(v) => patch({ angle: v })} />
            {!(s.kind === "robot" && s.robot) && <NumField label="Tamanho" unit="mm" value={s.size} onFocus={checkpoint} onChange={(v) => patch({ size: Math.max(10, v) })} />}
            <ColorField label="Cor" value={s.color} onFocus={checkpoint} onChange={(v) => patch({ color: v })} />
          </div>
        </Section>
        <ActionsRow onDuplicate={p.onDuplicate} onDelete={p.onDelete} />
      </div>
    );
  }

  if (single?.kind === "light") {
    const l = spec.lights.find((x) => x.id === single.id);
    if (!l) return null;
    const patch = (q: Partial<typeof l>) => live({ ...spec, lights: spec.lights.map((x) => (x.id === l.id ? { ...x, ...q } : x)) });
    return (
      <div className="flex flex-col">
        <Section title="Luz">
          <TextField label="Nome" value={l.name} onFocus={checkpoint} onChange={(v) => patch({ name: v })} />
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">Tipo</span>
            <ToolSelectBox className="h-7 text-xs max-w-xs" value={l.kind} onChange={(e) => commit({ ...spec, lights: spec.lights.map((x) => (x.id === l.id ? { ...x, kind: e.target.value as LightKind } : x)) })}>
              <option value="ambient">Ambiente</option>
              <option value="directional">Direcional</option>
              <option value="spot">Refletor (spot)</option>
              <option value="point">Pontual</option>
            </ToolSelectBox>
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            <ColorField label="Cor" value={l.color} onFocus={checkpoint} onChange={(v) => patch({ color: v })} />
            <NumField label="Intensidade" value={l.intensity} step={0.1} digits={1} min={0} max={10} onFocus={checkpoint} onChange={(v) => patch({ intensity: v })} />
            {l.kind === "spot" && <NumField label="Abertura" unit="°" value={l.angle} min={1} max={89} onFocus={checkpoint} onChange={(v) => patch({ angle: v })} />}
          </div>
          {l.kind !== "ambient" && (
            <>
              <div className="grid grid-cols-3 gap-1.5">
                <NumField label="Pos. X" unit="mm" value={l.position.x} onFocus={checkpoint} onChange={(v) => patch({ position: { ...l.position, x: v } })} />
                <NumField label="Pos. Y" unit="mm" value={l.position.y} onFocus={checkpoint} onChange={(v) => patch({ position: { ...l.position, y: v } })} />
                <NumField label="Altura" unit="mm" value={l.position.z} onFocus={checkpoint} onChange={(v) => patch({ position: { ...l.position, z: v } })} />
              </div>
              {l.kind !== "point" && (
                <div className="grid grid-cols-3 gap-1.5">
                  <NumField label="Alvo X" unit="mm" value={l.target.x} onFocus={checkpoint} onChange={(v) => patch({ target: { ...l.target, x: v } })} />
                  <NumField label="Alvo Y" unit="mm" value={l.target.y} onFocus={checkpoint} onChange={(v) => patch({ target: { ...l.target, y: v } })} />
                  <NumField label="Alvo Z" unit="mm" value={l.target.z} onFocus={checkpoint} onChange={(v) => patch({ target: { ...l.target, z: v } })} />
                </div>
              )}
              <label className="flex items-center gap-2 text-xs">
                <ToolCheckbox size="xs" checked={l.castShadow} onChange={(e) => commit({ ...spec, lights: spec.lights.map((x) => (x.id === l.id ? { ...x, castShadow: e.target.checked } : x)) })} />
                Projeta sombras
              </label>
            </>
          )}
          <label className="flex items-center gap-2 text-xs">
            <ToolCheckbox size="xs" checked={l.visible} onChange={(e) => commit({ ...spec, lights: spec.lights.map((x) => (x.id === l.id ? { ...x, visible: e.target.checked } : x)) })} />
            Ligada
          </label>
        </Section>
        <ActionsRow onDuplicate={p.onDuplicate} onDelete={p.onDelete} />
      </div>
    );
  }

  // nada selecionado: propriedades do palco
  return (
    <div className="flex flex-col">
      <Section title="Palco">
        <div className="grid grid-cols-3 gap-1.5">
          <NumField label="Largura" unit="mm" value={spec.stage.width} min={500} onFocus={checkpoint} onChange={(v) => live({ ...spec, stage: { ...spec.stage, width: v } })} />
          <NumField label="Profund." unit="mm" value={spec.stage.depth} min={500} onFocus={checkpoint} onChange={(v) => live({ ...spec, stage: { ...spec.stage, depth: v } })} />
          <NumField label="Altura útil" unit="mm" value={spec.stage.height} min={0} onFocus={checkpoint} onChange={(v) => live({ ...spec, stage: { ...spec.stage, height: v } })} />
          <ColorField label="Piso" value={spec.floor.color} onFocus={checkpoint} onChange={(v) => live({ ...spec, floor: { ...spec.floor, color: v } })} />
          <NumField label="Fita borda" unit="mm" value={spec.floor.borderTape} min={0} onFocus={checkpoint} onChange={(v) => live({ ...spec, floor: { ...spec.floor, borderTape: v } })} />
          <ColorField label="Cor da fita" value={spec.floor.borderColor} onFocus={checkpoint} onChange={(v) => live({ ...spec, floor: { ...spec.floor, borderColor: v } })} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs">Medida oficial:</span>
          {OBR_STAGE_SIZES.map((s) => (
            <ToolButton
              key={s.etapa}
              size="xs"
              active={officialStage(spec.stage.width, spec.stage.depth)?.etapa === s.etapa}
              title={`${s.etapa === "nacional" ? "5,0 × 4,0 m" : "2,70 × 2,70 m"}. Os itens acompanham: o que atravessa o palco cresce, o resto fica no tamanho real.`}
              onClick={() => commit({ ...refitStage(spec, s.width, s.depth), floor: { ...spec.floor, borderTape: 50 } })}
            >
              {s.label}
            </ToolButton>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs">
          <ToolCheckbox size="xs" checked={spec.trackVisible} onChange={(e) => commit({ ...spec, trackVisible: e.target.checked })} />
          Mostrar pista de seguidor de linha
        </label>
        <TextField label="Observações do palco" multiline rows={4} value={spec.notes} onFocus={checkpoint} onChange={(v) => live({ ...spec, notes: v })} />
      </Section>
      <Section title="Telão">
        <ScreenImageField value={spec.screenImage} onChange={(screenImage) => commit({ ...spec, screenImage })} />
      </Section>
      <Section title="Câmeras salvas" defaultOpen={false}>
        {spec.cameras.map((c) => (
          <div key={c.id} className="flex items-center gap-1">
            <ToolInput className="h-7 text-xs flex-1" value={c.name} aria-label="Nome da câmera" onFocus={checkpoint} onChange={(e) => live({ ...spec, cameras: spec.cameras.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)) })} />
            <IconButton label="Remover câmera" icon={<Trash2 size={12} />} size="xs" className="text-error" onClick={() => commit({ ...spec, cameras: spec.cameras.filter((x) => x.id !== c.id) })} />
          </div>
        ))}
        <p className="text-[11px] opacity-60">Use o botão de salvar câmera na barra do visualizador 3D.</p>
      </Section>
    </div>
  );
}

/** como a peça se ajustou, com a lista de corte e o arquivo para o 3D Builds */
function PieceInfo({ o, stage }: { o: StageObject; stage: string }) {
  const [open, setOpen] = useState(false);
  const { parts, fit } = useMemo(() => buildPiece(o), [o]);
  const rows = useMemo(() => (open ? cutList(parts) : []), [open, parts]);
  return (
    <div className="rounded-lg bg-base-200/70 p-2 text-xs">
      <p className="leading-snug">{fit[0].toUpperCase() + fit.slice(1)}.</p>
      <ToolButton variant="ghost" size="xs" className="mt-1 -ml-1" onClick={() => setOpen(true)}>
        <Ruler size={12} /> Lista de corte
      </ToolButton>
      {open && (
        <ToolDialog
          open
          onClose={() => setOpen(false)}
          title={`Como fazer: ${o.name}`}
          description={`${fit[0].toUpperCase() + fit.slice(1)}. Medidas de referência: confira encaixes e resistência antes de cortar.`}
          footer={
            <>
              <ToolButton onClick={() => exportCutCsv([o], stage)}>Baixar lista (.csv)</ToolButton>
              <ToolButton variant="primary" onClick={() => exportPieceStl(o)} title="Abre no 3D Builds, no Tinkercad e em fatiadores">
                Baixar modelo 3D (.stl)
              </ToolButton>
            </>
          }
        >
          <ToolTable>
            <thead>
              <tr><th className="text-left">Parte</th><th className="text-right">Qtd.</th><th className="text-right">Medida (mm)</th><th className="text-left">Material</th></tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.name}</td>
                  <td className="text-right tabular-nums">{r.qty}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{r.size.map((v) => v.toLocaleString("pt-BR")).join(" × ")}</td>
                  <td>{MATERIAL_LABEL[r.material]}</td>
                </tr>
              ))}
            </tbody>
          </ToolTable>
        </ToolDialog>
      )}
    </div>
  );
}

function ActionsRow({ onDuplicate, onDelete }: { onDuplicate: () => void; onDelete: () => void }) {
  return (
    <div className="flex gap-1 p-3">
      <ToolButton size="xs" className="flex-1" onClick={onDuplicate}>
        <Copy size={12} /> Duplicar (Ctrl+D)
      </ToolButton>
      <ToolButton variant="ghost" size="xs" className="text-error" onClick={onDelete}>
        <Trash2 size={12} /> Excluir
      </ToolButton>
    </div>
  );
}

function MultiPanel(p: Edit & { selection: Sel[]; onDuplicate: () => void; onDelete: () => void }) {
  const { spec, commit, selection } = p;
  const objs = spec.objects.filter((o) => selection.some((s) => s.kind === "object" && s.id === o.id));
  const align = (fn: (o: StageObject, b: { minX: number; maxX: number; minY: number; maxY: number }) => Partial<StageObject>) => {
    const b = {
      minX: Math.min(...objs.map((o) => o.x - (o.w * o.scale) / 2)),
      maxX: Math.max(...objs.map((o) => o.x + (o.w * o.scale) / 2)),
      minY: Math.min(...objs.map((o) => o.y - (o.d * o.scale) / 2)),
      maxY: Math.max(...objs.map((o) => o.y + (o.d * o.scale) / 2)),
    };
    const ids = new Set(objs.map((o) => o.id));
    commit({ ...spec, objects: spec.objects.map((o) => (ids.has(o.id) && !o.locked ? { ...o, ...fn(o, b) } : o)) });
  };
  const distribute = (axis: "x" | "y") => {
    const sorted = [...objs].sort((a, b) => a[axis] - b[axis]);
    if (sorted.length < 3) return;
    const a = sorted[0][axis];
    const z = sorted[sorted.length - 1][axis];
    const pos = new Map(sorted.map((o, i) => [o.id, a + ((z - a) * i) / (sorted.length - 1)]));
    commit({ ...spec, objects: spec.objects.map((o) => (pos.has(o.id) ? { ...o, [axis]: Math.round(pos.get(o.id)!) } : o)) });
  };
  const grouped = objs.length > 1 && objs.every((o) => o.groupId && o.groupId === objs[0].groupId);
  return (
    <div className="flex flex-col">
      <Section title={`${selection.length} itens selecionados`}>
        {objs.length > 1 && (
          <>
            <div className="text-[10px] font-medium uppercase opacity-60">Alinhar</div>
            <div className="grid grid-cols-6 gap-1">
              <ToolButton size="xs" title="Esquerda" onClick={() => align((o, b) => ({ x: b.minX + (o.w * o.scale) / 2 }))}>
                <AlignStartVertical size={12} />
              </ToolButton>
              <ToolButton size="xs" title="Centro horizontal" onClick={() => align((_, b) => ({ x: (b.minX + b.maxX) / 2 }))}>
                <AlignCenterVertical size={12} />
              </ToolButton>
              <ToolButton size="xs" title="Direita" onClick={() => align((o, b) => ({ x: b.maxX - (o.w * o.scale) / 2 }))}>
                <AlignEndVertical size={12} />
              </ToolButton>
              <ToolButton size="xs" title="Fundo" onClick={() => align((o, b) => ({ y: b.minY + (o.d * o.scale) / 2 }))}>
                <AlignStartHorizontal size={12} />
              </ToolButton>
              <ToolButton size="xs" title="Centro vertical" onClick={() => align((_, b) => ({ y: (b.minY + b.maxY) / 2 }))}>
                <AlignCenterHorizontal size={12} />
              </ToolButton>
              <ToolButton size="xs" title="Frente" onClick={() => align((o, b) => ({ y: b.maxY - (o.d * o.scale) / 2 }))}>
                <AlignEndHorizontal size={12} />
              </ToolButton>
            </div>
            <div className="grid grid-cols-2 gap-1">
              <ToolButton size="xs" onClick={() => distribute("x")} disabled={objs.length < 3}>
                Distribuir na largura
              </ToolButton>
              <ToolButton size="xs" onClick={() => distribute("y")} disabled={objs.length < 3}>
                Distribuir na profund.
              </ToolButton>
            </div>
            <ToolButton
              size="xs"
              onClick={() => {
                const gid = grouped ? null : uid("grp-");
                const ids = new Set(objs.map((o) => o.id));
                commit({ ...spec, objects: spec.objects.map((o) => (ids.has(o.id) ? { ...o, groupId: gid } : o)) });
              }}
            >
              {grouped ? <Ungroup size={12} /> : <Group size={12} />} {grouped ? "Desagrupar" : "Agrupar (Ctrl+G)"}
            </ToolButton>
          </>
        )}
      </Section>
      <ActionsRow onDuplicate={p.onDuplicate} onDelete={p.onDelete} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                              verificações                          */
/* ------------------------------------------------------------------ */

export function ChecksPanel({ checks, onPick }: { checks: StageCheck[]; onPick: (c: StageCheck) => void }) {
  if (!checks.length) return <div className="p-3 text-xs text-success">Nenhum problema espacial encontrado.</div>;
  return (
    <ul className="flex flex-col gap-1 p-2">
      {checks.map((c) => (
        <li key={c.id}>
          <button className="flex w-full gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-base-200" onClick={() => onPick(c)}>
            {c.level === "error" ? <XCircle size={14} className="mt-0.5 shrink-0 text-error" /> : c.level === "warn" ? <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warning" /> : <Info size={14} className="mt-0.5 shrink-0 text-info" />}
            <span>
              <span className="font-semibold">{c.title}</span>
              <span className="block opacity-70">{c.detail}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
