/**
 * Atalhos de teclado do /dashboard: "G" e depois uma letra vai para a página.
 * Só dados e regras puras (quem escuta o teclado é dashboard-shortcuts.tsx).
 *
 * Para incluir um: escolha uma letra livre e a rota. O teste
 * `tests/keyboard-a11y.test.ts` acusa letra repetida e rota que não existe.
 */
import { canOpenHref, type AccountCapabilities } from "@/features/account/lib/capabilities";

export const SHORTCUTS_EVENT = "rs:dashboard-shortcuts";

export function openShortcuts() {
  window.dispatchEvent(new CustomEvent(SHORTCUTS_EVENT));
}

export type GoShortcut = { key: string; href: string; label: string };

export const GO_SHORTCUTS: GoShortcut[] = [
  { key: "b", href: "/dashboard", label: "Bancada" },
  { key: "f", href: "/dashboard/ferramentas", label: "Todas as ferramentas" },
  { key: "p", href: "/dashboard/engrena/projetos", label: "Projetos" },
  { key: "d", href: "/dashboard/documents", label: "Documentos" },
  { key: "k", href: "/dashboard/kanban", label: "Kanban" },
  { key: "t", href: "/dashboard/engrena/tarefas", label: "Minhas tarefas" },
  { key: "c", href: "/dashboard/calendar", label: "Calendário" },
  { key: "l", href: "/dashboard/labtest", label: "LabTest" },
  { key: "q", href: "/dashboard/quickbrick", label: "QuickBrick" },
  { key: "h", href: "/dashboard/thinklab", label: "ThinkLab" },
  { key: "r", href: "/dashboard/diario", label: "Diário de bordo" },
  { key: "e", href: "/dashboard/team", label: "Equipe" },
  { key: "n", href: "/dashboard/engrena/notificacoes", label: "Notificações" },
  { key: "s", href: "/dashboard/settings", label: "Configurações" },
];

/** Tempo para apertar a segunda tecla. */
export const SEQUENCE_MS = 1500;

/** Só os que a conta pode abrir (na lista do "?" e no teclado). */
export const goShortcutsFor = (caps: AccountCapabilities) => GO_SHORTCUTS.filter((s) => canOpenHref(caps, s.href));

export function findGoShortcut(key: string, list: readonly GoShortcut[] = GO_SHORTCUTS): GoShortcut | null {
  const k = key.toLowerCase();
  return list.find((s) => s.key === k) ?? null;
}
