"use client";

import { useState } from "react";
import { Flag, Plus, Undo2 } from "lucide-react";
import { Segmented, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { ToolCheckbox, ToolProgress } from "@/components/kit";
import { finish, forgotten, MAX_GROUPS, MAX_ITEMS, progress, sanitizeChecklist, type CheckGroup, type Checklist } from "../lib/checklist";
import { move, plural, uid } from "../lib/shared";
import { Block, EditorLayout, EmptyList, RowTools, useDiagram, type EditorProps } from "./ui";

const when = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

export function ChecklistEditor({ title, initial, onChange }: EditorProps) {
  const [c, setC] = useDiagram(sanitizeChecklist, initial, onChange);
  const [mode, setMode] = useState<"conferir" | "editar">("conferir");
  // Um toque a mais em "Fechar rodada" apagaria as marcas da mesa.
  const [before, setBefore] = useState<Checklist | null>(null);
  const { done, total } = progress(c);
  const often = forgotten(c);
  const group = (id: string, change: (g: CheckGroup) => CheckGroup) => setC((x) => ({ ...x, groups: x.groups.map((g) => (g.id === id ? change(g) : g)) }));

  return (
    <EditorLayout
      title={title}
      kind="checklist"
      data={c}
      aside={
        <>
          <div role="status">
            <p className="text-3xl font-black tracking-tight tabular-nums">
              {done} de {total}
            </p>
            <ToolProgress className="mt-2" aria-label="Itens conferidos" value={done} max={Math.max(1, total)} tone={total > 0 && done === total ? "success" : "primary"} />
            <p className="mt-2 text-sm text-base-content/80">{total > 0 && done === total ? "Tudo conferido. Pode ir para a mesa." : `${plural(total - done, "item falta", "itens faltam")}.`}</p>
          </div>
          <ToolButton variant="primary" icon={<Flag />} className="w-full" disabled={!total} onClick={() => {
              setBefore(c);
              setC(finish(c));
            }}>
            Fechar rodada
          </ToolButton>
          {before && done === 0 && (
            <ToolButton icon={<Undo2 />} className="w-full" onClick={() => {
              setC(before);
              setBefore(null);
            }}>
              Desfazer
            </ToolButton>
          )}
          <p className="text-sm text-base-content/80">Guarda o que ficou sem marcar e limpa a lista para a próxima.</p>
          {often.length > 0 && (
            <div>
              <h2 className="text-base font-bold">Mais esquecidos</h2>
              <ul className="mt-1 space-y-1 text-sm">
                {often.slice(0, 5).map((f) => (
                  <li key={f.text}>
                    {f.text}, {f.times} vezes
                  </li>
                ))}
              </ul>
            </div>
          )}
          {c.history.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-bold">Últimas rodadas</summary>
              <ul className="mt-1 space-y-1">
                {c.history.map((h) => (
                  <li key={h.id}>
                    {when.format(new Date(h.at)).replace(/\./g, "")}: {h.missed.length ? `faltou ${h.missed.join(", ")}` : "tudo conferido"}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      }
    >
      <Segmented label="Modo" value={mode} onChange={setMode} options={[{ value: "conferir", label: "Conferir" }, { value: "editar", label: "Editar lista" }]} />
      {!c.groups.length && <EmptyList>Lista vazia. Vá em “Editar lista” e crie o primeiro grupo.</EmptyList>}
      {c.groups.map((g, gi) =>
        mode === "conferir" ? (
          <Block key={g.id} title={g.title || "Sem nome"}>
            <ul className="divide-y divide-base-300 overflow-hidden rounded-xl border border-base-300 bg-base-100">
              {g.items.map((i) => (
                <li key={i.id}>
                  {/* Linha inteira clicável: na mesa se marca com o polegar. */}
                  <label className={cn("flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2.5 text-base", i.done && "bg-success/10")}>
                    <ToolCheckbox className="scale-125" checked={i.done} onChange={(e) => group(g.id, (x) => ({ ...x, items: x.items.map((y) => (y.id === i.id ? { ...y, done: e.target.checked } : y)) }))} />
                    {i.text || "Sem texto"}
                  </label>
                </li>
              ))}
              {!g.items.length && <li className="px-4 py-3 text-sm text-base-content/80">Grupo sem itens.</li>}
            </ul>
          </Block>
        ) : (
          <section key={g.id} aria-label={g.title || `Grupo ${gi + 1}`}>
            <div className="mb-2 flex items-center gap-2">
              <ToolInput className="max-w-xs flex-1 font-bold" aria-label={`Nome do grupo ${gi + 1}`} value={g.title} maxLength={60} placeholder="Nome do grupo" onChange={(e) => group(g.id, (x) => ({ ...x, title: e.target.value }))} />
              <RowTools name={g.title || `grupo ${gi + 1}`} index={gi} total={c.groups.length} onMove={(d) => setC((x) => ({ ...x, groups: move(x.groups, gi, d) }))} onRemove={() => setC((x) => ({ ...x, groups: x.groups.filter((y) => y.id !== g.id) }))} />
            </div>
            <ul className="space-y-1.5 pl-3">
              {g.items.map((i, n) => (
                <li key={i.id} className="flex items-center gap-2">
                  <ToolInput className="min-w-0 flex-1" aria-label={`Item ${n + 1} de ${g.title}`} value={i.text} maxLength={160} onChange={(e) => group(g.id, (x) => ({ ...x, items: x.items.map((y) => (y.id === i.id ? { ...y, text: e.target.value } : y)) }))} />
                  <RowTools name={i.text || `item ${n + 1}`} index={n} total={g.items.length} onMove={(d) => group(g.id, (x) => ({ ...x, items: move(x.items, n, d) }))} onRemove={() => group(g.id, (x) => ({ ...x, items: x.items.filter((y) => y.id !== i.id) }))} />
                </li>
              ))}
            </ul>
            <ToolButton size="xs" variant="ghost" icon={<Plus />} className="ml-3 mt-1" disabled={g.items.length >= MAX_ITEMS} onClick={() => group(g.id, (x) => ({ ...x, items: [...x.items, { id: uid(), text: "", done: false }] }))}>
              Adicionar item
            </ToolButton>
          </section>
        ),
      )}
      {mode === "editar" && (
        <ToolButton icon={<Plus />} disabled={c.groups.length >= MAX_GROUPS} onClick={() => setC((x) => ({ ...x, groups: [...x.groups, { id: uid(), title: "", items: [] }] }))}>
          Adicionar grupo
        </ToolButton>
      )}
    </EditorLayout>
  );
}
