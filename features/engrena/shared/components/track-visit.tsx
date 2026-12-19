"use client";

import { useEffect } from "react";
import { recordVisit } from "../actions";
import type { ResourceKind } from "../resources";

/**
 * Registra a abertura de um recurso para o "Continue de onde parou".
 * Em segundo plano, uma vez por recurso aberto; falhas são ignoradas.
 */
export function TrackVisit({ kind, id }: { kind: ResourceKind; id: string }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      void recordVisit(kind, id).catch(() => undefined);
    }, 800);
    return () => clearTimeout(timer);
  }, [kind, id]);
  return null;
}
