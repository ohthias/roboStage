"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellOff, CheckCheck, Circle, Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { clearReadNotifications, saveNotificationPrefs, setNotificationsRead } from "../actions";
import { NOTIFICATION_TYPES, notificationHref } from "../lib/notification-types";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolToggle } from "@/components/kit";

export type CenterNotification = {
  id: string;
  type: string;
  title: string;
  message: string | null;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
};

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export function NotificationList({ items }: { items: CenterNotification[] }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) addToast(r.error ?? "Erro.", "error");
      router.refresh();
    });
  const unread = items.filter((n) => !n.readAt).map((n) => n.id);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <ToolButton type="button" className="gap-1.5" disabled={!unread.length || pending} onClick={() => run(() => setNotificationsRead(unread, true))}>
          <CheckCheck size={14} /> Marcar todas como lidas
        </ToolButton>
        <ToolButton type="button" className="gap-1.5" disabled={pending} onClick={() => run(() => clearReadNotifications())}>
          <Trash2 size={14} /> Limpar lidas
        </ToolButton>
        {pending && <Loader2 size={16} className="animate-spin self-center opacity-50" />}
      </div>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-base-300 px-4 py-8 text-center text-sm text-base-content/50">Nada por aqui com esses filtros.</p>
      ) : (
        <ul className="divide-y divide-base-300 rounded-2xl border border-base-300 bg-base-100">
          {items.map((n) => {
            const href = notificationHref(n.data);
            const body = (
              <>
                <span className="flex items-start gap-2">
                  {!n.readAt && <Circle size={8} className="mt-1.5 shrink-0 fill-primary text-primary" aria-label="não lida" />}
                  <span className={`flex-1 ${n.readAt ? "text-base-content/65" : "font-semibold"}`}>{n.title}</span>
                  <span className="shrink-0 text-[11px] text-base-content/40">{when(n.createdAt)}</span>
                </span>
                {n.message && <span className="mt-0.5 block pl-4 text-xs text-base-content/55">{n.message}</span>}
              </>
            );
            return (
              <li key={n.id} className="group flex items-start gap-2 px-4 py-3 text-sm">
                {href ? (
                  <Link href={href} className="min-w-0 flex-1 hover:text-primary" onClick={() => !n.readAt && void setNotificationsRead([n.id], true)}>
                    {body}
                  </Link>
                ) : (
                  <div className="min-w-0 flex-1">{body}</div>
                )}
                <ToolButton
                  type="button"
                  variant="ghost" size="xs" className="opacity-60 group-hover:opacity-100"
                  disabled={pending}
                  onClick={() => run(() => setNotificationsRead([n.id], !n.readAt))}
                >
                  {n.readAt ? "Marcar como não lida" : "Marcar como lida"}
                </ToolButton>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function NotificationPrefs({ muted }: { muted: string[] }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [value, setValue] = useState(muted);
  const [pending, start] = useTransition();
  const toggle = (id: string) => {
    const next = value.includes(id) ? value.filter((v) => v !== id) : [...value, id];
    setValue(next);
    start(async () => {
      const r = await saveNotificationPrefs(next);
      if (!r.ok) {
        addToast(r.error, "error");
        setValue(value);
      } else router.refresh();
    });
  };
  return (
    <ul className="space-y-2">
      {NOTIFICATION_TYPES.map((t) => {
        const on = !value.includes(t.id);
        return (
          <li key={t.id} className="flex items-start gap-3">
            <ToolToggle size="sm" tone="success" className="mt-0.5" checked={on} disabled={pending} onChange={() => toggle(t.id)} aria-label={t.label} id={`pref-${t.id}`} />
            <label htmlFor={`pref-${t.id}`} className="min-w-0 cursor-pointer">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                {t.label} {!on && <BellOff size={12} className="text-base-content/40" />}
              </span>
              <span className="block text-xs text-base-content/50">{t.hint}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
