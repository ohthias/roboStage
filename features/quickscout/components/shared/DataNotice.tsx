"use client";

import { FlaskConical, WifiOff } from "lucide-react";
import { InlineAlert, cn } from "@/components/stage";
import type { FetchError } from "@/features/quickscout/lib/client/use-quickscout";
import { dateTimeIn, relative } from "@/features/quickscout/lib/format";
import type { DataMode, DataStatus, SyncMeta, UpstreamState } from "@/features/quickscout/lib/types";
import { External } from "./Bits";

const UPSTREAM_TEXT: Partial<Record<UpstreamState, string>> = {
  indisponivel: "A API da FIRST está indisponível no momento. Exibindo os últimos dados sincronizados.",
  credenciais_invalidas: "A integração com a FIRST está temporariamente indisponível. Exibindo os últimos dados sincronizados.",
  acesso_bloqueado: "A integração com a FIRST está temporariamente indisponível. Exibindo os últimos dados sincronizados.",
  limite_atingido: "Muitas consultas neste momento. Exibindo os últimos dados sincronizados; a atualização volta em instantes.",
};

/** Faixa de dados simulados (desenvolvimento, preview ou ?demo=1). */
export function SimulatedBanner({ mode, className }: { mode?: DataMode; className?: string }) {
  if (mode !== "fixtures") return null;
  return (
    <div role="note" className={cn("flex items-center gap-2 rounded-md border border-dashed border-accent bg-accent/15 px-3 py-2 text-xs font-semibold", className)}>
      <FlaskConical aria-hidden className="size-4 shrink-0" />
      Dados simulados para demonstração — nenhum evento, equipe ou placar desta tela é real.
    </div>
  );
}

/**
 * Estado da sincronização em linguagem clara: cópia local, dados antigos,
 * FIRST fora do ar, evento sem resultados. Sempre com a hora da última atualização.
 */
export function DataNotice({
  sync,
  data,
  source,
  savedAt,
  error,
  online,
  officialUrl,
  live,
  className,
}: {
  sync?: SyncMeta;
  data?: DataStatus;
  source: "network" | "offline" | null;
  savedAt?: string;
  error?: FetchError | null;
  online: boolean;
  officialUrl?: string;
  live?: boolean;
  className?: string;
}) {
  const items: { type: "info" | "warning" | "error"; title?: string; text: string; icon?: React.ReactNode }[] = [];
  if (source === "offline" || !online) {
    items.push({
      type: "warning",
      icon: <WifiOff className="size-4" />,
      title: "Dados armazenados neste aparelho",
      text: savedAt ? `Sem conexão. Exibindo a cópia salva ${relative(savedAt)} (${dateTimeIn(savedAt)}).` : "Sem conexão com a internet.",
    });
  } else if (error && error.status === 429) {
    items.push({ type: "warning", text: "Muitas consultas seguidas. Tentaremos de novo em instantes." });
  }
  if (sync && sync.upstream !== "ok" && sync.upstream !== "desativado" && UPSTREAM_TEXT[sync.upstream]) {
    items.push({ type: "warning", text: UPSTREAM_TEXT[sync.upstream]! });
  }
  if (data === "aguardando_resultados") {
    items.push({ type: "info", text: live ? "A competição está em andamento, mas os resultados ainda não estão disponíveis na FIRST." : "Os resultados oficiais ainda não foram disponibilizados." });
  } else if (data === "agenda_nao_publicada") {
    items.push({ type: "info", text: "A agenda de partidas ainda não foi publicada pela FIRST." });
  } else if (data === "desatualizado" && source !== "offline") {
    items.push({ type: "warning", text: "Exibindo os últimos dados sincronizados." });
  }
  if (!items.length) return null;
  return (
    <div className={cn("space-y-2", className)}>
      {items.map((it, i) => (
        <InlineAlert key={i} type={it.type} title={it.title}>
          {it.text}
          {officialUrl && i === items.length - 1 && (
            <>
              {" "}
              <External href={officialUrl}>Ver na página oficial do evento</External>.
            </>
          )}
        </InlineAlert>
      ))}
    </div>
  );
}

/** "Atualizado há 2 min" — com o horário exato no title. */
export function UpdatedAt({ iso, className }: { iso?: string; className?: string }) {
  if (!iso) return <span className={className}>Sem sincronização</span>;
  return (
    <time dateTime={iso} title={dateTimeIn(iso)} className={className}>
      Atualizado {relative(iso)}
    </time>
  );
}
