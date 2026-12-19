"use client";

import { useEffect, useState } from "react";
import { BookOpen, FlaskConical, Globe, Map as MapIcon, Sparkles } from "lucide-react";
import { ToolBadge, ToolDialog, ToolEmpty } from "@/components/stage";
import { useToast } from "@/components/providers/ToastContext";
import ArenaMap from "@/features/labtest/components/obr/ArenaMap";
import { sampleProject } from "@/features/quickbrick/arena-builder/lib/project";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { createLibrary, type LibraryItem } from "@/features/quickbrick/shared/lib/localLibrary";
import { listNotebookArenas } from "@/features/quickbrick/shared/actions";
import { ARENA_LIBRARY, type NotebookArena } from "@/features/quickbrick/obr-resgate/lib/arena";
import { listObrLabTests } from "@/features/quickbrick/obr-resgate/actions";

export type ArenaPick = { arena: Project; source: string };

/**
 * Escolhe a arena usada por um diagrama da OBR Resgate:
 *  1. diagramas "Arena do Resgate" deste caderno (banco);
 *  2. arenas do Criador de Arenas salvas neste navegador;
 *  3. arenas das rodadas (Percurso completo) do LabTest;
 *  4. a arena de exemplo.
 * Sempre entra uma cópia: mudar a arena original depois não mexe aqui.
 */
export function ArenaSourceDialog({
  open,
  notebookId,
  title = "Escolher arena",
  description = "Uma cópia da arena entra neste diagrama.",
  onClose,
  onPick,
}: {
  open: boolean;
  notebookId: string;
  title?: string;
  description?: string;
  onClose: () => void;
  onPick: (pick: ArenaPick) => void;
}) {
  const { addToast } = useToast();
  const [notebookArenas, setNotebookArenas] = useState<NotebookArena[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [labArenas, setLabArenas] = useState<{ id: string; name: string; arena: Project }[] | null>(null);
  const [browser] = useState(() => {
    try {
      const lib = createLibrary<Project>(window.localStorage, ARENA_LIBRARY);
      return { lib, items: lib.list() as LibraryItem[] };
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    listNotebookArenas(notebookId).then((res) => {
      if (cancelled) return;
      if (res.ok) setNotebookArenas(res.data);
      else setError(res.error);
    });
    listObrLabTests().then((res) => {
      if (cancelled) return;
      setLabArenas(
        res.ok ? res.data.flatMap((t) => (t.kind === "rodada" && t.arena ? [{ id: t.id, name: t.name, arena: t.arena }] : [])) : [],
      );
    });
    return () => {
      cancelled = true;
    };
  }, [open, notebookId]);

  const pick = (p: ArenaPick) => {
    onPick(p);
    onClose();
  };

  return (
    <ToolDialog open={open} onClose={onClose} title={title} description={description} size="lg">
      <div className="space-y-5 pb-2">
        <section>
          <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-base-content/55">
            <BookOpen className="size-3.5" /> Deste caderno
          </h3>
          {error ? (
            <p className="text-sm text-error">{error}</p>
          ) : notebookArenas === null ? (
            <p className="text-sm text-base-content/50">Carregando arenas do caderno…</p>
          ) : notebookArenas.length === 0 ? (
            <ToolEmpty
              icon={<MapIcon />}
              title="Nenhuma arena no caderno"
              description="Crie um diagrama “Arena do Resgate” para montar a arena da equipe."
            />
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {notebookArenas.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => pick({ arena: a.arena, source: a.title })}
                    className="group w-full overflow-hidden rounded-lg border border-base-300 text-left transition hover:border-primary/60"
                  >
                    <div className="pointer-events-none bg-base-200/50 p-2">
                      <ArenaMap arena={a.arena} className="max-h-36" label={`Prévia de ${a.title}`} />
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-base-300 px-3 py-2">
                      <span className="truncate text-sm font-semibold group-hover:text-primary">{a.title}</span>
                      <ToolBadge>{a.arena.level === 2 ? "Nível 2" : "Nível 1"}</ToolBadge>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-base-content/55">
            <Globe className="size-3.5" /> Criador de Arenas (este navegador)
          </h3>
          {browser && browser.items.length > 0 ? (
            <ul className="space-y-1.5">
              {browser.items.map((it) => (
                <li key={it.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-base-300 px-3 py-2 text-left text-sm transition hover:border-primary/50 hover:bg-primary/5"
                    onClick={() => {
                      const arena = browser.lib.load(it.id);
                      if (!arena) return addToast("Não foi possível ler esta arena.", "error");
                      pick({ arena, source: `${arena.name} (navegador)` });
                    }}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <MapIcon className="size-4 shrink-0 text-primary" />
                      <span className="truncate font-semibold">{it.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-base-content/50">
                      {it.updatedAt ? new Date(it.updatedAt).toLocaleDateString("pt-BR") : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-base-content/50">Nenhuma arena salva neste navegador.</p>
          )}
        </section>

        {labArenas && labArenas.length > 0 && (
          <section>
            <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-base-content/55">
              <FlaskConical className="size-3.5" /> Rodadas do LabTest
            </h3>
            <ul className="space-y-1.5">
              {labArenas.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-base-300 px-3 py-2 text-left text-sm transition hover:border-primary/50 hover:bg-primary/5"
                    onClick={() => pick({ arena: t.arena, source: `LabTest · ${t.name}` })}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <MapIcon className="size-4 shrink-0 text-primary" />
                      <span className="truncate font-semibold">{t.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-base-content/50">{t.arena.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <button
          type="button"
          onClick={() => pick({ arena: sampleProject(), source: "Arena de exemplo" })}
          className="flex w-full items-center gap-2 rounded-lg border border-dashed border-base-300 px-3 py-2 text-sm text-base-content/70 transition hover:border-primary/50 hover:text-primary"
        >
          <Sparkles className="size-4" /> Usar a arena de exemplo
        </button>
      </div>
    </ToolDialog>
  );
}
