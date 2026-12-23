"use client";

import { useMemo, useState, useTransition } from "react";
import { Flag, Milestone as MilestoneIcon, Plus, Search } from "lucide-react";
import { ChunkyProgress } from "@/components/stage/core/Data";
import { Input } from "@/components/stage/core/Form";
import { PlainCard, ToolBadge, ToolButton, ToolDialog, ToolEmpty, ToolInput } from "@/components/stage/tool/Tool";
import { createMilestone } from "@/features/stagebook/actions/milestones";
import { MilestoneChip } from "@/features/stagebook/components/labels/milestone-chip";

import { unwrapAction } from "@/lib/action-result";
type Milestone = { id: string; name: string; color?: string | null; dueAt: string | Date | null };

function isPast(dueAt: string | Date | null) {
  return Boolean(dueAt && new Date(dueAt).getTime() < Date.now());
}

export function MilestonesModal({
  milestones,
  cards,
  onClose,
  onChanged,
}: {
  milestones: Milestone[];
  cards: { milestoneId: string | null; completedAt?: string | null }[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [, startTransition] = useTransition();

  const filtered = useMemo(
    () => milestones.filter((milestone) => milestone.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())),
    [milestones, search],
  );

  function addMilestone() {
    if (!name.trim()) return;
    startTransition(async () => {
      unwrapAction(await createMilestone({ name, dueAt: dueAt || null }));
      setName("");
      setDueAt("");
      onChanged();
    });
  }

  return (
    <ToolDialog
      open
      onClose={onClose}
      size="lg"
      icon={<MilestoneIcon />}
      title="Milestones"
      description="Compartilhadas com Documentos, Calendário, ThinkLab e LabTest. Veja o andamento dos cards deste board em cada uma."
      bodyClassName="max-h-[72vh]"
      footer={<ToolButton onClick={onClose}>Fechar</ToolButton>}
    >
      <div className="space-y-3 py-2">
        <form
          className="flex flex-col gap-2 rounded-md border border-base-300 bg-base-200/40 p-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            addMilestone();
          }}
        >
          <Input aria-label="Nova milestone" className="input-sm flex-1" placeholder="Nova milestone" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} />
          <Input className="input-sm sm:w-40" type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} aria-label="Prazo" />
          <ToolButton type="submit" variant="primary" icon={<Plus />} disabled={!name.trim()}>
            Criar
          </ToolButton>
        </form>

        <ToolInput icon={<Search />} placeholder="Buscar milestones…" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Buscar milestones" />

        <div className="space-y-2">
          {filtered.map((milestone, i) => {
            const linked = cards.filter((card) => card.milestoneId === milestone.id);
            const done = linked.filter((card) => card.completedAt).length;
            const past = isPast(milestone.dueAt);
            return (
              <div key={milestone.id} className="motion-safe:animate-rise" style={{ animationDelay: `${Math.min(i * 40, 320)}ms` }}>
                <PlainCard
                  title={<MilestoneChip milestone={{ name: milestone.name, color: milestone.color ?? null, dueAt: null }} showDate={false} />}
                  actions={past ? <ToolBadge tone="primary">Vencida</ToolBadge> : undefined}
                  description={
                    milestone.dueAt
                      ? `${past ? "Prazo vencido em" : "Prazo:"} ${new Date(milestone.dueAt).toLocaleDateString("pt-BR")}`
                      : "Sem prazo definido"
                  }
                >
                  <ChunkyProgress
                    value={done}
                    max={Math.max(linked.length, 1)}
                    tone={linked.length > 0 && done === linked.length ? "success" : past ? "warning" : "secondary"}
                    label={linked.length ? `${done} de ${linked.length} ${linked.length === 1 ? "card concluído" : "cards concluídos"}` : "Nenhum card deste board"}
                    showValue={linked.length > 0}
                  />
                </PlainCard>
              </div>
            );
          })}
          {filtered.length === 0 && <ToolEmpty icon={<Flag />} title="Nenhuma milestone encontrada" />}
        </div>
      </div>
    </ToolDialog>
  );
}
