"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  LEVEL_LABELS,
  type AwardOption,
  type FeedbackSection,
  type LevelKey,
  type RubricCategory,
} from "@/features/rubric/lib/fll";
import { rubricFileName, summarizeRubric } from "@/features/rubric/lib/summary";
import { asset } from "@/lib/assets";
import "./rubric-print.css";

interface RubricPrintReportProps {
  /** Ex.: "FIRST LEGO League Challenge". */
  program: string;
  /** Ex.: "Rubricas". */
  title: string;
  /** Destaque vermelho inclinado após o título (como no Header). Ex.: "Inovação & Robô". */
  highlight?: string;
  /** Prefixo do nome do arquivo PDF. Ex.: "Rubrica-FLL". */
  filePrefix: string;
  rubric: RubricCategory[];
  scores: Record<string, LevelKey | undefined>;
  comments: Record<string, string>;
  teamNumber: string;
  teamName: string;
  room: string;
  levelLabels?: Record<LevelKey, string>;
  /** Nota sobre os indicadores ⚙ (rodapé das tabelas). */
  gearNote?: string;
  feedbackSections?: FeedbackSection[];
  feedback?: Record<string, { good: string; reflect: string }>;
  awardOptions?: AwardOption[];
  awards?: Record<string, boolean>;
}

const LEVELS: LevelKey[] = [1, 2, 3, 4];

