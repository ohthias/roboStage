// Os três modos do LabTest como porta de entrada: o que é cada um, quantos
// testes existem, atalho para filtrar a lista e para criar. No Competitivo,
// as competições com testes viram atalhos diretos.

import Link from "next/link";
import { ArrowRight, Check, Gauge, Plus, SlidersHorizontal, Trophy, type LucideIcon } from "lucide-react";
import { kit } from "@/components/stage/tool/kit-classes";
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

const LOOK: Record<LabTestModeKey, { icon: LucideIcon; chip: string; soft: string; ring: string }> = {
  competitive: { icon: Trophy, chip: "bg-primary text-primary-content", soft: "bg-primary/6", ring: "border-primary" },
  calibrabot: { icon: Gauge, chip: "bg-info text-info-content", soft: "bg-info/6", ring: "border-info" },
  custom: { icon: SlidersHorizontal, chip: "bg-accent text-accent-content", soft: "bg-accent/10", ring: "border-accent" },
};

export function ModeCards({ modes }: { modes: ModeSummary[] }) {
  return (
    <section aria-labelledby="labtest-modes" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="labtest-modes" className="stage-label text-base-content/60">
          / Modos de teste
        </h2>
        <p className="text-xs text-base-content/50">Clique num modo para filtrar a lista abaixo.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {modes.map((mode, i) => {
          const look = LOOK[mode.key];
          const Icon = look.icon;
          return (
            <article
              key={mode.key}
              className={`flex flex-col rounded-tl-2xl rounded-br-2xl border bg-base-100 transition motion-safe:animate-rise ${
                mode.active ? `${look.ring} stage-shadow` : "border-base-300 hover:border-base-content/25"
              }`}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <Link
                href={mode.filterHref}
                scroll={false}
                aria-current={mode.active ? "true" : undefined}
                className={`group flex flex-col gap-3 rounded-tl-2xl p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${look.soft}`}
              >
                <div className="flex items-start gap-3">
                  <span className={`stage-noise flex size-10 shrink-0 items-center justify-center rounded-tl-lg rounded-br-lg ${look.chip}`}>
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="flex items-center gap-1.5 text-base font-black tracking-tight">
                      {mode.label}
                      {mode.active && <Check className="size-4 text-primary" aria-label="filtro ativo" />}
                    </h3>
                    <p className="text-[11px] text-base-content/50">
                      {mode.executions} {mode.executions === 1 ? "execução" : "execuções"}
                    </p>
                  </div>
                  <p className="text-right">
                    <span className="block text-3xl font-black leading-none tabular-nums">{mode.count}</span>
                    <span className="text-[11px] text-base-content/50">{mode.count === 1 ? "teste" : "testes"}</span>
                  </p>
                </div>
                <p className="text-[13px] leading-5 text-base-content/65">{mode.description}</p>
                <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-base-content/70 group-hover:text-primary">
                  {mode.active ? "Mostrar todos os modos" : `Ver ${mode.count === 1 ? "o teste" : "os testes"}`}
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>

              {mode.competitions && (
                <div className="border-t border-base-300 px-4 py-3">
                  <p className="mb-1.5 text-[11px] font-medium text-base-content/50">Competições</p>
                  <div className="flex flex-wrap gap-1.5">
                    {mode.competitions.map((c) => (
                      <Link
                        key={c.key}
                        href={c.href}
                        scroll={false}
                        aria-current={c.active ? "true" : undefined}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                          c.active
                            ? "border-primary bg-primary/10 text-primary"
                            : c.count > 0
                              ? "border-base-300 text-base-content/75 hover:border-base-content/30"
                              : "border-dashed border-base-300 text-base-content/45 hover:text-base-content/70"
                        }`}
                      >
                        {c.name}
                        <span className="font-mono">{c.count}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {!mode.competitions && mode.highlights && (
                <div className="border-t border-base-300 px-4 py-3">
                  <p className="mb-1.5 text-[11px] font-medium text-base-content/50">O que dá para testar</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {mode.highlights.map((h) => (
                      <li key={h} className="rounded-full bg-base-200 px-2 py-0.5 text-[11px] text-base-content/70">
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-auto flex items-center gap-2 border-t border-base-300 px-4 py-2.5">
                <Link href={mode.createHref} className={`${kit.btn} ${kit.xs}`}>
                  <Plus /> Criar
                </Link>
                {mode.key === "competitive" && (
                  <Link href="/dashboard/labtest/competitivo" className={`${kit.btn} ${kit.xs} ${kit.ghost} ml-auto`}>
                    Protocolos <ArrowRight />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
