"use client";

import { useState } from "react";
import Link from "next/link";
import { Segmented, ToolTabs } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolSelectBox, ToolTextarea, toolButton } from "@/components/kit";
import { biggestGains, ETAPA_SHEETS, evaluateSheet, finalMax, finalScore, fmtPts, OCCURRENCE_PENALTY, sheetCriteria, SHEETS, type SheetId } from "@/features/leagues/obr/artistica/lib/sheets";
import { ETAPA_LABEL, type Etapa } from "@/features/leagues/obr/artistica/lib/rules";
import { sanitizeArtScore, setPoints } from "../lib/art-score";
import { Block, EditorLayout, NumberField, Result, useDiagram, type EditorProps } from "./ui";

export function ArtScoreEditor({ title, initial, onChange }: EditorProps) {
  const [a, setA] = useDiagram(sanitizeArtScore, initial, onChange);
  const [tab, setTab] = useState<SheetId>("palco1");
  const sheets = ETAPA_SHEETS[a.etapa];
  const sheet = sheets.includes(tab) ? tab : "palco1";
  const def = SHEETS[sheet];
  const draft = a.sheets[sheet];
  const f = finalScore(a.etapa, a.sheets);
  const gains = biggestGains(a.etapa, a.sheets, 4);
  const result = evaluateSheet(sheet, draft);

  return (
    <EditorLayout
      title={title}
      kind="nota-artistica"
      data={a}
      aside={
        <>
          <Result value={fmtPts(f.total)} label={`de ${finalMax(a.etapa)} pontos na ${ETAPA_LABEL[a.etapa]}`} />
          <ul className="space-y-1 text-sm">
            {f.parts.map((p) => (
              <li key={p.id} className="flex justify-between gap-3">
                <span>{p.label}</span>
                <span className="tabular-nums">
                  <strong>{fmtPts(p.weighted)}</strong> de {fmtPts(p.weightedMax)}
                </span>
              </li>
            ))}
          </ul>
          {gains.length > 0 && (
            <div>
              <h2 className="text-base font-bold">Onde ganhar mais</h2>
              <ul className="mt-1 space-y-1.5 text-sm">
                {gains.map((g) => (
                  <li key={`${g.sheet}-${g.criterion.id}`}>
                    <strong className="tabular-nums">+{fmtPts(g.gain)}</strong> em {g.criterion.label.toLowerCase()}, {SHEETS[g.sheet].label.toLowerCase()}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link href="/obr/artistica" className={toolButton({ className: "w-full" })}>
            Abrir a Central da Artística
          </Link>
        </>
      }
    >
      <Segmented label="Etapa" value={a.etapa} onChange={(etapa: Etapa) => setA((c) => ({ ...c, etapa }))} options={(["estadual", "nacional"] as const).map((e) => ({ value: e, label: ETAPA_LABEL[e] }))} />
      <div>
        <ToolTabs label="Fichas" value={sheet} onChange={setTab} tabs={sheets.map((id) => ({ value: id, label: SHEETS[id].label }))} />
        <div className="mt-5">
          <Block title={`${def.label}: ${fmtPts(result.total)} de ${def.max}`} text={def.stage ? "Vale a melhor das duas apresentações." : undefined}>
            {def.stage && (
              <label className="mb-3 flex items-center gap-2 text-sm">
                <ToolCheckbox checked={!!draft?.belowMinimum} onChange={(e) => setA((c) => ({ ...c, sheets: { ...c.sheets, [sheet]: { points: {}, notes: {}, ...c.sheets[sheet], belowMinimum: e.target.checked } } }))} />
                Durou menos de 1:30, então a nota é zero
              </label>
            )}
            <ul className="divide-y divide-base-300">
              {sheetCriteria(sheet, a.etapa).map((c) => {
                const label = `${c.label}, ${def.label}`;
                const value = draft?.points[c.id] ?? undefined;
                const set = (v: number | undefined) => setA((x) => setPoints(x, sheet, c.id, v === undefined ? undefined : Math.round(v)));
                return (
                  <li key={c.id} className="flex items-center gap-4 py-3">
                    <span className="min-w-0 flex-1 text-sm">
                      <strong className="block">{c.label}</strong>
                      <span className="text-base-content/80">{c.help}</span>
                    </span>
                    {c.choices ? (
                      <ToolSelectBox className="w-28 shrink-0" aria-label={label} value={value ?? ""} onChange={(e) => set(e.target.value === "" ? undefined : Number(e.target.value))}>
                        <option value="">Nota</option>
                        {c.choices.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </ToolSelectBox>
                    ) : (
                      <NumberField className="w-28 shrink-0" label={label} blank max={c.max ?? 99} suffix={c.kind === "occurrence" ? `× −${OCCURRENCE_PENALTY}` : `/ ${c.max}`} value={value} onChange={set} />
                    )}
                  </li>
                );
              })}
            </ul>
          </Block>
        </div>
      </div>
      <Block title="Anotações">
        <ToolTextarea aria-label="Anotações" rows={3} maxLength={1000} value={a.notes} placeholder="Quem avaliou e o que os juízes comentaram" onChange={(e) => setA((c) => ({ ...c, notes: e.target.value }))} />
      </Block>
    </EditorLayout>
  );
}
