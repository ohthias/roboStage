"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Copy, EyeOff, Pencil, Plus, Send, Trash2, Unlink } from "lucide-react";
import { IconButton, ToolButton, ToolDialog, ToolInput, ToolMenu } from "@robostage/stageui/tool/Tool";
import { useToolConfirm } from "@robostage/stageui";
import { ToolTag, ToolTextarea } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { move } from "@/features/quickbrick/robot-diagrams/lib/shared";
import { deleteTrail, orderTrail, organizeLessons, publishTrail, saveTrail } from "../actions/organize";
import type { TeachingDoc, Trail } from "../lib/lessons.server";
import { Labeled } from "./ui";

/** Trilhas: aulas em sequência, com um link só para a turma. */
export function TrailsPanel({ trails, docs, canEdit, onCopy }: { trails: Trail[]; docs: TeachingDoc[]; canEdit: boolean; onCopy: (slug: string) => void }) {
  const router = useRouter();
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const [busy, run] = useTransition();
  const [editing, setEditing] = useState<{ id: string | null; title: string; description: string } | null>(null);
  const act = (job: () => Promise<{ ok: boolean; error?: string } | null>, ok?: string) =>
    run(async () => {
      const r = await job().catch(() => null);
      if (!r?.ok) addToast(r?.error ?? "Sem conexão.", "error");
      else if (ok) addToast(ok, "success");
      router.refresh();
    });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-sm">Junte aulas em sequência e mande um link só. A turma vê as publicadas, na ordem, e cada navegador lembra o que já concluiu.</p>
        {canEdit && (
          <ToolButton variant="primary" size="md" icon={<Plus />} onClick={() => setEditing({ id: null, title: "", description: "" })}>
            Nova trilha
          </ToolButton>
        )}
      </div>
      {!trails.length && <p className="rounded-lg border border-dashed border-base-content/30 px-4 py-8 text-center text-sm">Nenhuma trilha ainda. Um bimestre de sensores ou a preparação para a OBR são bons começos.</p>}
      {trails.map((t) => {
        const list = docs.filter((d) => d.trailId === t.id).sort((a, b) => a.trailOrder - b.trailOrder);
        const live = list.filter((d) => d.slug).length;
        const minutes = list.filter((d) => d.kind === "aula").reduce((s, d) => s + (d.minutes ?? 0), 0);
        return (
          <section key={t.id} aria-labelledby={`trilha-${t.id}`}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-base-content pb-2">
              <div className="min-w-0">
                <h2 id={`trilha-${t.id}`} className="text-xl font-black tracking-tight [overflow-wrap:anywhere]">{t.title}</h2>
                {t.description && <p className="max-w-prose text-sm">{t.description}</p>}
                <p className="text-sm text-base-content/80">
                  {[`${list.length} ${list.length === 1 ? "item" : "itens"}`, `${live} no ar`, minutes > 0 && `${minutes} min de aula`].filter(Boolean).join(", ")}
                </p>
              </div>
              {canEdit && (
                <span className="flex items-center gap-2">
                  {t.slug ? (
                    <ToolButton icon={<Copy />} onClick={() => onCopy(t.slug!)}>Copiar link</ToolButton>
                  ) : (
                    <ToolButton icon={<Send />} disabled={busy || !live} title={live ? undefined : "Publique ao menos uma aula da trilha"} onClick={() => run(async () => {
                      const r = await publishTrail(t.id, true).catch(() => null);
                      if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
                      onCopy(r.data.slug!);
                      router.refresh();
                    })}>
                      Publicar trilha
                    </ToolButton>
                  )}
                  <ToolMenu
                    label="Mais"
                    title={`Mais ações de ${t.title}`}
                    align="end"
                    items={[
                      { label: "Renomear", icon: <Pencil size={14} />, onSelect: () => setEditing({ id: t.id, title: t.title, description: t.description ?? "" }) },
                      { label: "Abrir como aluno", disabled: !t.slug, onSelect: () => window.open(`/aula/trilha/${t.slug}`, "_blank", "noopener") },
                      { label: "Tirar do ar", icon: <EyeOff size={14} />, disabled: !t.slug, onSelect: () => act(() => publishTrail(t.id, false), "O link da trilha parou de abrir. As aulas continuam no ar.") },
                      "divider",
                      {
                        label: "Excluir trilha",
                        icon: <Trash2 size={14} />,
                        danger: true,
                        onSelect: async () => {
                          if (await confirm({ title: `Excluir “${t.title}”?`, message: "As aulas continuam, soltas. O link da trilha para de abrir.", confirmLabel: "Excluir trilha" })) act(() => deleteTrail(t.id), "Trilha excluída.");
                        },
                      },
                    ]}
                  />
                </span>
              )}
            </div>
            {list.length ? (
              <ol>
                {list.map((d, i) => (
                  <li key={d.id} className="flex items-center gap-3 border-b border-base-300 py-2.5">
                    <span className="w-6 text-right font-bold tabular-nums">{i + 1}</span>
                    <Link href={`/dashboard/documents/${d.id}`} className="min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere] hover:underline">
                      {d.title || "Sem título"}
                    </Link>
                    <ToolTag tone={d.kind === "plano" ? "paper" : d.slug ? "success" : "outline"}>{d.kind === "plano" ? "Plano" : d.slug ? "No ar" : "Rascunho"}</ToolTag>
                    {canEdit && (
                      <span className="flex">
                        <IconButton size="xs" label={`Subir ${d.title}`} icon={<ArrowUp />} disabled={busy || i === 0} onClick={() => act(() => orderTrail(t.id, move(list, i, -1).map((x) => x.id)))} />
                        <IconButton size="xs" label={`Descer ${d.title}`} icon={<ArrowDown />} disabled={busy || i === list.length - 1} onClick={() => act(() => orderTrail(t.id, move(list, i, 1).map((x) => x.id)))} />
                        <IconButton size="xs" label={`Tirar ${d.title} da trilha`} icon={<Unlink />} disabled={busy} onClick={() => act(() => organizeLessons([d.id], { trailId: null }))} />
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-4 text-sm">Vazia. Na Agenda, selecione as aulas e escolha esta trilha.</p>
            )}
          </section>
        );
      })}
      {editing && (
        <ToolDialog
          open
          onClose={() => !busy && setEditing(null)}
          title={editing.id ? "Renomear trilha" : "Nova trilha"}
          footer={
            <>
              <ToolButton variant="ghost" onClick={() => setEditing(null)} disabled={busy}>Cancelar</ToolButton>
              <ToolButton variant="primary" disabled={busy || !editing.title.trim()} onClick={() => run(async () => {
                const r = await saveTrail(editing.id, editing).catch(() => null);
                if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
                setEditing(null);
                router.refresh();
              })}>
                Salvar
              </ToolButton>
            </>
          }
        >
          <div className="space-y-4">
            <Labeled label="Nome">
              <ToolInput autoFocus maxLength={80} placeholder="Sensores, 3º bimestre" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </Labeled>
            <Labeled label="Para a turma" hint="Aparece no alto da trilha.">
              <ToolTextarea rows={3} maxLength={400} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </Labeled>
          </div>
        </ToolDialog>
      )}
      {dialog}
    </div>
  );
}
