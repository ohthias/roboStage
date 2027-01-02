"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { InlineAlert, ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolTextarea } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { sendDataRequest } from "../actions/cases";
import { CASE_TEXT_MAX, DATA_CATEGORIES } from "../lib/catalog";

export function DataRequestForm() {
  const router = useRouter();
  const { addToast } = useToast();
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(null);
          const r = await sendDataRequest({ category, description: text }).catch(() => null);
          if (!r?.ok) return setError(r?.error ?? "Sem conexão. Tente de novo.");
          setCategory("");
          setText("");
          addToast(`Pedido enviado. Protocolo ${r.data.code}.`, "success");
          router.refresh();
        });
      }}
    >
      <div>
        <label htmlFor="data-category" className="mb-1.5 block text-sm font-bold">O que você quer pedir</label>
        <ToolSelectBox id="data-category" required value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 max-w-lg">
          <option value="" disabled>Escolha uma opção</option>
          {Object.entries(DATA_CATEGORIES).map(([key, c]) => <option key={key} value={key}>{c.label}</option>)}
        </ToolSelectBox>
      </div>
      <div>
        <label htmlFor="data-text" className="mb-1.5 block text-sm font-bold">Detalhes</label>
        <ToolTextarea id="data-text" required rows={4} maxLength={CASE_TEXT_MAX} value={text} onChange={(e) => setText(e.target.value)} />
        {category === "age_band" && <p className="mt-1.5 text-sm">Diga a faixa certa. Se você é menor, um responsável precisa confirmar por e-mail.</p>}
      </div>
      {error && <InlineAlert type="error">{error}</InlineAlert>}
      <ToolButton type="submit" variant="primary" size="md" disabled={pending}>{pending ? "Enviando…" : "Enviar pedido"}</ToolButton>
    </form>
  );
}
