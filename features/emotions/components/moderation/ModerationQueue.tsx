import Link from "next/link";
import { ArrowUpRight, Baby, ImageIcon, MessageSquareWarning, Trash } from "lucide-react";
import { cn } from "@robostage/stageui";
import { HeaderStat, PageHeader, PageShell } from "@robostage/stageui/platform/PageHeader";
import { ToolEmpty } from "@robostage/stageui/tool/Tool";
import { eetHref, storyTheme } from "../../lib/content";
import { STATUS_META, type StoryStatus } from "../../lib/story-rules";
import type { ModerationListItem } from "../../types";
import { StatusPill } from "../StatusPill";
import { NewTabNote } from "@/components/kit/TextLink";

const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

const TABS: { value: string; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "pending", label: STATUS_META.pending.label },
  { value: "in_review", label: STATUS_META.in_review.label },
  { value: "approved", label: STATUS_META.approved.label },
  { value: "published", label: STATUS_META.published.label },
  { value: "rejected", label: STATUS_META.rejected.label },
  { value: "requests", label: "Pedidos abertos" },
];

/** Fila da moderação: mais antigos primeiro, com os sinais que pedem atenção. */
export function ModerationQueue({ items, counts, filter, reviewer = false }: { items: ModerationListItem[]; counts: Record<string, number>; filter: string; reviewer?: boolean }) {
  const waiting = (counts.pending ?? 0) + (counts.in_review ?? 0);
  return (
    <PageShell width="lg">
      <PageHeader
        kicker="Faz Parte · moderação"
        title="Relatos da"
        highlight="comunidade"
        sticker={false}
        description="Leia com calma, confira as autorizações e proteja quem escreve e quem é citado. Rascunhos e reflexões privadas não chegam aqui."
        actions={
          <>
          {reviewer && (
            <Link href="/dashboard/moderacao/seguranca" className="text-sm font-semibold text-primary hover:underline">
              Denúncias e segurança
            </Link>
          )}
          <Link href={eetHref.home} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline" target="_blank">
            Ver o site <ArrowUpRight size={14} aria-hidden />
          <NewTabNote /></Link>
          </>
        }
      >
        <div className="flex flex-wrap gap-3">
          <HeaderStat filled label="aguardando leitura" value={waiting} />
          <HeaderStat label="aprovados, não publicados" value={counts.approved ?? 0} />
          <HeaderStat label="publicados" value={counts.published ?? 0} />
          <HeaderStat label="pedidos abertos" value={counts.requests ?? 0} />
        </div>
      </PageHeader>

      <nav aria-label="Filtrar por status" className="-mx-1 overflow-x-auto">
        <ul className="flex gap-1 border-b border-base-300 px-1">
          {TABS.map((t) => {
            const on = filter === t.value;
            const n = t.value === "all" ? undefined : counts[t.value] ?? 0;
            return (
              <li key={t.value}>
                <Link
                  href={t.value === "all" ? eetHref.moderation : `${eetHref.moderation}?status=${t.value}`}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold",
                    on ? "border-primary text-base-content" : "border-transparent text-base-content/55 hover:text-base-content",
                  )}
                >
                  {t.label}
                  {n !== undefined && <span className="rounded bg-base-200 px-1.5 font-mono text-[11px]">{n}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {items.length === 0 ? (
        <ToolEmpty title="Nada por aqui" description="Nenhum relato com este filtro. Quando alguém enviar uma história, ela aparece nesta fila." />
      ) : (
        <ul className="divide-y divide-base-300 overflow-hidden rounded-lg border border-base-300 bg-base-100">
          {items.map((s) => (
            <li key={s.id}>
              <Link
                href={eetHref.moderationStory(s.id)}
                className="grid gap-2 px-4 py-3.5 hover:bg-base-200/60 focus-visible:bg-base-200/60 focus-visible:outline-none sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={s.status as StoryStatus} />
                    <span className="truncate font-bold">{s.title}</span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-base-content/60">
                    <span>{s.author}</span>
                    <span>{storyTheme(s.theme).label}</span>
                    {s.isMinor && (
                      <span className="inline-flex items-center gap-1 font-semibold text-warning">
                        <Baby size={12} aria-hidden /> menor de idade
                      </span>
                    )}
                    {s.hasCover && (
                      <span className="inline-flex items-center gap-1">
                        <ImageIcon size={12} aria-hidden /> com imagem
                      </span>
                    )}
                    {s.openRequests > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-info">
                        <MessageSquareWarning size={12} aria-hidden /> {s.openRequests} pedido(s)
                      </span>
                    )}
                    {s.removalRequested && (
                      <span className="inline-flex items-center gap-1 font-semibold text-primary">
                        <Trash size={12} aria-hidden /> remoção pedida
                      </span>
                    )}
                  </p>
                </div>
                <span className="text-xs text-base-content/55">
                  {s.submittedAt ? `Enviado ${dateFmt.format(new Date(s.submittedAt))}` : `Atualizado ${dateFmt.format(new Date(s.updatedAt))}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
