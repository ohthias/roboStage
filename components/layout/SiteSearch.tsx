"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Search } from "lucide-react";
import { Modal } from "@robostage/stageui";
import { IconButton } from "@robostage/stageui/tool/Tool";

// A busca só é baixada quando alguém abre.
const QuickFind = dynamic(() => import("@/features/home/components/QuickFind").then((m) => m.QuickFind));

/** Lupa do menu: a mesma busca da home, em qualquer página. Atalho: Ctrl/⌘ + K. */
export function SiteSearch({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <IconButton label="Buscar no site (Ctrl K)" icon={<Search />} onClick={() => setOpen(true)} className={className} />
      <Modal open={open} onClose={() => setOpen(false)} title="Ir para" size="lg">
        <QuickFind inline autoFocus label="Ferramenta, liga ou página" onPick={() => setOpen(false)} />
      </Modal>
    </>
  );
}
