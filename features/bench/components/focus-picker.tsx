"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ToolSelectBox } from "@/components/kit";

export type FocusOptions = { /** "Trocar teste" */ label: string; param: string; current: string; items: { id: string; name: string }[] };

/** Troca o que está em foco no topo. Fica na URL para dar para voltar e compartilhar. */
export function FocusPicker({ label, param, current, items }: FocusOptions) {
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams();
  const [pending, start] = useTransition();
  return (
    <label className="flex w-full items-center gap-2 text-sm sm:w-auto">
      <span className="shrink-0">{label}</span>
      <ToolSelectBox
        className="text-base-content sm:w-56"
        value={current}
        aria-busy={pending || undefined}
        onChange={(e) => {
          const next = new URLSearchParams(query);
          next.set(param, e.target.value);
          start(() => router.replace(`${pathname}?${next}`, { scroll: false }));
        }}
      >
        {items.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </ToolSelectBox>
    </label>
  );
}
