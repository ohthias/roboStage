"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { areShortcutsEnabled, setShortcutsEnabled } from "@robostage/stageui/core/a11y-prefs";
import { ShortcutsDialog, isTyping, useShortcutKey, type ShortcutGroup } from "@robostage/stageui/tool/Shortcuts";
import { useAccountCapabilities } from "@/features/account/components/AccountAccess";
import { SEQUENCE_MS, SHORTCUTS_EVENT, findGoShortcut, goShortcutsFor } from "../lib/shortcuts";
import { ToolToggle } from "@/components/kit";

const GENERAL: ShortcutGroup = {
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
};

/** Atalhos do painel: "G" + letra navega e "?" mostra a lista. */
export function DashboardShortcuts() {
  const router = useRouter();
  const caps = useAccountCapabilities();
  const go = useMemo(() => goShortcutsFor(caps), [caps]);
  const groups: ShortcutGroup[] = [{ title: "Ir para", items: go.map((s) => ({ keys: ["G", s.key.toUpperCase()], label: s.label })) }, GENERAL];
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
        const target = findGoShortcut(e.key, go);
        if (!target) return;
        e.preventDefault();
        e.stopPropagation();
        router.push(target.href);
      } else if (e.key.toLowerCase() === "g") {
        until = Date.now() + SEQUENCE_MS;
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [router, go]);

  return (
    <ShortcutsDialog
      open={open}
      onClose={() => setOpen(false)}
      groups={groups}
      footer={
        <label className="flex w-full cursor-pointer items-center justify-between gap-3 text-[13px]">
          <span>Usar os atalhos de uma tecla (? e G + letra) neste navegador</span>
          <ToolToggle
            size="sm"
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
