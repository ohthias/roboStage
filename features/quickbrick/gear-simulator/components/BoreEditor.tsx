"use client";

import { useState } from "react";
import { PencilRuler } from "lucide-react";
import { ToolButton, ToolSelect } from "@/components/stage";
import {
  BORE_LABEL,
  BORE_SHAPES,
  BORE_SIZE_LABEL,
  boreDefaults,
  boreMaxRadius,
  boreOutline,
  boreParamError,
  boreToPoints,
  parsePointsText,
  pointsToText,
  resolveBore,
} from "@/features/quickbrick/gear-simulator/lib/bore";
import { fmt, minWall, type GearDimensions } from "@/features/quickbrick/gear-simulator/lib/math";
import type { BoreShape, GearBore } from "@/features/quickbrick/gear-simulator/types";
import { NumberField } from "./fields";

/** Eixos comuns em robótica educacional (medidas nominais do eixo). */
const PRESETS: { label: string; bore: GearBore }[] = [
  { label: "Eixo LEGO Technic (cruz 4,8 mm)", bore: { shape: "cross", size: 4.8, armWidth: 1.8 } },
  { label: "Motor TT amarelo (duplo D 5,4 × 3,7 mm)", bore: { shape: "double-d", size: 5.4, flatsWidth: 3.7 } },
  { label: "Motor N20 / eixo D 3 mm", bore: { shape: "d", size: 3, flatDepth: 0.5 } },
  { label: "Motor NEMA 17 (eixo D 5 mm)", bore: { shape: "d", size: 5, flatDepth: 0.5 } },
  { label: "Eixo liso 3 mm", bore: { shape: "circle", size: 3 } },
  { label: "Eixo liso 5 mm", bore: { shape: "circle", size: 5 } },
  { label: "Eixo 8 mm com chaveta 2 × 1 mm", bore: { shape: "key", size: 8, keyWidth: 2, keyDepth: 1 } },
  { label: "Sextavado 1/4\" (6,35 mm entre faces)", bore: { shape: "hex", size: 6.35 } },
  { label: "Rolamento 608 (Ø 22 mm)", bore: { shape: "circle", size: 22 } },
  { label: "Rolamento 623 (Ø 10 mm)", bore: { shape: "circle", size: 10 } },
];

export function BoreEditor({
  gearId,
  bore,
  clearance,
  dims,
  onChange,
}: {
  gearId: string;
  bore: GearBore;
  clearance: number;
  dims: GearDimensions;
  onChange: (b: GearBore, coalesce?: string) => void;
}) {
  const b = resolveBore(bore);
  const set = (patch: Partial<GearBore>, key?: string) => onChange({ ...b, ...patch }, key ? `bore:${key}` : undefined);
  const changeShape = (shape: BoreShape) => {
    if (shape === "custom") onChange({ ...boreDefaults("custom", b.size), rotation: 0, points: b.shape === "none" ? boreDefaults("custom", b.size).points : boreToPoints(b) });
    else onChange({ ...boreDefaults(shape, b.size), rotation: b.rotation });
  };

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-[7rem_1fr] items-center gap-2 py-1">
        <span className="text-[12px] text-base-content/70">Formato do furo</span>
        <ToolSelect value={b.shape} onChange={(e) => changeShape(e.target.value as BoreShape)} aria-label="Formato do furo">
          {BORE_SHAPES.map((s) => (
            <option key={s} value={s}>
              {BORE_LABEL[s]}
            </option>
          ))}
        </ToolSelect>
      </div>
      <div className="grid grid-cols-[7rem_1fr] items-center gap-2 py-1">
        <span className="text-[12px] text-base-content/70">Modelo de eixo</span>
        <ToolSelect
          value=""
          aria-label="Aplicar modelo de eixo"
          onChange={(e) => {
            const p = PRESETS[Number(e.target.value)];
            if (p) onChange({ ...p.bore, rotation: b.rotation ?? 0 });
          }}
        >
          <option value="">Escolher um eixo comum…</option>
          {PRESETS.map((p, i) => (
            <option key={p.label} value={i}>
              {p.label}
            </option>
          ))}
        </ToolSelect>
      </div>

      {b.shape !== "none" && b.shape !== "custom" && (
        <NumberField label={BORE_SIZE_LABEL[b.shape]} value={b.size} min={0.5} max={1000} step={0.1} suffix="mm" onCommit={(v) => set({ size: v }, "size")} />
      )}
      {b.shape === "polygon" && <NumberField label="Lados" value={b.sides ?? 8} integer min={3} max={12} step={1} onCommit={(v) => set({ sides: v }, "sides")} />}
      {b.shape === "d" && <NumberField label="Rebaixo do D" value={b.flatDepth ?? 0} min={0.05} max={b.size / 2 - 0.05} step={0.1} suffix="mm" onCommit={(v) => set({ flatDepth: v }, "flat")} hint={`Face plana a ${fmt(b.size - (b.flatDepth ?? 0), 2)} mm do lado oposto`} />}
      {b.shape === "double-d" && <NumberField label="Entre faces" value={b.flatsWidth ?? 0} min={0.1} max={b.size - 0.05} step={0.1} suffix="mm" onCommit={(v) => set({ flatsWidth: v }, "flats")} />}
      {b.shape === "key" && (
        <>
          <NumberField label="Largura da chaveta" value={b.keyWidth ?? 0} min={0.1} max={b.size * 0.9 - 0.01} step={0.1} suffix="mm" onCommit={(v) => set({ keyWidth: v }, "kw")} />
          <NumberField label="Prof. da chaveta" value={b.keyDepth ?? 0} min={0.05} max={50} step={0.1} suffix="mm" onCommit={(v) => set({ keyDepth: v }, "kd")} hint="Medida a partir da borda do furo" />
        </>
      )}
      {b.shape === "cross" && <NumberField label="Espessura do braço" value={b.armWidth ?? 0} min={0.1} max={b.size - 0.05} step={0.1} suffix="mm" onCommit={(v) => set({ armWidth: v }, "arm")} />}
      {b.shape === "custom" && <CustomPoints key={`${gearId}:${JSON.stringify(b.points)}`} bore={b} onChange={(points) => onChange({ ...b, points }, "bore:points")} />}
      {b.shape !== "none" && <NumberField label="Rotação do furo" value={b.rotation ?? 0} min={-360} max={360} step={5} suffix="°" onCommit={(v) => set({ rotation: v }, "rot")} />}

      {b.shape !== "none" && <BorePreview bore={b} clearance={clearance} dims={dims} />}
    </div>
  );
}

