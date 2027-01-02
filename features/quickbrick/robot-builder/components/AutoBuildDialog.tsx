"use client";

import { useState } from "react";
import { Wand2 } from "lucide-react";
import { Segmented, ToolButton, ToolDialog } from "@robostage/stageui";
import { assemble, KITS, type Goal, type KitId } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotPart } from "@/features/quickbrick/shared/lib/robot-core/contract";

/** escolhe o kit e o objetivo; o site monta um robô completo, com estrutura */
export function AutoBuildDialog({ open, onClose, onBuild }: { open: boolean; onClose: () => void; onBuild: (parts: RobotPart[], name: string) => void }) {
  const [kit, setKit] = useState<KitId>("spike");
  const [goal, setGoal] = useState<Goal>("linha");
  const plan = KITS[kit].plan(goal);
  const main = [plan.controller, plan.motor, plan.wheel, plan.driver, plan.battery, plan.gripper, ...plan.sensors].flatMap((id) => (id ? [partDef(id)!.name] : []));
  const count = new Map<string, number>();
  for (const n of main) count.set(n, (count.get(n) ?? 0) + 1);
  count.set(partDef(plan.motor)!.name, plan.wheels);
  count.set(partDef(plan.wheel)!.name, plan.wheels);
  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      title="Montagem automática"
      description="Escolha o kit e para que serve o robô. Depois dá para trocar, mover ou tirar qualquer peça."
      size="md"
      footer={
        <>
          <ToolButton onClick={onClose}>Cancelar</ToolButton>
          <ToolButton variant="primary" icon={<Wand2 />} onClick={() => onBuild(assemble(plan), `${KITS[kit].label}: ${goal === "linha" ? "linha" : "resgate"}`)}>
            Montar
          </ToolButton>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <Segmented<Goal>
          label="Objetivo"
          value={goal}
          onChange={setGoal}
          options={[
            { value: "linha", label: "Seguir linha" },
            { value: "resgate", label: "Resgate completo" },
          ]}
        />
        <ul className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(KITS) as KitId[]).map((k) => (
            <li key={k}>
              <button
                type="button"
                aria-pressed={k === kit}
                className={`h-full w-full rounded-lg border px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-primary ${k === kit ? "border-primary bg-primary/10" : "border-base-300 hover:border-primary/50"}`}
                onClick={() => setKit(k)}
              >
                <span className="block text-sm font-semibold">{KITS[k].label}</span>
                <span className="block text-xs text-base-content/60">{KITS[k].description}</span>
              </button>
            </li>
          ))}
        </ul>
        <div>
          <h3 className="mb-1 text-xs font-bold">O que você vai precisar</h3>
          <ul className="grid gap-x-4 text-xs sm:grid-cols-2">
            {[...count].map(([name, n]) => (
              <li key={name} className="flex justify-between gap-2 border-b border-base-300/60 py-1">
                <span className="truncate">{name}</span>
                <span className="tabular-nums">{`${n}×`}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-base-content/55">Mais a estrutura: {KITS[kit].system === "lego" ? "quadro, vigas e eixos Technic" : "chapas de acrílico e espaçadores"}.</p>
        </div>
      </div>
    </ToolDialog>
  );
}
