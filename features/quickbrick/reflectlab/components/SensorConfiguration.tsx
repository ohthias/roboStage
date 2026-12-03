"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, FlipHorizontal2, Plus, Trash2 } from "lucide-react";
import { IconButton, InlineAlert, ToolButton, ToolInput, ToolSection, ToolSelect, ToolSwitch } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import type { BoardId, LayoutSettings, ReadingType, SensorConfig } from "../types";
import { BOARDS, findPort, portsFor } from "../lib/boards";
import { NumberField } from "./ui";
import { MAX_SENSORS, PRESET_COUNTS, changeReadingType, createSensor, moveSensor, typeLabel, validateSensors } from "../lib/sensors";

type Props = {
  board: BoardId;
  sensors: SensorConfig[];
  layout: LayoutSettings;
  onSensors: (next: SensorConfig[]) => void;
  onSensor: (id: string, patch: Partial<SensorConfig>) => void;
  onLayout: (patch: Partial<LayoutSettings>) => void;
  onPreset: (count: number) => void;
};

function SensorRow({
  sensor,
  index,
  count,
  board,
  usedPorts,
  layoutAuto,
  error,
  onSensor,
  onMove,
  onRemove,
  onType,
}: {
  sensor: SensorConfig;
  index: number;
  count: number;
  board: BoardId;
  usedPorts: Map<string, string>;
  layoutAuto: boolean;
  error: boolean;
  onSensor: (id: string, patch: Partial<SensorConfig>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  onType: (t: ReadingType) => void;
}) {
  const [open, setOpen] = useState(false);
  const options = portsFor(board, sensor.readingType);
  const note = findPort(board, sensor.port)?.note;
  const advId = `rl-adv-${sensor.id}`;
  return (
    <li className={cn("rounded-md border bg-base-100", error ? "border-error/50" : "border-base-300")}>
      <div className="flex items-center gap-1.5 p-1.5">
        <span className="grid size-6 shrink-0 place-items-center rounded bg-base-200 font-mono text-[11px] font-bold text-base-content/60" title="Ordem física (esquerda → direita)">
          {index + 1}
        </span>
        <ToolInput aria-label={`Nome do sensor ${index + 1}`} value={sensor.name} maxLength={40} onChange={(e) => onSensor(sensor.id, { name: e.target.value })} className="h-7 min-w-0 flex-1 px-2" />
        <span className="w-[5.6rem] shrink-0">
          <ToolSelect aria-label={`Porta de ${sensor.name}`} value={sensor.port} onChange={(e) => onSensor(sensor.id, { port: e.target.value })} className="h-7 font-mono text-[12px]">
            {!options.some((o) => o.id === sensor.port) && <option value={sensor.port}>{sensor.port} ⚠</option>}
            {options.map((o) => {
              const by = usedPorts.get(o.id);
              return (
                <option key={o.id} value={o.id}>
                  {o.id}
                  {by && o.id !== sensor.port ? " · em uso" : ""}
                </option>
              );
            })}
          </ToolSelect>
        </span>
        <IconButton
          size="xs"
          label={sensor.invert ? "Leitura invertida (clique para desligar)" : "Inverter leitura"}
          icon={<FlipHorizontal2 />}
          active={sensor.invert}
          onClick={() => onSensor(sensor.id, { invert: !sensor.invert })}
        />
        <IconButton size="xs" label={open ? "Fechar detalhes" : "Mais opções"} icon={<ChevronDown className={cn("transition-transform", open && "rotate-180")} />} aria-expanded={open} aria-controls={advId} onClick={() => setOpen(!open)} />
      </div>
      {note && <p className="px-2 pb-1.5 text-[11px] text-warning">{note}</p>}
      {open && (
        <div id={advId} className="space-y-2 border-t border-base-300 bg-base-200/30 p-2.5">
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-base-content/60">Tipo de leitura</span>
              <ToolSelect value={sensor.readingType} onChange={(e) => onType(e.target.value as ReadingType)} className="h-7">
                {(["analog", "digital", "rgb"] as const).map((t) => (
                  <option key={t} value={t}>
                    {typeLabel(t)}
                  </option>
                ))}
              </ToolSelect>
            </label>
            <div className="flex items-end justify-end gap-0.5">
              <IconButton size="xs" label="Mover para a esquerda" icon={<ArrowUp />} disabled={index === 0} onClick={() => onMove(-1)} />
              <IconButton size="xs" label="Mover para a direita" icon={<ArrowDown />} disabled={index === count - 1} onClick={() => onMove(1)} />
              <IconButton size="xs" variant="danger" label="Remover sensor" icon={<Trash2 />} disabled={count <= 1} onClick={onRemove} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-base-content/60">Posição lateral</span>
              <NumberField suffix="mm" value={sensor.position.x} disabled={layoutAuto} min={-300} max={300} onValue={(x) => onSensor(sensor.id, { position: { ...sensor.position, x } })} className="h-7" />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-base-content/60">À frente do eixo</span>
              <NumberField suffix="mm" value={sensor.position.y} disabled={layoutAuto} min={-300} max={300} onValue={(y) => onSensor(sensor.id, { position: { ...sensor.position, y } })} className="h-7" />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-base-content/60">Valor mínimo</span>
              <NumberField value={sensor.min} onValue={(min) => onSensor(sensor.id, { min })} className="h-7 font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-base-content/60">Valor máximo</span>
              <NumberField value={sensor.max} onValue={(max) => onSensor(sensor.id, { max })} className="h-7 font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-base-content/60">Limiar</span>
              <NumberField min={0} max={100} suffix="%" value={sensor.threshold} onValue={(threshold) => onSensor(sensor.id, { threshold })} className="h-7 font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-base-content/60" title="Faixa em torno do limiar classificada como intermediária">
                Faixa intermediária
              </span>
              <NumberField min={0} max={50} suffix="±%" value={sensor.band} onValue={(band) => onSensor(sensor.id, { band })} className="h-7 font-mono" />
            </label>
          </div>
          {layoutAuto && <p className="text-[11px] text-base-content/50">Posição automática ligada: os sensores ficam em linha, na ordem da lista.</p>}
        </div>
      )}
    </li>
  );
}

/** Área de configuração: quantidade de sensores, portas, inversão e posição. */
export function SensorConfiguration({ board, sensors, layout, onSensors, onSensor, onLayout, onPreset }: Props) {
  const issues = validateSensors(board, sensors);
  const errorIds = new Set(issues.filter((i) => i.level === "error").map((i) => i.sensorId));
  const usedPorts = new Map(sensors.map((s) => [s.port, s.name]));
  const presetActive = (PRESET_COUNTS as readonly number[]).includes(sensors.length) ? sensors.length : null;

  const add = () => {
    if (sensors.length >= MAX_SENSORS) return;
    const s = createSensor(board, { name: `Sensor ${sensors.length + 1}`, used: sensors.map((x) => x.port), position: { x: (sensors.at(-1)?.position.x ?? 0) + layout.spacing, y: layout.forward } });
    onSensors([...sensors, s]);
  };

  return (
    <div className="space-y-3 p-3">
      <ToolSection title="Quantidade de sensores">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Conjuntos iniciais">
          {PRESET_COUNTS.map((n) => (
            <ToolButton key={n} size="xs" active={presetActive === n} onClick={() => onPreset(n)} className="min-w-9 font-mono" title={`Conjunto inicial com ${n} sensores`}>
              {n}
            </ToolButton>
          ))}
          <span className={cn("ml-1 text-[12px]", presetActive == null ? "font-semibold text-primary" : "text-base-content/50")}>{presetActive == null ? `Personalizado · ${sensors.length}` : "ou personalize abaixo"}</span>
        </div>
      </ToolSection>

      {issues.length > 0 && (
        <InlineAlert type="error" title="Confira as portas">
          <ul className="list-disc space-y-0.5 pl-4 text-[12px]">
            {issues.slice(0, 4).map((i, k) => (
              <li key={k}>{i.message}</li>
            ))}
          </ul>
        </InlineAlert>
      )}

      <ToolSection title={`Sensores · ${BOARDS[board].name}`}>
        <p className="-mt-1 text-[11px] text-base-content/50">Da esquerda para a direita, como estão no robô.</p>
        <ol className="space-y-1.5">
          {sensors.map((s, i) => (
            <SensorRow
              key={s.id}
              sensor={s}
              index={i}
              count={sensors.length}
              board={board}
              usedPorts={usedPorts}
              layoutAuto={layout.auto}
              error={errorIds.has(s.id)}
              onSensor={onSensor}
              onMove={(dir) => onSensors(moveSensor(sensors, s.id, dir))}
              onRemove={() => onSensors(sensors.filter((x) => x.id !== s.id))}
              onType={(t) =>
                onSensors(
                  sensors.map((x) =>
                    x.id === s.id
                      ? changeReadingType(
                          x,
                          t,
                          board,
                          sensors.filter((y) => y.id !== s.id).map((y) => y.port),
                        )
                      : x,
                  ),
                )
              }
            />
          ))}
        </ol>
        <ToolButton size="sm" icon={<Plus />} onClick={add} disabled={sensors.length >= MAX_SENSORS} className="w-full">
          Adicionar sensor
        </ToolButton>
      </ToolSection>

      <ToolSection title="Posição no robô">
        <ToolSwitch label="Distribuir em linha automaticamente" checked={layout.auto} onChange={(auto) => onLayout({ auto })} />
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] text-base-content/60">Espaçamento</span>
            <NumberField min={4} max={80} suffix="mm" value={layout.spacing} disabled={!layout.auto} onValue={(spacing) => onLayout({ spacing })} className="h-7" />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-base-content/60">À frente do eixo</span>
            <NumberField min={0} max={250} suffix="mm" value={layout.forward} disabled={!layout.auto} onValue={(forward) => onLayout({ forward })} className="h-7" />
          </label>
        </div>
      </ToolSection>
    </div>
  );
}
