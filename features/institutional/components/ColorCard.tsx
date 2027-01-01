"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/providers/ToastContext";
import { Button } from "@robostage/stageui/core/Button";

export type BrandColor = {
  name: string;
  token: string;
  value: string;
  description: string;
  dark: boolean; // texto escuro sobre a cor
  /** Proporção de uso na composição (4:3:2:1). */
  share: number;
};

function hexToRgb(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

function useCopy() {
  const { addToast } = useToast();
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      addToast(`${label} copiado!`, "success");
      setTimeout(() => setCopied(null), 1500);
    } catch {
      addToast("Não foi possível copiar.", "error");
    }
  };
  return { copied, copy };
}

/** A paleta em faixas: a largura é a proporção de uso. Cada código é um botão de copiar. */
export function BrandSwatches({ colors }: { colors: BrandColor[] }) {
  const { copied, copy } = useCopy();
  return (
    <ul className="flex flex-col overflow-hidden rounded-tl-[2.5rem] rounded-br-[2.5rem] lg:min-h-[26rem] lg:flex-row">
      {colors.map((c) => (
        <li key={c.name} className={`flex min-w-0 flex-col justify-between gap-10 p-6 lg:min-w-60 lg:p-8 ${c.dark ? "text-[#2b2620]" : "text-white"}`} style={{ backgroundColor: c.value, flexGrow: c.share }}>
          <div>
            <h3 className="stage-display text-4xl">{c.name}</h3>
            <p className="mt-3 max-w-60 leading-6">{c.description}</p>
          </div>
          <ul>
            {[
              { label: "HEX", value: c.value.toUpperCase() },
              { label: "RGB", value: hexToRgb(c.value) },
              { label: "CSS", value: `var(--color-${c.token})` },
            ].map(({ label, value }) => (
              <li key={label} className="border-t border-current/35">
                <button
                  type="button"
                  onClick={() => copy(value, `${label} da cor ${c.name}`)}
                  aria-label={`Copiar ${label} da cor ${c.name}: ${value}`}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 text-left text-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current"
                >
                  {value}
                  {copied === value ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function CopyPaletteButton({ colors }: { colors: BrandColor[] }) {
  const { copied, copy } = useCopy();
  const css = `:root {\n${colors.map((c) => `  --robostage-${c.token}: ${c.value.toUpperCase()}; /* ${c.name} */`).join("\n")}\n}`;
  return (
    <Button
      tone="outline"
      onClick={() => copy(css, "Paleta em CSS")}
    >
      {copied === css ? <Check size={16} className="text-success" /> : <Copy size={16} />}
      Copiar paleta em CSS
    </Button>
  );
}
