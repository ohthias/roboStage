"use client";

import { loadSeasonMissions } from "@/lib/data/missions-client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, CloudOff, Copy, Loader2, Pencil } from "lucide-react";
import { cn } from "@robostage/stageui/lib";
import QuickBrickCanvas from "@/features/quickbrick/estrategia/components/QuickBrickCanva";
import MatrizRiscoEditor from "@/features/quickbrick/matriz-risco/components/MatrizRiscoEditor";
import { SWOTCanvasDefault } from "@/features/quickbrick/swot/components/SWOTCanvasDefault";
import { SWOTCanvas } from "@/features/quickbrick/swot/components/SwotCanva";
import { MissionTable } from "@/features/quickbrick/tabela-de-missoes/components/MissionTable";
import HeatmapPage from "@/features/quickbrick/heatmap/components/HeatmapPage";
import { NotebookArenaBuilder } from "@/features/quickbrick/arena-builder/components/ArenaBuilder";
import { FailureMap } from "@/features/quickbrick/obr-resgate/components/FailureMap";
import { ChallengeTable } from "@/features/quickbrick/obr-resgate/components/ChallengeTable";
import { NationalScoreboard } from "@/features/quickbrick/obr-resgate/components/NationalScoreboard";
import { RoundPlanner } from "@/features/quickbrick/obr-resgate/components/RoundPlanner";
import { readArena } from "@/features/quickbrick/obr-resgate/lib/arena";
import Loader from "@robostage/stageui/core/Loader";
import { INITIAL_COLUMNS } from "@/features/quickbrick/tabela-de-missoes/lib/constants";
import { missionsFromRaw, type RawMission } from "@/features/scoring/lib/mission-scoring";
import { useChangeNotifier } from "@/lib/hooks/useChangeNotifier";
import { renameDiagram, saveDiagram, type DiagramDetail } from "@/features/quickbrick/shared/actions";
import {
  DIAGRAM_META,
  seasonName,
  type DiagramData,
  type SwotMission,
} from "@/features/quickbrick/notebook/lib/notebook";
import type { Column, Mission } from "@/features/scoring/types";
import { DiagramIcon } from "./diagram-icon";
import { CopyDiagramDialog } from "./copy-diagram";
import { IconButton, InlineAlert, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox } from "@/components/kit";
import { ToolHeader } from "@/components/kit/ToolPage";
import { useToast } from "@/components/providers/ToastContext";
import { AutoRouteEditor } from "@/features/quickbrick/robot-diagrams/components/AutoRouteEditor";
import { MatchPlanEditor } from "@/features/quickbrick/robot-diagrams/components/MatchPlanEditor";
import { ControlsEditor } from "@/features/quickbrick/robot-diagrams/components/ControlsEditor";
import { SensorsEditor } from "@/features/quickbrick/robot-diagrams/components/SensorsEditor";
import { PidEditor } from "@/features/quickbrick/robot-diagrams/components/PidEditor";
import { ScriptEditor } from "@/features/quickbrick/robot-diagrams/components/ScriptEditor";
import { ArtScoreEditor } from "@/features/quickbrick/robot-diagrams/components/ArtScoreEditor";
import { WiringEditor } from "@/features/quickbrick/robot-diagrams/components/WiringEditor";
import { ProgramEditor } from "@/features/quickbrick/robot-diagrams/components/ProgramEditor";
import { EnergyEditor } from "@/features/quickbrick/robot-diagrams/components/EnergyEditor";
import { PartsEditor } from "@/features/quickbrick/robot-diagrams/components/PartsEditor";
import { DecisionEditor } from "@/features/quickbrick/robot-diagrams/components/DecisionEditor";
import { EvolutionEditor } from "@/features/quickbrick/robot-diagrams/components/EvolutionEditor";
import { ChecklistEditor } from "@/features/quickbrick/robot-diagrams/components/ChecklistEditor";
import { RunsEditor } from "@/features/quickbrick/robot-diagrams/components/RunsEditor";

type SaveState = "idle" | "pending" | "saving" | "saved" | "error" | "conflict";
const RETRY = [4_000, 10_000, 30_000];

/**
 * Salva com atraso e descarrega o pendente ao sair da página. Um envio por vez:
 * cada gravação diz de que versão partiu, então duas ao mesmo tempo brigariam.
 */
