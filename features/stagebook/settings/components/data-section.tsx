"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Eraser, Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { Modal } from "@/features/stagebook/components/modal";
import { clearPersonalData, deleteMyAccount } from "@/features/stagebook/actions/account";
import { CLEANUP_CATEGORIES, CLEANUP_META, type CleanupCategory } from "@/features/stagebook/lib/cleanup-categories";
import type { TeamFate } from "@/features/stagebook/lib/account-erasure";
import { SettingRow, SettingsCard } from "./settings-card";
import { ToolActions, ToolCheckbox } from "@/components/kit";
import { InlineAlert, ToolBadge, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";

function fateText(team: TeamFate) {
  if (team.fate === "delete") return "será apagada, porque só você está nela.";
  if (team.fate === "transfer") return `passa para ${team.heirName ?? "o membro mais antigo"}, o membro mais antigo.`;
  return "continua com os técnicos atuais.";
}

export function DataSection({
  counts,
  teams,
}: {
  /** Quantos itens pessoais existem em cada categoria (para mostrar o que será apagado). */
  counts: Record<CleanupCategory, number>;
  /** O que acontece com cada equipe se a conta for excluída. */
  teams: TeamFate[];
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [selected, setSelected] = useState<CleanupCategory[]>([]);
  const [cleanOpen, setCleanOpen] = useState(false);
  const [cleanConfirm, setCleanConfirm] = useState("");
  const [cleanError, setCleanError] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const selectedTotal = selected.reduce((sum, c) => sum + counts[c], 0);
  const toggle = (c: CleanupCategory) =>
    setSelected((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));

  function closeClean() {
    setCleanOpen(false);
    setCleanConfirm("");
    setCleanError(null);
  }

  function runClean() {
    setCleanError(null);
    startTransition(async () => {
      const result = await clearPersonalData({ categories: selected, confirmation: cleanConfirm });
      if (!result.ok) {
        setCleanError(result.error);
        return;
      }
      const removed = Object.values(result.data).reduce((a, b) => a + (b ?? 0), 0);
      addToast(`${removed} ${removed === 1 ? "item removido" : "itens removidos"}.`, "success");
      setSelected([]);
      closeClean();
      router.refresh();
    });
  }

  function runDelete() {
    setDeleteError(null);
    startTransition(async () => {
      const result = await deleteMyAccount(deleteConfirm);
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }
      window.location.assign("/");
    });
  }

  return (
    <div className="space-y-6">
      <SettingsCard
        icon={Download}
        title="Baixar meus dados"
        description="Uma cópia do que o RoboStage guarda sobre você, em um arquivo JSON."
      >
        <SettingRow
          title="Cópia completa"
          description="Perfil, preferências, espaço pessoal, relatos, reflexões e o que você criou nas equipes. Os links dos arquivos valem por 1 hora e só abrem com a sua conta."
        >
          <a href="/api/conta/dados" download className="btn btn-outline btn-sm gap-2">
            <Download size={14} /> Baixar
          </a>
        </SettingRow>
      </SettingsCard>

      <SettingsCard
        icon={Eraser}
        title="Limpar dados da conta"
        description="Apaga conteúdo do seu espaço pessoal sem excluir a conta. Conteúdo de equipes nunca é apagado aqui."
      >
        <div className="space-y-4 p-5">
          <ul className="grid gap-2 sm:grid-cols-2">
            {CLEANUP_CATEGORIES.map((category) => (
              <li key={category}>
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                    selected.includes(category) ? "border-error/50 bg-error/5" : "border-base-300 hover:border-base-content/30"
                  } ${counts[category] === 0 ? "opacity-60" : ""}`}
                >
                  <ToolCheckbox
                    tone="error" className="mt-0.5"
                    checked={selected.includes(category)}
                    onChange={() => toggle(category)}
                    disabled={counts[category] === 0}
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      {CLEANUP_META[category].label}
                      <ToolBadge tone="paper">{counts[category]}</ToolBadge>
                    </span>
                    <span className="mt-0.5 block text-xs text-base-content/50">{CLEANUP_META[category].description}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-base-content/50">
              {selected.length === 0
                ? "Selecione o que deseja apagar."
                : `${selectedTotal} ${selectedTotal === 1 ? "item será apagado" : "itens serão apagados"}.`}
            </p>
            <ToolButton
              type="button"
              variant="danger" className="gap-2"
              disabled={selected.length === 0}
              onClick={() => setCleanOpen(true)}
            >
              <Eraser size={14} /> Limpar selecionados
            </ToolButton>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard icon={Trash2} title="Zona de risco" description="Ação permanente que afeta toda a sua conta." tone="danger">
        <SettingRow
          title="Excluir conta"
          description="Apaga sua conta e seus dados pessoais. O que você criou em equipes continua com elas, assinado como “Desconhecido”. Não pode ser desfeito."
        >
          <ToolButton type="button" variant="danger" className="gap-2" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={14} /> Excluir conta
          </ToolButton>
        </SettingRow>
      </SettingsCard>

      <Modal open={cleanOpen} onClose={isPending ? () => {} : closeClean} title="Limpar dados selecionados?" size="sm">
        <p className="text-sm text-base-content/70">
          Serão apagados <strong>{selectedTotal}</strong> {selectedTotal === 1 ? "item" : "itens"} de:{" "}
          {selected.map((c) => CLEANUP_META[c].label).join(", ")}. Não pode ser desfeito.
        </p>
        <label className="flex min-w-0 flex-col mt-4">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">
            Digite <span className="font-mono text-error">limpar</span> para confirmar
          </span>
          <ToolInput
            className="h-9 text-sm w-full"
            value={cleanConfirm}
            onChange={(e) => setCleanConfirm(e.target.value)}
            placeholder="limpar"
            autoComplete="off"
          />
        </label>
        {cleanError && (
          <InlineAlert type="error" className="mt-3">
            {cleanError}
          </InlineAlert>
        )}
        <ToolActions>
          <ToolButton type="button" variant="ghost" onClick={closeClean} disabled={isPending}>
            Cancelar
          </ToolButton>
          <ToolButton
            type="button"
            variant="danger"
            disabled={isPending || cleanConfirm.trim().toLowerCase() !== "limpar"}
            onClick={runClean}
          >
            {isPending && <Loader2 size={14} className="animate-spin" />}
            Apagar dados
          </ToolButton>
        </ToolActions>
      </Modal>

      <Modal open={deleteOpen} onClose={isPending ? () => {} : () => setDeleteOpen(false)} title="Excluir sua conta" size="sm">
        <>
            <p className="text-sm text-base-content/70">
              Sua conta, seu espaço pessoal, seus relatos e suas reflexões serão apagados. Nas equipes, o que você criou fica, e o seu nome vira
              “Desconhecido”.
            </p>
            {teams.length > 0 && (
              <ul className="mt-3 list-inside list-disc space-y-1 text-sm">
                {teams.map((team) => (
                  <li key={team.id}>
                    <strong>{team.name}</strong> {fateText(team)}
                  </li>
                ))}
              </ul>
            )}
            <label className="flex min-w-0 flex-col mt-4">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">
                Digite <span className="font-mono text-error">excluir</span> para confirmar
              </span>
              <ToolInput
                className="h-9 text-sm w-full"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="excluir"
                autoComplete="off"
              />
            </label>
        </>
        {deleteError && (
          <InlineAlert type="error" className="mt-3">
            {deleteError}
          </InlineAlert>
        )}
        <ToolActions>
          <ToolButton type="button" variant="ghost" onClick={() => setDeleteOpen(false)} disabled={isPending}>
            Cancelar
          </ToolButton>
          <ToolButton
            type="button"
            variant="danger"
            disabled={isPending || deleteConfirm.trim().toLowerCase() !== "excluir"}
            onClick={runDelete}
          >
            {isPending && <Loader2 size={14} className="animate-spin" />}
            Excluir permanentemente
          </ToolButton>
        </ToolActions>
      </Modal>
    </div>
  );
}
