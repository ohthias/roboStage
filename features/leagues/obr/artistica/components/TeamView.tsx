"use client";

import { useState } from "react";
import { ArrowRight, Check, ClipboardList, Download, Drama, FolderInput, ListChecks, Sparkles, Star, Timer, Trash2, Wrench } from "lucide-react";
import { InlineAlert, Panel, ToolBadge, ToolButton, ToolMenu, ToolTabs, cn, useToolConfirm } from "@robostage/stageui";
import { ToolTable } from "@/components/kit";
import { toolButton } from "@/components/kit/classes";
import { TextLink } from "@/components/kit/TextLink";
import { FEATURES, type FeatureId } from "@/features/rubric/lib/obr-artistica";
import { downloadBlob } from "@/features/quickbrick/shared/lib/svgExport";
import { FEATURE_COUNT, PREP_LIST, forEtapa, type Etapa, type Nivel } from "../lib/rules";
import { ETAPA_SHEETS, SHEETS, biggestGains, fmtPts, type Draft, type SheetId } from "../lib/sheets";
import { fileSlug, mergeTeam, newProject, nextStep, readTeamFile, runProblems, teamFile, type Project } from "../lib/store";
import { useArtistica } from "../hooks/useArtistica";
import SheetForm, { SheetStatus, criterionLabel } from "./SheetForm";
import { CheckList, IdentityFields, RulesPanel, ScoreSummary, clock } from "./shared";
import { FileButton } from "./FileButton";

export const stageTimerHref = (projectId: string) => `/obr/timers/artistica?equipe=${projectId}`;
export const featureNames = (p: Project) => p.features.map((id) => FEATURES.find((f) => f.id === id)?.name ?? "");

export function downloadTeam(p: Project) {
  downloadBlob(`${fileSlug(p.name)}.artistica.json`, new Blob([teamFile(p)], { type: "application/json" }));
}

/** Tela da equipe: o que fazer agora em cima, o resto em painéis. */
export default function TeamView() {
  const { state, current, update, updateProject } = useArtistica();
  const { confirm, dialog } = useToolConfirm();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function openFile(text: string) {
    try {
      const incoming = readTeamFile(text);
      update((s) => {
        const known = s.projects.find((p) => p.id === incoming.id);
        const merged = mergeTeam(known, incoming, "competidor");
        return { ...s, currentId: merged.id, projects: known ? s.projects.map((p) => (p.id === merged.id ? merged : p)) : [...s.projects, merged] };
      });
      setError(null);
      setNotice("Arquivo aberto. A avaliação do técnico foi atualizada e o trabalho da equipe foi mantido.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Este arquivo não pôde ser lido.");
    }
  }

  if (!current) return <StartTeam onOpenFile={openFile} error={error} />;

  async function remove(p: Project) {
    if (!(await confirm({ title: `Apagar “${p.name || "Equipe"}”?`, message: "Recursos, fichas e ensaios saem deste navegador. Salve o arquivo antes se quiser guardar.", confirmLabel: "Apagar" }))) return;
    update((s) => {
      const projects = s.projects.filter((x) => x.id !== p.id);
      return { ...s, projects, currentId: projects[0]?.id ?? null };
    });
  }

  return (
    <div className="space-y-4">
      {error && <InlineAlert type="error" onClose={() => setError(null)}>{error}</InlineAlert>}
      {notice && <InlineAlert type="success" onClose={() => setNotice(null)}>{notice}</InlineAlert>}
      <TeamBoard
        key={current.id}
        project={current}
        patch={(p) => updateProject(current.id, p)}
        menu={
          <div className="flex items-center gap-1">
            <FileButton onText={openFile} onError={setError} icon={<FolderInput />}>Abrir</FileButton>
            <ToolButton icon={<Download />} onClick={() => downloadTeam(current)}>Salvar arquivo</ToolButton>
            <ToolMenu
              label="Mais"
              align="end"
              items={[
                ...state.projects.filter((p) => p.id !== current.id).map((p) => ({ label: `Trocar para ${p.name || "Equipe sem nome"}`, onSelect: () => update((s) => ({ ...s, currentId: p.id })) })),
                { label: "Nova equipe", onSelect: () => update((s) => ({ ...s, ...withNew(s.projects, current) })) },
                "divider" as const,
                { label: "Apagar esta equipe", icon: <Trash2 />, danger: true, onSelect: () => void remove(current) },
              ]}
            />
          </div>
        }
      />
      {dialog}
    </div>
  );
}

