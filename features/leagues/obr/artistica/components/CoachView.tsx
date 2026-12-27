"use client";

import { useState } from "react";
import { Download, FolderInput, Plus, ShieldCheck, Users } from "lucide-react";
import { InlineAlert, ListItem, Panel, ToolBadge, ToolButton, ToolEmpty } from "@robostage/stageui";
import { ToolTable, ToolTextarea } from "@/components/kit";
import { SHEETS, disagreements, finalScore, fmtPts } from "../lib/sheets";
import { mergeTeam, newProject, readTeamFile, runProblems, type Project } from "../lib/store";
import { useArtistica } from "../hooks/useArtistica";
import { criterionLabel } from "./SheetForm";
import { FileButton } from "./FileButton";
import { RulesPanel, ScoreSummary, clock } from "./shared";
import { GainsPanel, RehearsalsPanel, SheetsPanel, downloadTeam, featureNames } from "./TeamView";

/** Tela do técnico: escolher a equipe, avaliar com a mesma ficha e comparar. */
export default function CoachView() {
  const { state, current, update, updateProject } = useArtistica();
  const [error, setError] = useState<string | null>(null);

  function openFile(text: string) {
    try {
      const incoming = readTeamFile(text);
      update((s) => {
        const known = s.projects.find((p) => p.id === incoming.id);
        const merged = mergeTeam(known, incoming, "tecnico");
        return { ...s, currentId: merged.id, projects: known ? s.projects.map((p) => (p.id === merged.id ? merged : p)) : [...s.projects, merged] };
      });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Este arquivo não pôde ser lido.");
    }
  }

  const add = () => update((s) => {
    const p = newProject(`Equipe ${s.projects.length + 1}`, "2", current?.etapa ?? "nacional");
    return { ...s, projects: [...s.projects, p], currentId: p.id };
  });
  const buttons = (
    <>
      <FileButton onText={openFile} onError={setError} icon={<FolderInput />}>Receber arquivo da equipe</FileButton>
      <ToolButton icon={<Plus />} onClick={add}>Nova equipe</ToolButton>
    </>
  );

  return (
    <div className="space-y-4">
      {error && <InlineAlert type="error" onClose={() => setError(null)}>{error}</InlineAlert>}
      {!current ? (
        <Panel title="Suas equipes" icon={<Users />}>
          <ToolEmpty
            icon={<Users />}
            title="Nenhuma equipe por aqui"
            description="Receba o arquivo que a equipe salvou na visão dela, ou crie uma equipe para avaliar um ensaio agora."
            action={<div className="flex flex-wrap justify-center gap-2">{buttons}</div>}
          />
        </Panel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4 self-start">
            <Panel title={`Equipes · ${state.projects.length}`} icon={<Users />}>
              <div className="max-h-80 space-y-0.5 overflow-y-auto">
                {state.projects.map((p) => {
                  const score = finalScore(p.etapa, Object.keys(p.coach).length ? p.coach : p.self);
                  const last = p.rehearsals.at(-1);
                  return (
                    <ListItem
                      key={p.id}
                      title={p.name || "Equipe sem nome"}
                      description={last ? `Último ensaio: ${clock(last.showSec)}, ${runProblems(last) ? `−${runProblems(last) * 3} pts` : "sem descontos"}` : "Sem ensaios"}
                      meta={fmtPts(score.total)}
                      selected={p.id === current.id}
                      onClick={() => update((s) => ({ ...s, currentId: p.id }))}
                    />
                  );
                })}
              </div>
              <div className="mt-3 flex flex-col gap-2 border-t border-base-300 pt-3">{buttons}</div>
            </Panel>
          </div>
          <CoachTeam key={current.id} project={current} patch={(v) => updateProject(current.id, v)} />
        </div>
      )}
      <Panel title="O que o técnico pode e não pode fazer" icon={<ShieldCheck />} collapsible defaultOpen={false}>
        <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed">
          <li>Pode orientar, fazer perguntas, organizar ensaios e dar retorno.</li>
          <li>Não pode construir, consertar nem programar o robô, antes ou durante a competição.</li>
          <li>Interferir no robô ou na decisão dos juízes rende advertência. Repetir pode desclassificar a equipe.</li>
          <li>Recurso é registrado pela equipe, no formulário da organização, em até 1 hora depois do fato.</li>
        </ul>
        <p className="mt-2 text-xs text-base-content/60">
          Do código de conduta e do capítulo de recursos do manual da OBR Nacional 2026 (Resgate). Confirme no manual da Artística.
        </p>
      </Panel>
      <RulesPanel etapa={current?.etapa ?? "nacional"} />
    </div>
  );
}

function CoachTeam({ project: p, patch }: { project: Project; patch: (v: Partial<Project>) => void }) {
  const names = featureNames(p);
  const gaps = disagreements(p.etapa, p.self, p.coach);
  const hasBoth = Object.keys(p.self).length > 0 && Object.keys(p.coach).length > 0;
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-black tracking-tight">{p.name || "Equipe sem nome"}</h2>
          <p className="text-[13px] text-base-content/60">Nível {p.nivel} · {names.length ? names.join(", ") : "recursos ainda não escolhidos"}</p>
        </div>
        <ToolButton variant="primary" icon={<Download />} onClick={() => downloadTeam(p)}>Devolver à equipe</ToolButton>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Notas">
          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
            <ScoreSummary etapa={p.etapa} sheets={p.self} title="Pela equipe" />
            <ScoreSummary etapa={p.etapa} sheets={p.coach} title="Por você" />
          </div>
        </Panel>
        <div className="space-y-4">
          <GainsPanel project={p} from={Object.keys(p.coach).length ? "coach" : "self"} />
          <Panel title="Para conversar com a equipe">
            {gaps.length ? (
              <ToolTable dense>
                <thead><tr><th>Critério</th><th className="text-right">Equipe</th><th className="text-right">Você</th></tr></thead>
                <tbody>
                  {gaps.slice(0, 6).map((g) => (
                    <tr key={`${g.sheet}-${g.criterion.id}`}>
                      <td>{criterionLabel(g.criterion, names)} <ToolBadge>{SHEETS[g.sheet].label}</ToolBadge></td>
                      <td className="text-right">{g.team}</td>
                      <td className="text-right font-bold">{g.coach}</td>
                    </tr>
                  ))}
                </tbody>
              </ToolTable>
            ) : (
              <p className="text-[13px] text-base-content/60">
                {hasBoth ? "Vocês avaliaram de forma parecida." : "Quando a equipe e você preencherem a mesma ficha, as maiores diferenças aparecem aqui."}
              </p>
            )}
          </Panel>
        </div>
      </div>

      <SheetsPanel etapa={p.etapa} title="Sua avaliação" sheets={p.coach} featureNames={names} onSheet={(id, d) => patch({ coach: { ...p.coach, [id]: d } })} />
      <Panel title="Recado para a equipe" collapsible>
        <ToolTextarea rows={3} maxLength={2000} aria-label="Recado para a equipe" placeholder="O que foi bem, o que treinar até o próximo ensaio." value={p.coachNote} onChange={(e) => patch({ coachNote: e.target.value })} />
      </Panel>
      <RehearsalsPanel project={p} />
    </div>
  );
}
