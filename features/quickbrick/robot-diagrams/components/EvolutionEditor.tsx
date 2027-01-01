"use client";

import { Plus } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox } from "@/components/kit";
import { MAX_ENTRIES, MAX_METRICS, sanitizeEvolution, trendOf, trendText, type Entry, type Metric } from "../lib/evolution";
import { move, uid } from "../lib/shared";
import { MetricChart } from "./view-kit";
import { Block, EditorLayout, EmptyList, Labeled, NumberField, Row, RowTools, useDiagram, type EditorProps } from "./ui";

export function EvolutionEditor({ title, initial, onChange }: EditorProps) {
  const [e, setE] = useDiagram(sanitizeEvolution, initial, onChange);
  const metric = (id: string, change: Partial<Metric>) => setE((c) => ({ ...c, metrics: c.metrics.map((m) => (m.id === id ? { ...m, ...change } : m)) }));
  const entry = (id: string, change: Partial<Entry>) => setE((c) => ({ ...c, entries: c.entries.map((x) => (x.id === id ? { ...x, ...change } : x)) }));
  const value = (x: Entry, id: string, v: number | undefined) => {
    const values = { ...x.values };
    if (v === undefined) delete values[id];
    else values[id] = v;
    entry(x.id, { values });
  };
  const shown = e.metrics.flatMap((m) => {
    const t = trendOf(e, m);
    return t ? [{ m, t }] : [];
  });

  return (
    <EditorLayout
      title={title}
      kind="evolucao"
      data={e}
      aside={
        <div role="status">
          <h2 className="text-base font-bold">Do começo até agora</h2>
          {shown.length ? (
            <ul className="mt-2 space-y-2.5 text-sm">
              {shown.map(({ m, t }) => (
                <li key={m.id}>
                  <span className="block font-semibold">{m.name || "Medida"}</span>
                  {trendText(m, t)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-base-content/80">Anote a mesma medida em duas versões para ver a mudança.</p>
          )}
        </div>
      }
    >
      {shown.length > 0 && (
        <div className="grid gap-x-8 gap-y-6 rounded-xl border border-base-300 bg-base-100 p-5 md:grid-cols-2">
          {shown.map(({ m }) => (
            <MetricChart key={m.id} evolution={e} metric={m} />
          ))}
        </div>
      )}

      <Block
        title="Versões medidas"
        text="Deixe em branco o que não mediu. Zero é uma medida."
        action={
          <ToolButton variant="primary" icon={<Plus />} disabled={e.entries.length >= MAX_ENTRIES} onClick={() => setE((c) => ({ ...c, entries: [...c.entries, { id: uid(), label: `Versão ${c.entries.length + 1}`, date: "", change: "", values: {} }] }))}>
            Adicionar versão
          </ToolButton>
        }
      >
        {e.entries.length ? (
          <ol>
            {e.entries.map((x, i) => (
              <Row key={x.id}>
                <div className="flex flex-wrap items-end gap-2">
                  <Labeled label="Versão" className="min-w-40 flex-1">
                    <ToolInput value={x.label} maxLength={60} onChange={(ev) => entry(x.id, { label: ev.target.value })} />
                  </Labeled>
                  <Labeled label="Data">
                    <ToolInput type="date" value={x.date} onChange={(ev) => entry(x.id, { date: ev.target.value })} />
                  </Labeled>
                  <RowTools name={x.label || `versão ${i + 1}`} index={i} total={e.entries.length} onMove={(d) => setE((c) => ({ ...c, entries: move(c.entries, i, d) }))} onRemove={() => setE((c) => ({ ...c, entries: c.entries.filter((y) => y.id !== x.id) }))} />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {e.metrics.map((m) => (
                    <Labeled key={m.id} label={m.name || "Medida"}>
                      <NumberField label={`${m.name} em ${x.label}`} suffix={m.unit || undefined} min={-1e6} blank value={x.values[m.id]} onChange={(v) => value(x, m.id, v)} />
                    </Labeled>
                  ))}
                </div>
                <Labeled label="O que mudou" className="mt-2">
                  <ToolInput value={x.change} maxLength={300} placeholder="Garra com engrenagem 12:36" onChange={(ev) => entry(x.id, { change: ev.target.value })} />
                </Labeled>
              </Row>
            ))}
          </ol>
        ) : (
          <EmptyList>Adicione a primeira versão e o que vocês mediram nela.</EmptyList>
        )}
      </Block>

      <Block
        title="Medidas"
        action={
          <ToolButton icon={<Plus />} disabled={e.metrics.length >= MAX_METRICS} onClick={() => setE((c) => ({ ...c, metrics: [...c.metrics, { id: uid(), name: "", unit: "", better: "maior" }] }))}>
            Adicionar medida
          </ToolButton>
        }
      >
        <ul>
          {e.metrics.map((m, i) => (
            <Row key={m.id} className="flex flex-wrap items-center gap-2">
              <ToolInput className="min-w-40 flex-1" aria-label={`Medida ${i + 1}`} value={m.name} maxLength={40} placeholder="Medida" onChange={(ev) => metric(m.id, { name: ev.target.value })} />
              <ToolInput className="w-24" aria-label={`Unidade de ${m.name || "medida"}`} value={m.unit} maxLength={12} placeholder="Unidade" onChange={(ev) => metric(m.id, { unit: ev.target.value })} />
              <ToolSelectBox className="w-auto" aria-label={`O que é melhor em ${m.name || "medida"}`} value={m.better} onChange={(ev) => metric(m.id, { better: ev.target.value as Metric["better"] })}>
                <option value="maior">Maior é melhor</option>
                <option value="menor">Menor é melhor</option>
              </ToolSelectBox>
              <RowTools name={m.name || `medida ${i + 1}`} index={i} total={e.metrics.length} onRemove={() => setE((c) => sanitizeEvolution({ ...c, metrics: c.metrics.filter((y) => y.id !== m.id) }))} />
            </Row>
          ))}
        </ul>
      </Block>
    </EditorLayout>
  );
}
