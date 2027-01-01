"use client";

import { Plus } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox } from "@/components/kit";
import { BEHAVIORS, bestTrial, MAX_TRIALS, pidChart, pidCode, pidIssues, sanitizePid, type Behavior, type Trial } from "../lib/pid";
import { fmt, uid } from "../lib/shared";
import { MetricChart } from "./view-kit";
import { Block, CodeBlock, EditorLayout, EmptyList, Issues, Labeled, NumberField, Result, Row, RowTools, useDiagram, type EditorProps } from "./ui";

const FIELDS = [["kp", "Kp"], ["ki", "Ki"], ["kd", "Kd"], ["speed", "Velocidade"]] as const;

export function PidEditor({ title, initial, onChange }: EditorProps) {
  const [p, setP] = useDiagram(sanitizePid, initial, onChange);
  const best = bestTrial(p);
  const chart = pidChart(p);
  const patch = (id: string, change: Partial<Trial>) => setP((c) => ({ ...c, trials: c.trials.map((t) => (t.id === id ? { ...t, ...change } : t)) }));
  /** A próxima começa com os números da última: quase sempre só um muda. */
  const add = () =>
    setP((c) => {
      const last = c.trials.at(-1);
      return { ...c, trials: [...c.trials, { id: uid(), kp: last?.kp ?? 1, ki: last?.ki ?? 0, kd: last?.kd ?? 0, speed: last?.speed ?? 100, lost: 0, behavior: "bom", note: "" }] };
    });

  return (
    <EditorLayout
      title={title}
      kind="ajuste-pid"
      data={p}
      aside={
        <>
          <Result value={best ? `${fmt(best.seconds!, 2)} s` : "–"} label={best ? `na melhor, a ${p.trials.indexOf(best) + 1}ª: Kp ${fmt(best.kp, 4)}, Ki ${fmt(best.ki, 4)}, Kd ${fmt(best.kd, 4)}` : "Anote o tempo de uma volta completa"} />
          {p.trials.length > 0 && <Issues issues={pidIssues(p)} ok="" />}
        </>
      }
    >
      <Labeled label="Pista">
        <ToolInput value={p.track} maxLength={120} placeholder="Reta, curva de 90° e zigue-zague, sem obstáculo" onChange={(e) => setP((c) => ({ ...c, track: e.target.value }))} />
      </Labeled>
      {p.trials.filter((t) => t.seconds !== undefined).length > 1 && (
        <div className="max-w-xl rounded-xl border border-base-300 bg-base-100 p-5">
          <MetricChart evolution={chart} metric={chart.metrics[0]} />
        </div>
      )}
      <Block
        title="Tentativas"
        text="Mesma pista, mesma bateria carregada, um número por vez."
        action={
          <ToolButton variant="primary" icon={<Plus />} disabled={p.trials.length >= MAX_TRIALS} onClick={add}>
            Adicionar tentativa
          </ToolButton>
        }
      >
        {p.trials.length ? (
          <ol>
            {p.trials.map((t, i) => (
              <Row key={t.id}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">
                    {i + 1}ª tentativa
                    {t === best && ", a melhor"}
                  </h3>
                  <RowTools name={`${i + 1}ª tentativa`} index={i} total={p.trials.length} onRemove={() => setP((c) => ({ ...c, trials: c.trials.filter((x) => x.id !== t.id) }))} />
                </div>
                <div className="mt-1 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {FIELDS.map(([k, label]) => (
                    <Labeled key={k} label={label}>
                      <NumberField label={`${label} da ${i + 1}ª tentativa`} max={100000} value={t[k]} onChange={(v) => patch(t.id, { [k]: v ?? 0 })} />
                    </Labeled>
                  ))}
                  <Labeled label="Volta">
                    <NumberField label={`Tempo da ${i + 1}ª tentativa; vazio se não terminou`} suffix="s" max={3600} blank value={t.seconds} onChange={(v) => setP((c) => ({ ...c, trials: c.trials.map(({ seconds: old, ...x }) => (x.id !== t.id ? (old === undefined ? x : { ...x, seconds: old }) : v ? { ...x, seconds: v } : x)) }))} />
                  </Labeled>
                  <Labeled label="Perdeu">
                    <NumberField label={`Vezes que perdeu a linha na ${i + 1}ª tentativa`} max={99} value={t.lost} onChange={(v) => patch(t.id, { lost: Math.round(v ?? 0) })} />
                  </Labeled>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-[14rem_minmax(0,1fr)]">
                  <Labeled label="O que o robô fez">
                    <ToolSelectBox className="w-full" value={t.behavior} onChange={(e) => patch(t.id, { behavior: e.target.value as Behavior })}>
                      {(Object.keys(BEHAVIORS) as Behavior[]).map((b) => (
                        <option key={b} value={b}>{BEHAVIORS[b].label}</option>
                      ))}
                    </ToolSelectBox>
                  </Labeled>
                  <Labeled label="Observação">
                    <ToolInput value={t.note} maxLength={200} onChange={(e) => patch(t.id, { note: e.target.value })} />
                  </Labeled>
                </div>
              </Row>
            ))}
          </ol>
        ) : (
          <EmptyList>Comece só com Kp, deixando Ki e Kd em zero, até o robô seguir a reta.</EmptyList>
        )}
      </Block>
      {best && <CodeBlock text="Os números da melhor tentativa, em C++." code={pidCode(best)} />}
    </EditorLayout>
  );
}
