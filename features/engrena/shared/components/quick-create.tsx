"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarPlus,
  CircleHelp,
  ClipboardCheck,
  ListChecks,
  NotebookText,
  FilePlus2,
  Flag,
  FlaskConical,
  FolderPlus,
  KanbanSquare,
  Lightbulb,
  Loader2,
  NotebookPen,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { createDocument } from "@/features/stagebook/documents/actions/documents";
import { createBoard } from "@/features/stagebook/kanban/actions/boards";
import { createThinkLab } from "@/features/thinklab/actions/thinklab";
import { useToast } from "@/components/providers/ToastContext";

import type { PersonaType } from "@/features/stagebook/lib/persona";
import { QUICK_CREATE_ORDER } from "@/features/stagebook/shell/nav-model";
import { useAccountCapabilities } from "@/features/account/components/AccountAccess";
import type { AccountCapabilities, Capability } from "@/features/account/lib/capabilities";
import { toolButton } from "@/components/kit";
import { ShellMenu } from "@/features/stagebook/shell/components/shell-menu";

export type QuickCreateItem = {
  id: string;
  label: string;
  hint: string;
  Icon: LucideIcon;
  /** Só aparece para quem usa este recurso. */
  needs?: Capability;
  /** Devolve o endereço para abrir em seguida. */
  run: () => Promise<string>;
};

/**
 * Criação rápida: cria no espaço ativo e abre o recurso, sem navegar antes
 * até cada ferramenta. Reaproveita as actions de cada ferramenta (mesmas
 * regras de escopo e permissão); o que precisa de formulário próprio abre
 * direto o formulário.
 */
export const QUICK_CREATE: QuickCreateItem[] = [
  {
    id: "document",
    label: "Nova página",
    hint: "Documentos",
    Icon: FilePlus2,
    run: async () => {
      const result = await createDocument(null, null);
      if (!result.ok) throw new Error(result.error);
      return `/dashboard/documents/${result.data.id}`;
    },
  },
  { id: "project", label: "Novo projeto", hint: "Projetos", Icon: FolderPlus, run: async () => "/dashboard/engrena/projetos?novo=1" },
  {
    id: "board",
    label: "Novo quadro Kanban",
    hint: "Kanban",
    Icon: KanbanSquare,
    run: async () => {
      const result = await createBoard("Novo quadro");
      if (!result.ok) throw new Error(result.error);
      return `/dashboard/kanban/${result.data.id}`;
    },
  },
  {
    id: "thinklab",
    label: "Novo quadro ThinkLab",
    hint: "ThinkLab",
    Icon: Lightbulb,
    run: async () => {
      const created = await createThinkLab("Novo ThinkLab");
      return `/dashboard/thinklab/${created.id}`;
    },
  },
  { id: "exam", label: "Nova prova", hint: "Ensino", Icon: ClipboardCheck, needs: "exams.create", run: async () => "/dashboard/ensino/provas?novo=1" },
  { id: "mock", label: "Novo simulado", hint: "Ensino", Icon: ListChecks, needs: "exams.create", run: async () => "/dashboard/ensino/simulados?novo=1" },
  { id: "question", label: "Nova questão", hint: "Ensino", Icon: CircleHelp, needs: "exams.create", run: async () => "/dashboard/ensino/questoes?novo=1" },
  { id: "plan", label: "Novo plano ou aula", hint: "Ensino", Icon: NotebookText, needs: "exams.create", run: async () => "/dashboard/ensino/planos?novo=1" },
  { id: "test", label: "Novo teste", hint: "LabTest", Icon: FlaskConical, needs: "labtest", run: async () => "/dashboard/labtest/new" },
  { id: "event", label: "Novo evento", hint: "Calendário", Icon: CalendarPlus, run: async () => "/dashboard/calendar" },
  { id: "journal", label: "Nova entrada no diário", hint: "Diário de bordo", Icon: NotebookPen, run: async () => "/dashboard/diario/novo" },
  { id: "milestone", label: "Nova meta", hint: "Metas", Icon: Flag, run: async () => "/dashboard/labels" },
];

