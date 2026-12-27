"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ExternalLink } from "lucide-react";
import { ChunkyProgress, Panel, ToolBadge, ToolInput, Segmented, cn } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { ToolCheckbox } from "@/components/kit";
import { DOCS, ETAPA_LABEL, forEtapa, stageFacts, type CheckItem, type Etapa, type Nivel } from "../lib/rules";
import { finalMax, finalScore, fmtPts, type SheetSet } from "../lib/sheets";
import "./print.css";

export const fieldLabel = "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60";
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className={fieldLabel}>{label}</span>
      {children}
    </label>
  );
}

/** Nome, nível e etapa: os três dados que toda visão pede. */
export function IdentityFields({
  nameLabel, name, onName, nivel, onNivel, etapa, onEtapa,
}: {
  nameLabel: string;
  name: string;
  onName: (v: string) => void;
  nivel?: Nivel;
  onNivel?: (v: Nivel) => void;
  etapa: Etapa;
  onEtapa: (v: Etapa) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field label={nameLabel} className="flex-[1_1_14rem]">
        <ToolInput value={name} maxLength={80} onChange={(e) => onName(e.target.value)} />
      </Field>
      {nivel && onNivel && (
        <div>
          <span className={fieldLabel}>Nível</span>
          <Segmented<Nivel> label="Nível" value={nivel} onChange={onNivel} options={[{ value: "1", label: "1" }, { value: "2", label: "2" }]} />
        </div>
      )}
      <div>
        <span className={fieldLabel}>Etapa</span>
        <Segmented<Etapa>
          label="Etapa"
          value={etapa}
          onChange={onEtapa}
          options={(["estadual", "nacional"] as const).map((v) => ({ value: v, label: v === "estadual" ? "Estadual" : "Nacional", title: ETAPA_LABEL[v] }))}
        />
      </div>
    </div>
  );
}

/** Nota estimada e o que cada parte rende. */
export function ScoreSummary({ etapa, sheets, title }: { etapa: Etapa; sheets: SheetSet; title: string }) {
  const s = finalScore(etapa, sheets);
  const evaluated = s.parts.filter((p) => p.started).length;
  return (
    <div>
      <p className={fieldLabel}>{title}</p>
      <p className="font-mono text-4xl font-bold leading-none tabular-nums">
        {fmtPts(s.total)}
        <span className="text-sm font-semibold text-base-content/60"> / {finalMax(etapa)}</span>
      </p>
      <p className="mt-1 text-xs text-base-content/60">
        {evaluated === s.parts.length ? "Todas as partes avaliadas." : `${evaluated} de ${s.parts.length} partes avaliadas; o resto conta como zero.`}
      </p>
      <div className="mt-3 space-y-2">
        {s.parts.map((p) => (
          <div key={p.id}>
            <div className="mb-0.5 flex justify-between gap-2 text-xs">
              <span className="font-semibold">{p.label}</span>
              <span className="font-mono tabular-nums text-base-content/70">{p.started ? `${fmtPts(p.weighted)} / ${fmtPts(p.weightedMax)}` : "sem nota"}</span>
            </div>
            <ChunkyProgress value={Math.max(0, p.weighted)} max={p.weightedMax} tone="secondary" showValue={false} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CheckList({ items, etapa, done, onToggle }: { items: CheckItem[]; etapa: Etapa; done: Record<string, boolean>; onToggle: (id: string) => void }) {
  return (
    <ul className="divide-y divide-base-300">
      {forEtapa(items, etapa).map((i) => (
        <li key={i.id}>
          <label className="flex cursor-pointer items-start gap-3 py-2.5">
            <ToolCheckbox className="mt-0.5" checked={!!done[i.id]} onChange={() => onToggle(i.id)} />
            <span className="min-w-0 flex-1 text-[13px]">
              <span className={cn("font-semibold", done[i.id] && "text-base-content/60 line-through")}>{i.label}</span>
              {i.hint && <span className="block text-xs text-base-content/60">{i.hint}</span>}
            </span>
            {i.confirm && <ConfirmTag />}
          </label>
        </li>
      ))}
    </ul>
  );
}

export function ConfirmTag() {
  return (
    <span title="Conferido no manual de 2025. Confirme no manual da sua etapa em 2026." className="shrink-0">
      <ToolBadge tone="warning">confirmar</ToolBadge>
    </span>
  );
}

/** Regras da etapa, iguais nas três visões. Fechado por padrão. */
export function RulesPanel({ etapa }: { etapa: Etapa }) {
  const facts = stageFacts(etapa);
  const links = etapa === "nacional"
    ? [["Manual da Nacional", DOCS.manualNacional], ["Fichas da Nacional", DOCS.fichasNacional]]
    : [["Manual da Estadual", DOCS.manualEstadual], ["Área de competição", DOCS.areaEstadual]];
  const formula = etapa === "nacional"
    ? "Vídeo 15% + Pôster 15% + Entrevista 30% + melhor Palco 40% + Sustentabilidade (até 10) + Stand (até 5)"
    : "Entrevista 40% + melhor Palco 60% + Sustentabilidade (até 10)";
  return (
    <Panel title={`Regras usadas · ${ETAPA_LABEL[etapa]} 2026`} collapsible defaultOpen={false}>
      <dl className="grid gap-x-6 sm:grid-cols-2">
        {facts.map((f) => (
          <div key={f.label} className="flex items-center justify-between gap-2 border-b border-base-300 py-2 text-[13px]">
            <dt className="text-base-content/70">{f.label}</dt>
            <dd className="flex items-center gap-2 font-semibold">{f.value}{f.confirm && <ConfirmTag />}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[13px] leading-relaxed"><b>Nota final:</b> {formula}.</p>
      <p className="mt-1 text-[13px] leading-relaxed"><b>Empate:</b> maior soma dos dois palcos; depois, menos pontos descontados; depois, nova apresentação.</p>
      {etapa === "estadual" && (
        <p className="mt-1 text-[13px] leading-relaxed text-base-content/70">
          As fichas por critério são as da Nacional. Confirme com a organização do seu estado se ela usa as mesmas.
        </p>
      )}
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
        {links.map(([label, href]) => (
          <TextLink key={href} href={href}>{label} <ExternalLink className="inline size-3" aria-hidden /></TextLink>
        ))}
      </p>
      <p className="mt-2 text-xs text-base-content/60">Ferramenta de treino e apoio, sem vínculo com a OBR. Vale sempre o manual oficial.</p>
    </Panel>
  );
}

/** Folha que só existe na impressão. Montada só enquanto imprime. */
export function usePrint() {
  const [sheet, setSheet] = useState<ReactNode>(null);
  useEffect(() => {
    if (!sheet) return;
    const done = () => setSheet(null);
    window.addEventListener("afterprint", done);
    const id = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("afterprint", done);
    };
  }, [sheet]);
  return { print: setSheet, sheet: sheet ? createPortal(<div className="art-print-root">{sheet}</div>, document.body) : null };
}
