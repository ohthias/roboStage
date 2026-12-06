"use client";

import { useId, useState, type ReactNode } from "react";
import { BookOpen, Check, ExternalLink, Lightbulb, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";

import { InlineAlert, ToolBadge, ToolButton, ToolTabs, cn, useToolConfirm } from "@/components/stage";
import { AWARD_CATEGORIES, checklistProgress, type Award, type AwardSeason } from "@/features/leagues/ftc/awards/lib/awards";
import { useAwardChecklist } from "@/features/leagues/ftc/awards/lib/storage";

import { AWARD_ICONS, CATEGORY_TILE, PORTFOLIO_LABEL } from "./meta";

type Tab = "criteria" | "evidence" | "checklist" | "interview";

/* ------------------------------------------------------------ selos */

/** Marca de conteúdo oficial (Competition Manual). */
export function OfficialMark({ children = "Oficial" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary">
      <ShieldCheck size={13} aria-hidden /> {children}
    </span>
  );
}

/** Marca de sugestão educativa do RoboStage. */
export function SuggestionMark({ children = "Sugestão RoboStage" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[color-mix(in_oklab,var(--color-accent)_45%,var(--color-base-content))]">
      <Sparkles size={13} aria-hidden /> {children}
    </span>
  );
}

/** Caixa de sugestão: borda tracejada amarela, para nunca parecer texto do manual. */
function SuggestionBox({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-md border border-dashed border-accent bg-accent/10 p-3", className)}>{children}</div>;
}

function SectionLabel({ children, mark }: { children: ReactNode; mark: ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-base-content/55">{children}</h3>
      {mark}
    </div>
  );
}

/* ---------------------------------------------------------- detalhe */

export function AwardDetail({
  award,
  season,
  hideTitle = false,
  headingId,
}: {
  award: Award;
  season: AwardSeason;
  /** No diálogo do celular o título já aparece no topo. */
  hideTitle?: boolean;
  headingId?: string;
}) {
  const [tab, setTab] = useState<Tab>("criteria");
  const { checked, toggle, reset } = useAwardChecklist(season.key, award);
  const { confirm, dialog } = useToolConfirm();
  const progress = checklistProgress(award, checked);
  const Icon = AWARD_ICONS[award.icon];
  const category = AWARD_CATEGORIES[award.category];
  const portfolio = PORTFOLIO_LABEL[award.portfolio];
  const panelId = useId();

  const required = award.criteria.filter((c) => c.level === "required");
  const encouraged = award.criteria.filter((c) => c.level === "encouraged");

  async function handleReset() {
    const ok = await confirm({
      title: "Redefinir este checklist?",
      message: `Os ${progress.done} itens marcados de ${award.name} serão desmarcados neste aparelho.`,
      confirmLabel: "Redefinir",
    });
    if (ok) reset();
  }

  return (
    <div className="space-y-4">
      {/* ----------------------------------------------------- topo */}
      <header className="space-y-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm", CATEGORY_TILE[award.category])}>
            <Icon size={22} />
          </span>
          <div className="min-w-0">
            {!hideTitle && (
              <h2 id={headingId} className="text-xl font-bold leading-tight tracking-tight">
                {award.name}
              </h2>
            )}
            <p className="text-[13px] text-base-content/60">
              {award.ptName}
              {award.sponsor && <> · patrocínio {award.sponsor}</>}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <ToolBadge tone="ink">{category.short === category.label ? category.label : `${category.short} · ${category.label}`}</ToolBadge>
          {portfolio && <ToolBadge tone={award.portfolio === "required" ? "primary" : "ink"}>{portfolio}</ToolBadge>}
          {award.optional && <ToolBadge tone="warning">Opcional no evento</ToolBadge>}
          {!award.judged && <ToolBadge tone="info">Sem entrevista</ToolBadge>}
        </div>

        <div className="rounded-md border border-base-300 border-l-4 border-l-secondary bg-base-100 p-3">
          <SectionLabel mark={<OfficialMark>§{award.manual.section}</OfficialMark>}>O que reconhece</SectionLabel>
          <p className="text-[13px] leading-relaxed">{award.recognizes}</p>
        </div>
      </header>

      {/* ----------------------------------------------------- abas */}
      <ToolTabs<Tab>
        value={tab}
        onChange={setTab}
        className="overflow-x-auto [scrollbar-width:none]"
        tabs={[
          { value: "criteria", label: "Critérios", count: award.criteria.length || undefined },
          { value: "evidence", label: "Evidências" },
          { value: "checklist", label: `Checklist ${progress.done}/${progress.total}` },
          { value: "interview", label: "Entrevista" },
        ]}
      />

      <div id={panelId} role="tabpanel" aria-label={{ criteria: "Critérios", evidence: "Evidências", checklist: "Checklist", interview: "Entrevista" }[tab]}>
        {tab === "criteria" && (
          <div className="space-y-4">
            {award.criteria.length === 0 && award.criteriaNote && (
              <div className="rounded-md border border-base-300 border-l-4 border-l-secondary bg-base-100 p-3 text-[13px] leading-relaxed">
                <OfficialMark />
                <p className="mt-1">{award.criteriaNote}</p>
              </div>
            )}
            {required.length > 0 && <CriteriaGroup title="Obrigatórios" award={award} criteria={required} />}
            {encouraged.length > 0 && <CriteriaGroup title="Incentivados" award={award} criteria={encouraged} />}

            {award.notes && award.notes.length > 0 && (
              <div>
                <SectionLabel mark={<OfficialMark />}>Regras ligadas</SectionLabel>
                <ul className="space-y-2">
                  {award.notes.map((n) => (
                    <li key={n.rule} className="rounded-md border border-base-300 border-l-4 border-l-secondary bg-base-100 p-3 text-[13px] leading-relaxed">
                      <span className="mr-1.5 font-mono text-[11px] font-semibold text-secondary">{n.rule}</span>
                      {n.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === "evidence" && (
          <div>
            <SectionLabel mark={<SuggestionMark />}>O que a equipe pode mostrar</SectionLabel>
            <SuggestionBox>
              <ul className="space-y-2 text-[13px] leading-relaxed">
                {award.evidence.map((e) => (
                  <li key={e} className="flex gap-2">
                    <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-base-content/40" />
                    {e}
                  </li>
                ))}
              </ul>
            </SuggestionBox>
            <p className="mt-2 text-[11px] text-base-content/55">
              Exemplos para inspirar. Os juízes avaliam só pelos critérios oficiais e pelo que a equipe apresenta no evento.
            </p>
          </div>
        )}

        {tab === "checklist" && (
          <div>
            <SectionLabel mark={<SuggestionMark />}>Preparação</SectionLabel>
            <div className="mb-3 flex items-center gap-3">
              <div
                role="progressbar"
                aria-label={`Checklist de ${award.name}`}
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.done}
                aria-valuetext={`${progress.done} de ${progress.total} itens`}
                className="h-2 flex-1 overflow-hidden rounded-full bg-base-300"
              >
                <div
                  className={cn("h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300", progress.percent === 100 ? "bg-success" : "bg-primary")}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <span className="font-mono text-[12px] tabular-nums text-base-content/70">
                {progress.done}/{progress.total}
              </span>
              <ToolButton size="xs" variant="ghost" icon={<RotateCcw />} onClick={handleReset} disabled={progress.done === 0}>
                Redefinir
              </ToolButton>
            </div>

            <ul className="space-y-1.5">
              {award.checklist.map((item) => {
                const on = checked.includes(item.id);
                return (
                  <li key={item.id}>
                    <label
                      className={cn(
                        "group flex min-h-11 cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 text-[13px] leading-snug motion-safe:transition-colors",
                        on ? "border-success/40 bg-success/[0.06]" : "border-base-300 bg-base-100 hover:border-base-content/25",
                      )}
                    >
                      <input type="checkbox" checked={on} onChange={() => toggle(item.id)} className="peer sr-only" />
                      <span
                        aria-hidden
                        className={cn(
                          "mt-px grid size-[18px] shrink-0 place-items-center rounded border-2 motion-safe:transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary",
                          on ? "border-success bg-success text-success-content" : "border-base-content/30 bg-base-100",
                        )}
                      >
                        <Check size={12} strokeWidth={3} className={cn("motion-safe:transition-transform", on ? "scale-100" : "scale-0")} />
                      </span>
                      <span className={cn(on && "text-base-content/55 line-through decoration-base-content/30")}>{item.text}</span>
                    </label>
                  </li>
                );
              })}
            </ul>

            {progress.total > 0 && progress.done === progress.total && (
              <InlineAlert type="success" className="mt-3">
                Checklist completo. Bom trabalho na preparação!
              </InlineAlert>
            )}
            <p className="mt-2 text-[11px] text-base-content/55">
              Salvo só neste aparelho. O checklist ajuda a organizar a preparação e não é uma avaliação oficial nem garante prêmio.
            </p>
          </div>
        )}

        {tab === "interview" && (
          <div>
            <SectionLabel mark={<SuggestionMark />}>Perguntas para ensaiar</SectionLabel>
            <SuggestionBox>
              <ol className="list-decimal space-y-2 pl-5 text-[13px] leading-relaxed marker:font-mono marker:text-[11px] marker:text-base-content/50">
                {award.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ol>
            </SuggestionBox>
            {award.judged && (
              <p className="mt-2 text-[11px] leading-relaxed text-base-content/55">
                Perguntas de treino, não as do banco oficial. Na Initial Interview, o JUDGE Advisor escolhe duas perguntas de
                abertura do banco oficial (uma de MCI e uma de TA), e os juízes podem fazer outras (§6.1.2).
              </p>
            )}
          </div>
        )}
      </div>

      {/* ------------------------------------------------- referência */}
      <footer className="rounded-md border border-base-300 bg-base-200/50 p-3">
        <p className="flex items-center gap-1.5 text-[12px] font-semibold">
          <BookOpen size={14} aria-hidden /> Competition Manual {season.name} · {season.manual.version}
        </p>
        <p className="mt-0.5 text-[12px] text-base-content/65">
          Seção {award.manual.section}, página {award.manual.page}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <a href={season.manual.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-7 items-center gap-1 rounded-md border border-base-300 bg-base-100 px-2 text-xs font-semibold hover:border-base-content/30 focus-visible:outline-2 focus-visible:outline-primary">
            Manual (PDF) <ExternalLink size={12} aria-hidden />
            <span className="sr-only">(abre em nova aba)</span>
          </a>
          <a href={season.manual.htmlUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-7 items-center gap-1 rounded-md border border-base-300 bg-base-100 px-2 text-xs font-semibold hover:border-base-content/30 focus-visible:outline-2 focus-visible:outline-primary">
            Manual (HTML) <ExternalLink size={12} aria-hidden />
            <span className="sr-only">(abre em nova aba)</span>
          </a>
        </div>
      </footer>

      {dialog}
    </div>
  );
}

function CriteriaGroup({ title, award, criteria }: { title: string; award: Award; criteria: Award["criteria"] }) {
  return (
    <div>
      <SectionLabel mark={<OfficialMark>Manual §{award.manual.section}</OfficialMark>}>{title}</SectionLabel>
      <ol className="space-y-2.5">
        {criteria.map((c) => (
          <li key={c.number} className="rounded-md border border-base-300 border-l-4 border-l-secondary bg-base-100 p-3">
            <ToolBadge tone={c.level === "required" ? "primary" : "info"}>
              {c.level === "required" ? "Obrigatório" : "Incentivado"} {c.number}
            </ToolBadge>
            <p className="mt-1.5 text-[13px] font-medium leading-relaxed">{c.text}</p>
            {c.items && (
              <ol className="mt-1.5 list-[upper-alpha] space-y-1 pl-5 text-[13px] leading-relaxed text-base-content/85 marker:font-mono marker:text-[11px] marker:font-semibold marker:text-secondary">
                {c.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ol>
            )}
            <SuggestionBox className="mt-2.5 p-2.5">
              <p className="flex items-center gap-1 text-[11px] font-semibold text-base-content/70">
                <Lightbulb size={12} aria-hidden /> Em outras palavras <span className="font-normal text-base-content/50">· RoboStage</span>
              </p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-base-content/80">{c.plain}</p>
            </SuggestionBox>
          </li>
        ))}
      </ol>
    </div>
  );
}