function useAutosave(diagramId: string, loadedAt: string) {
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<{ data: unknown } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const base = useRef(loadedAt);
  const busy = useRef(false);
  const blocked = useRef(false);
  const fails = useRef(0);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const later = useCallback((ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), ms);
  }, []);

  const flush = useCallback(
    async (over = false) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const job = pending.current;
      if (!job || busy.current || (blocked.current && !over)) return;
      pending.current = null;
      busy.current = true;
      setState("saving");
      const res = await saveDiagram(diagramId, job.data, over ? undefined : base.current).catch(() => ({ ok: false as const, error: "Sem conexão. Tentamos de novo sozinhos." }));
      busy.current = false;
      if (res.ok && "updatedAt" in res.data) {
        base.current = res.data.updatedAt;
        blocked.current = false;
        fails.current = 0;
        setError(null);
        setState(pending.current ? "pending" : "saved");
        if (pending.current) later(600);
        return;
      }
      // Nada se perde: o que não foi salvo volta para a fila, a menos que já exista algo mais novo.
      pending.current ??= job;
      if (res.ok) {
        blocked.current = true;
        setState("conflict");
        return;
      }
      setState("error");
      setError(res.error);
      later(RETRY[Math.min(fails.current++, RETRY.length - 1)]);
    },
    [diagramId, later],
  );
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const queue = useCallback(
    (data: unknown) => {
      pending.current = { data };
      if (blocked.current) return;
      setState("pending");
      later(1200);
    },
    [later],
  );

  useEffect(() => {
    const now = () => void flush();
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current) e.preventDefault();
    };
    window.addEventListener("pagehide", now);
    window.addEventListener("online", now);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("pagehide", now);
      window.removeEventListener("online", now);
      window.removeEventListener("beforeunload", warn);
      void flush();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [flush]);

  /** Desiste do que está na tela (a página recarrega a versão salva). */
  const discard = useCallback(() => {
    pending.current = null;
  }, []);
  return { state, error, queue, flush, discard };
}

export function DiagramEditor({ diagram }: { diagram: DiagramDetail }) {
  const router = useRouter();
  const meta = DIAGRAM_META[diagram.kind];
  const { state, error, queue, flush, discard } = useAutosave(diagram.id, diagram.updatedAt);
  const [title, setTitle] = useState(diagram.title);
  const [saved, setSaved] = useState(diagram.title);
  const [editingTitle, setEditingTitle] = useState(false);
  const [copying, setCopying] = useState(false);
  const { addToast } = useToast();

  const commitTitle = async () => {
    setEditingTitle(false);
    const clean = title.trim();
    if (!clean || clean === saved) return setTitle(saved);
    const res = await renameDiagram(diagram.id, clean);
    if (!res.ok) {
      setTitle(saved);
      addToast(res.error, "error");
      return;
    }
    setSaved(clean);
    setTitle(clean);
  };
  // O editor de cada tipo guarda o próprio estado: antes de trocar, o pendente vai para o banco.
  const openSibling = async (id: string) => {
    await flush();
    router.push(`/dashboard/quickbrick/${diagram.notebookId}/diagramas/${id}`);
  };

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mx-auto mb-7 max-w-[1400px] border-b border-base-300 pb-5">
        <Link href={`/dashboard/quickbrick/${diagram.notebookId}`} onClick={() => void flush()} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium hover:underline">
          <ArrowLeft className="size-4" /> {diagram.notebookName}
        </Link>
        <ToolHeader
          icon={
            <span className="grid size-10 place-items-center rounded-md text-white" style={{ background: meta.color }}>
              <DiagramIcon kind={diagram.kind} className="size-5" />
            </span>
          }
          title={
            editingTitle ? (
              <ToolInput
                autoFocus
                value={title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => void commitTitle()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") {
                    setTitle(saved);
                    setEditingTitle(false);
                  }
                }}
                className="w-80 max-w-full text-lg"
                aria-label="Título do diagrama"
              />
            ) : (
              <>
                {title} <IconButton size="xs" label="Renomear diagrama" icon={<Pencil />} className="align-middle" onClick={() => setEditingTitle(true)} />
              </>
            )
          }
          description={`${title === meta.label ? "" : `${meta.label}. `}${diagram.season ? (seasonName(diagram.season) ?? diagram.season) : meta.description}`}
          actions={
            <>
              <SaveBadge state={state} error={error} onRetry={() => void flush()} />
              {diagram.siblings.length > 1 && (
                <ToolSelectBox className="w-52 max-w-full" aria-label="Ir para outro diagrama" value={diagram.id} onChange={(e) => void openSibling(e.target.value)}>
                  {diagram.siblings.map((d) => (
                    <option key={d.id} value={d.id}>{d.id === diagram.id ? title : d.title}</option>
                  ))}
                </ToolSelectBox>
              )}
              <ToolButton
                icon={<Copy />}
                onClick={async () => {
                  await flush();
                  setCopying(true);
                }}
              >
                Copiar
              </ToolButton>
            </>
          }
        />
        {state === "conflict" && (
          <InlineAlert
            className="mt-4"
            type="warning"
            title="Outra pessoa salvou este diagrama"
            action={
              <span className="flex flex-wrap gap-2">
                <ToolButton
                  size="xs"
                  onClick={() => {
                    discard();
                    window.location.reload();
                  }}
                >
                  Ver a versão salva
                </ToolButton>
                <ToolButton size="xs" variant="danger" onClick={() => void flush(true)}>
                  Salvar a minha por cima
                </ToolButton>
              </span>
            }
          >
            Paramos de salvar para não apagar o trabalho dela. O seu continua nesta tela.
          </InlineAlert>
        )}
      </div>

      <div className="mx-auto max-w-[1400px]">
        <DiagramBody diagram={diagram} title={title} onChange={queue} />
      </div>
      {copying && <CopyDiagramDialog diagram={{ id: diagram.id, title }} notebookId={diagram.notebookId} onClose={() => setCopying(false)} />}
    </div>
  );
}

