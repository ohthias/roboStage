"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { areShortcutsEnabled, setShortcutsEnabled } from "@/components/stage/core/a11y-prefs";
import { ShortcutsDialog, isTyping, useShortcutKey, type ShortcutGroup } from "@/components/stage/tool/Shortcuts";
import { GO_SHORTCUTS, SEQUENCE_MS, SHORTCUTS_EVENT, findGoShortcut } from "../lib/shortcuts";

const GROUPS: ShortcutGroup[] = [
  { title: "Ir para", items: GO_SHORTCUTS.map((s) => ({ keys: ["G", s.key.toUpperCase()], label: s.label })) },
  {
    title: "Em qualquer página",
    items: [
      { keys: ["Ctrl", "K"], label: "Buscar ou criar" },
      { keys: ["?"], label: "Abrir esta lista" },
      { keys: ["Tab"], label: "Próximo item (Shift + Tab volta)" },
      { keys: ["←", "→"], label: "Andar entre abas e opções" },
      { keys: ["↑", "↓"], label: "Andar dentro de um menu" },
      { keys: ["Enter"], label: "Abrir ou escolher" },
      { keys: ["Alt", "setas"], label: "Mover a tarefa focada no Kanban" },
      { keys: ["Esc"], label: "Fechar menu ou janela" },
    ],
  },
];

/** Atalhos do painel: "G" + letra navega e "?" mostra a lista. */
export function DashboardShortcuts() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(true);

  const show = () => {
    setEnabled(areShortcutsEnabled());
    setOpen(true);
  };
  useShortcutKey(show);

  useEffect(() => {
    const onOpen = () => {
      setEnabled(areShortcutsEnabled());
      setOpen(true);
    };
    window.addEventListener(SHORTCUTS_EVENT, onOpen);
    return () => window.removeEventListener(SHORTCUTS_EVENT, onOpen);
  }, []);

  useEffect(() => {
    let until = 0;
    // Fase de captura: a 2ª tecla da sequência não pode chegar aos atalhos da
    // página (no LabTest, "S" sozinho marca uma tentativa).
    const onKey = (e: KeyboardEvent) => {
      const pending = Date.now() < until;
      if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      until = 0;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTyping(e.target)) return;
      if (!areShortcutsEnabled() || document.querySelector('[role="dialog"][aria-modal="true"],dialog[open]')) return;
      if (pending) {
        const go = findGoShortcut(e.key);
        if (!go) return;
        e.preventDefault();
        e.stopPropagation();
        router.push(go.href);
      } else if (e.key.toLowerCase() === "g") {
        until = Date.now() + SEQUENCE_MS;
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [router]);

  return (
    <ShortcutsDialog
      open={open}
      onClose={() => setOpen(false)}
      groups={GROUPS}
      footer={
        <label className="flex w-full cursor-pointer items-center justify-between gap-3 text-[13px]">
          <span>Usar os atalhos de uma tecla (? e G + letra) neste navegador</span>
          <input
            type="checkbox"
            className="toggle toggle-primary toggle-sm"
            checked={enabled}
            onChange={(e) => {
              setShortcutsEnabled(e.target.checked);
              setEnabled(e.target.checked);
            }}
          />
        </label>
      }
    />
  );
}
