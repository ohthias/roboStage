"use client";

// Estado do teste na tela /edit: cartões com o que cada estado faz, linha do
// tempo e confirmações (concluir, cancelar, reabrir). Salva na hora, separado
// do botão "Salvar alterações".

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  Flag,
  Loader2,
  Lock,
  Play,
  RotateCcw,
} from "lucide-react";
import { InlineAlert, ToolBadge, ToolButton, ToolDialog } from "@/components/stage/tool/Tool";
import { useToast } from "@/components/providers/ToastContext";
import { unwrapAction } from "@/lib/action-result";
import { updateTestCompletion } from "@/features/labtest/actions/labtest";
import { updateTestStatus } from "@/features/labtest/actions/create";
import { normalizeStatus, TEST_REOPEN_DELAY_MS, type StatusKey } from "@/features/labtest/lib/catalog";
import { statusBadge } from "@/features/labtest/components/shared";
import { FieldLabel } from "../new/FormBits";

const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const fieldClass =
  "w-full rounded-md border border-base-300 bg-base-100 px-2.5 text-[13px] transition-colors placeholder:text-base-content/40 hover:border-base-content/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

type Choice = Exclude<StatusKey, "reaberto">;

export const STATUS_CHOICES: { key: Choice; label: string; hint: string; icon: React.ReactNode }[] = [
  { key: "planejamento", label: "Planejamento", hint: "Ainda preparando. Lançamentos liberados.", icon: <CircleDashed /> },
  { key: "em_andamento", label: "Em andamento", hint: "Coletando execuções.", icon: <Play /> },
  { key: "concluido", label: "Concluído", hint: "Fecha o teste e bloqueia lançamentos. Reabrir só depois de 2 dias.", icon: <CheckCircle2 /> },
  { key: "cancelado", label: "Cancelado", hint: "Encerra de vez. Não dá para desfazer.", icon: <Ban /> },
];

/** "1 dia e 4 h", "3 h e 20 min", "12 min". */
export function formatWait(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60_000));
  const days = Math.floor(min / 1440);
  const hours = Math.floor((min % 1440) / 60);
  const mins = min % 60;
  if (days) return `${days} ${days === 1 ? "dia" : "dias"}${hours ? ` e ${hours} h` : ""}`;
  if (hours) return `${hours} h${mins ? ` e ${mins} min` : ""}`;
  return `${mins} min`;
}

