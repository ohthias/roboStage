"use client";

import { useEffect, useRef, useState } from "react";
import { CircleDot, Layers, Trash2 } from "lucide-react";
import { IconButton, InlineAlert, ToolButton, ToolEmpty, ToolInput } from "@robostage/stageui";
import type { DetectionMode, RawValue, ReferenceSurface, SampleStats, SensorConfig } from "../types";
import { sampleStats } from "../lib/calibration";
import { numericValue } from "../lib/classify";
import type { ReadingListener } from "../hooks/useSensorReadings";
import { fmtNum } from "./ui";
import { ToolProgress } from "@/components/kit";

type Props = {
  sensors: SensorConfig[];
  surfaces: ReferenceSurface[];
  mode: DetectionMode;
  receiving: boolean;
  subscribe: (l: ReadingListener) => () => void;
  onChange: (next: ReferenceSurface[]) => void;
};

const CAPTURE_MS = 1500;

/**
 * Superfícies de referência (ex.: verde da arena, azul do resgate). Em
 * sensores de refletância a identificação é sempre estimada e pode ficar
 * ambígua; em sensores RGB a cor média vira referência do modo cores.
 */
export function SurfacesPanel({ sensors, surfaces, mode, receiving, subscribe, onChange }: Props) {
  const [name, setName] = useState("");
  const [swatch, setSwatch] = useState("#16a34a");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const capture = () => {
    const label = name.trim();
    if (!label) {
      setError("Dê um nome para a superfície antes de capturar.");
      return;
    }
    setError(null);
    const values: Record<string, number[]> = {};
    const rgb: Record<string, [number, number, number][]> = {};
    const start = performance.now();
    const onReading = (packet: Record<string, RawValue>) => {
      for (const s of sensors) {
        const v = packet[s.port];
        if (v === undefined) continue;
        if (Array.isArray(v)) (rgb[s.id] ??= []).push(v);
        const n = numericValue(v);
        if (n != null) (values[s.id] ??= []).push(n);
      }
    };
    const unsub = subscribe(onReading);
    setProgress(0);
    const timer = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / CAPTURE_MS);
      setProgress(p);
      if (p < 1) return;
      window.clearInterval(timer);
      unsub();
      stop.current = null;
      setProgress(null);
      const stats: Record<string, SampleStats> = {};
      for (const [id, xs] of Object.entries(values)) {
        const st = sampleStats(xs);
        if (st && st.n >= 5) stats[id] = st;
      }
      const means: Record<string, [number, number, number]> = {};
      for (const [id, list] of Object.entries(rgb)) means[id] = [0, 1, 2].map((c) => Math.round(list.reduce((a, x) => a + x[c], 0) / list.length)) as [number, number, number];
      if (!Object.keys(stats).length) {
        setError("Não chegaram leituras suficientes. Confira a conexão e tente de novo.");
        return;
      }
      const existing = surfaces.findIndex((s) => s.name.trim().toLowerCase() === label.toLowerCase());
      const surface: ReferenceSurface = {
        id: existing >= 0 ? surfaces[existing].id : `surf-${Date.now().toString(36)}`,
        name: label,
        swatch,
        stats,
        rgb: Object.keys(means).length ? means : undefined,
        createdAt: Date.now(),
      };
      onChange(existing >= 0 ? surfaces.map((s, i) => (i === existing ? surface : s)) : [...surfaces, surface]);
      setName("");
    }, 100);
    stop.current = () => {
      window.clearInterval(timer);
      unsub();
      setProgress(null);
    };
  };

  const hasAnalog = sensors.some((s) => s.readingType !== "rgb");

  return (
    <div className="space-y-3">
      {hasAnalog && (
        <InlineAlert type="info" title="Identificação estimada">
          Sensores de refletância medem só quanto de luz volta, não a cor. Uma superfície cadastrada aparece como “≈ nome (estimado)”, e superfícies com refletância parecida (verde e preto, por exemplo) aparecem como ambíguas.
          {mode === "reflectance" && " A estimativa aparece em cada cartão, abaixo da classificação."}
        </InlineAlert>
      )}

      <div className="flex flex-wrap items-end gap-2 rounded-md border border-base-300 bg-base-200/40 p-2.5">
        <label className="min-w-40 flex-1 space-y-1">
          <span className="text-[11px] text-base-content/60">Nome da superfície</span>
          <ToolInput value={name} maxLength={40} placeholder="Ex.: verde da arena, prata da área de resgate" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="space-y-1">
          <span className="block text-[11px] text-base-content/60">Cor de exibição</span>
          <input type="color" value={swatch} onChange={(e) => setSwatch(e.target.value)} className="h-8 w-12 cursor-pointer rounded-md border border-base-300 bg-base-100 p-0.5" aria-label="Cor de exibição" />
        </label>
        {progress != null ? (
          <div className="flex h-8 items-center gap-2">
            <ToolProgress className="h-2 w-28" value={progress * 100} max={100} />
            <ToolButton size="sm" onClick={() => stop.current?.()}>
              Cancelar
            </ToolButton>
          </div>
        ) : (
          <ToolButton variant="primary" icon={<CircleDot />} onClick={capture} disabled={!receiving}>
            Capturar com os sensores
          </ToolButton>
        )}
      </div>
      <p className="text-[11px] text-base-content/50">Coloque todos os sensores sobre a superfície e capture ({CAPTURE_MS / 1000} s). Um nome que já existe é atualizado.</p>
      {error && (
        <InlineAlert type="warning" onClose={() => setError(null)}>
          {error}
        </InlineAlert>
      )}

      {surfaces.length === 0 ? (
        <ToolEmpty icon={<Layers />} title="Nenhuma superfície cadastrada" description="A calibração guiada cadastra o verde; aqui você pode adicionar outras." />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {surfaces.map((surf) => {
            const ids = Object.keys(surf.stats);
            return (
              <li key={surf.id} className="rounded-md border border-base-300 bg-base-100 p-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={surf.swatch}
                    onChange={(e) => onChange(surfaces.map((s) => (s.id === surf.id ? { ...s, swatch: e.target.value } : s)))}
                    className="h-7 w-9 cursor-pointer rounded border border-base-300 bg-base-100 p-0.5"
                    aria-label={`Cor de ${surf.name}`}
                  />
                  <ToolInput value={surf.name} maxLength={40} onChange={(e) => onChange(surfaces.map((s) => (s.id === surf.id ? { ...s, name: e.target.value } : s)))} className="h-7 flex-1" aria-label="Nome da superfície" />
                  <IconButton size="xs" variant="danger" label={`Excluir ${surf.name}`} icon={<Trash2 />} onClick={() => onChange(surfaces.filter((s) => s.id !== surf.id))} />
                </div>
                <p className="mt-1.5 text-[11px] text-base-content/55">
                  {ids.length ? (
                    sensors
                      .filter((s) => surf.stats[s.id])
                      .map((s) => `${s.port}: ${fmtNum(surf.stats[s.id].mean, 0)}±${fmtNum(surf.stats[s.id].std, 0)}`)
                      .join(" · ") || "Capturada com sensores que não existem mais."
                  ) : surf.rgb ? (
                    "Referência de cor (RGB)."
                  ) : (
                    "Sem leituras."
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