function formatDate(d: Date) {
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/**
 * Versão "documento" da rubrica, montada direto no <body> e exibida só na impressão.
 * Substitui a impressão da tela interativa (navbar, abas, cards-botão) por folhas A4
 * no formato das rubricas oficiais: resumo, feedback e uma tabela por categoria.
 * Também troca o document.title durante a impressão para o PDF sair com um nome útil.
 */
export default function RubricPrintReport({
  program,
  title,
  highlight,
  filePrefix,
  rubric,
  scores,
  comments,
  teamNumber,
  teamName,
  room,
  levelLabels = LEVEL_LABELS,
  gearNote = "Indicadores marcados com ⚙ contam também para a classificação de Core Values.",
  feedbackSections,
  feedback,
  awardOptions,
  awards,
}: RubricPrintReportProps) {
  const [mounted, setMounted] = useState(false);
  const [printedAt, setPrintedAt] = useState(() => new Date());

  useEffect(() => setMounted(true), []);

  // Nome do arquivo + carimbo de data no momento da impressão (botão ou Ctrl+P).
  useEffect(() => {
    let previous = document.title;
    const before = () => {
      const now = new Date();
      setPrintedAt(now);
      previous = document.title;
      document.title = rubricFileName({ prefix: filePrefix, teamNumber, teamName, date: now });
    };
    const after = () => {
      document.title = previous;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [filePrefix, teamNumber, teamName]);

  if (!mounted) return null;

  const summary = summarizeRubric(rubric, scores, comments);
  const teamLabel = [teamNumber.trim() && `#${teamNumber.trim()}`, teamName.trim()].filter(Boolean).join(" · ") || "Equipe não identificada";
  const hasFeedback = !!feedbackSections?.length;
  const selectedAwards = awardOptions?.filter((a) => awards?.[a.id]) ?? [];

  const fullTitle = highlight ? `${title} — ${highlight}` : title;
  const toneOf = (t?: string) => (t ? `rp-tone-${t}` : "rp-tone-none");

  const runHead = (section: string) => (
    <div className="rp-runhead">
      <span className="rp-runbrand">
        <span className="rp-dot" /> ROBOSTAGE <i>/</i> {program}
      </span>
      <span>
        {teamLabel} <i>/</i> {section}
      </span>
    </div>
  );

  const sectionTitle = (n: string, label: string) => (
    <h2 className="rp-h2">
      <span className="rp-h2num">{n}</span>
      <span className="rp-h2slash">/</span> {label}
    </h2>
  );

  return createPortal(
    <div className="rubric-print-root" aria-hidden="true">
      {/* ───────── Folha 1: identificação + resumo ───────── */}
      <section className="rp-sheet">
        <header className="rp-masthead">
          <div className="rp-mast-main">
            <p className="rp-kicker">
              <span className="rp-dot" /> ROBOSTAGE <i>/</i> AVALIAÇÃO <i>/</i> {program}
            </p>
            <h1 className="rp-title">
              {title}
              {highlight && (
                <>
                  {" "}
                  <span className="rp-highlight">{highlight}</span>
                </>
              )}
            </h1>
          </div>
          <div className="rp-mast-side">
            {/* eslint-disable-next-line @next/next/no-img-element -- impressão: <img> simples carrega sem otimizador */}
            <img src={asset("/brand/full_logo_primary.png")} alt="RoboStage" className="rp-logo" />
            <span className="rp-label">Gerado em {formatDate(printedAt)}</span>
          </div>
        </header>

        {sectionTitle("01", "Identificação")}
        <div className="rp-idgrid">
          <div className="rp-field rp-field-sm">
            <span className="rp-label">Equipe #</span>
            <strong className="rp-mono">{teamNumber.trim() || "—"}</strong>
          </div>
          <div className="rp-field rp-field-lg">
            <span className="rp-label">Nome da equipe</span>
            <strong>{teamName.trim() || "—"}</strong>
          </div>
          <div className="rp-field">
            <span className="rp-label">Sala de avaliação</span>
            <strong>{room.trim() || "—"}</strong>
          </div>
          <div className="rp-field rp-field-blank">
            <span className="rp-label">Avaliador(a)</span>
            <strong>&nbsp;</strong>
          </div>
        </div>

        {sectionTitle("02", "Pontuação")}
        <div className="rp-summary">
          <div className="rp-scorecard">
            <span className="rp-label rp-label-night">Total</span>
            <span className="rp-scorebig">{summary.totalScore}</span>
            <span className="rp-scoremax">/ {summary.totalMax} pts · {summary.pct}%</span>
            <div className="rp-meter">
              <span style={{ width: `${summary.pct}%` }} />
            </div>
            <span className={`rp-badge ${summary.answered ? toneOf(summary.classification.tone) : "rp-tone-none"}`}>
              <span className="rp-dot" />
              {summary.answered ? summary.classification.label : "Não avaliado"}
            </span>
          </div>

          <div className="rp-summary-side">
            {summary.categories.map((c) => (
              <div key={c.id} className="rp-catrow">
                <div className="rp-catrow-head">
                  <span>
                    <span className="rp-code">{c.code}</span> <strong>{c.name}</strong>
                  </span>
                  <span className="rp-mono">
                    {c.score}/{c.max}
                  </span>
                </div>
                <div className="rp-chunky">
                  <span style={{ width: `${c.max ? (c.score / c.max) * 100 : 0}%` }} />
                </div>
                <div className="rp-catrow-foot">
                  <span>
                    {c.completed}/{c.total} indicadores · média{" "}
                    <span className="rp-mono">{c.completed ? c.average.toFixed(2).replace(".", ",") : "—"}</span>
                  </span>
                  {c.classification && (
                    <span className={`rp-badge rp-badge-sm ${toneOf(c.classification.tone)}`}>{c.classification.label}</span>
                  )}
                </div>
              </div>
            ))}
            <div className="rp-cvrow">
              <span>
                <strong>⚙ Core Values</strong> <span className="rp-muted-inline">(estimado · {summary.gear.count} indicadores)</span>
              </span>
              <span className="rp-mono">
                {summary.gear.score}/{summary.gear.max}
              </span>
            </div>
          </div>
        </div>

        <div className={`rp-alert ${summary.complete ? "rp-alert-ok" : "rp-alert-warn"}`}>
          <strong>{summary.complete ? "Rubrica validada." : "Pendências:"}</strong>{" "}
          {summary.complete
            ? "Todos os indicadores avaliados e Excedentes justificados."
            : [
                summary.answered < summary.total && `${summary.total - summary.answered} indicador(es) sem avaliação`,
                summary.missingComments > 0 && `${summary.missingComments} "Excedente" sem comentário`,
              ]
                .filter(Boolean)
                .join(" · ")}
          {summary.answered > 0 && <span className="rp-alert-hint">{summary.classification.hint}</span>}
        </div>

        {hasFeedback && (
          <>
            {sectionTitle("03", "Feedback da sessão")}
            <div className="rp-feedback">
              {feedbackSections!.map((s) => (
                <div key={s.id} className={`rp-fbblock rp-fb-${s.id}`}>
                  <p className="rp-fbtitle">
                    <strong>{s.title}</strong> — {s.question}
                  </p>
                  <div className="rp-fbcols">
                    <div>
                      <span className="rp-label rp-label-good">Muito bom…</span>
                      <p className="rp-fbtext">{feedback?.[s.id]?.good?.trim() || " "}</p>
                    </div>
                    <div>
                      <span className="rp-label rp-label-reflect">Reflitam sobre…</span>
                      <p className="rp-fbtext">{feedback?.[s.id]?.reflect?.trim() || " "}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {awardOptions && awardOptions.length > 0 && (
          <div className="rp-awards">
            <span className="rp-label">Prêmios opcionais</span>
            <ul>
              {awardOptions.map((a) => (
                <li key={a.id} className={awards?.[a.id] ? "rp-award-on" : undefined}>
                  <span className="rp-box">{awards?.[a.id] ? "✓" : ""}</span>
                  {a.name}
                </li>
              ))}
            </ul>
            {selectedAwards.length === 0 && <p className="rp-muted">Nenhum prêmio opcional indicado.</p>}
          </div>
        )}

        <div className="rp-signatures">
          <div>
            <span />
            <span className="rp-label">Assinatura do(a) avaliador(a)</span>
          </div>
          <div>
            <span />
            <span className="rp-label">Data</span>
          </div>
        </div>
      </section>

      {/* ───────── Uma folha por categoria ───────── */}
      {rubric.map((cat) => {
        const cs = summary.categories.find((c) => c.id === cat.id)!;
        return (
          <section key={cat.id} className="rp-sheet rp-break">
            {runHead(fullTitle)}
            <header className="rp-cathead">
              <div className="rp-cathead-main">
                <span className="rp-sticker">{cat.code}</span>
                <h2 className="rp-cattitle">{cat.name}</h2>
              </div>
              <div className="rp-catscore">
                <span className="rp-label rp-label-night">Pontos</span>
                <strong>
                  {cs.score}
                  <small>/{cs.max}</small>
                </strong>
                <span className={`rp-badge rp-badge-sm ${toneOf(cs.classification?.tone)}`}>
                  {cs.classification?.label ?? "Não avaliado"}
                </span>
              </div>
            </header>
            <p className="rp-instructions">{cat.instructions}</p>

            <table className="rp-grid">
              <colgroup>
                <col className="rp-col-crit" />
                <col className="rp-col-lvl" />
                <col className="rp-col-lvl" />
                <col className="rp-col-lvl" />
                <col className="rp-col-exc" />
              </colgroup>
              <thead>
                <tr>
                  <th className="rp-th-crit">
                    <span className="rp-label rp-label-night">Critério</span>
                  </th>
                  {LEVELS.map((l) => (
                    <th key={l} className={`rp-th-lvl rp-lvl-${l}`}>
                      <span className="rp-lvlnum">{l}</span>
                      <span className="rp-lvlname">{levelLabels[l]}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              {cat.criteria.map((crit, ci) => (
                <tbody key={crit.id} className="rp-critgroup">
                  {crit.indicators.map((ind, j) => {
                    const sel = scores[ind.id];
                    const comment = comments[ind.id]?.trim();
                    return (
                      <tr key={ind.id} className={sel === undefined ? "rp-unanswered" : undefined}>
                        {j === 0 && (
                          <th scope="rowgroup" rowSpan={crit.indicators.length} className="rp-crit">
                            <span className="rp-critnum">{String(ci + 1).padStart(2, "0")}</span>
                            <span className="rp-critcode">{crit.code}</span>
                            <span className="rp-critq">{crit.question}</span>
                          </th>
                        )}
                        {LEVELS.map((l) => {
                          const on = sel === l;
                          return (
                            <td key={l} className={on ? `rp-cell rp-on rp-lvl-${l}` : "rp-cell"}>
                              <span className="rp-cellhead">
                                <span className="rp-box">{ind.gear ? "⚙" : on ? "✓" : ""}</span>
                              </span>
                              {l < 4 ? (
                                <span className="rp-desc">{ind.descriptions[l - 1]}</span>
                              ) : on ? (
                                <span className={comment ? "rp-comment" : "rp-missing"}>
                                  {comment || "Comentário obrigatório não preenchido"}
                                </span>
                              ) : null}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
            <p className="rp-footnote">
              <span className="rp-legend rp-lvl-3" /> nível marcado <i>/</i> ⚙ {gearNote} <i>/</i>{" "}
              <span className="rp-legend rp-legend-empty" /> ainda não avaliado
            </p>
          </section>
        );
      })}
    </div>,
    document.body,
  );
}
