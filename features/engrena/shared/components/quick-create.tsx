"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarPlus,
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

export type QuickCreateItem = {
  id: string;
  label: string;
  hint: string;
  Icon: LucideIcon;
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
  { id: "test", label: "Novo teste", hint: "LabTest", Icon: FlaskConical, run: async () => "/dashboard/labtest/new" },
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
export function quickCreateFor(persona: PersonaType | null | undefined): QuickCreateItem[] {
  if (!persona) return QUICK_CREATE;
  const order = QUICK_CREATE_ORDER[persona];
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? order.length + QUICK_CREATE.findIndex((q) => q.id === id) : i;
  };
  return [...QUICK_CREATE].sort((a, b) => rank(a.id) - rank(b.id));
}

/** Botão "Criar" da barra superior: menu universal de criação. */
export function QuickCreateMenu({ persona = null }: { persona?: PersonaType | null }) {
  const { create, busy } = useQuickCreate();
  const items = quickCreateFor(persona);
  return (
    <div className="dropdown dropdown-end shrink-0">
      <div
        tabIndex={0}
        role="button"
        aria-label="Criar"
        title="Criar (página, projeto, quadro, teste…)"
        className="btn btn-sm btn-ghost gap-1 px-2 sm:px-3"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
        <span className="hidden md:inline">Criar</span>
      </div>
      <ul
        tabIndex={0}
        className="dropdown-content z-50 mt-2 w-64 rounded-xl border border-base-300 bg-base-100 p-1.5 shadow-xl"
      >
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => {
                (document.activeElement as HTMLElement | null)?.blur();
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
    </div>
  );
}

/** Grade de atalhos de criação (widget da Bancada). */
export function QuickCreateGrid() {
  const { create, busy } = useQuickCreate();
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {QUICK_CREATE.map((item) => (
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
