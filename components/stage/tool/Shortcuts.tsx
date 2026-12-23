"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { areShortcutsEnabled } from "../core/a11y-prefs";
import { ToolDialog } from "./Tool";

/** true quando a tecla é texto: nenhum atalho de uma tecla pode agir aqui. */
export function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

export type ShortcutGroup = { title: string; items: { keys: string[]; label: string }[] };

/** Lista de atalhos em duas colunas. `footer` recebe, por exemplo, o liga/desliga. */
export function ShortcutsDialog({
  open,
  onClose,
  groups,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  groups: ShortcutGroup[];
  footer?: ReactNode;
}) {
  return (
    <ToolDialog open={open} onClose={onClose} size="lg" title="Atalhos de teclado" description="Pressione ? a qualquer momento para abrir esta lista." footer={footer}>
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {groups.map((g) => (
          <section key={g.title}>
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">{g.title}</h3>
            <dl className="divide-y divide-base-300/70">
              {g.items.map((it) => (
                <div key={it.label} className="flex items-center justify-between gap-3 py-1.5">
                  <dt className="text-[13px] text-base-content/80">{it.label}</dt>
                  <dd className="flex shrink-0 items-center gap-1">
                    {it.keys.map((k, i) => (
                      <kbd
                        key={i}
                        className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-b-2 border-base-300 bg-base-200/70 px-1.5 font-mono text-[11px] font-semibold"
                      >
                        {k}
                      </kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </ToolDialog>
  );
}

/** Abre os atalhos com "?" (fora de campos de texto). */
export function useShortcutKey(onOpen: () => void) {
  const ref = useRef(onOpen);
  useEffect(() => {
    ref.current = onOpen;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "?" && !e.defaultPrevented && !isTyping(e.target) && areShortcutsEnabled()) {
        e.preventDefault();
        ref.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
