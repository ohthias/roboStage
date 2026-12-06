"use client";

import { useCallback, useEffect, useState } from "react";
import { createProject } from "@/features/quickbrick/gear-simulator/lib/project";
import { getCurrentId, loadProject, saveProject, setCurrentId } from "@/features/quickbrick/gear-simulator/lib/storage";
import type { GearProject } from "@/features/quickbrick/gear-simulator/types";

const HISTORY_LIMIT = 100;
const COALESCE_MS = 700;

export type SaveState = "idle" | "saving" | "saved" | "error";

interface History {
  present: GearProject | null;
  past: GearProject[];
  future: GearProject[];
  /** Última edição agrupável (chave + instante). */
  lastKey: string | null;
  lastAt: number;
}

/**
 * Estado do projeto com desfazer/refazer e salvamento automático local.
 * Edições seguidas com a mesma `coalesce` (ex.: digitar num campo, arrastar)
 * viram um único passo de histórico. Os atualizadores são puros (seguros no
 * StrictMode).
 */
export function useGearProject() {
  const [h, setH] = useState<History>({ present: null, past: [], future: [], lastKey: null, lastAt: 0 });
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const project = h.present;
  const saveState: SaveState = !project ? "idle" : saveError ? "error" : savedAt === project.updatedAt ? "saved" : "saving";

  useEffect(() => {
    let alive = true;
    (async () => {
      const id = getCurrentId();
      const p = id ? await loadProject(id) : null;
      if (alive) {
        setH((s) => ({ ...s, present: p ?? createProject() }));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!project) return;
    const t = setTimeout(() => {
      saveProject(project)
        .then(() => {
          setCurrentId(project.id);
          setSaveError(false);
          setSavedAt(project.updatedAt);
        })
        .catch(() => setSaveError(true));
    }, 400);
    return () => clearTimeout(t);
  }, [project]);

  const update = useCallback((fn: (p: GearProject) => GearProject, coalesce?: string) => {
    const now = Date.now();
    setH((s) => {
      if (!s.present) return s;
      const next = fn(s.present);
      if (next === s.present) return s;
      const merge = !!coalesce && s.lastKey === coalesce && now - s.lastAt < COALESCE_MS;
      return {
        present: { ...next, updatedAt: new Date(now).toISOString() },
        past: merge ? s.past : [...s.past.slice(-HISTORY_LIMIT + 1), s.present],
        future: [],
        lastKey: coalesce ?? null,
        lastAt: now,
      };
    });
  }, []);

  const undo = useCallback(() => {
    setH((s) => {
      if (!s.past.length || !s.present) return s;
      return { present: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.present, ...s.future], lastKey: null, lastAt: 0 };
    });
  }, []);

  const redo = useCallback(() => {
    setH((s) => {
      if (!s.future.length || !s.present) return s;
      return { present: s.future[0], past: [...s.past, s.present], future: s.future.slice(1), lastKey: null, lastAt: 0 };
    });
  }, []);

  /** Troca o projeto inteiro (abrir, novo, exemplo, importar): zera o histórico. */
  const replace = useCallback((p: GearProject) => {
    setH({ present: p, past: [], future: [], lastKey: null, lastAt: 0 });
    setCurrentId(p.id);
  }, []);

  return { project, update, undo, redo, replace, canUndo: h.past.length > 0, canRedo: h.future.length > 0, saveState };
}
