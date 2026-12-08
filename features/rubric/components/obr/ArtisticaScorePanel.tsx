"use client";

import { Eraser, Printer } from "lucide-react";
import { ChunkyProgress, InlineAlert, Panel, ProgressRing, ToolBadge, ToolButton, type Tone } from "@/components/stage";
import {
  BRING_LIST,
  FEATURE_COUNT,
  FEATURES_CATEGORY,
  INTERVIEW_FACTS,
  READINESS_THRESHOLDS,
  type LevelKey,
  type RubricCategory,
} from "@/features/rubric/lib/obr-artistica";

interface ArtisticaScorePanelProps {
  categories: RubricCategory[];
  /** Quantos recursos já foram escolhidos (o máximo é contado como se fossem 4). */
  featureCount: number;
  scores: Record<string, LevelKey | undefined>;
  comments: Record<string, string>;
  checklist: Record<string, boolean>;
  onReset: () => void;
  onPrint: () => void;
}

const stageTone: Record<string, Tone> = { error: "primary", warning: "warning", info: "info", success: "success" };

function classify(avg: number) {
  let r = READINESS_THRESHOLDS[0];
  for (const t of READINESS_THRESHOLDS) if (avg >= t.min) r = t;
  return r;
}

const PER_FEATURE = 3;

export default function ArtisticaScorePanel({
  categories,
  featureCount,
  scores,
  comments,
  checklist,
  onReset,
  onPrint,
}: ArtisticaScorePanelProps) {
  const missingFeatures = Math.max(0, FEATURE_COUNT - featureCount);

  const breakdown = categories.map((cat) => {
    const indicators = cat.criteria.flatMap((c) => c.indicators);
    const extra = cat.id === FEATURES_CATEGORY.id ? missingFeatures * PER_FEATURE : 0;
    const total = indicators.length + extra;
    const answered = indicators.filter((i) => scores[i.id] !== undefined);
    const score = answered.reduce((s, i) => s + (scores[i.id] ?? 0), 0);
    return {
      id: cat.id,
      name: cat.name,
      score,
      max: total * 4,
      completed: answered.length,
      total,
      classification: answered.length ? classify(score / answered.length) : null,
    };
  });

  const all = categories.flatMap((c) => c.criteria.flatMap((cr) => cr.indicators));
  const totalCount = breakdown.reduce((s, b) => s + b.total, 0);
  const answeredCount = breakdown.reduce((s, b) => s + b.completed, 0);
  const totalScore = breakdown.reduce((s, b) => s + b.score, 0);
  const totalMax = totalCount * 4;
  const avg = answeredCount ? totalScore / answeredCount : 0;
  const pct = totalMax ? Math.round((totalScore / totalMax) * 100) : 0;
  const estimate = totalMax ? Math.round((totalScore / totalMax) * INTERVIEW_FACTS.maxPoints) : 0;
  const overall = classify(avg);

  const missingEvidence = all.filter((i) => scores[i.id] === 4 && !comments[i.id]?.trim());
  const packed = BRING_LIST.filter((b) => checklist[b.id]).length;

  return (
    <Panel
      title="Prontidão para a entrevista"
      footer={
        <div className="no-print flex w-full gap-2">
          <ToolButton variant="ghost" icon={<Eraser />} onClick={onReset} className="flex-1">
            Limpar
          </ToolButton>
          <ToolButton variant="primary" icon={<Printer />} onClick={onPrint} className="flex-1">
            Imprimir / PDF
          </ToolButton>
        </div>
      }
    >
      <div className="flex items-center gap-4">
        <ProgressRing value={pct} size={84} tone={stageTone[overall.tone]} />
        <div className="min-w-0">
          <ToolBadge tone={stageTone[overall.tone]} dot>
            {overall.label}
          </ToolBadge>
          <p className="mt-1 font-mono text-xs text-base-content/70">
            ≈ {estimate} / {INTERVIEW_FACTS.maxPoints} pts
          </p>
          <p className="mt-1 text-[11px] leading-snug text-base-content/60">{overall.hint}</p>
        </div>
      </div>
      <p className="mt-2 text-[10px] leading-snug text-base-content/50">
        Estimativa proporcional aos níveis marcados. Não é a nota que os juízes vão dar.
      </p>

      <div className="mt-4 space-y-3 border-t border-base-300 pt-3">
        {breakdown.map((cat) => (
          <div key={cat.id}>
            <ChunkyProgress value={cat.score} max={cat.max || 1} tone="secondary" showValue={false} label={cat.name} />
            <div className="mt-1 flex items-center justify-between text-[11px] text-base-content/60">
              <span>
                {cat.completed}/{cat.total} linhas ·{" "}
                <span className="font-mono">
                  {cat.score}/{cat.max}
                </span>
              </span>
              {cat.classification && <ToolBadge tone={stageTone[cat.classification.tone]}>{cat.classification.label}</ToolBadge>}
            </div>
          </div>
        ))}
        <div>
          <ChunkyProgress value={packed} max={BRING_LIST.length} tone="accent" showValue={false} label="Material separado" />
          <p className="mt-1 text-[11px] text-base-content/60">
            {packed}/{BRING_LIST.length} itens da lista
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {missingFeatures > 0 && (
          <InlineAlert type="info">
            Escolham {missingFeatures === FEATURE_COUNT ? "os quatro recursos" : `mais ${missingFeatures} recurso(s)`} na aba
            Preparação.
          </InlineAlert>
        )}
        {answeredCount < totalCount && missingFeatures === 0 && (
          <InlineAlert type="warning">Faltam {totalCount - answeredCount} linha(s) para concluir a autoavaliação.</InlineAlert>
        )}
        {missingEvidence.length > 0 && (
          <InlineAlert type="error">
            {missingEvidence.length} linha(s) em &quot;Destaque&quot; sem a evidência anotada.
          </InlineAlert>
        )}
        {answeredCount === totalCount && missingEvidence.length === 0 && (
          <InlineAlert type="success">Autoavaliação completa. Agora ensaiem com o cronômetro!</InlineAlert>
        )}
      </div>
    </Panel>
  );
}
