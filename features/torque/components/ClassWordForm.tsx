"use client";

import { useState, type FormEvent } from "react";
import { Copy } from "lucide-react";
import { InlineAlert, ToolButton, ToolInput, ToolScope } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { TextLink } from "@/components/kit/TextLink";
import { ToolTextarea } from "@/components/kit";
import { CLASS_DEFINITION_MAX, classWordError } from "../lib/game";

export function ClassWordForm() {
  const { addToast } = useToast();
  const [word, setWord] = useState("");
  const [definition, setDefinition] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ word: string; path: string } | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    const problem = word.trim() ? classWordError(word.trim(), definition.trim()) : "Escreva a palavra.";
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const r = await fetch("/api/torque/turma", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word, definition }) });
      const body = (await r.json()) as { code?: string; message?: string };
      if (body.code) setMade({ word: word.trim(), path: `/torque/turma/${body.code}` });
      else setError(body.message ?? "Não foi possível criar o link. Tente de novo.");
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(path: string) {
    try {
      await navigator.clipboard.writeText(window.location.origin + path);
      addToast("Link copiado.");
    } catch {
      addToast("Não foi possível copiar. Abra o jogo e copie o endereço.", "error");
    }
  }

  return (
    <ToolScope className="flex flex-col gap-8 bg-transparent">
      <form onSubmit={create} noValidate className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Palavra
          <ToolInput value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!error} aria-describedby={error ? "erro-turma" : undefined} />
          <span className="font-normal">De 5 a 10 letras. Pode ter acento.</span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Definição (opcional)
          <ToolTextarea value={definition} maxLength={CLASS_DEFINITION_MAX} onChange={(e) => setDefinition(e.target.value)} />
          <span className="font-normal">Aparece no fim do jogo. Não coloque nomes nem dados de alunos.</span>
        </label>
        {error && (
          <p id="erro-turma" role="alert" className="text-sm font-semibold text-error">
            {error}
          </p>
        )}
        <ToolButton type="submit" variant="primary" disabled={busy} className="self-start">
          Criar link
        </ToolButton>
      </form>

      {made && (
        <InlineAlert type="success" title={`Link da palavra “${made.word}” pronto`}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
            <ToolButton icon={<Copy />} onClick={() => void copy(made.path)}>
              Copiar link
            </ToolButton>
            <TextLink href={made.path} newTab>
              Abrir o jogo
            </TextLink>
          </div>
        </InlineAlert>
      )}
    </ToolScope>
  );
}