function CustomPoints({ bore, onChange }: { bore: GearBore; onChange: (p: Array<[number, number]>) => void }) {
  const [text, setText] = useState(pointsToText(bore.points ?? []));
  const parsed = parsePointsText(text);
  const shapeError = parsed.points ? boreParamError({ ...bore, points: parsed.points }) : null;
  const error = parsed.error ?? (shapeError ? shapeError.charAt(0).toUpperCase() + shapeError.slice(1) : null);
  return (
    <div className="space-y-1 py-1">
      <label className="flex items-center gap-1 text-[12px] font-semibold text-base-content/70" htmlFor="bore-points">
        <PencilRuler size={12} /> Vértices do furo (mm, um "x, y" por linha)
      </label>
      <textarea
        id="bore-points"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={Math.min(10, Math.max(4, text.split("\n").length))}
        spellCheck={false}
        aria-invalid={!!error}
        className={`w-full rounded-md border bg-base-100 px-2 py-1.5 font-mono text-[12px] leading-relaxed focus:outline-none focus:ring-2 ${error ? "border-error focus:ring-error/20" : "border-base-300 focus:border-primary focus:ring-primary/20"}`}
      />
      {error ? <p className="text-[11px] text-error">{error}</p> : <p className="text-[11px] text-base-content/50">{parsed.points?.length} pontos · o centro da engrenagem é (0, 0). A folga é aplicada para fora do contorno.</p>}
      <ToolButton size="xs" variant="primary" disabled={!!error} onClick={() => parsed.points && onChange(parsed.points)}>
        Aplicar contorno
      </ToolButton>
    </div>
  );
}

/** Desenho em escala: raiz dos dentes, parede mínima, furo nominal e com folga. */
function BorePreview({ bore, clearance, dims }: { bore: GearBore; clearance: number; dims: GearDimensions }) {
  const rf = dims.rootDiameter / 2;
  const wall = minWall(dims.module);
  const withClear = boreOutline(bore, clearance, 96);
  const nominal = boreOutline(bore, 0, 96);
  const err = boreParamError(bore);
  const rMax = withClear.length ? boreMaxRadius(bore, clearance) : 0;
  const left = rf - rMax;
  const ok = !err && left >= wall - 1e-9;
  const R = Math.max(rf, rMax) * 1.08;
  const path = (pts: [number, number][]) => (pts.length ? `M${pts.map(([x, y]) => `${x},${-y}`).join("L")}Z` : "");
  return (
    <figure className="mt-1 flex items-center gap-3 rounded-md bg-base-200/60 p-2">
      <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} className="size-24 shrink-0" role="img" aria-label="Prévia do furo em escala">
        <circle r={rf} fill="currentColor" fillOpacity={0.08} stroke="currentColor" strokeOpacity={0.5} strokeWidth={R / 60} strokeDasharray={`${R / 20} ${R / 30}`} />
        <circle r={Math.max(0, rf - wall)} fill="none" stroke="#dc2626" strokeOpacity={0.6} strokeWidth={R / 80} strokeDasharray={`${R / 30} ${R / 40}`} />
        <path d={path(withClear)} fill={ok ? "#2563eb" : "#dc2626"} fillOpacity={0.25} stroke={ok ? "#2563eb" : "#dc2626"} strokeWidth={R / 70} />
        <path d={path(nominal)} fill="none" stroke="currentColor" strokeWidth={R / 90} />
        <circle r={R / 40} fill="currentColor" />
      </svg>
      <figcaption className="space-y-0.5 text-[11px] text-base-content/65">
        {err ? (
          <p className="text-error">{err.charAt(0).toUpperCase() + err.slice(1)}</p>
        ) : (
          <>
            <p>
              Parede até a raiz: <b className={ok ? "text-success" : "text-error"}>{fmt(left, 2)} mm</b> (mín. {fmt(wall, 2)})
            </p>
            <p>Raio máx. do furo com folga: {fmt(rMax, 2)} mm</p>
            <p>Linha cheia: eixo · azul: furo impresso · vermelho: limite da parede</p>
          </>
        )}
      </figcaption>
    </figure>
  );
}
