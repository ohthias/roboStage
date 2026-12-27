"use client";

import { useRef, type ReactNode } from "react";
import { ToolButton } from "@robostage/stageui";
import { readTextFile } from "@/features/quickbrick/shared/lib/svgExport";

/** Botão que abre um arquivo .json da central e devolve o texto. */
export function FileButton({ onText, onError, icon, children }: { onText: (t: string) => void; onError: (m: string) => void; icon?: ReactNode; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <ToolButton icon={icon} onClick={() => input.current?.click()}>{children}</ToolButton>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            onText(await readTextFile(file, 4_000_000));
          } catch (err) {
            onError(err instanceof Error ? err.message : "Este arquivo não pôde ser lido.");
          }
        }}
      />
    </>
  );
}
