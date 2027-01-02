"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ListChecks, Loader2, Pencil, Plus } from "lucide-react";
import { createDutyRole, moveDutyRole, updateDutyRole } from "@/features/stagebook/actions/roster";
import { LABEL_PALETTE } from "@/features/stagebook/lib/label-colors";
import type { DutyRoleDTO } from "@/features/stagebook/types/training";
import { Modal } from "@/features/stagebook/components/modal";
import { useActionRunner } from "../session/use-action";
import { IconButton, ToolBadge, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolActions } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";

type Draft = { id: string | null; label: string; description: string; color: string | null; maxPerSlot: string };
const EMPTY: Draft = { id: null, label: "", description: "", color: null, maxPerSlot: "" };

/**
 * "Funções da competição": o catálogo da escala (Piloto, Estrategista...).
 * A primeira função ativa é a de quem opera o robô — sugere o operador das
 * execuções do LabTest durante a sessão. Funções são arquivadas, não
 * excluídas, para o histórico da escala continuar legível.
 */
export function DutyRolesPanel({ teamId, roles }: { teamId: string; roles: DutyRoleDTO[] }) {
  const { run, isPending } = useActionRunner();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const active = roles.filter((r) => !r.archived);
  const archived = roles.filter((r) => r.archived);

  function save() {
    if (!draft) return;
    const input = {
      label: draft.label,
      description: draft.description || null,
      color: draft.color,
      maxPerSlot: draft.maxPerSlot ? Number(draft.maxPerSlot) : null,
    };
    const id = draft.id;
    run<unknown>(() => (id ? updateDutyRole(teamId, id, input) : createDutyRole(teamId, input)), {
      success: draft.id ? "Função atualizada." : "Função criada.",
      onDone: () => setDraft(null),
    });
  }

  return (
    <section className="rounded-lg border border-base-300 mt-6 bg-base-100">
      <div className="flex flex-col gap-2 gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <ListChecks size={17} className="text-primary" /> Funções da competição
            </h2>
            <p className="mt-0.5 max-w-xl text-sm text-base-content/60">
              As funções que aparecem na escala dos treinos e competições. A primeira da lista é a de quem opera o
              robô: ela sugere o operador das execuções durante a sessão.
            </p>
          </div>
          <ToolButton type="button" variant="primary" className="gap-1.5" onClick={() => setDraft({ ...EMPTY })}>
            <Plus size={15} /> Nova função
          </ToolButton>
        </div>

        <ul className="divide-y divide-base-200 rounded-lg border border-base-200">
          {active.map((role, index) => (
            <li key={role.id} className="flex items-center gap-3 px-3 py-2">
              <span
                className="size-2.5 shrink-0 rounded-full border border-black/10"
                style={{ backgroundColor: role.color ?? "transparent" }}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {role.label}
                  {index === 0 && <ToolBadge tone="primary" className="h-4 px-1 text-[10px] ml-2">operador</ToolBadge>}
                </p>
                <p className="truncate text-xs text-base-content/50">
                  {[role.description, role.maxPerSlot ? `até ${role.maxPerSlot} por vaga` : null]
                    .filter(Boolean)
                    .join(" · ") || "Sem descrição"}
                </p>
              </div>
              <div className="flex shrink-0 gap-0.5">
                <IconButton label={`Subir ${role.label}`} icon={<ArrowUp size={13} />} size="xs" type="button" disabled={isPending || index === 0} onClick={() => run(() => moveDutyRole(teamId, role.id, "up"))} />
                <IconButton label={`Descer ${role.label}`} icon={<ArrowDown size={13} />} size="xs" type="button" disabled={isPending || index === active.length - 1} onClick={() => run(() => moveDutyRole(teamId, role.id, "down"))} />
                <IconButton label={`Editar ${role.label}`} icon={<Pencil size={13} />} size="xs" type="button" onClick={() =>
                    setDraft({
                      id: role.id,
                      label: role.label,
                      description: role.description ?? "",
                      color: role.color,
                      maxPerSlot: role.maxPerSlot ? String(role.maxPerSlot) : "",
                    })
                  } />
                <ToolButton
                  type="button"
                  variant="ghost" size="xs" className="size-7 px-0 text-base-content/45 hover:text-warning"
                  aria-label={`Arquivar ${role.label}`}
                  title="Arquivar (o histórico continua)"
                  disabled={isPending}
                  onClick={() => run(() => updateDutyRole(teamId, role.id, { archived: true }), { success: "Função arquivada." })}
                >
                  <Archive size={13} />
                </ToolButton>
              </div>
            </li>
          ))}
          {active.length === 0 && <li className="px-3 py-4 text-sm text-base-content/50">Nenhuma função ativa.</li>}
        </ul>

        {archived.length > 0 && (
          <div>
            <button type="button" className={textLink("quiet", "text-xs text-base-content/50")} onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? "Esconder" : "Mostrar"} arquivadas ({archived.length})
            </button>
            {showArchived && (
              <ul className="mt-2 space-y-1">
                {archived.map((role) => (
                  <li key={role.id} className="flex items-center justify-between gap-3 text-sm text-base-content/55">
                    {role.label}
                    <ToolButton
                      type="button"
                      variant="ghost" size="xs" className="gap-1"
                      disabled={isPending}
                      onClick={() => run(() => updateDutyRole(teamId, role.id, { archived: false }), { success: "Função restaurada." })}
                    >
                      <ArchiveRestore size={12} /> Restaurar
                    </ToolButton>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <Modal open={draft !== null} onClose={() => setDraft(null)} title={draft?.id ? "Editar função" : "Nova função"}>
        {draft && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <label className="flex min-w-0 flex-col">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Nome</span>
              <ToolInput
                autoFocus
                className="h-9 text-sm w-full"
                maxLength={60}
                placeholder="Ex.: Piloto"
                value={draft.label}
                onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              />
              {/^t[ée]cnico$/i.test(draft.label.trim()) && (
                <span className="text-xs text-warning">“Técnico” já é um cargo da equipe; prefira outro nome.</span>
              )}
            </label>
            <label className="flex min-w-0 flex-col">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Descrição (opcional)</span>
              <ToolInput
                className="h-9 text-sm w-full"
                maxLength={200}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </label>
            <label className="flex min-w-0 flex-col">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Máximo de pessoas por rodada (opcional)</span>
              <ToolInput
                type="number"
                min={1}
                max={20}
                className="h-9 text-sm w-32"
                value={draft.maxPerSlot}
                onChange={(e) => setDraft({ ...draft, maxPerSlot: e.target.value })}
              />
            </label>
            <div>
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Cor</span>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor da função">
                {LABEL_PALETTE.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={draft.color === c.value}
                    title={c.name}
                    onClick={() => setDraft({ ...draft, color: draft.color === c.value ? null : c.value })}
                    className={`size-6 rounded-full border border-black/10 ${
                      draft.color === c.value ? "ring-2 ring-base-content/60 ring-offset-2 ring-offset-base-100" : ""
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </div>
            <ToolActions>
              <ToolButton type="button" variant="ghost" onClick={() => setDraft(null)} disabled={isPending}>
                Cancelar
              </ToolButton>
              <ToolButton type="submit" variant="primary" disabled={isPending || !draft.label.trim()}>
                {isPending && <Loader2 size={14} className="animate-spin" />}
                {draft.id ? "Salvar" : "Criar"}
              </ToolButton>
            </ToolActions>
          </form>
        )}
      </Modal>
    </section>
  );
}
