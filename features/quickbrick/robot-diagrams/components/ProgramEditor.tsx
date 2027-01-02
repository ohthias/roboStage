"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Segmented, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { allSteps, branches, editList, layoutProgram, MAX_DEPTH, MAX_STEPS, newStep, patchStep, programIssues, pseudocode, sanitizeProgram, STEP_LABEL, type Step, type StepKind } from "../lib/program";
import { move } from "../lib/shared";
import { ProgramView } from "./diagram-views";
import { Block, EditorLayout, Issues, Labeled, RowTools, useDiagram, type EditorProps } from "./ui";

const HINT: Record<StepKind, string> = { acao: "Andar 40 cm para a frente", esperar: "o sensor ver a linha preta", decisao: "tem obstáculo na frente?", repetir: "3 vezes" };
const EDGE: Record<StepKind, string> = { acao: "border-base-content/50", esperar: "border-secondary", decisao: "border-accent", repetir: "border-primary" };

export function ProgramEditor({ title, initial, onChange }: EditorProps) {
  const [p, setP] = useDiagram(sanitizeProgram, initial, onChange);
  const [view, setView] = useState<"desenho" | "texto">("desenho");
  const [active, setActive] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const full = allSteps(p.steps).length >= MAX_STEPS;
  const steps = (change: (list: Step[]) => Step[]) => setP((c) => ({ ...c, steps: change(c.steps) }));
  const text = pseudocode(p);

  const add = (kind: StepKind, parent: string | null, branch: "yes" | "no") => {
    const s = newStep(kind);
    steps((list) => (parent ? editList(list, parent, (l, i) => l.map((x, j) => (j === i ? { ...x, [branch]: [...x[branch], s] } : x))) : [...list, s]));
    requestAnimationFrame(() => document.getElementById(`passo-${s.id}`)?.focus());
  };

  const adders = (parent: string | null, branch: "yes" | "no", depth: number, where: string) => (
    <div className="flex flex-wrap gap-1" role="group" aria-label={`Adicionar ${where}`}>
      {(Object.keys(STEP_LABEL) as StepKind[])
        .filter((k) => depth < MAX_DEPTH || k === "acao" || k === "esperar")
        .map((k) => (
          <ToolButton key={k} size="xs" variant="ghost" disabled={full} onClick={() => add(k, parent, branch)}>
            + {STEP_LABEL[k]}
          </ToolButton>
        ))}
    </div>
  );

  const render = (list: Step[], depth: number) => (
    <ol className="space-y-2">
      {list.map((s, i) => (
        <li key={s.id} className={cn("border-l-[3px] pl-3", EDGE[s.kind])}>
          <div className="flex items-center gap-2">
            <label htmlFor={`passo-${s.id}`} className="w-20 shrink-0 text-sm font-semibold max-sm:w-14">
              {STEP_LABEL[s.kind]}
            </label>
            <ToolInput id={`passo-${s.id}`} className="min-w-0 flex-1" value={s.text} maxLength={160} placeholder={HINT[s.kind]} onFocus={() => setActive(s.id)} onBlur={() => setActive(null)} onChange={(e) => steps((l) => patchStep(l, s.id, { text: e.target.value }))} />
            <RowTools name={s.text || STEP_LABEL[s.kind]} index={i} total={list.length} onMove={(d) => steps((l) => editList(l, s.id, (x, j) => move(x, j, d)))} onRemove={() => steps((l) => editList(l, s.id, (x, j) => x.filter((_, k) => k !== j)))} />
          </div>
          {branches(s).map((b) => {
            const name = s.kind === "repetir" ? "Dentro da repetição" : b === "yes" ? "Se sim" : "Se não";
            return (
              <div key={b} className="mt-2 pl-2 sm:pl-5">
                <p className="mb-1.5 text-sm font-semibold text-base-content/80">{name}</p>
                {render(s[b], depth + 1)}
                <div className={cn(s[b].length > 0 && "mt-1.5")}>{adders(s.id, b, depth + 1, `${name.toLowerCase()} de ${s.text || STEP_LABEL[s.kind]}`)}</div>
              </div>
            );
          })}
        </li>
      ))}
    </ol>
  );

  return (
    <EditorLayout title={title} kind="programa" data={p} aside={<Issues issues={programIssues(p)} ok="Todo passo tem texto e as repetições têm saída." />}>
      <div className="grid gap-8 2xl:grid-cols-2">
        <Block title="Passos">
          <Labeled label="O programa começa com" className="mb-4 max-w-sm">
            <ToolInput value={p.start} maxLength={80} onChange={(e) => setP((c) => ({ ...c, start: e.target.value }))} />
          </Labeled>
          {render(p.steps, 1)}
          <div className="mt-3 border-t border-base-300 pt-3">{adders(null, "yes", 1, "no fim do programa")}</div>
        </Block>
        <Block
          title="Como fica"
          action={
            <span className="flex items-center gap-2">
              {view === "texto" && (
                <ToolButton
                  icon={copied ? <Check /> : <Copy />}
                  onClick={async () => {
                    await navigator.clipboard.writeText(text).catch(() => undefined);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  {copied ? "Copiado" : "Copiar"}
                </ToolButton>
              )}
              <Segmented label="Ver como" value={view} onChange={setView} options={[{ value: "desenho", label: "Fluxograma" }, { value: "texto", label: "Pseudocódigo" }]} />
            </span>
          }
        >
          <div className="max-h-[75vh] overflow-auto rounded-xl border border-base-300 bg-base-100 p-4" tabIndex={0} role="group" aria-label="Resultado do programa">
            {view === "desenho" ? <ProgramView chart={layoutProgram(p)} active={active} /> : <pre className="font-mono text-[13px] leading-relaxed">{text}</pre>}
          </div>
        </Block>
      </div>
    </EditorLayout>
  );
}
