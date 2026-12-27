"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui";
import { parseCode, showCode } from "../lib/exam-core";
import { Labeled } from "./ui";

export default function CodeEntry() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const code = parseCode(value);
        setError(!code);
        if (code) router.push(`/prova/${showCode(code)}`);
      }}
    >
      <Labeled label="Código da prova" className="w-full sm:w-56">
        <ToolInput
          className="h-11 w-full font-mono text-lg uppercase tracking-widest"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="ABC-234"
          maxLength={9}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={error}
          aria-describedby={error ? "code-error" : undefined}
        />
      </Labeled>
      <ToolButton type="submit" variant="primary" iconRight={<ArrowRight />} className="h-11">
        Entrar
      </ToolButton>
      {error && (
        <p id="code-error" role="alert" className="w-full text-sm text-error">
          O código tem 6 letras e números, sem 0, O, 1, I ou L.
        </p>
      )}
    </form>
  );
}
