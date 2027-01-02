"use client";

import { Segmented, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolSelectBox, ToolTextarea } from "@/components/kit";
import { FIELD_COUNTS } from "@/features/leagues/ftc/lib/biobuzz";
import { applyPreset, PHASES, PRESETS, ROLES, scorePlan, type PresetKey, type RobotPlan, type Role, type StrategyPlan } from "@/features/leagues/ftc/lib/strategy";
import { bonusNames, matchIssues, robotName, sanitizeMatch } from "../lib/ftc-match";
import { Block, EditorLayout, Issues, Labeled, NumberField, Result, useDiagram, type EditorProps } from "./ui";

const GOALS = [
  ["tips", "TIPs", 20],
  ["cell", "Na CELL no fim", 40],
  ["flower", "Em FLOWER", 40],
  ["bottomNectar", "NECTAR mais baixo", FIELD_COUNTS.flowers],
  ["garden", "No GARDEN", 40],
] as const;

export function MatchPlanEditor({ title, initial, onChange }: EditorProps) {
  const [p, setP] = useDiagram(sanitizeMatch, initial, onChange);
  const s = scorePlan(p);
  const bonus = bonusNames(p);
  const put = (change: Partial<StrategyPlan>) => setP((c) => ({ ...c, ...change }));
  const robot = (i: number, change: Partial<RobotPlan>) => setP((c) => ({ ...c, robots: c.robots.map((r, j) => (j === i ? { ...r, ...change } : r)) as StrategyPlan["robots"] }));

  return (
    <EditorLayout
      title={title}
      kind="partida-ftc"
      data={p}
      aside={
        <>
          <Result value={s.total} label={`pontos estimados: ${s.auto} no AUTO e ${s.teleop} no TELEOP`} />
          <Result value={`${s.rp.bonus} RP`} label={bonus.length ? `de bônus: ${bonus.join(", ")}` : "de bônus"} />
          <Issues issues={matchIssues(p)} ok="Os dois têm função e o plano fecha os bônus." />
        </>
      }
    >
      <Block title="Partida">
        <div className="flex flex-wrap items-end gap-3">
          <Labeled label="Número" className="w-28">
            <ToolInput value={p.match} maxLength={20} placeholder="Q12" onChange={(e) => put({ match: e.target.value })} />
          </Labeled>
          <Segmented label="Aliança" value={p.alliance} onChange={(alliance) => put({ alliance })} options={[{ value: "red", label: "Vermelha" }, { value: "blue", label: "Azul" }]} />
          <Labeled label="FLOWERS nossas no fim" className="w-44">
            <NumberField label="FLOWERS da aliança no fim" max={FIELD_COUNTS.flowers} value={p.flowersOwned} onChange={(v) => put({ flowersOwned: Math.round(v ?? 0) })} />
          </Labeled>
          <Labeled label="POLLEN que sobra em cada" className="w-44">
            <NumberField label="POLLEN que sobra em cada FLOWER" max={4} value={p.pollenPerFlower} onChange={(v) => put({ pollenPerFlower: Math.round(v ?? 0) })} />
          </Labeled>
          <Labeled label="Adversário deve fazer" className="w-44">
            <NumberField label="Pontos esperados do adversário; vazio se não souber" suffix="pts" max={999} blank value={p.opponent} onChange={(v) => setP(({ opponent: _old, ...c }) => (v === undefined ? c : { ...c, opponent: Math.round(v) }))} />
          </Labeled>
        </div>
        <div className="mt-4">
          <p className="text-sm font-semibold">Começar de uma ideia pronta</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {(Object.keys(PRESETS) as PresetKey[]).map((k) => (
              <ToolButton key={k} title={PRESETS[k].description} onClick={() => setP((c) => sanitizeMatch(applyPreset(c, k)))}>
                {PRESETS[k].label}
              </ToolButton>
            ))}
          </div>
        </div>
      </Block>

      <div className="grid gap-x-10 gap-y-9 md:grid-cols-2">
        {p.robots.map((r, i) => (
          <Block key={i} title={robotName(p, i)}>
            <Labeled label="Equipe">
              <ToolInput value={r.team} maxLength={40} placeholder="Número ou nome" onChange={(e) => robot(i, { team: e.target.value })} />
            </Labeled>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold">AUTO</legend>
              <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                {([["autoLeave", "LEAVE"], ["autoPark", "PARK"]] as const).map(([k, label]) => (
                  <label key={k} className="flex min-h-9 items-center gap-2">
                    <ToolCheckbox checked={r[k]} onChange={(e) => robot(i, { [k]: e.target.checked })} />
                    {label}
                  </label>
                ))}
                <label className="flex items-center gap-2">
                  TIPs
                  <NumberField className="w-16" label={`TIPs no AUTO, ${robotName(p, i)}`} max={9} value={r.autoTips} onChange={(v) => robot(i, { autoTips: Math.round(v ?? 0) })} />
                </label>
              </div>
            </fieldset>
            <div className="mt-4 space-y-2">
              {PHASES.map((ph) => (
                <Labeled key={ph.key} label={`${ph.label}, de ${ph.time.replace(" → ", " a ")}`}>
                  <ToolSelectBox className="w-full" value={r.roles[ph.key]} onChange={(e) => robot(i, { roles: { ...r.roles, [ph.key]: e.target.value as Role } })}>
                    {(Object.keys(ROLES) as Role[]).map((k) => (
                      <option key={k} value={k}>{ROLES[k].label}</option>
                    ))}
                  </ToolSelectBox>
                </Labeled>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {GOALS.map(([k, label, max]) => (
                <Labeled key={k} label={label}>
                  <NumberField label={`${label}, ${robotName(p, i)}`} max={max} value={r[k]} onChange={(v) => robot(i, { [k]: Math.round(v ?? 0) })} />
                </Labeled>
              ))}
              <label className="flex items-center gap-2 self-end py-2 text-sm">
                <ToolCheckbox checked={r.park} onChange={(e) => robot(i, { park: e.target.checked })} />
                PARK no fim
              </label>
            </div>
          </Block>
        ))}
      </div>

      <Block title="Combinado">
        <ToolTextarea aria-label="Combinado" rows={3} maxLength={1000} value={p.notes} placeholder="Quem coleta de qual lado, quem avisa 1:00" onChange={(e) => put({ notes: e.target.value })} />
      </Block>
    </EditorLayout>
  );
}
