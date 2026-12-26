"use client";

import { useState, useTransition } from "react";
import { CalendarClock, Check, CircleCheck, Milestone as MilestoneIcon, Plus, Settings2 } from "lucide-react";
import { Input, Select, Stepper, SwitchRow } from "@robostage/stageui/core/Form";
import { Chip } from "@robostage/stageui/core/Tag";
import { Panel, ToolButton, ToolDialog } from "@robostage/stageui/tool/Tool";
import { updateColumnRules } from "../actions/board";
import { createMilestone } from "@/features/stagebook/actions/milestones";

import { unwrapAction } from "@/lib/action-result";
import { ToolSelectBox } from "@/components/kit";
export type ColumnRules = {
  maxCards?: number | null;
  allowedPriorities?: string[];
  dueDateRequired?: boolean;
  maxDueDays?: number | null;
  milestoneId?: string | null;
  /** Todo card colocado nesta coluna é concluído automaticamente. */
  autoComplete?: boolean;
  /** Automação: atribui o card a quem o moveu para cá. */
  assignOnEnter?: boolean;
  /** Automação: ao concluir um card desta coluna, ele vai para esta outra coluna. */
  moveOnComplete?: string | null;
};

type Milestone = { id: string; name: string; dueAt: string | Date | null };

const PRIORITIES = [
  ["baixa", "Baixa"],
  ["media", "Média"],
  ["alta", "Alta"],
  ["urgente", "Urgente"],
];

export function ColumnRulesModal({
  boardId,
  columnId,
  columnName,
  initialRules,
  milestones,
  columns = [],
  onClose,
  onChanged,
}: {
  boardId: string;
  columnId: string;
  columnName: string;
  initialRules: ColumnRules;
  milestones: Milestone[];
  /** Outras colunas do quadro (para "ao concluir, mover para"). */
  columns?: Array<{ id: string; name: string }>;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [rules, setRules] = useState<ColumnRules>(initialRules ?? {});
  const [name, setName] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      unwrapAction(await updateColumnRules(boardId, columnId, rules));
      onChanged();
      onClose();
    });
  }

  function addMilestone() {
    if (!name.trim()) return;
    startTransition(async () => {
      unwrapAction(await createMilestone({ name, dueAt: dueAt || null }));
      setName("");
      setDueAt("");
      onChanged();
    });
  }

  const togglePriority = (value: string) =>
    setRules((prev) => {
      const list = prev.allowedPriorities ?? [];
      return { ...prev, allowedPriorities: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] };
    });

  return (
    <ToolDialog
      open
      onClose={onClose}
      size="lg"
      icon={<Settings2 />}
      title={`Regras: ${columnName}`}
      description="Defina quais cards podem entrar nesta coluna."
      bodyClassName="max-h-[72vh]"
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose}>
            Cancelar
          </ToolButton>
          <ToolButton variant="primary" icon={<Check />} onClick={save}>
            Salvar regras
          </ToolButton>
        </>
      }
    >
      <div className="space-y-4 py-2">
        <Panel title="Comportamento" icon={<CircleCheck />}>
          <SwitchRow
            label="Concluir tarefas automaticamente"
            description="Toda tarefa colocada aqui é marcada como concluída. Nas demais colunas, as concluídas ficam no grupo “Concluídas”."
            tone="success"
            checked={Boolean(rules.autoComplete)}
            onChange={(v) => setRules((prev) => ({ ...prev, autoComplete: v }))}
          />
          <SwitchRow
            label="Exigir prazo"
            description="Cards sem data de entrega não entram nesta coluna."
            checked={Boolean(rules.dueDateRequired)}
            onChange={(v) => setRules((prev) => ({ ...prev, dueDateRequired: v }))}
          />
        </Panel>

        <Panel title="Automações" icon={<Settings2 />}>
          <SwitchRow
            label="Atribuir a quem mover"
            description="Quem arrasta um card para esta coluna vira responsável por ele."
            checked={Boolean(rules.assignOnEnter)}
            onChange={(v) => setRules((prev) => ({ ...prev, assignOnEnter: v }))}
          />
          <label className="mt-2 flex flex-col gap-1 text-sm">
            <span className="font-semibold text-base-content/80">Ao concluir um card daqui, mover para</span>
            <ToolSelectBox
              className="w-full"
              value={rules.moveOnComplete ?? ""}
              onChange={(e) => setRules((prev) => ({ ...prev, moveOnComplete: e.target.value || null }))}
            >
              <option value="">Não mover</option>
              {columns
                .filter((c) => c.id !== columnId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </ToolSelectBox>
          </label>
        </Panel>

        <Panel title="Limites" icon={<CalendarClock />}>
          <div className="grid gap-4 sm:grid-cols-2">
            <LimitField
              label="Máximo de cards"
              hint="0 = sem limite (WIP)."
              value={rules.maxCards ?? 0}
              max={99}
              onChange={(v) => setRules((prev) => ({ ...prev, maxCards: v || null }))}
            />
            <LimitField
              label="Prazo em até (dias)"
              hint="0 = qualquer prazo."
              value={rules.maxDueDays ?? 0}
              max={365}
              onChange={(v) => setRules((prev) => ({ ...prev, maxDueDays: v || null }))}
            />
          </div>
        </Panel>

        <Panel title="Prioridades permitidas">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Prioridades permitidas">
            {PRIORITIES.map(([value, label]) => (
              <Chip key={value} active={rules.allowedPriorities?.includes(value) ?? false} onClick={() => togglePriority(value)}>
                {label}
              </Chip>
            ))}
          </div>
          <p className="mt-2 text-xs text-base-content/50">Sem seleção, qualquer prioridade é aceita.</p>
        </Panel>

        <Panel title="Milestone exigida" icon={<MilestoneIcon />}>
          <div className="space-y-3">
            <Select aria-label="Milestone exigida" value={rules.milestoneId ?? ""} onChange={(e) => setRules((prev) => ({ ...prev, milestoneId: e.target.value || null }))} className="select-sm">
              <option value="">Nenhuma milestone específica</option>
              {milestones.map((milestone) => (
                <option key={milestone.id} value={milestone.id}>
                  {milestone.name}
                  {milestone.dueAt ? ` — ${new Date(milestone.dueAt).toLocaleDateString("pt-BR")}` : ""}
                </option>
              ))}
            </Select>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input aria-label="Nome da nova milestone" className="input-sm flex-1" placeholder="Nome da nova milestone" value={name} onChange={(e) => setName(e.target.value)} />
              <Input className="input-sm sm:w-40" type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} aria-label="Prazo da nova milestone" />
              <ToolButton icon={<Plus />} onClick={addMilestone} disabled={!name.trim()}>
                Criar
              </ToolButton>
            </div>
          </div>
        </Panel>
      </div>
    </ToolDialog>
  );
}

function LimitField({ label, hint, value, max, onChange }: { label: string; hint: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-base-content/55">{value === 0 ? "Sem limite" : hint}</span>
      </span>
      <Stepper label={label} value={value} min={0} max={max} onChange={onChange} />
    </div>
  );
}
