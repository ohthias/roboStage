"use client";

import { useMemo, useRef, useState } from "react";
import {
  Crosshair,
  DoorOpen,
  Map as MapIcon,
  RefreshCw,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  IconButton,
  InlineAlert,
  Panel,
  ToolBadge,
  ToolButton,
  ToolEmpty,
  ToolInput,
  ToolScope,
  ToolSelect,
  useToolConfirm,
} from "@/components/stage";
import { useToast } from "@/components/providers/ToastContext";
import { useChangeNotifier } from "@/lib/hooks/useChangeNotifier";
import ArenaMap from "@/features/labtest/components/obr/ArenaMap";
import { SHAPE_LABEL } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { readArena } from "@/features/quickbrick/obr-resgate/lib/arena";
import {
  ELEMENT_LABEL,
  FAILURE_ELEMENTS,
  MAX_FAILURES,
  countBy,
  heatByTile,
  orphanFailures,
  sanitizeFailures,
  tileExists,
  placeKey,
  placeLabel,
  tileLabel,
  type FailureElement,
  type ResgateFailure,
  type TileRef,
} from "@/features/quickbrick/obr-resgate/lib/failures";
import {
  dropFailuresOf,
  mergeFailures,
  sameJson,
  sanitizeLinks,
  type LabTestLink,
  type SyncPayload,
} from "@/features/quickbrick/obr-resgate/lib/labtest-sync";
import { ArenaSourceDialog } from "./ArenaSourceDialog";
import { LabTestSync } from "./LabTestSync";

type Data = {
  arena?: unknown;
  arenaSource?: string | null;
  failures?: unknown;
  labtest?: unknown;
};

const newId = () => Math.random().toString(36).slice(2, 10);
const todaySession = () =>
  `Treino ${new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}`;
const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Mesma montagem de arena (ignora o nome)? */
const sameArenaLayout = (a: Project, b: Project) =>
  sameJson(
    { boards: a.boards, rescue: a.rescue, roomPos: a.roomPos },
    { boards: b.boards, rescue: b.rescue, roomPos: b.roomPos },
  );

/** Elementos mais prováveis para o ladrilho (pelos perigos e pela peça). */
function suggestedElements(
  arena: Project | null,
  tile: TileRef | null,
): Set<FailureElement> {
  const out = new Set<FailureElement>();
  if (!tile) {
    out.add("deteccao-vitima").add("captura").add("area-resgate");
    return out;
  }
  const t = arena?.boards.find((b) => b.id === tile.board)?.tiles[tile.cell];
  if (!t) return out;
  for (const h of t.hazards) {
    if (h === "gap") out.add("gap");
    if (h === "ramp") out.add("rampa");
    if (h === "obstacle") out.add("obstaculo");
    if (h === "bump" || h === "seesaw" || h === "passage")
      out.add("irregularidade");
  }
  if (
    ["tee", "cross", "deadEnd"].includes(t.shape) ||
    t.markL ||
    t.markR ||
    t.markTL ||
    t.markTR
  )
    out.add("intersecao");
  if (t.shape !== "straight" || out.size === 0) out.add("perda-linha");
  return out;
}

/**
 * Mapa de Falhas (OBR Resgate). Toque no ladrilho onde o robô falhou e escolha
 * o que causou a falha; o mapa de calor e os rankings mostram onde treinar.
 */
