import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";

export type CalendarEventClient = {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string | null;
  allDay: boolean;
  type: string;
  status: string;
  color: string | null;
  /** Ícone escolhido pelo usuário (formato do DocIcon). */
  icon?: string | null;
  location: string | null;
  teamId: string | null;
  teamName?: string | null;
  /** Tags e meta universais (mesmo catálogo de todas as ferramentas). */
  tags?: TagDTO[];
  milestone?: MilestoneDTO | null;
  /** Regra da série; `startAt` é o desta ocorrência. */
  recurrence?: unknown;
  reminderMinutes?: number | null;
  categoryId?: string | null;
  /** Veio do calendário público do NECTA. */
  nectaSlug?: string | null;
};

/** Prazo de outra ferramenta (tarefa, meta, ciclo): só aparece, não se edita aqui. `at` é o dia (AAAA-MM-DD). */
export type CalendarDeadline = {
  id: string;
  kind: "card" | "milestone" | "cycle" | "exam" | "necta";
  title: string;
  at: string;
  href: string;
  context: string | null;
  color?: string | null;
  tagIds?: string[];
  milestoneId?: string | null;
};

export type CalendarCategory = { id: string; name: string; color: string };
export type CalendarViewMode = "month" | "week" | "day" | "agenda";