export function StatusSection({
  testId,
  testName,
  createdAt,
  lastExecutionAt,
  initial,
  onStatusChange,
}: {
  testId: string;
  testName: string;
  createdAt: string;
  lastExecutionAt: string | null;
  initial: { status: string; completedAt: string | null; reopenedAt: string | null };
  onStatusChange?: (status: string) => void;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [status, setStatus] = useState(initial.status);
  const [completedAt, setCompletedAt] = useState(initial.completedAt);
  const [reopenedAt, setReopenedAt] = useState(initial.reopenedAt);
  const [now, setNow] = useState(() => Date.now());
  const [pending, setPending] = useState<Choice | "reopen" | null>(null);
  const [confirmationName, setConfirmationName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const key = normalizeStatus(status);
  const isCompleted = key === "concluido";
  const isCancelled = key === "cancelado";
  const current: Choice | null = key === "reaberto" ? "em_andamento" : (key as Choice | null);
  const reopenAt = completedAt ? new Date(new Date(completedAt).getTime() + TEST_REOPEN_DELAY_MS) : null;
  const canReopen = Boolean(reopenAt && now >= reopenAt.getTime());

  useEffect(() => {
    if (!isCompleted) return;
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [isCompleted]);

  const apply = (updated: { status: string; completedAt: Date | null; reopenedAt: Date | null }) => {
    setStatus(updated.status);
    setCompletedAt(updated.completedAt ? new Date(updated.completedAt).toISOString() : null);
    setReopenedAt(updated.reopenedAt ? new Date(updated.reopenedAt).toISOString() : null);
    onStatusChange?.(updated.status);
  };

  const close = () => {
    setPending(null);
    setConfirmationName("");
    setError(null);
  };

  const run = (target: Choice | "reopen") => {
    setError(null);
    startSaving(async () => {
      try {
        if (target === "reopen") {
          apply(unwrapAction(await updateTestCompletion(testId, "reopen", confirmationName)));
          addToast("Teste reaberto. Lançamentos liberados.", "success");
        } else {
          apply(unwrapAction(await updateTestStatus(testId, target)));
          addToast(
            target === "cancelado"
              ? "Teste cancelado."
              : target === "concluido"
                ? "Teste concluído. Novos lançamentos bloqueados."
                : `Estado: ${statusBadge(target).label}.`,
            "success",
          );
        }
        setPending(null);
        setConfirmationName("");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível atualizar o estado do teste.");
      }
    });
  };

  const choose = (choice: Choice) => {
    if (choice === current || saving) return;
    // Concluir e cancelar bloqueiam lançamentos: pedem confirmação.
    if (choice === "concluido" || choice === "cancelado") {
      setError(null);
      setPending(choice);
      return;
    }
    run(choice);
  };

  const locked = isCompleted || isCancelled;
  const timeline = [
    { label: "Criado", at: createdAt, icon: <Flag /> },
    { label: "Última execução", at: lastExecutionAt, icon: <Play /> },
    { label: "Concluído", at: completedAt, icon: <CheckCircle2 /> },
    { label: "Reaberto", at: reopenedAt, icon: <RotateCcw /> },
  ].filter((item): item is { label: string; at: string; icon: React.JSX.Element } => Boolean(item.at));

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Estado do teste" className="grid gap-2 sm:grid-cols-2">
        {STATUS_CHOICES.map((choice) => {
          const on = current === choice.key;
          const disabled = saving || (locked && !on);
          return (
            <button
              key={choice.key}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => choose(choice.key)}
              className={`group flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-left transition-colors duration-[var(--duration-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed ${
                on
                  ? choice.key === "cancelado"
                    ? "border-error/50 bg-error/5"
                    : "border-primary/50 bg-primary/5"
                  : "border-base-300 hover:border-base-content/30 disabled:opacity-45 disabled:hover:border-base-300"
              }`}
            >
              <span
                className={`mt-0.5 [&>svg]:size-4 ${
                  on ? (choice.key === "cancelado" ? "text-error" : "text-primary") : "text-base-content/45"
                }`}
              >
                {choice.icon}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                  {choice.label}
                  {on && key === "reaberto" && <ToolBadge tone="info">reaberto</ToolBadge>}
                  {on && <span className="sr-only">(atual)</span>}
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-base-content/55">{choice.hint}</span>
              </span>
              {saving && pending === null && on && <Loader2 className="ml-auto size-4 animate-spin text-base-content/40" />}
            </button>
          );
        })}
      </div>

      {isCompleted && (
        <div className="flex flex-col gap-2 rounded-md border border-base-300 bg-base-200/40 px-3 py-2.5 sm:flex-row sm:items-center">
          <Lock className="size-4 shrink-0 text-base-content/50" />
          <p className="min-w-0 flex-1 text-xs text-base-content/70">
            {!reopenAt
              ? "Lançamentos bloqueados. Sem data de conclusão registrada para liberar a reabertura."
              : canReopen
                ? "Lançamentos bloqueados. Já dá para reabrir o teste."
                : `Lançamentos bloqueados. Reabrir fica disponível em ${formatWait(reopenAt.getTime() - now)} (${dateTimeFmt.format(reopenAt)}).`}
          </p>
          <ToolButton
            size="sm"
            icon={<RotateCcw />}
            disabled={saving || !canReopen}
            onClick={() => {
              setError(null);
              setPending("reopen");
            }}
          >
            Reabrir teste
          </ToolButton>
        </div>
      )}

      {isCancelled && (
        <InlineAlert type="warning">
          Teste cancelado: o estado e as metas ficam travados. Nome, descrição, pasta e tags ainda podem mudar.
        </InlineAlert>
      )}

      {error && pending === null && (
        <InlineAlert type="error" onClose={() => setError(null)}>
          {error}
        </InlineAlert>
      )}

      {timeline.length > 0 && (
        <ol className="flex flex-col gap-1.5 border-l border-base-300 pl-3">
          {timeline.map((item) => (
            <li key={item.label} className="relative flex items-center gap-2 text-xs">
              <span className="absolute -left-[17px] flex size-2 rounded-full bg-base-300" aria-hidden />
              <span className="text-base-content/45 [&>svg]:size-3.5">{item.icon}</span>
              <span className="text-base-content/60">{item.label}</span>
              <span className="ml-auto font-mono text-[11px] text-base-content/55">
                {dateTimeFmt.format(new Date(item.at))}
              </span>
            </li>
          ))}
        </ol>
      )}

      <ToolDialog
        open={pending === "concluido"}
        onClose={close}
        title="Concluir o teste?"
        description="Novos lançamentos ficam bloqueados. Para lançar de novo, dá para reabrir depois de 2 dias, confirmando o nome do teste."
        footer={
          <>
            <ToolButton onClick={close}>Voltar</ToolButton>
            <ToolButton
              variant="primary"
              icon={saving ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              disabled={saving}
              onClick={() => run("concluido")}
            >
              Concluir teste
            </ToolButton>
          </>
        }
      >
        {error && <InlineAlert type="error">{error}</InlineAlert>}
      </ToolDialog>

      <ToolDialog
        open={pending === "cancelado"}
        onClose={close}
        title="Cancelar o teste?"
        description="Não dá para desfazer: o teste não recebe mais lançamentos e o estado não muda mais. As execuções continuam visíveis."
        footer={
          <>
            <ToolButton onClick={close}>Manter teste</ToolButton>
            <ToolButton
              variant="danger"
              icon={saving ? <Loader2 className="animate-spin" /> : <Ban />}
              disabled={saving}
              onClick={() => run("cancelado")}
            >
              Cancelar teste
            </ToolButton>
          </>
        }
      >
        {error && <InlineAlert type="error">{error}</InlineAlert>}
      </ToolDialog>

      <ToolDialog
        open={pending === "reopen"}
        onClose={close}
        title="Reabrir o teste?"
        description="Os lançamentos voltam a ser liberados. Digite o nome exato do teste para confirmar."
        footer={
          <>
            <ToolButton onClick={close}>Voltar</ToolButton>
            <ToolButton
              variant="primary"
              icon={saving ? <Loader2 className="animate-spin" /> : <RotateCcw />}
              disabled={saving || confirmationName.trim() !== testName}
              onClick={() => run("reopen")}
            >
              Reabrir teste
            </ToolButton>
          </>
        }
      >
        <div className="flex flex-col gap-2 pb-2">
          {error && <InlineAlert type="error">{error}</InlineAlert>}
          <FieldLabel htmlFor="confirm-reopen-test-name">
            Digite <span className="font-mono">{testName}</span>
          </FieldLabel>
          <input
            id="confirm-reopen-test-name"
            type="text"
            autoComplete="off"
            className={`${fieldClass} h-9`}
            value={confirmationName}
            onChange={(e) => {
              setConfirmationName(e.target.value);
              setError(null);
            }}
          />
          <p className="flex items-center gap-1.5 text-[11px] text-base-content/50">
            <CalendarClock className="size-3.5" /> A data de reabertura fica registrada no teste.
          </p>
        </div>
      </ToolDialog>
    </div>
  );
}
