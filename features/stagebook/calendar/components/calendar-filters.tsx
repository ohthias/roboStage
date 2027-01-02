"use client";

import type { ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { ToolCheckbox, ToolSelectBox, toolButton } from "@/components/kit";
import { ShellMenu } from "@/features/stagebook/shell/components/shell-menu";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import { EVENT_TYPES } from "../lib/constants";
import type { CalendarCategory } from "../types";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-base-300 pt-3 first:border-0 first:pt-0">
      <legend className="float-left mb-1.5 w-full text-[13px] font-bold">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}
function Check({ on, color, children, onChange }: { on: boolean; color?: string; children: ReactNode; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-base-200/70">
      <ToolCheckbox size="xs" checked={on} onChange={onChange} />
      {color && <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: color }} aria-hidden />}
      <span className="min-w-0 truncate">{children}</span>
    </label>
  );
}

export function CalendarFilters({
  count,
  hidden,
  onToggle,
  categories,
  onEditCategories,
  tags,
  tag,
  onTag,
  milestones,
  milestone,
  onMilestone,
  deadlines,
  onDeadlines,
  leagues,
  onLeagues,
  teams,
  selectedTeams,
  onTeam,
}: {
  /** Quantos filtros estão valendo. */
  count: number;
  hidden: string[];
  onToggle: (key: string) => void;
  categories: CalendarCategory[];
  onEditCategories: () => void;
  tags: TagDTO[];
  tag: string | null;
  onTag: (id: string | null) => void;
  milestones: MilestoneDTO[];
  milestone: string | null;
  onMilestone: (id: string | null) => void;
  deadlines: boolean;
  onDeadlines: (on: boolean) => void;
  leagues: boolean;
  onLeagues: (on: boolean) => void;
  teams: { id: string; name: string }[];
  selectedTeams: string[];
  onTeam: (id: string) => void;
}) {
  return (
    <ShellMenu
      label={count ? `Filtros, ${count} em uso` : "Filtros"}
      triggerClassName={toolButton({})}
      panelClassName="mt-2 w-[min(34rem,calc(100vw-2rem))] rounded-xl border border-base-300 bg-base-100 p-4 shadow-xl max-h-[70dvh] overflow-y-auto overflow-x-hidden"
      trigger={
        <>
          <SlidersHorizontal size={15} aria-hidden /> Filtros{count > 0 && ` (${count})`}
        </>
      }
    >
      {(close) => (
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <Section title="Tipo">
              {EVENT_TYPES.map((t) => (
                <Check key={t.value} on={!hidden.includes(`type:${t.value}`)} color={t.color} onChange={() => onToggle(`type:${t.value}`)}>
                  {t.label}
                </Check>
              ))}
            </Section>
          </div>
          <div className="min-w-0 space-y-3">
            <Section title="Tag e meta">
              <div className="space-y-2">
                <ToolSelectBox aria-label="Tag" value={tag ?? ""} onChange={(e) => onTag(e.target.value || null)}>
                  <option value="">Qualquer tag</option>
                  {tags.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </ToolSelectBox>
                <ToolSelectBox aria-label="Meta" value={milestone ?? ""} onChange={(e) => onMilestone(e.target.value || null)}>
                  <option value="">Qualquer meta</option>
                  {milestones.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                      {m.completedAt ? " (concluída)" : ""}
                    </option>
                  ))}
                </ToolSelectBox>
              </div>
            </Section>
            <Section title="Categorias">
              {categories.map((c) => (
                <Check key={c.id} on={!hidden.includes(`cat:${c.id}`)} color={c.color} onChange={() => onToggle(`cat:${c.id}`)}>
                  {c.name}
                </Check>
              ))}
              <button
                type="button"
                className="mt-1 rounded px-1 text-sm font-medium underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                onClick={() => {
                  close();
                  onEditCategories();
                }}
              >
                {categories.length ? "Editar categorias" : "Criar categorias"}
              </button>
            </Section>
            <Section title="Mostrar também">
              <Check on={deadlines} onChange={() => onDeadlines(!deadlines)}>
                Prazos das outras ferramentas
              </Check>
              <Check on={leagues} onChange={() => onLeagues(!leagues)}>
                Eventos das minhas ligas
              </Check>
              {teams.map((t) => (
                <Check key={t.id} on={selectedTeams.includes(t.id)} onChange={() => onTeam(t.id)}>
                  {t.name}
                </Check>
              ))}
            </Section>
          </div>
        </div>
      )}
    </ShellMenu>
  );
}
