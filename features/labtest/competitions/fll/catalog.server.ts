// Copia (snapshot) as missões escolhidas do catálogo oficial para o teste.
// Só no servidor: os catálogos são lidos de `lib/data/static-data.ts`.

import "server-only";
import { MISSIONS_CATALOG, FUTURE_EDITION_DATA } from "@/lib/data/static-data";
import { ValidationError } from "@/features/stagebook/lib/validation";
import type { ProtocolDefinition, ProtocolSettings } from "@/features/labtest/core/types";
import { buildCatalogSnapshot } from "./catalog-snapshot";

export function attachCatalogSnapshot(protocol: ProtocolDefinition, settings: ProtocolSettings) {
  if (!protocol.catalog) return null;
  const snapshot = buildCatalogSnapshot(protocol.catalog, settings, {
    challenge: MISSIONS_CATALOG as Record<string, unknown[]>,
    futureEdition: FUTURE_EDITION_DATA,
  });
  if (!snapshot) throw new ValidationError("Escolha as missões do catálogo.");
  return snapshot;
}
