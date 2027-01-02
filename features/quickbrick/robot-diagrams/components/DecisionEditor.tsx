"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolTextarea, toolButton } from "@/components/kit";
import { decisionIssues, isComplete, MAX_CRITERIA, MAX_OPTIONS, ranking, sanitizeDecision, scoreKey, type Decision } from "../lib/decision";
import { uid } from "../lib/shared";
import { DecisionBars } from "./diagram-views";
import { Block, EditorLayout, Issues, Labeled, RowTools, useDiagram, type EditorProps } from "./ui";

const WEIGHTS = ["1, quase nada", "2, pouco", "3, médio", "4, muito", "5, decisivo"];

export function DecisionEditor({ title, initial, onChange, notebookId }: EditorProps & { notebookId: string }) {
  const [d, setD] = useDiagram(sanitizeDecision, initial, onChange);
  const put = (change: Partial<Decision>) => setD((c) => ({ ...c, ...change }));
  const score = (key: string, v: string) =>
    setD((c) => {
      const scores = { ...c.scores };
      if (v === "") delete scores[key];
      else scores[key] = Number(v);
      return { ...c, scores };
    });
  const drop = (id: string) => (scores: Decision["scores"]) => Object.fromEntries(Object.entries(scores).filter(([k]) => !k.split(":").includes(id)));
  const top = ranking(d);

  return (
    <EditorLayout
      title={title}
      kind="decisao"
      data={d}
      aside={
        <>
          <div>
            <h2 className="mb-3 text-base font-bold">Nota de cada opção</h2>
            <DecisionBars decision={d} />
          </div>
          <Issues issues={decisionIssues(d)} ok="A escolha não muda se um peso subir ou descer 1 ponto." />
          <Link href={`/dashboard/engrena/decisoes/nova?sobre=quickbrick:${notebookId}`} className={toolButton({ className: "w-full" })}>
            Registrar decisão no Engrena
          </Link>
        </>
      }
    >
      <Labeled label="O que a equipe precisa decidir?">
        <ToolInput value={d.question} maxLength={160} placeholder="Qual garra usar na saída 2?" onChange={(e) => put({ question: e.target.value })} />
      </Labeled>

      <Block
        title="Opções"
        action={
          <ToolButton icon={<Plus />} disabled={d.options.length >= MAX_OPTIONS} onClick={() => put({ options: [...d.options, { id: uid(), name: "" }] })}>
            Adicionar opção
          </ToolButton>
        }
      >
        <ul className="grid gap-2 sm:grid-cols-2">
          {d.options.map((o, i) => (
            <li key={o.id} className="flex items-center gap-1">
              <ToolInput className="flex-1" aria-label={`Opção ${i + 1}`} value={o.name} maxLength={60} placeholder={`Opção ${i + 1}`} onChange={(e) => put({ options: d.options.map((x) => (x.id === o.id ? { ...x, name: e.target.value } : x)) })} />
              <RowTools name={o.name || `opção ${i + 1}`} index={i} total={d.options.length} onRemove={() => setD((c) => ({ ...c, options: c.options.filter((x) => x.id !== o.id), scores: drop(o.id)(c.scores) }))} />
            </li>
          ))}
        </ul>
      </Block>

      <Block
        title="Notas"
        text="De 0, péssimo, a 5, ótimo. Decidam os pesos antes de dar as notas."
        action={
          <ToolButton icon={<Plus />} disabled={d.criteria.length >= MAX_CRITERIA} onClick={() => put({ criteria: [...d.criteria, { id: uid(), name: "", weight: 3 }] })}>
            Adicionar critério
          </ToolButton>
        }
      >
        <ul>
          {d.criteria.map((c, i) => (
            <li key={c.id} className="border-b border-base-300 py-3 first:pt-0 last:border-0">
              <div className="flex flex-wrap items-center gap-2">
                <ToolInput className="min-w-0 flex-1" aria-label={`Critério ${i + 1}`} value={c.name} maxLength={60} placeholder="Critério" onChange={(e) => put({ criteria: d.criteria.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)) })} />
                <label className="flex items-center gap-1.5 text-sm max-sm:order-1 max-sm:w-full">
                  Peso
                  <ToolSelectBox className="w-auto" value={c.weight} onChange={(e) => put({ criteria: d.criteria.map((x) => (x.id === c.id ? { ...x, weight: Number(e.target.value) } : x)) })}>
                    {WEIGHTS.map((w, n) => (
                      <option key={w} value={n + 1}>{w}</option>
                    ))}
                  </ToolSelectBox>
                </label>
                <RowTools name={c.name || `critério ${i + 1}`} index={i} total={d.criteria.length} onRemove={() => setD((x) => ({ ...x, criteria: x.criteria.filter((y) => y.id !== c.id), scores: drop(c.id)(x.scores) }))} />
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {d.options.map((o) => {
                  const key = scoreKey(o.id, c.id);
                  return (
                    <label key={o.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate">{o.name || "Sem nome"}</span>
                      <ToolSelectBox className="w-20 shrink-0" aria-label={`Nota de ${o.name || "opção"} em ${c.name || "critério"}`} value={d.scores[key] ?? ""} onChange={(e) => score(key, e.target.value)}>
                        <option value="">Nota</option>
                        {[0, 1, 2, 3, 4, 5].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </ToolSelectBox>
                    </label>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Por que esta?" text={isComplete(d) ? `${top[0].option.name || "A primeira opção"} está na frente. A equipe pode escolher outra, desde que explique.` : undefined}>
        <ToolTextarea aria-label="Motivo da escolha" rows={4} maxLength={1000} value={d.reason} placeholder="O que os testes mostraram e o que pesou na conversa" onChange={(e) => put({ reason: e.target.value })} />
      </Block>
    </EditorLayout>
  );
}
