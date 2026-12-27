import Link from "next/link";
import { Bell, Settings2, UserCheck } from "lucide-react";
import { PageHeader, PageShell } from "@robostage/stageui";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { getMutedTypes, listNotifications, myReviews } from "@/features/engrena/collaboration/lib/collaboration.server";
import { NOTIFICATION_TYPES } from "@/features/engrena/collaboration/lib/notification-types";
import { NotificationList, NotificationPrefs } from "@/features/engrena/collaboration/components/notification-center";
import { EmptyHint, ItemRow, Widget, relativeDay } from "@/features/engrena/shared/components/ui";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";
import { toolButton } from "@/components/kit";

export const metadata = { title: "Notificações · Engrena" };

const REVIEW = { pendente: "aguardando", aprovado: "aprovado", alteracoes: "pediu alterações", cancelado: "cancelado" } as const;

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filtro?: string; tipo?: string }> }) {
  const sp = await searchParams;
  const scope = await resolveStagebookScope();
  const unreadOnly = sp.filtro !== "todas";
  const type = NOTIFICATION_TYPES.some((t) => t.id === sp.tipo) ? sp.tipo : undefined;
  const [items, muted, reviews] = await Promise.all([listNotifications(scope.userId, { unreadOnly, type }), getMutedTypes(scope.userId), myReviews(scope)]);
  const pendingForMe = reviews.received.filter((r) => r.status === "pendente");

  return (
    <PageShell width="xl">
      <PageHeader
        kicker="Engrena · Equipe"
        title="Notifica"
        highlight="ções"
        sticker={false}
        description="Menções, pedidos de revisão, tarefas atribuídas, lembretes e escalas — e o controle do que você quer receber."
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtro">
            {[
              { id: "", label: "Não lidas" },
              { id: "todas", label: "Todas" },
            ].map((f) => (
              <Link key={f.id} aria-current={(sp.filtro ?? "") === f.id ? "true" : undefined} href={`/dashboard/engrena/notificacoes${f.id ? `?filtro=${f.id}` : ""}${type ? `${f.id ? "&" : "?"}tipo=${type}` : ""}`} className={toolButton({ variant: (sp.filtro ?? "") === f.id ? "primary" : "outline" })}>
                {f.label}
              </Link>
            ))}
            <span className="mx-1 h-5 w-px bg-base-300" aria-hidden="true" />
            {NOTIFICATION_TYPES.map((t) => (
              <Link key={t.id} aria-current={type === t.id ? "true" : undefined} href={`/dashboard/engrena/notificacoes?${unreadOnly ? "" : "filtro=todas&"}${type === t.id ? "" : `tipo=${t.id}`}`} className={toolButton({ variant: type === t.id ? "primary" : "ghost", size: "xs", className: type === t.id ? "" : "text-base-content/60" })}>
                {t.label}
              </Link>
            ))}
          </div>
          <NotificationList
            items={items.map((n) => ({ id: n.id, type: n.type, title: n.title, message: n.message, data: n.data ?? null, readAt: n.readAt?.toISOString() ?? null, createdAt: n.createdAt.toISOString() }))}
          />
        </section>
        <aside className="space-y-4">
          <Widget title={`Revisões para você${pendingForMe.length ? ` (${pendingForMe.length})` : ""}`} Icon={UserCheck}>
            {reviews.received.length === 0 ? (
              <EmptyHint>Ninguém pediu sua revisão neste espaço.</EmptyHint>
            ) : (
              <ul className="space-y-0.5">
                {reviews.received.slice(0, 10).map((r) => (
                  <ItemRow key={r.id} href={r.resource!.href} leading={<ResourceIcon kind={r.resource!.kind} />} title={r.resource!.title} context={`de ${r.requestedBy.name ?? "alguém"} · ${REVIEW[r.status]}`} trailing={relativeDay(r.createdAt)} />
                ))}
              </ul>
            )}
            {reviews.sent.length > 0 && (
              <>
                <p className="mb-1 mt-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-base-content/45">Que você pediu</p>
                <ul className="space-y-0.5">
                  {reviews.sent.slice(0, 6).map((r) => (
                    <ItemRow key={r.id} href={r.resource!.href} leading={<ResourceIcon kind={r.resource!.kind} />} title={r.resource!.title} context={`${r.reviewer.name ?? "?"} · ${REVIEW[r.status]}`} />
                  ))}
                </ul>
              </>
            )}
          </Widget>
          <Widget title="O que você recebe" Icon={Settings2}>
            <NotificationPrefs muted={muted} />
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-base-content/45">
              <Bell size={11} /> Vale para todos os espaços e dispositivos.
            </p>
          </Widget>
        </aside>
      </div>
    </PageShell>
  );
}