function withNew(projects: Project[], from: Project) {
  const p = newProject("", from.nivel, from.etapa);
  return { projects: [...projects, p], currentId: p.id };
}

function StartTeam({ onOpenFile, error }: { onOpenFile: (t: string) => void; error: string | null }) {
  const { update } = useArtistica();
  const [name, setName] = useState("");
  const [nivel, setNivel] = useState<Nivel>("2");
  const [etapa, setEtapa] = useState<Etapa>("nacional");
  const [fileError, setFileError] = useState<string | null>(null);
  return (
    <Panel title="Comecem pela equipe" icon={<Drama />}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const p = newProject(name.trim(), nivel, etapa);
          update((s) => ({ ...s, projects: [...s.projects, p], currentId: p.id }));
        }}
      >
        {(error || fileError) && <InlineAlert type="error">{error ?? fileError}</InlineAlert>}
        <IdentityFields nameLabel="Nome da equipe" name={name} onName={setName} nivel={nivel} onNivel={setNivel} etapa={etapa} onEtapa={setEtapa} />
        <div className="flex flex-wrap gap-2">
          <ToolButton type="submit" variant="primary" disabled={!name.trim()} iconRight={<ArrowRight />}>Começar</ToolButton>
          <FileButton onText={onOpenFile} onError={setFileError} icon={<FolderInput />}>Abrir arquivo da equipe</FileButton>
        </div>
      </form>
    </Panel>
  );
}

