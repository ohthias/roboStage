"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolTextarea, toolButton } from "@/components/kit";
import { MAX_CUES, sanitizeScript, scriptIssues, scriptTimes, SHOW_MAX, SHOW_MIN, STAGE_MAX, type Cue } from "../lib/art-script";
import { clock, move, uid } from "../lib/shared";
import { CueBar } from "./league-views";
import { Block, EditorLayout, EmptyList, Issues, Labeled, NumberField, Result, Row, RowTools, useDiagram, type EditorProps } from "./ui";

export function ScriptEditor({ title, initial, onChange }: EditorProps) {
  const [s, setS] = useDiagram(sanitizeScript, initial, onChange);
  const t = scriptTimes(s);
  const patch = (id: string, change: Partial<Cue>) => setS((c) => ({ ...c, cues: c.cues.map((x) => (x.id === id ? { ...x, ...change } : x)) }));

  return (
    <EditorLayout
      title={title}
      kind="roteiro-artistica"
      data={s}
      aside={
        <>
          <Result value={clock(t.show)} label={`de apresentação. O manual pede de ${clock(SHOW_MIN)} a ${clock(SHOW_MAX)}`} />
          <Result value={clock(t.stage)} label={`no palco, de ${clock(STAGE_MAX)}, com montagem e desmontagem`} />
          <Issues issues={scriptIssues(s)} ok={s.cues.length ? "Dentro do tempo e com os quatro recursos em cena." : "Crie a primeira cena."} />
          <Link href="/obr/timers/artistica" className={toolButton({ className: "w-full" })}>
            Ensaiar com o cronômetro
          </Link>
        </>
      }
    >
      <Block title="Ideia">
        <Labeled label="Tema">
          <ToolInput value={s.theme} maxLength={160} placeholder="A história em uma frase" onChange={(e) => setS((c) => ({ ...c, theme: e.target.value }))} />
        </Labeled>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {s.features.map((f, i) => (
            <Labeled key={i} label={`Recurso ${i + 1}`}>
              <ToolInput value={f} maxLength={120} placeholder="Ação que dá para ver: reconhece um gesto" onChange={(e) => setS((c) => ({ ...c, features: c.features.map((x, j) => (j === i ? e.target.value : x)) }))} />
            </Labeled>
          ))}
        </div>
      </Block>

      <Block title="Cenas">
        <CueBar script={s} />
        <p className="mb-5 mt-1.5 text-sm text-base-content/80">A barra tem {clock(SHOW_MAX)}. R1 a R4 são os recursos.</p>
        {s.cues.length ? (
          <ol>
            {s.cues.map((c, i) => (
              <Row key={c.id}>
                <div className="flex items-end gap-2">
                  <Labeled label={`Cena ${i + 1}, de ${clock(t.cues[i].start)} a ${clock(t.cues[i].end)}`} className="flex-1">
                    <ToolInput value={c.title} maxLength={80} onChange={(e) => patch(c.id, { title: e.target.value })} />
                  </Labeled>
                  <RowTools name={c.title || `cena ${i + 1}`} index={i} total={s.cues.length} onMove={(d) => setS((x) => ({ ...x, cues: move(x.cues, i, d) }))} onRemove={() => setS((x) => ({ ...x, cues: x.cues.filter((y) => y.id !== c.id) }))} />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Labeled label="Duração">
                    <NumberField label={`Duração da cena ${i + 1}`} suffix="s" max={SHOW_MAX} value={c.seconds} onChange={(v) => patch(c.id, { seconds: v ?? 0 })} />
                  </Labeled>
                  <Labeled label="Mostra o recurso">
                    <ToolSelectBox className="w-full" value={c.feature} onChange={(e) => patch(c.id, { feature: Number(e.target.value) })}>
                      <option value={0}>Nenhum</option>
                      {s.features.map((f, n) => (
                        <option key={n} value={n + 1}>{n + 1}{f && `: ${f}`}</option>
                      ))}
                    </ToolSelectBox>
                  </Labeled>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {([["robots", "Robôs"], ["people", "Pessoas"], ["media", "Som, luz e tela"]] as const).map(([k, label]) => (
                    <Labeled key={k} label={label}>
                      <ToolTextarea rows={2} maxLength={200} value={c[k]} onChange={(e) => patch(c.id, { [k]: e.target.value })} />
                    </Labeled>
                  ))}
                </div>
              </Row>
            ))}
          </ol>
        ) : (
          <EmptyList>Cada cena diz o que os robôs, as pessoas e a música fazem ao mesmo tempo.</EmptyList>
        )}
        <ToolButton className="mt-3" variant="primary" icon={<Plus />} disabled={s.cues.length >= MAX_CUES} onClick={() => setS((c) => ({ ...c, cues: [...c.cues, { id: uid(), title: "", seconds: 20, robots: "", people: "", media: "", feature: 0 }] }))}>
          Adicionar cena
        </ToolButton>
      </Block>

      <Block title="Antes, depois e se falhar">
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <Labeled label="Montagem">
            <NumberField label="Segundos de montagem" suffix="s" max={STAGE_MAX} value={s.setup} onChange={(v) => setS((c) => ({ ...c, setup: v ?? 0 }))} />
          </Labeled>
          <Labeled label="Desmontagem">
            <NumberField label="Segundos de desmontagem" suffix="s" max={STAGE_MAX} value={s.teardown} onChange={(v) => setS((c) => ({ ...c, teardown: v ?? 0 }))} />
          </Labeled>
        </div>
        <Labeled label="Se algo falhar" className="mt-3">
          <ToolTextarea rows={3} maxLength={1000} value={s.plan} placeholder="De qual cena retomar, quem avisa em voz alta" onChange={(e) => setS((c) => ({ ...c, plan: e.target.value }))} />
        </Labeled>
      </Block>
    </EditorLayout>
  );
}
