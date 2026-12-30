"use client";

import Link from "next/link";
import { textLink } from "@/components/kit/TextLink";
import { useState } from "react";
import { Plus } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolTextarea } from "@/components/kit";
import { calibrate, MAX_SENSORS, parseReadings, QUALITY, readingText, sanitizeSensors, sensorCode, sensorIssues, sensorName, SURFACES, type LineSensor } from "../lib/sensors";
import { plural, uid } from "../lib/shared";
import { SensorStrip } from "./league-views";
import { Block, CodeBlock, EditorLayout, EmptyList, Issues, Labeled, NumberField, Result, Row, RowTools, useDiagram, type EditorProps } from "./ui";

/** Guarda o que foi digitado: só os números vão para o diagrama. */
function Readings({ label, value, onChange }: { label: string; value: number[]; onChange: (v: number[]) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <ToolInput
      inputMode="numeric"
      aria-label={label}
      placeholder="612 598 605"
      value={draft ?? readingText(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        onChange(parseReadings(e.target.value));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
export function SensorsEditor({ title, initial, onChange }: EditorProps) {
  const [s, setS] = useDiagram(sanitizeSensors, initial, onChange);
  const patch = (id: string, change: Partial<LineSensor>) => setS((c) => ({ ...c, sensors: c.sensors.map((x) => (x.id === id ? { ...x, ...change } : x)) }));
  const code = sensorCode(s);
  const ready = s.sensors.map(calibrate).filter((c) => c.raw !== null);

  return (
    <EditorLayout
      title={title}
      kind="sensores-linha"
      data={s}
      aside={
        <>
          <Result value={`${ready.filter((c) => c.quality === "good").length} de ${s.sensors.length}`} label="sensores separam bem branco e preto" />
          <Issues issues={sensorIssues(s)} ok="Todos com folga nesta luz." />
          <p className="text-sm">
            Com o Arduino ligado ao computador, o <Link href="/obr/quickbrick/reflectlab" className={textLink()}>ReflectLab</Link> lê os sensores ao vivo.
          </p>
        </>
      }
    >
      <Block title="Onde foi medido" text="A luz muda de um lugar para outro. No evento, copie este diagrama e meça de novo.">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
          <Labeled label="Lugar e luz">
            <ToolInput value={s.place} maxLength={80} placeholder="Laboratório, janela fechada" onChange={(e) => setS((c) => ({ ...c, place: e.target.value }))} />
          </Labeled>
          <Labeled label="Altura do chão">
            <NumberField label="Altura dos sensores em milímetros; vazio se não mediu" suffix="mm" max={100} blank value={s.height || undefined} onChange={(v) => setS((c) => ({ ...c, height: v ?? 0 }))} />
          </Labeled>
        </div>
      </Block>
      <Block
        title="Leituras"
        text="Escreva os valores que aparecem no monitor serial, separados por espaço. Mude o robô de lugar entre uma leitura e outra."
        action={
          <ToolButton variant="primary" icon={<Plus />} disabled={s.sensors.length >= MAX_SENSORS} onClick={() => setS((c) => ({ ...c, sensors: [...c.sensors, { id: uid(), name: "", port: "", white: [], black: [], green: [] }] }))}>
            Adicionar sensor
          </ToolButton>
        }
      >
        {s.sensors.length ? (
          <ul>
            {s.sensors.map((x, i) => {
              const name = sensorName(x, i);
              const c = calibrate(x);
              return (
                <Row key={x.id}>
                  <div className="flex items-end gap-2">
                    <Labeled label="Sensor" className="flex-1">
                      <ToolInput value={x.name} maxLength={40} placeholder={`Sensor ${i + 1}`} onChange={(e) => patch(x.id, { name: e.target.value })} />
                    </Labeled>
                    <Labeled label="Pino" className="w-20">
                      <ToolInput value={x.port} maxLength={12} onChange={(e) => patch(x.id, { port: e.target.value })} />
                    </Labeled>
                    <RowTools name={name} index={i} total={s.sensors.length} onRemove={() => setS((v) => ({ ...v, sensors: v.sensors.filter((y) => y.id !== x.id) }))} />
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {SURFACES.map((f) => (
                      <Labeled key={f.id} label={`${f.label}${x[f.id].length ? `, ${plural(x[f.id].length, "leitura", "leituras")}` : f.id === "green" ? ", se usa" : ""}`}>
                        <Readings label={`${f.label} no ${name}`} value={x[f.id]} onChange={(v) => patch(x.id, { [f.id]: v })} />
                      </Labeled>
                    ))}
                  </div>
                  {c.raw !== null && (
                    <div className="mt-3">
                      <p className="text-sm">
                        Limiar <strong className="tabular-nums">{c.raw}</strong>. {QUALITY[c.quality]}.
                      </p>
                      <SensorStrip sensor={x} />
                    </div>
                  )}
                </Row>
              );
            })}
          </ul>
        ) : (
          <EmptyList>Adicione os sensores na ordem em que estão no robô.</EmptyList>
        )}
      </Block>
      {code && <CodeBlock text="Arduino (C++). Um limiar por sensor: usar o mesmo para todos é o erro mais comum." code={code} />}
      <Block title="Anotações">
        <ToolTextarea aria-label="Anotações" rows={3} maxLength={1000} value={s.notes} onChange={(e) => setS((c) => ({ ...c, notes: e.target.value }))} />
      </Block>
    </EditorLayout>
  );
}
