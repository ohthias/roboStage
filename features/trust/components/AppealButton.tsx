"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { InlineAlert, ToolButton, ToolDialog } from "@robostage/stageui/tool/Tool";
import { ToolTextarea } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { sendAppeal } from "../actions/cases";
import { CASE_TEXT_MAX } from "../lib/catalog";

/** Contestar uma medida ou um alerta da própria conta. */
export function AppealButton({ about, id }: { about: "measure" | "alert"; id: string }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const field = `appeal-${id}`;

  const send = () =>
    start(async () => {
      setError(null);
      const r = await sendAppeal({ about, id, description: text }).catch(() => null);
      if (!r?.ok) return setError(r?.error ?? "Sem conexão. Tente de novo.");
      setOpen(false);
      setText("");
      addToast(`Contestação enviada. Protocolo ${r.data.code}.`, "success");
      router.refresh();
    });

  return (
    <>
      <ToolButton onClick={() => setOpen(true)}>Contestar</ToolButton>
      <ToolDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Contestar a decisão"
        description="Uma pessoa da equipe vai ler e responder. Contestar não piora a sua situação."
        footer={
          <>
            <ToolButton variant="ghost" onClick={() => setOpen(false)}>Cancelar</ToolButton>
            <ToolButton variant="primary" disabled={pending} onClick={send}>{pending ? "Enviando…" : "Enviar contestação"}</ToolButton>
          </>
        }
      >
        <label htmlFor={field} className="mb-1.5 block text-sm font-bold">O que aconteceu e por que a decisão deve mudar</label>
        <ToolTextarea id={field} rows={6} maxLength={CASE_TEXT_MAX} value={text} onChange={(e) => setText(e.target.value)} />
        {error && <InlineAlert type="error" className="mt-3">{error}</InlineAlert>}
      </ToolDialog>
    </>
  );
}
