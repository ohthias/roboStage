"use client";

import { useState } from "react";
import { Box, Download, Plus } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { useToast } from "@/components/providers/ToastContext";
import { ToolCheckbox, ToolSpinner } from "@/components/kit";
import { countLdraw, MAX_PARTS, mergeCount, partsCsv, partTotals, sanitizeParts, type Part } from "../lib/parts";
import { fmt, plural, uid } from "../lib/shared";
import { money } from "./diagram-views";
import { Block, EditorLayout, EmptyList, Issues, Labeled, NumberField, Result, Row, RowTools, useDiagram, type EditorProps } from "./ui";

const PAGE = 40;

export function PartsEditor({ title, initial, onChange, notebookId, hasStudio }: EditorProps & { notebookId: string; hasStudio: boolean }) {
  const [p, setP] = useDiagram(sanitizeParts, initial, onChange);
  const { addToast } = useToast();
  const [reading, setReading] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const t = partTotals(p);
  const patch = (id: string, change: Partial<Part>) => setP((c) => ({ ...c, parts: c.parts.map((x) => (x.id === id ? { ...x, ...change } : x)) }));
  const q = query.trim().toLowerCase();
  const found = p.parts.filter((x) => (!q || `${x.name} ${x.code}`.toLowerCase().includes(q)) && (!onlyMissing || x.qty > x.have));

  const fromStudio = async () => {
    setReading(true);
    try {
      const res = await fetch(`/api/quickbrick/modelo/${notebookId}`);
      const body = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !body.text) throw new Error(body.error ?? "O arquivo não abriu.");
      const count = countLdraw(body.text);
      if (!count.length) throw new Error("O arquivo não tem peças que dê para contar.");
      const { list, skipped } = mergeCount(p, count);
      setP(list);
      addToast(`${plural(count.reduce((s, c) => s + c.qty, 0), "peça contada", "peças contadas")} no modelo.${skipped ? ` ${plural(skipped, "tipo ficou", "tipos ficaram")} de fora: a lista vai até ${MAX_PARTS}.` : ""}`, "success");
    } catch (e) {
      addToast(e instanceof Error ? e.message : "O arquivo não abriu.", "error");
    } finally {
      setReading(false);
    }
  };
  const csv = () => {
    const a = document.createElement("a");
    // O BOM faz o Excel ler os acentos.
    a.href = URL.createObjectURL(new Blob(["\ufeff", partsCsv(p)], { type: "text/csv;charset=utf-8" }));
    a.download = "lista-de-pecas.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <EditorLayout
      title={title}
      kind="pecas"
      data={p}
      aside={
        <>
          <Result value={fmt(t.pieces, 0)} label={`${t.pieces === 1 ? "peça" : "peças"}, de ${plural(p.parts.length, "tipo", "tipos")}`} />
          {t.mass > 0 && <Result value={`${fmt(t.mass, 0)} g`} label={t.noMass ? `sem contar ${plural(t.noMass, "tipo", "tipos")} que não ${t.noMass === 1 ? "tem" : "têm"} massa` : "de massa"} />}
          {t.price > 0 && <Result value={money(t.price)} label={t.toBuy ? `no total. Falta comprar ${money(t.toBuy)}` : "no total"} />}
          <Labeled label="Massa máxima do robô">
            <NumberField label="Massa máxima do robô em gramas; vazio sem limite" suffix="g" blank value={p.maxMass || undefined} onChange={(v) => setP((c) => ({ ...c, maxMass: v ?? 0 }))} />
          </Labeled>
          <Issues
            issues={[
              ...(p.maxMass && t.mass > p.maxMass ? [{ id: "massa", level: "error" as const, text: `Passa ${fmt(t.mass - p.maxMass, 0)} g do limite.` }] : []),
              ...(t.missing ? [{ id: "falta", level: "warning" as const, text: `${plural(t.missing, "peça falta", "peças faltam")}. Use “Só o que falta” para ver.` }] : []),
            ]}
            ok={p.parts.length ? "Vocês têm tudo que a lista pede." : "A lista está vazia."}
          />
          {p.parts.length > 0 && (
            <ToolButton icon={<Download />} onClick={csv} className="w-full">
              Baixar planilha
            </ToolButton>
          )}
        </>
      }
    >
      <Block
        title="Peças"
        text={hasStudio ? "Contar de novo atualiza a quantidade e mantém o que vocês escreveram." : "Com o arquivo do Studio 2.0 no caderno, a contagem sai sozinha."}
        action={
          <span className="flex flex-wrap gap-2">
            {hasStudio && (
              <ToolButton icon={reading ? <ToolSpinner size="xs" /> : <Box />} disabled={reading} onClick={() => void fromStudio()}>
                {reading ? "Contando…" : "Contar pelo modelo 3D"}
              </ToolButton>
            )}
            <ToolButton
              variant="primary"
              icon={<Plus />}
              disabled={p.parts.length >= MAX_PARTS}
              onClick={() => {
                setQuery("");
                setOnlyMissing(false);
                setP((c) => ({ ...c, parts: [{ id: uid(), name: "", code: "", qty: 1, have: 0, mass: 0, price: 0 }, ...c.parts] }));
              }}
            >
              Adicionar peça
            </ToolButton>
          </span>
        }
      >
        {p.parts.length > 5 && (
          <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <ToolInput className="w-64 max-w-full" type="search" aria-label="Procurar peça" placeholder="Procurar por nome ou código" value={query} onChange={(e) => setQuery(e.target.value)} />
            <label className="flex items-center gap-2 text-sm">
              <ToolCheckbox checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} /> Só o que falta
            </label>
          </div>
        )}
        {!p.parts.length ? (
          <EmptyList>Some motores, sensores, placa, bateria e o que mais o robô leva.</EmptyList>
        ) : !found.length ? (
          <EmptyList>Nenhuma peça com esse filtro.</EmptyList>
        ) : (
          <ul>
            {found.slice(0, limit).map((x, i) => {
              const name = x.name || x.code || "peça sem nome";
              return (
                <Row key={x.id}>
                  <div className="flex items-end gap-2">
                    <Labeled label="Peça" className="flex-1">
                      <ToolInput value={x.name} maxLength={100} onChange={(e) => patch(x.id, { name: e.target.value })} />
                    </Labeled>
                    <Labeled label="Código" className="w-28">
                      <ToolInput value={x.code} maxLength={40} onChange={(e) => patch(x.id, { code: e.target.value })} />
                    </Labeled>
                    <RowTools name={name} index={i} total={found.length} onRemove={() => setP((c) => ({ ...c, parts: c.parts.filter((y) => y.id !== x.id) }))} />
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Labeled label="Usa">
                      <NumberField label={`Usa: ${name}`} max={9999} value={x.qty} onChange={(v) => patch(x.id, { qty: Math.round(v ?? 0) })} />
                    </Labeled>
                    <Labeled label={x.qty > x.have ? `Tem (faltam ${x.qty - x.have})` : "Tem"}>
                      <NumberField label={`Tem: ${name}`} max={9999} value={x.have} onChange={(v) => patch(x.id, { have: Math.round(v ?? 0) })} />
                    </Labeled>
                    <Labeled label="Massa, cada">
                      <NumberField label={`Massa de ${name}`} suffix="g" max={100000} blank value={x.mass || undefined} onChange={(v) => patch(x.id, { mass: v ?? 0 })} />
                    </Labeled>
                    <Labeled label="Preço, cada">
                      <NumberField label={`Preço de ${name}`} suffix="R$" blank value={x.price || undefined} onChange={(v) => patch(x.id, { price: v ?? 0 })} />
                    </Labeled>
                  </div>
                </Row>
              );
            })}
          </ul>
        )}
        {found.length > limit && (
          <ToolButton className="mt-3" onClick={() => setLimit((l) => l + PAGE)}>
            Mostrar mais {Math.min(PAGE, found.length - limit)} de {found.length - limit}
          </ToolButton>
        )}
      </Block>
    </EditorLayout>
  );
}
