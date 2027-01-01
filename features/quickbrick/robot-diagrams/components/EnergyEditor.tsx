"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox } from "@/components/kit";
import { BATTERIES, CONSUMERS, energyIssues, energyResult, MAX_CONSUMERS, sanitizeEnergy, type Consumer, type Energy } from "../lib/energy";
import { fmt, uid } from "../lib/shared";
import { EnergyView } from "./diagram-views";
import { Block, EditorLayout, EmptyList, Issues, Labeled, NumberField, Result, Row, RowTools, useDiagram, type EditorProps } from "./ui";

export function EnergyEditor({ title, initial, onChange }: EditorProps) {
  const [e, setE] = useDiagram(sanitizeEnergy, initial, onChange);
  const [preset, setPreset] = useState("0");
  const r = energyResult(e);
  const battery = (b: Partial<Energy["battery"]>) => setE((c) => ({ ...c, battery: { ...c.battery, ...b } }));
  const patch = (id: string, change: Partial<Consumer>) => setE((c) => ({ ...c, consumers: c.consumers.map((x) => (x.id === id ? { ...x, ...change } : x)) }));
  const add = () => {
    const base = CONSUMERS[Number(preset)] ?? { name: "", ma: 0, peak: 0, duty: 100 };
    setE((c) => ({ ...c, consumers: [...c.consumers, { id: uid(), qty: 1, ...base }] }));
  };
  const known = BATTERIES.findIndex((b) => b.name === e.battery.name);

  return (
    <EditorLayout
      title={title}
      kind="energia"
      data={e}
      aside={
        <>
          <Result value={r.minutes === null ? "–" : `${fmt(r.minutes, 0)} min`} label={r.minutes === null ? "Ponha o que o robô consome" : `de bateria, usando ${fmt(e.usable, 0)}% da carga`} />
          <Result value={`${fmt(r.peak / 1000)} A`} label="no pior momento, com tudo ligado e travado" />
          <Issues issues={energyIssues(e)} ok={e.consumers.length ? "Dura o que vocês precisam e aguenta o pico." : "Sem consumo cadastrado ainda."} />
        </>
      }
    >
      <Block title="Bateria">
        <div className="grid gap-3 sm:grid-cols-2">
          <Labeled label="Partir de um modelo">
            <ToolSelectBox className="w-full" value={known < 0 ? "" : String(known)} onChange={(ev) => ev.target.value && battery(BATTERIES[Number(ev.target.value)])}>
              <option value="">Outra</option>
              {BATTERIES.map((b, i) => (
                <option key={b.name} value={i}>{b.name}</option>
              ))}
            </ToolSelectBox>
          </Labeled>
          <Labeled label="Nome">
            <ToolInput value={e.battery.name} maxLength={60} onChange={(ev) => battery({ name: ev.target.value })} />
          </Labeled>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Labeled label="Capacidade">
            <NumberField label="Capacidade em mAh" suffix="mAh" max={100000} value={e.battery.mah} onChange={(v) => battery({ mah: v ?? 0 })} />
          </Labeled>
          <Labeled label="Tensão">
            <NumberField label="Tensão em volts" suffix="V" max={60} value={e.battery.volts} onChange={(v) => battery({ volts: v ?? 0 })} />
          </Labeled>
          <Labeled label="Corrente máxima">
            <NumberField label="Corrente máxima em ampères; vazio se não souber" suffix="A" max={500} blank value={e.battery.maxA || undefined} onChange={(v) => battery({ maxA: v ?? 0 })} />
          </Labeled>
          <Labeled label="Carga que usa">
            <NumberField label="Porcentagem da carga que dá para usar" suffix="%" min={10} max={100} value={e.usable} onChange={(v) => setE((c) => ({ ...c, usable: v ?? 80 }))} />
          </Labeled>
          <Labeled label="Precisa durar">
            <NumberField label="Minutos que precisa durar" suffix="min" max={600} value={e.minutes} onChange={(v) => setE((c) => ({ ...c, minutes: v ?? 0 }))} />
          </Labeled>
        </div>
      </Block>

      <Block title="O que consome" text="Os valores prontos são ordem de grandeza. Troque pelos da ficha da peça ou pelos que vocês mediram.">
        {e.consumers.length ? (
          <ul>
            {e.consumers.map((c, i) => (
              <Row key={c.id}>
                <div className="flex items-end gap-2">
                  <Labeled label="Peça" className="flex-1">
                    <ToolInput value={c.name} maxLength={60} onChange={(ev) => patch(c.id, { name: ev.target.value })} />
                  </Labeled>
                  <RowTools name={c.name || "peça"} index={i} total={e.consumers.length} onRemove={() => setE((x) => ({ ...x, consumers: x.consumers.filter((y) => y.id !== c.id) }))} />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Labeled label="Quantos">
                    <NumberField label={`Quantos: ${c.name}`} max={99} value={c.qty} onChange={(v) => patch(c.id, { qty: Math.round(v ?? 0) })} />
                  </Labeled>
                  <Labeled label="Em uso, cada">
                    <NumberField label={`Consumo em uso de ${c.name}`} suffix="mA" max={100000} value={c.ma} onChange={(v) => patch(c.id, { ma: v ?? 0 })} />
                  </Labeled>
                  <Labeled label="Pico, cada">
                    <NumberField label={`Pico de ${c.name}`} suffix="mA" max={100000} value={c.peak} onChange={(v) => patch(c.id, { peak: v ?? 0 })} />
                  </Labeled>
                  <Labeled label="Tempo ligado">
                    <NumberField label={`Tempo ligado de ${c.name}`} suffix="%" max={100} value={c.duty} onChange={(v) => patch(c.id, { duty: v ?? 0 })} />
                  </Labeled>
                </div>
              </Row>
            ))}
          </ul>
        ) : (
          <EmptyList>Comece pelos motores: eles gastam quase tudo.</EmptyList>
        )}
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <Labeled label="Adicionar" className="w-60 max-w-full">
            <ToolSelectBox className="w-full" value={preset} onChange={(ev) => setPreset(ev.target.value)}>
              {CONSUMERS.map((c, i) => (
                <option key={c.name} value={i}>{c.name}</option>
              ))}
              <option value="x">Outra peça</option>
            </ToolSelectBox>
          </Labeled>
          <ToolButton variant="primary" icon={<Plus />} onClick={add} disabled={e.consumers.length >= MAX_CONSUMERS}>
            Adicionar
          </ToolButton>
        </div>
      </Block>

      {e.consumers.length > 1 && (
        <Block title="Quem gasta mais">
          <EnergyView data={e} />
        </Block>
      )}
    </EditorLayout>
  );
}
