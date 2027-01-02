"use client";

import { useEffect, useState } from "react";
import { ListOrdered, Plus, Sparkles, Undo2 } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolTextarea } from "@/components/kit";
import { loadSeasonMissions } from "@/lib/data/missions-client";
import { missionsFromRaw, type RawMission } from "@/features/scoring/lib/mission-scoring";
import { bestOrder, bestSet, MATCH_SECONDS, MAX_RUNS, runIssues, runTotals, sanitizeRuns, timeline, type Run } from "../lib/runs";
import { clock, fmt, move, uid } from "../lib/shared";
import { RunBar } from "./diagram-views";
import { Block, EditorLayout, EmptyList, Issues, Labeled, NumberField, Result, Row, RowTools, useDiagram, type EditorProps } from "./ui";

type Option = { id: string; name: string; max: number };

export function RunsEditor({ title, initial, onChange, season }: EditorProps & { season: string }) {
  const [p, setP] = useDiagram(sanitizeRuns, initial, onChange);
  const [missions, setMissions] = useState<Option[]>([]);
  const [undo, setUndo] = useState<Run[] | null>(null);
  const t = runTotals(p.runs);
  const line = timeline(p.runs);
  // Editar depois de reordenar torna o "Desfazer" perigoso: voltaria por cima do que foi escrito.
  const patch = (id: string, change: Partial<Run>) => {
    setUndo(null);
    setP((c) => ({ ...c, runs: c.runs.map((r) => (r.id === id ? { ...r, ...change } : r)) }));
  };

  useEffect(() => {
    let off = false;
    // Sem a lista a equipe ainda escreve as missões à mão.
    loadSeasonMissions<RawMission>(season)
      .then((list) => !off && setMissions(missionsFromRaw(list.filter((m) => /^M\d/.test(m.id ?? ""))).map((m) => ({ id: m.id, name: m.name ?? m.id, max: Number(m.maxPoints) || 0 }))))
      .catch(() => undefined);
    return () => {
      off = true;
    };
  }, [season]);

  const inRun = (r: Run) => new Set(r.missions.split(/[,;]\s*/).map((x) => x.trim()).filter(Boolean));
  const toggle = (r: Run, m: Option) => {
    const now = inRun(r);
    const adding = !now.has(m.id);
    if (adding) now.add(m.id);
    else now.delete(m.id);
    patch(r.id, { missions: [...now].join(", "), points: Math.max(0, r.points + (adding ? m.max : -m.max)) });
  };
  const rearrange = (runs: Run[]) => {
    setUndo(p.runs);
    setP((c) => ({ ...c, runs }));
  };

  return (
    <EditorLayout
      title={title}
      kind="saidas"
      data={p}
      aside={
        <>
          <Result value={fmt(t.expected, 0)} label={`pontos esperados, de ${fmt(t.points, 0)} se tudo der certo`} />
          <Result value={clock(t.seconds)} label={t.seconds > MATCH_SECONDS ? `passa ${clock(t.seconds - MATCH_SECONDS)} dos 2:30` : `de 2:30. Sobram ${clock(MATCH_SECONDS - t.seconds)}`} />
          <Issues issues={runIssues(p)} ok={p.runs.length ? "Tudo cabe no tempo." : "Adicione a primeira saída."} />
        </>
      }
    >
      <Block
        title="Os 2:30"
        action={
          p.runs.length > 1 || undo ? (
            <span className="flex flex-wrap gap-2">
              {undo && (
                <ToolButton
                  icon={<Undo2 />}
                  onClick={() => {
                    setP((c) => ({ ...c, runs: undo }));
                    setUndo(null);
                  }}
                >
                  Desfazer
                </ToolButton>
              )}
              <ToolButton icon={<ListOrdered />} onClick={() => rearrange(bestOrder(p.runs))} title="Primeiro a que rende mais pontos por segundo">
                Ordenar por rendimento
              </ToolButton>
              {t.seconds > MATCH_SECONDS && (
                <ToolButton icon={<Sparkles />} onClick={() => rearrange(bestSet(p.runs))} title="Testa todas as combinações">
                  Ficar com as que cabem
                </ToolButton>
              )}
            </span>
          ) : undefined
        }
      >
        <RunBar runs={p.runs} />
        <p className="mt-1.5 text-sm text-base-content/80">O número é a saída. O listrado é a troca de anexo na base.</p>
      </Block>

      <Block title="Saídas">
        {p.runs.length ? (
          <ol>
            {p.runs.map((r, i) => (
              <Row key={r.id}>
                <div className="flex items-end gap-2">
                  <Labeled label={`${i + 1}ª saída, de ${clock(MATCH_SECONDS - Math.min(MATCH_SECONDS, line[i].start))} a ${clock(Math.max(0, MATCH_SECONDS - line[i].end))}`} className="flex-1">
                    <ToolInput value={r.name} maxLength={60} placeholder="Nome da saída ou do anexo" onChange={(e) => patch(r.id, { name: e.target.value })} />
                  </Labeled>
                  <RowTools name={r.name || `${i + 1}ª saída`} index={i} total={p.runs.length} onMove={(d) => setP((c) => ({ ...c, runs: move(c.runs, i, d) }))} onRemove={() => setP((c) => ({ ...c, runs: c.runs.filter((x) => x.id !== r.id) }))} />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Labeled label="Fora da base">
                    <NumberField label={`Segundos fora da base, ${i + 1}ª saída`} suffix="s" max={MATCH_SECONDS} value={r.seconds} onChange={(v) => patch(r.id, { seconds: v ?? 0 })} />
                  </Labeled>
                  <Labeled label="Troca antes">
                    <NumberField label={`Segundos de troca antes da ${i + 1}ª saída`} suffix="s" max={60} value={r.swap} onChange={(v) => patch(r.id, { swap: v ?? 0 })} />
                  </Labeled>
                  <Labeled label="Pontos">
                    <NumberField label={`Pontos da ${i + 1}ª saída`} max={1000} value={r.points} onChange={(v) => patch(r.id, { points: v ?? 0 })} />
                  </Labeled>
                  <Labeled label="Dá certo">
                    <NumberField label={`Vezes que a ${i + 1}ª saída dá certo`} suffix="%" max={100} value={r.rate} onChange={(v) => patch(r.id, { rate: v ?? 0 })} />
                  </Labeled>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Labeled label="Missões">
                    <ToolInput value={r.missions} maxLength={200} placeholder="M01, M02" onChange={(e) => patch(r.id, { missions: e.target.value })} />
                  </Labeled>
                  <Labeled label="Quem opera">
                    <ToolInput value={r.operator} maxLength={60} onChange={(e) => patch(r.id, { operator: e.target.value })} />
                  </Labeled>
                </div>
                {missions.length > 0 && (
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer font-semibold">Escolher missões da temporada</summary>
                    <p className="mt-1 text-base-content/80">Marcar soma o máximo da missão aos pontos. Ajuste se vocês fazem só parte.</p>
                    <ul className="mt-2 grid gap-x-5 gap-y-1 sm:grid-cols-2">
                      {missions.map((m) => {
                        const elsewhere = p.runs.findIndex((x) => x.id !== r.id && inRun(x).has(m.id));
                        return (
                          <li key={m.id}>
                            <label className="flex items-start gap-2 py-0.5">
                              <ToolCheckbox className="mt-0.5" checked={inRun(r).has(m.id)} onChange={() => toggle(r, m)} />
                              <span>
                                {m.name.replace(" · ", " ")}, {m.max} pontos
                                {elsewhere >= 0 && <span className="text-base-content/75"> (já na {elsewhere + 1}ª)</span>}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                )}
              </Row>
            ))}
          </ol>
        ) : (
          <EmptyList>Uma saída vai de quando o robô deixa a base até voltar.</EmptyList>
        )}
        <ToolButton className="mt-3" variant="primary" icon={<Plus />} disabled={p.runs.length >= MAX_RUNS} onClick={() => setP((c) => ({ ...c, runs: [...c.runs, { id: uid(), name: "", missions: "", points: 0, seconds: 20, swap: c.runs.length ? 5 : 0, rate: 80, operator: "" }] }))}>
          Adicionar saída
        </ToolButton>
      </Block>

      <Block title="Combinado da mesa">
        <ToolTextarea aria-label="Combinado da mesa" rows={3} maxLength={1000} value={p.notes} placeholder="O que pular se atrasar, quem avisa o tempo" onChange={(e) => setP((c) => ({ ...c, notes: e.target.value }))} />
      </Block>
    </EditorLayout>
  );
}
