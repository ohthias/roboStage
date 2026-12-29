"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Copy, EyeOff, FileUp, NotebookText, Presentation, Send } from "lucide-react";
import { ToolButton, ToolEmpty, ToolMenu } from "@robostage/stageui";
import { ToolTag } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { createDocument, renameDocument, updateDocumentContent, updateDocumentIcon } from "@/features/stagebook/documents/actions/documents";
import { unwrapAction } from "@/lib/action-result";
import { useDataGuard } from "@/features/trust/components/DataGuard";
import { scanLesson } from "@/features/trust/actions/guard";
import { markTeachingDoc, publishLesson, unpublishLesson } from "../actions/lessons";
import type { TeachingDoc } from "../lib/lessons.server";
import type { Activity } from "../import/parse-activities";
import ImportDialog from "./ImportDialog";
import { when } from "./ui";

/** Aulas e planos são páginas do Engrena; aqui só se cria, encontra e publica. */
export default function LessonsView({ docs, canPublish, startOpen }: { docs: TeachingDoc[]; canPublish: boolean; startOpen: boolean }) {
  const [busy, run] = useTransition();
  const [importing, setImporting] = useState(false);
  const [hint, setHint] = useState(startOpen);
  const { guard, dialog: guardDialog } = useDataGuard();
  const { addToast } = useToast();
  const router = useRouter();
  const create = (kind: "aula" | "plano") =>
    run(async () => {
      try {
        const [{ LESSON, LESSON_PLAN }, { templateToEditorState }] = await Promise.all([import("@/features/stagebook/editor/teaching-templates"), import("@/features/stagebook/editor/template-state")]);
        const tpl = kind === "aula" ? LESSON : LESSON_PLAN;
        const doc = unwrapAction(await createDocument(null, null));
        // Uma de cada vez: cada ação confere o espaço e mexe na mesma página.
        unwrapAction<unknown>(await updateDocumentContent(doc.id, templateToEditorState(tpl)));
        unwrapAction<unknown>(await renameDocument(doc.id, tpl.docTitle ?? tpl.title));
        unwrapAction<unknown>(await updateDocumentIcon(doc.id, tpl.emoji));
        unwrapAction<unknown>(await markTeachingDoc(doc.id, kind));
        router.push(`/dashboard/documents/${doc.id}`);
      } catch (e) {
        addToast(e instanceof Error ? e.message : "Não foi possível criar.", "error");
      }
    });
  const importAll = (list: Activity[]) =>
    run(async () => {
      let done = 0;
      try {
        const { activityToEditorState } = await import("../import/lesson");
        for (const a of list) {
          const doc = unwrapAction(await createDocument(null, null));
          unwrapAction<unknown>(await updateDocumentContent(doc.id, activityToEditorState(a)));
          unwrapAction<unknown>(await renameDocument(doc.id, a.title));
          unwrapAction<unknown>(await updateDocumentIcon(doc.id, "🎓"));
          unwrapAction<unknown>(await markTeachingDoc(doc.id, "aula"));
          done++;
        }
        addToast(done === 1 ? "1 aula criada, em rascunho." : `${done} aulas criadas, em rascunho.`, "success");
      } catch (e) {
        addToast(`${e instanceof Error && e.message ? e.message : "A importação parou."} ${done} de ${list.length} foram criadas.`, "error");
      }
      setImporting(false);
      router.refresh();
    });
  const link = (slug: string) => `${window.location.origin}/aula/${slug}`;
  const copy = (slug: string) => navigator.clipboard.writeText(link(slug)).then(() => addToast("Link copiado.", "success"), () => addToast(link(slug), "info"));
  const publish = (id: string) =>
    run(async () => {
      const scan = await scanLesson(id).catch(() => null);
      if (!scan?.ok) return addToast(scan?.error ?? "Sem conexão.", "error");
      if (!(await guard({ found: scan.data, audience: "public", action: "Publicar" }))) return;
      const r = await publishLesson(id).catch(() => null);
      if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
      await copy(r.data.slug);
      router.refresh();
    });

  const group = (kind: "aula" | "plano", title: string, empty: string) => {
    const list = docs.filter((d) => d.kind === kind);
    return (
      <section className="space-y-3" aria-label={title}>
        <h2 className="text-lg font-bold">{title}</h2>
        {!list.length ? (
          <ToolEmpty icon={kind === "aula" ? <Presentation /> : <NotebookText />} title={empty} />
        ) : (
          <ul className="divide-y divide-base-300 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
            {list.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <Link href={`/dashboard/documents/${d.id}`} className="min-w-0 flex-1 basis-52 hover:text-primary">
                  <span className="block truncate font-semibold">{d.title || "Sem título"}</span>
                  <span className="block text-sm text-base-content/65">Editado {when(d.updatedAt)}</span>
                </Link>
                {kind === "aula" && (
                  <>
                    <ToolTag tone={d.slug ? (d.changed ? "warning" : "success") : "outline"}>{d.slug ? (d.changed ? "Publicada, com mudanças" : "Publicada") : "Rascunho"}</ToolTag>
                    {canPublish &&
                      (d.slug ? (
                        <ToolMenu
                          label="Publicação"
                          items={[
                            { label: "Copiar link", icon: <Copy size={14} />, onSelect: () => void copy(d.slug!) },
                            { label: "Abrir como aluno", onSelect: () => window.open(link(d.slug!), "_blank", "noopener") },
                            { label: "Publicar mudanças", icon: <Send size={14} />, disabled: !d.changed, onSelect: () => publish(d.id) },
                            {
                              label: "Tirar do ar",
                              icon: <EyeOff size={14} />,
                              danger: true,
                              onSelect: () =>
                                run(async () => {
                                  const r = await unpublishLesson(d.id).catch(() => null);
                                  addToast(r?.ok ? "Fora do ar. O link antigo parou de abrir." : (r?.error ?? "Sem conexão."), r?.ok ? "success" : "error");
                                  router.refresh();
                                }),
                            },
                          ]}
                        />
                      ) : (
                        <ToolButton icon={<Send />} disabled={busy} onClick={() => publish(d.id)}>
                          Publicar
                        </ToolButton>
                      ))}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-8">
      {guardDialog}
      <div className={`flex flex-wrap items-center gap-2 rounded-xl p-1 ${hint ? "ring-2 ring-primary" : ""}`} onFocus={() => setHint(false)}>
        <ToolButton variant="primary" icon={<NotebookText />} disabled={busy} onClick={() => create("plano")}>
          Novo plano de aula
        </ToolButton>
        <ToolButton icon={<Presentation />} disabled={busy} onClick={() => create("aula")}>
          Nova aula
        </ToolButton>
        <ToolButton icon={<FileUp />} disabled={busy} onClick={() => setImporting(true)}>
          Importar atividades
        </ToolButton>
      </div>
      {importing && <ImportDialog open what="activities" busy={busy} onClose={() => setImporting(false)} onImport={importAll} />}
      {group("plano", "Planos de aula", "Nenhum plano ainda")}
      {group("aula", "Aulas para os alunos", "Nenhuma aula ainda")}
    </div>
  );
}
