"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/**
 * Indicadores de "clique aceito" para usar DENTRO de um <Link>: enquanto a
 * próxima página carrega, trocam o ícone por um spinner.
 */
export function LinkPendingIcon({ icon }: { icon?: ReactNode }) {
  const { pending } = useLinkStatus();
  if (pending) return <span className="loading loading-spinner loading-sm" aria-hidden />;
  return <>{icon}</>;
}

/** Spinner sobreposto (ex.: avatar que leva ao dashboard). O <Link> pai precisa de `relative`. */
export function LinkPendingOverlay() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span className="absolute inset-0 flex items-center justify-center rounded-full bg-base-100/70" aria-hidden>
      <span className="loading loading-spinner loading-sm text-primary" />
    </span>
  );
}