function SaveBadge({ state, error, onRetry }: { state: SaveState; error: string | null; onRetry: () => void }) {
  const map: Record<SaveState, [React.ReactNode, string, string?]> = {
    idle: [<Check key="i" />, "Tudo salvo"],
    pending: [<Pencil key="i" />, "Não salvo"],
    saving: [<Loader2 key="i" className="motion-safe:animate-spin" />, "Salvando"],
    saved: [<Check key="i" />, "Salvo"],
    error: [<CloudOff key="i" />, error ?? "Não salvou", "font-semibold text-error"],
    conflict: [<CloudOff key="i" />, "Parado: há outra versão", "font-semibold text-error"],
  };
  const [icon, text, tone] = map[state];
  return (
    <span className="inline-flex items-center gap-2">
      <span role="status" className={cn("inline-flex items-center gap-1.5 min-w-24 text-sm text-base-content/80 [&_svg]:size-4", tone)}>
        {icon}
        {text}
      </span>
      {state === "error" && (
        <ToolButton size="xs" onClick={onRetry}>
          Tentar agora
        </ToolButton>
      )}
    </span>
  );
}

function DiagramBody({ diagram, title, onChange }: { diagram: DiagramDetail; title: string; onChange: (data: unknown) => void }) {
  const raw = (diagram.data ?? {}) as Record<string, unknown>;
  switch (diagram.kind) {
    case "estrategia": {
      const data = raw as DiagramData["estrategia"];
      return (
        <DesktopOnly>
          <div className="flex justify-center overflow-x-auto pb-10">
            <QuickBrickCanvas initialLayers={data.layers} onLayersChange={(layers) => onChange({ layers })} />
          </div>
        </DesktopOnly>
      );
    }
    case "matriz-risco": {
      const data = raw as DiagramData["matriz-risco"];
      return (
        <MatrizRiscoEditor
          initialRiscos={data.riscos ?? []}
          resetRiscos={[]}
          onRiscosChange={(riscos) => onChange({ riscos })}
        />
      );
    }
    case "swot": {
      const data = raw as DiagramData["swot"];
      return <SWOTCanvasDefault initialSwot={data.swot} onSwotChange={(swot) => onChange({ swot })} />;
    }
    case "swot-missoes":
      return (
        <MissionSwot
          season={diagram.season ?? "bioglow"}
          initial={(raw as DiagramData["swot-missoes"]).swot}
          onChange={(swot) => onChange({ swot })}
        />
      );
    case "tabela-missoes":
      return (
        <MissionTableDiagram
          season={diagram.season ?? "bioglow"}
          initial={raw as DiagramData["tabela-missoes"]}
          onChange={onChange}
        />
      );
    case "heatmap": {
      const data = raw as DiagramData["heatmap"];
      return (
        <DesktopOnly>
          <HeatmapPage embedded initialData={data} onDataChange={onChange} />
        </DesktopOnly>
      );
    }
    case "arena-resgate": {
      const data = raw as DiagramData["arena-resgate"];
      return (
        <DesktopOnly>
          <NotebookArenaBuilder initial={readArena(data.arena)} onChange={(arena) => onChange({ arena })} />
        </DesktopOnly>
      );
    }
    case "mapa-falhas":
      // Funciona no celular: o treino na arena é onde as falhas são marcadas.
      return <FailureMap notebookId={diagram.notebookId} initial={raw} onChange={onChange} />;
    case "desafios-resgate":
      return <ChallengeTable notebookId={diagram.notebookId} initial={raw} onChange={onChange} />;
    case "plano-rodada":
      return <RoundPlanner title={title} initial={raw} onChange={onChange} />;
    case "nota-nacional":
      return <NationalScoreboard initial={raw} onChange={onChange} />;
    case "conexoes":
      return <WiringEditor title={title} initial={raw} onChange={onChange} />;
    case "programa":
      return <ProgramEditor title={title} initial={raw} onChange={onChange} />;
    case "energia":
      return <EnergyEditor title={title} initial={raw} onChange={onChange} />;
    case "pecas":
      return <PartsEditor title={title} initial={raw} onChange={onChange} notebookId={diagram.notebookId} hasStudio={diagram.hasStudio} />;
    case "decisao":
      return <DecisionEditor title={title} initial={raw} onChange={onChange} notebookId={diagram.notebookId} />;
    case "evolucao":
      return <EvolutionEditor title={title} initial={raw} onChange={onChange} />;
    case "checklist":
      return <ChecklistEditor title={title} initial={raw} onChange={onChange} />;
    case "autonomo-ftc":
      return <AutoRouteEditor title={title} initial={raw} onChange={onChange} />;
    case "partida-ftc":
      return <MatchPlanEditor title={title} initial={raw} onChange={onChange} />;
    case "controles-ftc":
      return <ControlsEditor title={title} initial={raw} onChange={onChange} />;
    case "sensores-linha":
      return <SensorsEditor title={title} initial={raw} onChange={onChange} />;
    case "ajuste-pid":
      return <PidEditor title={title} initial={raw} onChange={onChange} />;
    case "roteiro-artistica":
      return <ScriptEditor title={title} initial={raw} onChange={onChange} />;
    case "nota-artistica":
      return <ArtScoreEditor title={title} initial={raw} onChange={onChange} />;
    case "saidas":
      return <RunsEditor title={title} initial={raw} onChange={onChange} season={diagram.season ?? "bioglow"} />;
  }
}

