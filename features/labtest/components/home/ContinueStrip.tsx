// "Continuar de onde parou": os testes abertos com atividade mais recente,
// com atalho direto para registrar a próxima execução.

import Link from "next/link";
import { ArrowRight, History, Play } from "lucide-react";
import { ToolBadge } from "@/components/stage/tool/Tool";
import { kit } from "@/components/stage/tool/kit-classes";
import { getModeMeta, getRunVariant, summarizeConfig } from "@/features/labtest/lib/catalog";
import { statusBadge } from "@/features/labtest/components/shared";

export type ContinueTest = {
  id: string;
  name: string;
  mode: string;
  status: string;
  season: string | null;
  config: unknown;
  createdAt: Date;
  lastExecutedAt: Date | null;
  executionCount: number;
};

const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

function relative(date: Date, now: number) {
  const minutes = Math.round((date.getTime() - now) / 60000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return rtf.format(days, "day");
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export function ContinueStrip({ tests, now }: { tests: ContinueTest[]; now: number }) {
  if (tests.length === 0) return null;
  return (
    <section aria-labelledby="labtest-continue" className="space-y-3">
      <h2 id="labtest-continue" className="stage-label text-base-content/60">
        / Continuar de onde parou
      </h2>
      <ul className="grid gap-3 md:grid-cols-3">
        {tests.map((test) => {
          const meta = getModeMeta(test.mode);
          const variant = getRunVariant(test);
          const Icon = variant?.icon ?? meta.icon;
          const status = statusBadge(test.status);
          const last = test.lastExecutedAt ?? test.createdAt;
          return (
            <li
              key={test.id}
              className="flex flex-col gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3.5 motion-safe:animate-rise"
            >
              <div className="flex items-start gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-tl-lg rounded-br-lg bg-base-200 text-base-content/70">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/labtest/${test.id}`} className="block truncate text-sm font-semibold hover:text-primary">
                    {test.name}
                  </Link>
                  <p className="truncate text-xs text-base-content/55" title={summarizeConfig(test.mode, test.config)}>
                    {variant ? `${variant.competition} · ${variant.label}` : summarizeConfig(test.mode, test.config)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-base-content/55">
                <ToolBadge tone={status.tone} dot>
                  {status.label}
                </ToolBadge>
                <span className="inline-flex items-center gap-1">
                  <History className="size-3" />
                  {test.lastExecutedAt ? relative(last, now) : `criado ${relative(last, now)}`}
                </span>
                <span>
                  · {test.executionCount} {test.executionCount === 1 ? "execução" : "execuções"}
                </span>
              </div>
              <div className="mt-auto flex gap-2">
                <Link href={`/dashboard/labtest/${test.id}/execute`} className={`${kit.btn} ${kit.xs} ${kit.primary} flex-1`}>
                  <Play /> {test.executionCount ? "Executar de novo" : "Primeira execução"}
                </Link>
                <Link href={`/dashboard/labtest/${test.id}`} className={`${kit.btn} ${kit.xs}`} aria-label={`Abrir ${test.name}`}>
                  Abrir <ArrowRight />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
