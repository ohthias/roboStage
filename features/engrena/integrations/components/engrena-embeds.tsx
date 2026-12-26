"use client";

import Link from "next/link";
import { Check, Network, Puzzle } from "lucide-react";
import { EmbedShell, EmbedSkeleton } from "@/features/stagebook/editor/embeds/embed-shell";
import { useEmbedData } from "@/features/stagebook/editor/embeds/embed-data";
import { ResourceIcon } from "../../shared/components/resource-icon";
import { isResourceKind, type ResourceKind } from "../../shared/resources";
import { ToolProgress } from "@/components/kit";

/**
 * Bloco conectado do editor: a foto atual de qualquer recurso do Engrena
 * (meta, projeto, decisão, ciclo, arquivo, teste, sessão do Anatix…), sempre
 * atualizada e respeitando as permissões de quem lê a página.
 */
export function EngrenaBlockEmbed({ refId, label, onRemove }: { refId: string; label: string; onRemove: () => void }) {
  const { data, error, loading, refresh } = useEmbedData("engrena-block", refId);
  const kind = refId.split(":")[0];
  return (
    <EmbedShell kind="engrena-block" icon={Puzzle} href={data?.href} loading={loading} error={error} fallbackLabel={label} onRefresh={refresh} onRemove={onRemove}>
      {!data ? (
        <EmbedSkeleton />
      ) : (
        <div className="grid gap-3 p-4 sm:grid-cols-[1fr_auto]">
          <div className="min-w-0 space-y-2">
            <div className="flex items-start gap-3">
              {isResourceKind(kind) && <ResourceIcon kind={kind as ResourceKind} size="size-9" iconSize={16} />}
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-base-content/45">
                  {data.label}
                  {data.status ? ` · ${data.status}` : ""}
                </p>
                <Link href={data.href} className="block break-words text-base font-bold leading-tight hover:text-primary">
                  {data.title}
                </Link>
                {data.subtitle && <p className="text-xs text-base-content/55">{data.subtitle}</p>}
              </div>
            </div>
            {data.body && <p className="whitespace-pre-line text-sm leading-relaxed text-base-content/75">{data.body}</p>}
            {data.progress && (
              <div className="flex items-center gap-2 text-xs">
                <ToolProgress tone="success" className="h-1.5 flex-1" value={data.progress.done} max={data.progress.total} aria-label={`${data.progress.done} de ${data.progress.total} ${data.progress.label}`} />
                <span className="text-base-content/55">
                  {data.progress.done}/{data.progress.total} {data.progress.label}
                </span>
              </div>
            )}
            {data.fields.length > 0 && (
              <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
                {data.fields.map((f) => (
                  <div key={f.label} className="flex gap-1.5">
                    <dt className="shrink-0 text-base-content/45">{f.label}:</dt>
                    <dd className="min-w-0 break-words text-base-content/80">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {data.items.length > 0 && (
              <ul className="space-y-0.5 text-sm">
                {data.items.slice(0, 8).map((it, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    {it.done !== undefined && (
                      <span className={`mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded border ${it.done ? "border-success bg-success text-success-content" : "border-base-300"}`} aria-label={it.done ? "feito" : "aberto"}>
                        {it.done && <Check size={10} />}
                      </span>
                    )}
                    {it.href ? (
                      <Link href={it.href} className="hover:text-primary">
                        {it.title}
                      </Link>
                    ) : (
                      <span className={it.done ? "text-base-content/60" : ""}>{it.title}</span>
                    )}
                    {it.note && <span className="text-xs text-base-content/45">· {it.note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {data.image && (
            // eslint-disable-next-line @next/next/no-img-element -- URL pré-assinada e temporária do R2
            <img src={data.image} alt={data.title} className="max-h-48 w-full rounded-lg object-contain sm:w-56" />
          )}
        </div>
      )}
    </EmbedShell>
  );
}

/** Bloco "Relacionados": as conexões da Trama desta página, ao vivo. */
export function EngrenaRelatedEmbed({ refId, label, onRemove }: { refId: string; label: string; onRemove: () => void }) {
  const { data, error, loading, refresh } = useEmbedData("engrena-related", refId);
  return (
    <EmbedShell kind="engrena-related" icon={Network} href="/dashboard/engrena/trama" loading={loading} error={error} fallbackLabel={label} onRefresh={refresh} onRemove={onRemove}>
      {!data ? (
        <EmbedSkeleton height="h-16" />
      ) : data.connections.length === 0 ? (
        <p className="p-4 text-sm text-base-content/55">
          Nenhum recurso conectado a esta página ainda. Use “Conectar” no rodapé da página para ligar testes, tarefas, decisões e arquivos.
        </p>
      ) : (
        <ul className="grid gap-1.5 p-3 sm:grid-cols-2">
          {data.connections.map((c) => (
            <li key={c.linkId}>
              <Link href={c.resource.href} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-base-200">
                {isResourceKind(c.resource.kind) && <ResourceIcon kind={c.resource.kind as ResourceKind} emoji={c.resource.icon} size="size-7" />}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{c.resource.title}</span>
                  <span className="block truncate text-[11px] text-base-content/50">{c.label}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </EmbedShell>
  );
}