function TeamBoard({ project: p, patch, menu }: { project: Project; patch: (v: Partial<Project>) => void; menu: React.ReactNode }) {
  const names = featureNames(p);
  const prep = forEtapa(PREP_LIST, p.etapa);
  const prepDone = prep.filter((i) => p.prep[i.id]).length;
  const step = nextStep(p, prep.length - prepDone);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const setFeature = (id: FeatureId) => {
    const on = p.features.includes(id);
    if (!on && p.features.length >= FEATURE_COUNT) return;
    // As fichas guardam a nota por posição: a ordem de escolha não pode mudar.
    patch({ features: on ? p.features.filter((f) => f !== id) : [...p.features, id] });
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-[1_1_24rem]">
          <IdentityFields
            nameLabel="Equipe"
            name={p.name}
            onName={(name) => patch({ name })}
            nivel={p.nivel}
            onNivel={(nivel) => patch({ nivel })}
            etapa={p.etapa}
            onEtapa={(etapa) => patch({ etapa })}
          />
        </div>
        {menu}
      </div>

      <section aria-label="Próximo passo" className="stage-ink stage-shadow-sm flex flex-wrap items-center gap-4 rounded-tl-2xl rounded-br-2xl bg-accent p-4 text-accent-content sm:p-5">
        <Sparkles className="size-6 shrink-0" aria-hidden />
        <div className="min-w-0 flex-[1_1_14rem]">
          <p className="text-xs font-semibold">Próximo passo</p>
          <h2 className="text-lg font-black leading-tight">{step.title}</h2>
          <p className="text-[13px]">{step.detail}</p>
        </div>
        {step.action === "ensaio" ? (
          <a href={stageTimerHref(p.id)} className={toolButton({ variant: "primary" })}><Timer /> Abrir cronômetro</a>
        ) : step.action ? (
          <ToolButton variant="primary" iconRight={<ArrowRight />} onClick={() => go(`art-${step.action}`)}>Ir para lá</ToolButton>
        ) : null}
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <div id="art-recursos" className="scroll-mt-24">
            <Panel title={`Os quatro recursos · ${p.features.length}/${FEATURE_COUNT}`} icon={<Star />} collapsible defaultOpen={p.features.length < FEATURE_COUNT}>
              <div className="grid gap-2 sm:grid-cols-2">
                {FEATURES.map((f) => {
                  const pos = p.features.indexOf(f.id);
                  const on = pos >= 0;
                  const locked = !on && p.features.length >= FEATURE_COUNT;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={on}
                      disabled={locked}
                      onClick={() => setFeature(f.id)}
                      className={cn(
                        "flex items-start gap-2.5 rounded-md border p-3 text-left focus-visible:outline-2 focus-visible:outline-primary",
                        on ? "border-secondary bg-secondary/10" : "border-base-300 hover:border-secondary/50",
                        locked && "cursor-not-allowed opacity-50",
                      )}
                    >
                      <span className={cn("grid size-6 shrink-0 place-items-center rounded font-mono text-xs font-bold", on ? "bg-secondary text-secondary-content" : "bg-base-200")} aria-hidden>
                        {on ? pos + 1 : <Check className="size-3 opacity-0" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold">{f.name}</span>
                        <span className="block text-xs text-base-content/60">{f.question}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Panel>
          </div>

          <div id="art-ensaio" className="scroll-mt-24">
            <RehearsalsPanel project={p} patch={patch} />
          </div>

          <div id="art-ficha" className="scroll-mt-24">
            <SheetsPanel
              etapa={p.etapa}
              title="Avaliem com a ficha dos juízes"
              sheets={p.self}
              featureNames={names}
              onSheet={(id, d) => patch({ self: { ...p.self, [id]: d } })}
            />
          </div>

          <div id="art-entrega" className="scroll-mt-24">
            <Panel title={`Entregas e preparo · ${prepDone}/${prep.length}`} icon={<ListChecks />} collapsible defaultOpen={false}>
              <CheckList items={PREP_LIST} etapa={p.etapa} done={p.prep} onToggle={(id) => patch({ prep: { ...p.prep, [id]: !p.prep[id] } })} />
            </Panel>
          </div>
          <RulesPanel etapa={p.etapa} />
        </div>

        <aside className="min-w-0 space-y-4 self-start lg:sticky lg:top-[calc(var(--stage-nav-h)+1rem)]">
          <Panel title="Nota estimada" padded>
            <ScoreSummary etapa={p.etapa} sheets={p.self} title="Pela autoavaliação" />
          </Panel>
          <GainsPanel project={p} />
          {(p.coachNote || Object.keys(p.coach).length > 0) && (
            <Panel title="Avaliação do técnico">
              {p.coachNote && <p className="mb-3 whitespace-pre-wrap text-[13px] leading-relaxed">{p.coachNote}</p>}
              {Object.keys(p.coach).length > 0 && <ScoreSummary etapa={p.etapa} sheets={p.coach} title="Nota pelo técnico" />}
            </Panel>
          )}
          <Panel title="Outras ferramentas" icon={<Wrench />} collapsible defaultOpen={false}>
            <ul className="space-y-2 text-[13px]">
              <li><TextLink href="/obr/quickbrick/mapa-de-palco">Criador de cenas</TextLink>: planejar a coreografia.</li>
              <li><TextLink href="/obr/quickbrick/design-de-palcos">Design de palcos</TextLink>: montar o cenário.</li>
              <li><TextLink href="/obr/artistica/rubric">Ensaio da entrevista</TextLink>: perguntas e relógio.</li>
              <li><TextLink href="/obr/recall?tema=robotica-artistica">Recall da Artística</TextLink>: flashcards.</li>
            </ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}

/** Fichas da etapa, uma aba por ficha. */
export function SheetsPanel({
  etapa, title, sheets, featureNames: names, onSheet,
}: {
  etapa: Etapa;
  title: string;
  sheets: Project["self"];
  featureNames: string[];
  onSheet: (id: SheetId, d: Draft) => void;
}) {
  // Começa pelo palco, a ficha de maior peso.
  const [picked, setPicked] = useState<SheetId>("palco1");
  const ids = ETAPA_SHEETS[etapa];
  const sheet = ids.includes(picked) ? picked : "palco1";
  return (
    <Panel title={title} icon={<ClipboardList />} collapsible>
      <div className="mb-3 overflow-x-auto">
        <ToolTabs label="Fichas" className="min-w-max" value={sheet} onChange={setPicked} tabs={ids.map((id) => ({ value: id, label: <span className="inline-flex items-center gap-1.5">{SHEETS[id].label} <SheetStatus sheet={id} draft={sheets[id]} /></span> }))} />
      </div>
      <SheetForm key={`${sheet}-${etapa}`} sheet={sheet} etapa={etapa} draft={sheets[sheet]} featureNames={names} onChange={(d) => onSheet(sheet, d)} />
    </Panel>
  );
}

export function GainsPanel({ project: p, from = "self" }: { project: Project; from?: "self" | "coach" }) {
  const gains = biggestGains(p.etapa, p[from]);
  const names = featureNames(p);
  return (
    <Panel title="Onde ganhar mais pontos">
      {gains.length ? (
        <ol className="space-y-2.5">
          {gains.map((g) => (
            <li key={`${g.sheet}-${g.criterion.id}`} className="flex items-start justify-between gap-3 text-[13px]">
              <span className="min-w-0">
                <span className="block font-semibold">{criterionLabel(g.criterion, names)}</span>
                <span className="block text-xs text-base-content/60">{SHEETS[g.sheet].label}</span>
              </span>
              <ToolBadge tone="success">+{fmtPts(g.gain)}</ToolBadge>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[13px] text-base-content/60">Preencham uma ficha para ver o que mais pesa na nota final.</p>
      )}
    </Panel>
  );
}

export function RehearsalsPanel({ project: p, patch }: { project: Project; patch?: (v: Partial<Project>) => void }) {
  const list = [...p.rehearsals].reverse();
  const clean = p.rehearsals.filter((r) => !runProblems(r) && r.showSec >= 90).length;
  return (
    <Panel
      title={`Ensaios de palco · ${p.rehearsals.length}`}
      icon={<Timer />}
      collapsible
      actions={patch && <a href={stageTimerHref(p.id)} className={toolButton({ variant: "primary", size: "xs" })}>Novo ensaio</a>}
    >
      {list.length === 0 ? (
        <p className="text-[13px] text-base-content/60">Nenhum ensaio ainda. O cronômetro de palco guarda cada passagem aqui.</p>
      ) : (
        <>
          <p className="mb-2 text-[13px]">
            <b>{clean}</b> de {list.length} sem descontos e acima de 1:30.
          </p>
          <div className="relative max-h-72 overflow-auto">
            <ToolTable dense sticky>
              <thead>
                <tr><th>Quando</th><th>Show</th><th>Palco</th><th>Descontos</th>{patch && <th><span className="sr-only">Ações</span></th>}</tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id}>
                    <td>{new Date(r.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                    <td className={cn(r.showSec < 90 && "font-bold text-error")}>{clock(r.showSec)}</td>
                    <td className={cn(r.stageSec > 420 && "font-bold text-error")}>{clock(r.stageSec)}</td>
                    <td title={`${r.restarts} reinício(s), ${r.interventions} intervenção(ões), ${r.overtime} bloco(s) de 10 s`}>
                      {runProblems(r) ? `−${runProblems(r) * 3}` : "0"}
                    </td>
                    {patch && (
                      <td className="text-right">
                        <ToolButton size="xs" variant="ghost" icon={<Trash2 />} aria-label="Apagar ensaio" onClick={() => patch({ rehearsals: p.rehearsals.filter((x) => x.id !== r.id) })} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </ToolTable>
          </div>
        </>
      )}
    </Panel>
  );
}
