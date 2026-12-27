"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { ArrowRight } from "lucide-react";
import { Button, ToolInput, cn } from "@robostage/stageui";
import { parseClassEntry } from "../lib/entry";

/** Campo único para a turma: aceita o link da aula ou o código da prova. */
export default function ClassEntry({ className }: { className?: string }) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  const [opening, start] = useTransition();
  return (
    <form
      noValidate
      className={cn("w-full", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const entry = parseClassEntry(value);
        setError(!entry);
        if (entry) start(() => router.push(entry.href));
      }}
    >
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        Link da aula ou código da prova
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <span className="min-w-0 flex-1">
          <ToolInput
            id={id}
            className="h-12 w-full text-base"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(false);
            }}
            placeholder="Cole aqui o que você recebeu"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={error}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </span>
        <Button type="submit" tone="secondary" loading={opening} iconRight={<ArrowRight size={18} aria-hidden />} className="h-12">
          Entrar
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-error">
          {value.trim()
            ? "Não reconhecemos esse link. Copie de novo a mensagem do professor, ou digite as 6 letras e números da prova."
            : "Cole o link da aula ou digite o código da prova."}
        </p>
      )}
    </form>
  );
}
