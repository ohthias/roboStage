/**
 * Tipos de notificação que a pessoa pode silenciar (Central de notificações).
 * Tipo novo: acrescente aqui para aparecer nas preferências.
 */
export const NOTIFICATION_TYPES = [
  { id: "mention", label: "Menções", hint: "Quando alguém cita você num comentário." },
  { id: "comment", label: "Comentários", hint: "Novos comentários em recursos que você criou ou comentou." },
  { id: "review.requested", label: "Pedidos de revisão", hint: "Quando pedem que você revise algo." },
  { id: "review.responded", label: "Respostas de revisão", hint: "Quando respondem a um pedido seu." },
  { id: "board_card_assigned", label: "Tarefas atribuídas", hint: "Quando atribuem um cartão a você." },
  { id: "event.reminder", label: "Lembretes de eventos", hint: "Antes dos eventos com lembrete." },
  { id: "event.changed", label: "Mudanças em eventos do NECTA", hint: "Quando muda a data, o local ou a situação de um evento que você adicionou." },
  { id: "exam", label: "Provas da equipe", hint: "Quando abrem uma prova para a sua equipe." },
  { id: "roster", label: "Escalas de treino e competição", hint: "Funções atribuídas a você nas sessões." },
] as const;

export type NotificationTypeId = (typeof NOTIFICATION_TYPES)[number]["id"];

export function isMutableType(value: unknown): value is NotificationTypeId {
  return typeof value === "string" && NOTIFICATION_TYPES.some((t) => t.id === value);
}

/** Para onde a notificação leva: `data.href` (caminho do painel) ou formatos antigos. */
export function notificationHref(data: Record<string, unknown> | null | undefined): string | null {
  const d = data ?? {};
  if (typeof d.href === "string" && d.href.startsWith("/dashboard") && !d.href.startsWith("//")) return d.href;
  if (typeof d.teamId === "string" && typeof d.sessionId === "string") return `/dashboard/team/${d.teamId}/treinos/${d.sessionId}`;
  if (typeof d.boardId === "string") return `/dashboard/kanban/${d.boardId}`;
  return null;
}