function DesktopOnly({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="rounded-lg border border-dashed border-base-content/30 p-6 text-center text-sm text-base-content/80 md:hidden">
        Este diagrama precisa de uma tela maior. Abra no computador para editar.
      </div>
      <div className="hidden md:block">{children}</div>
    </>
  );
}

// ---------------------------------------------------------------------------
// SWOT de missões: carrega as missões da temporada e tira as já posicionadas.
// ---------------------------------------------------------------------------

function MissionSwot({
  season,
  initial,
  onChange,
}: {
  season: string;
  initial?: Record<string, SwotMission[]>;
  onChange: (swot: Record<string, SwotMission[]>) => void;
}) {
  const [missions, setMissions] = useState<SwotMission[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const placed = new Set(Object.values(initial ?? {}).flat().map((m) => m.id));
    loadSeasonMissions<RawMission>(season)
      .then((list) => {
        if (cancelled) return;
        setMissions(
          list
            .filter((m) => (m as { image?: string }).image && !placed.has(m.id))
            .map((m) => ({ id: m.id, name: m.name, image: (m as { image?: string }).image })),
        );
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
    // Só na montagem: as missões disponíveis passam a ser controladas pelo canvas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season]);

  if (failed) return <p className="text-error">Não foi possível carregar as missões da temporada.</p>;
  if (!missions) return <CenteredLoader />;

  return (
    <SWOTCanvas
      missions={missions}
      setMissions={(m) => setMissions(m as SwotMission[])}
      selectedSeason={season}
      initialSwot={initial}
      onSwotChange={(swot) => onChange(swot as Record<string, SwotMission[]>)}
    />
  );
}

// ---------------------------------------------------------------------------
// Tabela de missões
// ---------------------------------------------------------------------------

function MissionTableDiagram({
  season,
  initial,
  onChange,
}: {
  season: string;
  initial: DiagramData["tabela-missoes"];
  onChange: (data: { missions: Mission[]; columns: Column[] }) => void;
}) {
  const hasSaved = Boolean(initial.missions && initial.missions.length > 0);
  const [missions, setMissions] = useState<Mission[] | null>(hasSaved ? initial.missions! : null);
  const [columns, setColumns] = useState<Column[]>(initial.columns?.length ? initial.columns : INITIAL_COLUMNS);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (hasSaved) return;
    let cancelled = false;
    loadSeasonMissions<RawMission>(season)
      .then((list) => {
        if (!cancelled) setMissions(missionsFromRaw(list.filter((m) => m.id?.includes("M"))));
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [hasSaved, season]);

  const snapshot = useMemo(() => (missions ? { missions, columns } : null), [missions, columns]);
  useChangeNotifier(snapshot, (s) => s && onChange(s));

  if (failed) return <p className="text-error">Não foi possível carregar as missões da temporada.</p>;
  if (!missions) return <CenteredLoader />;

  return (
    <MissionTable missions={missions} setMissions={setMissions} columns={columns} setColumns={setColumns} season={season} />
  );
}

function CenteredLoader() {
  return (
    <div className="grid min-h-64 place-items-center">
      <Loader />
    </div>
  );
}
