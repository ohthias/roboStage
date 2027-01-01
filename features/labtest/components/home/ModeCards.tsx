// Os três modos do LabTest: o que é cada um, quantos testes existem, filtrar a
// lista e criar. No Competitivo, as competições viram atalhos diretos.

import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { toolButton } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";
import type { LabTestModeKey } from "@/features/labtest/modes";

export type ModeSummary = {
  key: LabTestModeKey;
  label: string;
  description: string;
  count: number;
  executions: number;
  active: boolean;
  /** Link que aplica (ou tira, se ativo) o filtro do modo. */
  filterHref: string;
  createHref: string;
  competitions?: { key: string; name: string; count: number; href: string; active: boolean }[];
  /** O que dá para testar no modo (mostrado quando não há competições). */
  highlights?: string[];
};

const n = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;

export function ModeCards({ modes }: { modes: ModeSummary[] }) {
  return (
    <section aria-labelledby="labtest-modes">
      <h2 id="labtest-modes" className="mb-3 text-lg font-black tracking-tight">
        Tipos de teste
      </h2>
      <ul className="divide-y divide-base-300 border-y border-base-300 lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        {modes.map((mode) => (
          <li key={mode.key} className="flex flex-col gap-2 py-4 lg:px-6 lg:first:pl-0 lg:last:pr-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="flex items-center gap-1.5 text-base font-bold">
                  {mode.label}
                  {mode.active && <Check className="size-4 text-success" strokeWidth={3} aria-label="filtro ligado" />}
                </h3>
                <p className="text-[13px] text-base-content/70">
                  {n(mode.count, "teste", "testes")}, {n(mode.executions, "execução", "execuções")}
                </p>
              </div>
              <Link href={mode.createHref} className={toolButton()} aria-label={`Criar teste ${mode.label}`}>
                <Plus /> Criar
              </Link>
            </div>
            <p className="text-sm leading-relaxed text-base-content/80">{mode.description}</p>
            {mode.competitions ? (
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                {mode.competitions.map((c) => (
                  <Link key={c.key} href={c.href} scroll={false} aria-current={c.active ? "true" : undefined} className={textLink("inline", c.active ? "text-primary" : undefined)}>
                    {c.name} ({c.count})
                  </Link>
                ))}
                <Link href="/dashboard/labtest/competitivo" className={textLink("inline")}>
                  Ver protocolos
                </Link>
              </p>
            ) : (
              mode.highlights && <p className="text-[13px] leading-relaxed text-base-content/70">{mode.highlights.join(", ")}.</p>
            )}
            {mode.count > 0 && (
              <Link href={mode.filterHref} scroll={false} aria-current={mode.active ? "true" : undefined} className={textLink("inline", "mt-auto w-fit pt-1 text-[13px]")}>
                {mode.active ? "Mostrar todos os tipos" : `Ver ${mode.count === 1 ? "o teste" : "os testes"}`}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