export function useQuickCreate() {
  const router = useRouter();
  const { addToast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const create = async (item: QuickCreateItem) => {
    if (busy) return;
    setBusy(item.id);
    try {
      router.push(await item.run());
    } catch (error) {
      addToast(error instanceof Error && error.message ? error.message : "Não foi possível criar agora.", "error");
    } finally {
      setBusy(null);
    }
  };
  return { create, busy };
}

/**
 * Ordena a criação rápida pelo tipo de conta: o que a persona mais cria vem
 * primeiro (ver `QUICK_CREATE_ORDER` no nav-model); o resto segue a ordem padrão.
 */
export function quickCreateFor(persona: PersonaType | null | undefined, caps: AccountCapabilities): QuickCreateItem[] {
  const items = QUICK_CREATE.filter((q) => !q.needs || caps[q.needs]);
  if (!persona) return items;
  const order = QUICK_CREATE_ORDER[persona];
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? order.length + QUICK_CREATE.findIndex((q) => q.id === id) : i;
  };
  return items.sort((a, b) => rank(a.id) - rank(b.id));
}

/** Botão "Criar" da barra superior: menu universal de criação. */
export function QuickCreateMenu({ persona = null }: { persona?: PersonaType | null }) {
  const { create, busy } = useQuickCreate();
  const items = quickCreateFor(persona, useAccountCapabilities());
  return (
    <ShellMenu
      label="Criar"
      title="Criar (página, projeto, quadro, evento…)"
      className="dropdown-end shrink-0"
      triggerClassName={toolButton({ variant: "ghost", className: "gap-1 px-2 sm:px-3" })}
      panelClassName="mt-2 w-64 rounded-xl border border-base-300 bg-base-100 p-1.5 shadow-xl"
      trigger={
        <>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          <span className="max-md:sr-only">Criar</span>
        </>
      }
    >
      {(close) => (
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => {
                  close();
                  void create(item);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-base-200 disabled:opacity-50"
              >
                {busy === item.id ? <Loader2 size={16} className="animate-spin" /> : <item.Icon size={16} className="opacity-70" />}
                <span className="flex-1">{item.label}</span>
                <span className="text-[11px] text-base-content/40">{item.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </ShellMenu>
  );
}

/** "Novo quadro Kanban" → "Quadro Kanban" (no painel o "+" já diz que é criar). */
const shortLabel = (label: string) => {
  const rest = label.replace(/^Nov[oa] /, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
};

/**
 * Grade de atalhos de criação (Bancada). `pegboard` desenha cada atalho como
 * uma ferramenta pendurada no painel perfurado da Bancada (ver bancada.css).
 */
export function QuickCreateGrid({ persona = null, variant = "default" }: { persona?: PersonaType | null; variant?: "default" | "pegboard" }) {
  const { create, busy } = useQuickCreate();
  const items = quickCreateFor(persona, useAccountCapabilities());
  if (variant === "pegboard") {
    return (
      <ul className="grid grid-cols-2 gap-x-2.5 gap-y-4 pt-1.5 sm:grid-cols-4 lg:grid-cols-8">
        {items.map((item) => (
          <li key={item.id} className="bench-tool">
            <span aria-hidden="true" className="bench-hook" />
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void create(item)}
              aria-label={item.label}
              title={item.label}
              className="group flex h-full w-full flex-col items-center gap-1.5 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 px-2 pb-2.5 pt-3.5 text-center transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-[#D96936]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 motion-reduce:hover:translate-y-0"
            >
              <span className="grid size-9 place-items-center rounded-tl-lg rounded-br-lg bg-base-200 text-base-content/70 group-hover:bg-[#D96936]/12 group-hover:text-[#D96936]">
                {busy === item.id ? <Loader2 size={17} className="animate-spin" /> : <item.Icon size={17} strokeWidth={2.1} />}
              </span>
              <span className="text-xs font-bold leading-tight">{shortLabel(item.label)}</span>
              <span className="stage-label text-[9px] text-base-content/40">{item.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          disabled={!!busy}
          onClick={() => void create(item)}
          className="group flex items-center gap-2 rounded-xl border border-base-300 bg-base-100 px-3 py-2.5 text-left text-sm transition-colors hover:border-[#D96936]/50 hover:bg-[#D96936]/5 disabled:opacity-50"
        >
          {busy === item.id ? (
            <Loader2 size={16} className="shrink-0 animate-spin" />
          ) : (
            <item.Icon size={16} className="shrink-0 text-base-content/50 group-hover:text-[#D96936]" />
          )}
          <span className="min-w-0 truncate">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
