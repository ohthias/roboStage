"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LayoutTemplate, Loader2 } from "lucide-react";
import { Modal } from "@/features/stagebook/components/modal";
import { createBoardFromTemplate } from "../actions/card-extras";
import { BOARD_TEMPLATES } from "../lib/board-extras";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";

/** Novo quadro a partir de um modelo (colunas, automações e campos prontos). */
export function BoardTemplateButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <>
      <ToolButton type="button" className="gap-1.5" onClick={() => setOpen(true)}>
        <LayoutTemplate size={15} /> Modelos
      </ToolButton>
      <Modal open={open} onClose={() => setOpen(false)} title="Novo quadro a partir de um modelo" description="Colunas, automações e campos já configurados. Tudo pode ser ajustado depois." size="lg">
        <ToolInput className="mb-3 w-full" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Nome do quadro (opcional)" aria-label="Nome do quadro" />
        {error && <p className="mb-2 text-xs text-error">{error}</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {BOARD_TEMPLATES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setBusy(t.id);
                  start(async () => {
                    const r = await createBoardFromTemplate(t.id, name);
                    setBusy(null);
                    if (!r.ok) return setError(r.error);
                    router.push(`/dashboard/kanban/${r.data.id}`);
                  });
                }}
                className="flex h-full w-full gap-3 rounded-xl border border-base-300 p-3 text-left hover:border-[#D96936]/60 disabled:opacity-60"
              >
                <span className="text-xl leading-none" aria-hidden="true">
                  {busy === t.id ? <Loader2 className="size-5 animate-spin" /> : t.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{t.name}</span>
                  <span className="block text-xs text-base-content/55">{t.description}</span>
                  <span className="mt-1 block text-[11px] text-base-content/45">
                    {t.columns.map((c) => c.name).join(" → ")}
                    {t.fields.length ? ` · ${t.fields.length} campos` : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