export function FailureMap({
  notebookId,
  initial,
  onChange,
}: {
  notebookId: string;
  initial: Data;
  onChange: (data: {
    arena: Project | null;
    arenaSource: string | null;
    failures: ResgateFailure[];
    labtest: LabTestLink[];
  }) => void;
}) {
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const [arena, setArena] = useState<Project | null>(() =>
    readArena(initial.arena),
  );
  const [arenaSource, setArenaSource] = useState<string | null>(
    initial.arenaSource ?? null,
  );
  const [failures, setFailures] = useState<ResgateFailure[]>(() =>
    sanitizeFailures(initial.failures),
  );
  const [selected, setSelected] = useState<TileRef | null | undefined>(
    undefined,
  );
  const [session, setSession] = useState(todaySession);
  const [note, setNote] = useState("");
  const [sourceOpen, setSourceOpen] = useState(false);
  const [sessionFilter, setSessionFilter] = useState<string>("all");
  const [elementFilter, setElementFilter] = useState<FailureElement | "all">(
    "all",
  );
  const registerRef = useRef<HTMLDivElement>(null);
  const [labtest, setLabtest] = useState<LabTestLink[]>(() =>
    sanitizeLinks(initial.labtest),
  );
  /** Rodada sincronizada cuja arena é diferente da do mapa. */
  const [arenaOffer, setArenaOffer] = useState<SyncPayload | null>(null);

  /** Seleciona o ladrilho; no celular, leva até os motivos (o painel fica abaixo do mapa). */
  const selectTile = (t: TileRef | null) => {
    setSelected(t);
    if (window.matchMedia("(max-width: 1279px)").matches) {
      registerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  };

  const snapshot = useMemo(
    () => ({ arena, arenaSource, failures, labtest }),
    [arena, arenaSource, failures, labtest],
  );

  /** Falhas do LabTest substituem só as que vieram dos mesmos testes. */
  const handleSynced = (payloads: SyncPayload[], links: LabTestLink[]) => {
    setFailures((cur) => {
      const next = mergeFailures(cur, payloads);
      return sameJson(next, cur) ? cur : next;
    });
    setLabtest((cur) => (sameJson(cur, links) ? cur : links));
    // As falhas das rodadas apontam para ladrilhos da arena do teste.
    const round = payloads.find((p) => p.arena);
    if (!round?.arena) return;
    if (!arena) {
      setArena(round.arena);
      setArenaSource(`LabTest · ${round.name}`);
    } else if (!sameArenaLayout(arena, round.arena)) {
      setArenaOffer(round);
    }
  };

  const handleUnlink = (testId: string) => {
    setLabtest((cur) => cur.filter((l) => l.testId !== testId));
    setFailures((cur) => dropFailuresOf(cur, testId));
    if (arenaOffer?.testId === testId) setArenaOffer(null);
  };

  const labTestBar = (
    <LabTestSync
      target="falhas"
      links={labtest}
      onSynced={handleSynced}
      onUnlink={handleUnlink}
    />
  );
  useChangeNotifier(snapshot, onChange);

  const visible = useMemo(
    () =>
      failures.filter(
        (f) =>
          (sessionFilter === "all" || (f.session ?? "") === sessionFilter) &&
          (elementFilter === "all" || f.element === elementFilter),
      ),
    [failures, sessionFilter, elementFilter],
  );
  const heat = useMemo(() => heatByTile(visible), [visible]);
  const byElement = useMemo(
    () => countBy(visible, (f) => f.element),
    [visible],
  );
  const byTile = useMemo(() => countBy(visible, placeKey), [visible]);
  const fromLabTest = failures.filter((f) => f.source).length;
  const sessions = useMemo(
    () => countBy(failures, (f) => f.session ?? ""),
    [failures],
  );
  const orphans = useMemo(
    () => orphanFailures(arena, failures).length,
    [arena, failures],
  );
  const suggestions = useMemo(
    () =>
      selected === undefined
        ? new Set<FailureElement>()
        : suggestedElements(arena, selected),
    [arena, selected],
  );
  const maxElement = byElement[0]?.[1] ?? 0;

  const selectedTile = selected
    ? arena?.boards.find((b) => b.id === selected.board)?.tiles[selected.cell]
    : null;

  const register = (element: FailureElement) => {
    if (selected === undefined)
      return addToast(
        "Toque primeiro no ladrilho (ou na sala de resgate).",
        "warning",
      );
    if (failures.length >= MAX_FAILURES)
      return addToast(`Limite de ${MAX_FAILURES} falhas por mapa.`, "error");
    const f: ResgateFailure = {
      id: newId(),
      tile: selected,
      element,
      session: session.trim() || null,
      note: note.trim() || null,
      at: new Date().toISOString(),
    };
    setFailures((list) => [...list, f]);
    setNote("");
    addToast(`${ELEMENT_LABEL[element]} · ${tileLabel(selected)}`, "success");
  };

  /** Desfaz a última falha registrada à mão (as do LabTest voltam ao sincronizar). */
  const undoLast = () =>
    setFailures((list) => {
      const i = list.findLastIndex((f) => !f.source);
      return i < 0 ? list : [...list.slice(0, i), ...list.slice(i + 1)];
    });
  const remove = (id: string) =>
    setFailures((list) => list.filter((f) => f.id !== id));

  const pickArena = async (next: Project, source: string) => {
    if (failures.length > 0) {
      const lost = orphanFailures(next, failures).length;
      const ok = await confirm({
        title: "Trocar a arena do mapa?",
        message: lost
          ? `${lost} ${lost === 1 ? "falha está" : "falhas estão"} em ladrilhos que não existem na nova arena. Elas continuam na lista, mas saem do mapa.`
          : "As falhas continuam presas aos mesmos ladrilhos (tablado e posição).",
        confirmLabel: "Trocar arena",
      });
      if (!ok) return;
    }
    setArena(next);
    setArenaSource(source);
    setSelected(undefined);
  };

  const clearAll = async () => {
    const manual = failures.length - fromLabTest;
    const ok = await confirm({
      title: "Apagar as falhas registradas à mão?",
      message: fromLabTest
        ? `${manual} registros feitos aqui serão apagados. As ${fromLabTest} falhas do LabTest ficam até você desvincular o teste.`
        : `${manual} registros serão apagados deste mapa.`,
      confirmLabel: "Apagar",
      intent: "danger",
    });
    if (ok) setFailures((list) => list.filter((f) => f.source));
  };

  const sourceDialog = sourceOpen && (
    <ArenaSourceDialog
      open
      notebookId={notebookId}
      title="Arena do mapa de falhas"
      description="As falhas ficam presas ao tablado e à posição do ladrilho. Uma cópia da arena entra no mapa."
      onClose={() => setSourceOpen(false)}
      onPick={({ arena: a, source }) => void pickArena(a, source)}
    />
  );

  if (!arena) {
    return (
      <ToolScope className="mx-auto max-w-2xl space-y-4">
        {sourceDialog}
        {labTestBar}
        <div className="rounded-lg border border-base-300 bg-base-100 p-6">
          <ToolEmpty
            icon={<MapIcon />}
            title="Escolha a arena do treino"
            description="Use uma Arena do Resgate deste caderno, uma arena do Criador de Arenas ou a de exemplo. Vincular um Percurso completo do LabTest também traz a arena do teste."
            action={
              <ToolButton
                variant="primary"
                icon={<MapIcon />}
                onClick={() => setSourceOpen(true)}
              >
                Escolher arena
              </ToolButton>
            }
          />
        </div>
      </ToolScope>
    );
  }

  return (
    <ToolScope className="space-y-4">
      {dialog}
      {sourceDialog}

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-3 py-2">
        <MapIcon className="size-4 text-base-content/55" />
        <span className="text-sm font-semibold">{arena.name}</span>
        <ToolBadge>{arena.level === 2 ? "Nível 2" : "Nível 1"}</ToolBadge>
        {arenaSource && (
          <span className="text-xs text-base-content/50">de {arenaSource}</span>
        )}
        <ToolButton
          size="xs"
          variant="ghost"
          icon={<RefreshCw />}
          onClick={() => setSourceOpen(true)}
        >
          Trocar arena
        </ToolButton>
        <span className="flex-1" />
        <label className="flex items-center gap-2 text-xs text-base-content/60">
          Sessão
          <ToolInput
            aria-label="Sessão de treino"
            className="w-40"
            value={session}
            maxLength={60}
            onChange={(e) => setSession(e.target.value)}
          />
        </label>
      </div>

      {labTestBar}

      {arenaOffer?.arena && (
        <InlineAlert
          type="info"
          title="A rodada do LabTest usa outra arena"
          onClose={() => setArenaOffer(null)}
          action={
            <ToolButton
              size="xs"
              onClick={() => {
                setArena(arenaOffer.arena);
                setArenaSource(`LabTest · ${arenaOffer.name}`);
                setArenaOffer(null);
              }}
            >
              Usar a arena do teste
            </ToolButton>
          }
        >
          As falhas de “{arenaOffer.name}” foram marcadas nos ladrilhos da
          arena do teste. Com outra arena no mapa, elas podem cair em
          ladrilhos diferentes.
        </InlineAlert>
      )}

      {orphans > 0 && (
        <InlineAlert type="warning" title="Falhas fora do mapa">
          {orphans} {orphans === 1 ? "falha está" : "falhas estão"} em ladrilhos
          que não existem nesta arena. Elas continuam na lista abaixo.
        </InlineAlert>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="rounded-lg border border-base-300 bg-base-100 p-3">
          <ArenaMap
            arena={arena}
            heat={heat}
            selected={selected ?? null}
            onTileClick={selectTile}
            label="Mapa de falhas da arena"
            className="mx-auto max-h-[68vh]"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-base-content/55">
            <span>
              Toque no ladrilho onde o robô falhou. A cor mostra onde ele mais
              falha.
            </span>
            <ToolButton
              size="xs"
              variant={selected === null ? "primary" : "ghost"}
              icon={<DoorOpen />}
              onClick={() => selectTile(null)}
            >
              Falha na sala de resgate
            </ToolButton>
          </div>
        </div>

        <div
          ref={registerRef}
          className="scroll-mt-4 space-y-4 xl:sticky xl:top-[calc(var(--stage-nav-h)+1rem)]"
        >
          <Panel
            icon={<Crosshair />}
            title="Registrar falha"
            actions={
              <IconButton
                size="xs"
                label="Desfazer a última falha"
                icon={<Undo2 />}
                onClick={undoLast}
                disabled={failures.length === 0}
              />
            }
          >
            {selected === undefined ? (
              <p className="text-sm text-base-content/55">
                Toque em um ladrilho do mapa ou em “Falha na sala de resgate”.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm">
                  <b>{tileLabel(selected)}</b>
                  {selectedTile && (
                    <span className="text-base-content/55">
                      {" "}
                      · {SHAPE_LABEL[selectedTile.shape]}
                      {selectedTile.hazards.length > 0 &&
                        ` + ${selectedTile.hazards.length} perigo(s)`}
                    </span>
                  )}
                  {selected && !tileExists(arena, selected) && (
                    <span className="text-warning"> · ladrilho vazio</span>
                  )}
                </p>
                <ToolInput
                  aria-label="Observação (opcional)"
                  placeholder="Observação (opcional): ex. sensor esquerdo saturou"
                  value={note}
                  maxLength={300}
                  onChange={(e) => setNote(e.target.value)}
                />
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="O que causou a falha"
                >
                  {FAILURE_ELEMENTS.map((e) => {
                    const hint = suggestions.has(e.id);
                    return (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => register(e.id)}
                        className={`rounded-md border px-2 py-1 text-xs font-semibold transition ${
                          hint
                            ? "border-primary/60 bg-primary/10 text-primary hover:bg-primary hover:text-primary-content"
                            : "border-base-300 text-base-content/70 hover:border-base-content/40 hover:bg-base-200"
                        }`}
                        title={hint ? "Sugerido para este ladrilho" : undefined}
                      >
                        {e.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-base-content/45">
                  Um toque no motivo registra a falha. Destacados: sugeridos
                  pela peça.
                </p>
              </div>
            )}
          </Panel>

          <Panel
            icon={<MapIcon />}
            title={
              <span className="flex items-center gap-2">
                Resumo <ToolBadge>{visible.length}</ToolBadge>
              </span>
            }
          >
            {visible.length === 0 ? (
              <p className="text-sm text-base-content/55">
                Nenhuma falha{" "}
                {failures.length ? "com estes filtros" : "registrada ainda"}.
              </p>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
                    Por motivo
                  </p>
                  <ul className="space-y-1">
                    {byElement.map(([el, n]) => (
                      <li
                        key={el}
                        className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-2 text-xs"
                      >
                        <span className="truncate">{ELEMENT_LABEL[el]}</span>
                        <span className="h-2 overflow-hidden rounded-full bg-base-200">
                          <span
                            className="block h-full rounded-full bg-[#c2410c]"
                            style={{ width: `${(n / maxElement) * 100}%` }}
                          />
                        </span>
                        <span className="tabular-nums font-semibold">{n}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
                    Pontos críticos
                  </p>
                  <ol className="space-y-1">
                    {byTile.slice(0, 5).map(([key, n], i) => {
                      const special = key === "sala" || key === "sem-local";
                      const [board, cell] = special
                        ? [0, 0]
                        : key.split(":").map(Number);
                      const ref = special ? null : { board, cell };
                      return (
                        <li key={key}>
                          <button
                            type="button"
                            disabled={key === "sem-local"}
                            onClick={() => selectTile(ref)}
                            className="flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left text-xs hover:bg-base-200"
                          >
                            <span>
                              <span className="mr-1.5 font-mono text-base-content/40">
                                {i + 1}.
                              </span>
                              {key === "sem-local"
                                ? "Sem local (LabTest)"
                                : tileLabel(ref)}
                            </span>
                            <ToolBadge>{n}</ToolBadge>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            )}
          </Panel>
        </div>
      </div>

      <Panel
        icon={<Crosshair />}
        title={
          <span className="flex items-center gap-2">
            Registros <ToolBadge>{failures.length}</ToolBadge>
          </span>
        }
        padded={false}
        actions={
          <IconButton
            size="xs"
            label="Apagar as falhas registradas à mão"
            icon={<Trash2 />}
            onClick={() => void clearAll()}
            disabled={failures.length === fromLabTest}
          />
        }
      >
        <div className="flex flex-wrap items-center gap-1.5 border-b border-base-300 px-3 py-2">
          <ToolSelect
            aria-label="Filtrar por sessão"
            value={sessionFilter}
            onChange={(e) => setSessionFilter(e.target.value)}
            className="h-7 w-auto min-w-36"
          >
            <option value="all">Todas as sessões</option>
            {sessions.map(([s, n]) => (
              <option key={s} value={s}>
                {s || "Sem sessão"} ({n})
              </option>
            ))}
          </ToolSelect>
          <ToolSelect
            aria-label="Filtrar por motivo"
            value={elementFilter}
            onChange={(e) =>
              setElementFilter(e.target.value as FailureElement | "all")
            }
            className="h-7 w-auto min-w-40"
          >
            <option value="all">Todos os motivos</option>
            {FAILURE_ELEMENTS.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </ToolSelect>
        </div>
        {visible.length === 0 ? (
          <p className="p-3 text-sm text-base-content/55">Sem registros.</p>
        ) : (
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-base-200/90 text-[11px] uppercase tracking-wider text-base-content/55">
                <tr>
                  <th className="px-3 py-2 font-semibold">Quando</th>
                  <th className="px-3 py-2 font-semibold">Onde</th>
                  <th className="px-3 py-2 font-semibold">Motivo</th>
                  <th className="px-3 py-2 font-semibold">Sessão</th>
                  <th className="px-3 py-2 font-semibold">Observação</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {[...visible].reverse().map((f) => (
                  <tr key={f.id} className="border-t border-base-300/70">
                    <td className="whitespace-nowrap px-3 py-1.5 tabular-nums text-base-content/60">
                      {fmtWhen(f.at)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5">
                      {f.unplaced ? (
                        <span className="text-base-content/50">
                          {placeLabel(f)}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="hover:text-primary"
                          onClick={() => selectTile(f.tile)}
                        >
                          {placeLabel(f)}
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-1.5 font-semibold">
                      {ELEMENT_LABEL[f.element]}
                    </td>
                    <td className="px-3 py-1.5 text-base-content/60">
                      {f.session ?? "—"}
                    </td>
                    <td className="px-3 py-1.5 text-base-content/70">
                      {f.note ?? ""}
                    </td>
                    <td className="px-1">
                      {f.source ? (
                        <span
                          className="px-1 text-[10px] font-semibold uppercase text-primary"
                          title="Veio do LabTest: para tirar, desvincule o teste"
                        >
                          LabTest
                        </span>
                      ) : (
                        <IconButton
                          size="xs"
                          label="Apagar registro"
                          icon={<Trash2 />}
                          onClick={() => remove(f.id)}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </ToolScope>
  );
}
