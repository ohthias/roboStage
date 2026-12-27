"use client";

// Aba de foco do teste: o que importa nesta competição (ou modo), os
// indicadores que respondem a isso, alertas próprios (pontos deixados na
// mesa, metas, instabilidade, amostra recomendada) e um painel pronto que
// pode ir para "Meu painel".

import {
  Bot,
  Cog,
  FlaskConical,
  Gauge,
  LayoutDashboard,
  LifeBuoy,
  SlidersHorizontal,
  Theater,
  TrendingDown,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { Panel, ToolButton } from "@robostage/stageui/tool/Tool";
import type { FocusIcon, FocusLens, FocusSummary, TestFocus } from "@/features/labtest/lib/test-focus";
import type { ViewWidget } from "@/features/labtest/lib/view-dashboard";
import { ViewWidgetBody, type ViewContext } from "./ViewWidgets";
import { VIEW_WIDGET_ICON } from "./ViewDashboard";
import { ToolProgress } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";

export const FOCUS_ICONS: Record<FocusIcon, LucideIcon> = {
  trophy: Trophy,
  bot: Bot,
  rescue: LifeBuoy,
  stage: Theater,
  gear: Cog,
  flask: FlaskConical,
  gauge: Gauge,
  sliders: SlidersHorizontal,
};

const SPAN: Record<ViewWidget["size"], string> = {
  sm: "",
  md: "md:col-span-2",
  lg: "md:col-span-2 xl:col-span-3",
  full: "md:col-span-2 xl:col-span-4",
};

const fmt = (v: number | null, unit?: string | null, percent?: boolean) =>
  v === null
    ? "—"
    : `${v.toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 })}${percent ? "%" : unit ? ` ${unit}` : ""}`;

const TONE = {
  good: "border-success/40 bg-success/5",
  warn: "border-warning/50 bg-warning/10",
  neutral: "border-base-300 bg-base-100",
} as const;

function LensCard({ lens, big = false }: { lens: FocusLens; big?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 rounded-tl-xl rounded-br-xl border p-4 ${TONE[lens.tone]} ${big ? "sm:col-span-2" : ""}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/55">{lens.title}</p>
      <p className={`${big ? "text-4xl" : "text-2xl"} font-black tabular-nums tracking-tight`}>
        {fmt(lens.value, lens.metric.unit, lens.percent)}
        <span className="ml-1 text-xs font-normal text-base-content/45">média</span>
      </p>
      <p className="text-xs text-base-content/60">{lens.question}</p>
      <p className="flex items-center gap-1 text-[11px] text-base-content/50">
        {lens.trend > 0 && <TrendingUp className="size-3 text-success" aria-label="melhorando" />}
        {lens.trend < 0 && <TrendingDown className="size-3 text-warning-content" aria-label="piorando" />}
        {lens.detail} · n = {lens.n}
      </p>
      {lens.belowTarget && lens.n >= 3 && <p className="text-[11px] font-semibold text-warning-content">Média ainda fora da meta.</p>}
    </div>
  );
}

export function FocusPanel({
  focus,
  summary,
  widgets,
  ctx,
  onUseInDashboard,
  executeHref,
}: {
  focus: TestFocus;
  summary: FocusSummary;
  widgets: ViewWidget[];
  ctx: ViewContext;
  onUseInDashboard: () => void;
  executeHref?: string;
}) {
  const Icon = FOCUS_ICONS[focus.tabIcon];
  const n = ctx.rows.length;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 rounded-tl-2xl rounded-br-2xl border border-primary/20 bg-primary/5 p-5 sm:flex-row sm:items-start">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-tl-lg rounded-br-lg bg-primary text-primary-content">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/55">Foco · {focus.competition}</p>
          <p className="mt-1 text-base font-semibold leading-6">{focus.headline}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {focus.questions.map((q) => (
              <li key={q} className="rounded-full border border-base-300 bg-base-100 px-2.5 py-0.5 text-xs text-base-content/70">
                {q}
              </li>
            ))}
          </ul>
        </div>
        <ToolButton size="sm" icon={<LayoutDashboard />} onClick={onUseInDashboard} className="shrink-0">
          Usar em Meu painel
        </ToolButton>
      </section>

      {n === 0 ? (
        <Panel>
          <p className="text-sm text-base-content/60">
            Nenhuma execução com os filtros atuais. Os indicadores da {focus.competition} aparecem a partir da primeira.
            {executeHref && (
              <>
                {" "}
                <a href={executeHref} className={textLink()}>
                  Registrar agora
                </a>
              </>
            )}
          </p>
        </Panel>
      ) : (
        <>
          <section aria-label="Indicadores do foco" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {summary.main && <LensCard lens={summary.main} big />}
            {summary.lenses.map((l) => (
              <LensCard key={l.id} lens={l} />
            ))}
          </section>

          <div className="grid gap-3 lg:grid-cols-3">
            {summary.pointsLeft.length > 0 && (
              <Panel title="Pontos deixados na mesa" icon={<Trophy />} className="lg:col-span-2">
                <p className="mb-2 text-xs text-base-content/55">Máximo da missão menos a média dos rounds: onde treinar primeiro.</p>
                <ul className="flex flex-col gap-1.5">
                  {summary.pointsLeft.slice(0, 6).map((p) => (
                    <li key={p.metric.key} className="grid grid-cols-[minmax(0,1fr)_8rem_4.5rem] items-center gap-3 text-sm">
                      <span className="truncate" title={p.metric.label}>
                        {p.metric.label}
                      </span>
                      <span className="h-2 overflow-hidden rounded-full bg-base-200" aria-hidden>
                        <span className="block h-full bg-primary" style={{ width: `${Math.min(100, (p.avg / p.max) * 100)}%` }} />
                      </span>
                      <span className="text-right font-mono text-xs tabular-nums text-error">−{fmt(p.lost)} pts</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            {summary.goals.total > 0 && (
              <Panel title="Metas">
                <p className="text-3xl font-black tabular-nums">
                  {summary.goals.met}
                  <span className="text-base font-normal text-base-content/50"> de {summary.goals.total}</span>
                </p>
                <p className="text-xs text-base-content/60">metas atingidas pela média das execuções filtradas.</p>
              </Panel>
            )}
            {summary.recommended !== null && (
              <Panel title="Amostra">
                <p className="text-3xl font-black tabular-nums">
                  {n}
                  <span className="text-base font-normal text-base-content/50"> de {summary.recommended}</span>
                </p>
                <ToolProgress className="w-full" value={Math.min(n, summary.recommended)} max={summary.recommended} />
                <p className="mt-1 text-xs text-base-content/60">execuções recomendadas pela biblioteca para a leitura fazer sentido.</p>
              </Panel>
            )}
            {summary.unstable && (
              <Panel title="Mais instável">
                <p className="text-sm font-semibold">{summary.unstable.metric.label}</p>
                <p className="text-xs text-base-content/60">
                  Varia {Math.round(summary.unstable.cv)}% entre execuções. Anote condições (bateria, posição, piso) para achar a causa.
                </p>
              </Panel>
            )}
          </div>

          <section aria-label={`Painel da aba ${focus.tabLabel}`} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {widgets.map((w) => {
              const WIcon = VIEW_WIDGET_ICON[w.type];
              return (
                <Panel key={w.id} title={w.title} icon={<WIcon />} className={SPAN[w.size]}>
                  <ViewWidgetBody widget={w} ctx={ctx} height={w.size === "sm" ? 180 : 240} />
                </Panel>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
