import {
  CalendarDays,
  FileText,
  Flag,
  FlaskConical,
  Folder,
  FolderKanban,
  KanbanSquare,
  Lightbulb,
  Cuboid,
  NotebookPen,
  SquareCheckBig,
  Gavel,
  RefreshCcw,
  Paperclip,
  Activity,
  ClipboardCheck,
  ListChecks,
  CircleHelp,
  type LucideIcon,
} from "lucide-react";
import type { ResourceKind } from "../resources";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";

export const RESOURCE_ICON: Record<ResourceKind, LucideIcon> = {
  project: FolderKanban,
  document: FileText,
  folder: Folder,
  board: KanbanSquare,
  card: SquareCheckBig,
  event: CalendarDays,
  milestone: Flag,
  thinklab: Lightbulb,
  test: FlaskConical,
  quickbrick: Cuboid,
  journal: NotebookPen,
  decision: Gavel,
  cycle: RefreshCcw,
  asset: Paperclip,
  anatix: Activity,
  exam: ClipboardCheck,
  mock: ListChecks,
  question: CircleHelp,
};

/** Cor por ferramenta: tokens do tema + as cores do Engrena (laranja e verde-acinzentado). */
export const RESOURCE_TONE: Record<ResourceKind, string> = {
  project: "bg-[#D96936]/15 text-[#B4532A]",
  document: "bg-success/15 text-success",
  folder: "bg-[#82927D]/20 text-[#56634F]",
  board: "bg-primary/12 text-primary",
  card: "bg-primary/10 text-primary",
  event: "bg-info/15 text-info",
  milestone: "bg-warning/20 text-[color-mix(in_oklab,var(--color-warning)_55%,var(--color-base-content))]",
  thinklab: "bg-accent/30 text-[color-mix(in_oklab,var(--color-accent)_50%,var(--color-base-content))]",
  test: "bg-secondary/12 text-secondary",
  quickbrick: "bg-secondary/10 text-secondary",
  journal: "bg-[#82927D]/20 text-[#56634F]",
  decision: "bg-[#D96936]/20 text-[#9A4321]",
  cycle: "bg-info/12 text-info",
  asset: "bg-base-300/70 text-base-content/70",
  anatix: "bg-error/12 text-error",
  exam: "bg-primary/12 text-primary",
  mock: "bg-info/15 text-info",
  question: "bg-secondary/12 text-secondary",
};

/** Ladrilho com o ícone do recurso (emoji ou ícone escolhido) ou, sem ele, o do tipo. */
export function ResourceIcon({
  kind,
  emoji,
  size = "size-7",
  iconSize = 14,
}: {
  kind: ResourceKind;
  emoji?: string | null;
  size?: string;
  iconSize?: number;
}) {
  const Icon = RESOURCE_ICON[kind];
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm ${size} ${RESOURCE_TONE[kind]}`}
    >
      {/* O ícone guardado pode ser emoji, "ico:…" (páginas, pastas, eventos) ou o
          nome de um ícone do Lucide (quadros). O que não der para desenhar cai no
          ícone do tipo, nunca no texto cru. */}
      <DocIcon
        value={emoji}
        size={iconSize + 4}
        fallback={null}
        fallbackNode={<Icon size={iconSize} strokeWidth={2.1} />}
      />
    </span>
  );
}
