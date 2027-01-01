"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { ToolButton, ToolInput, ToolScope } from "@robostage/stageui/tool/Tool";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { ToolHeader } from "@/components/kit/ToolPage";
import { ToolCheckbox, toolButton } from "@/components/kit";
import { QuickbrickDiagramPreview } from "@/features/stagebook/editor/embeds/quickbrick-diagram-preview";
import { DIAGRAM_META, seasonName, type NotebookDTO, type NotebookDiagramDTO, type NotebookPhotoDTO } from "@/features/quickbrick/notebook/lib/notebook";
import { fmtDate } from "./upload";

type Item = NotebookDiagramDTO & { data: unknown };

/**
 * Dossiê do robô: o caderno inteiro numa folha para imprimir ou salvar em PDF e
 * levar aos juízes. A equipe escolhe o que entra; nada é copiado nem fica salvo.
 */
export function NotebookDossier({ notebook, photos, diagrams, teamName }: { notebook: NotebookDTO; photos: NotebookPhotoDTO[]; diagrams: Item[]; teamName: string | null }) {
  const [off, setOff] = useState<Set<string>>(new Set());
  const [team, setTeam] = useState(teamName ?? "");
  const toggle = (id: string) =>
    setOff((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const shown = diagrams.filter((d) => !off.has(d.id));
  const versions = !off.has("versoes") && photos.length > 0;
  const option = (id: string, label: string, detail?: string) => (
    <li key={id}>
      <label className="flex cursor-pointer items-start gap-2.5 py-1.5 text-sm">
        <ToolCheckbox className="mt-0.5" checked={!off.has(id)} onChange={() => toggle(id)} />
        <span className="min-w-0">
          <span className="block font-medium [overflow-wrap:anywhere]">{label}</span>
          {detail && <span className="text-base-content/80">{detail}</span>}
        </span>
      </label>
    </li>
  );

  return (
    <PageShell>
      {/* Na impressão some tudo que não é a folha. */}
      <style>{`@media print { @page { size: A4; margin: 14mm; } body * { visibility: hidden; } #dossie, #dossie * { visibility: visible; } #dossie { position: absolute; inset: 0 auto auto 0; width: 100%; border: 0 !important; padding: 0 !important; } html { color-scheme: light !important; } html, body { background: #fff !important; } html, body, .drawer, .drawer-content, main { height: auto !important; overflow: visible !important; } }`}</style>
      <ToolScope className="bg-transparent">
        <div className="print:hidden">
          <Link href={`/dashboard/quickbrick/${notebook.id}`} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium hover:underline">
            <ArrowLeft className="size-4" /> {notebook.name}
          </Link>
          <ToolHeader
            title="Dossiê do robô"
            description="Escolha o que entra e imprima, ou salve em PDF na janela de impressão."
            actions={
              <ToolButton size="md" variant="primary" icon={<Printer />} onClick={() => window.print()}>
                Imprimir ou salvar PDF
              </ToolButton>
            }
          />
        </div>
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-20 print:hidden" aria-label="O que entra">
            <label className="mb-4 block text-sm">
              <span className="mb-1 block font-semibold">Equipe na capa</span>
              <ToolInput value={team} maxLength={80} onChange={(e) => setTeam(e.target.value)} />
            </label>
            <h2 className="text-base font-bold">O que entra</h2>
            <ul className="mt-1">
              {photos.length > 0 && option("versoes", "Versões do robô", `${photos.length} com foto e anotação`)}
              {diagrams.map((d) => option(d.id, d.title, d.title === DIAGRAM_META[d.kind].label ? undefined : DIAGRAM_META[d.kind].label))}
            </ul>
            {!diagrams.length && !photos.length && (
              <p className="mt-2 text-sm text-base-content/80">
                O caderno ainda não tem fotos nem diagramas.{" "}
                <Link className={toolButton({ className: "mt-3" })} href={`/dashboard/quickbrick/${notebook.id}`}>
                  Voltar ao caderno
                </Link>
              </p>
            )}
          </aside>

          <article id="dossie" data-theme="lightScheme" className="min-w-0 rounded-xl border border-base-300 bg-white p-5 text-black [color-scheme:light] sm:p-10">
            <header className="border-b-2 border-black pb-5">
              <h2 className="text-4xl font-black leading-tight tracking-tight [overflow-wrap:anywhere]">{notebook.robotName ?? notebook.name}</h2>
              <p className="mt-2 text-base">{[team.trim(), notebook.league?.name, notebook.season && seasonName(notebook.season)].filter(Boolean).join(", ")}</p>
              {notebook.description && <p className="mt-4 max-w-prose whitespace-pre-line text-base leading-relaxed">{notebook.description}</p>}
            </header>

            {versions && (
              <section className="mt-8">
                <h3 className="text-2xl font-black tracking-tight">Versões do robô</h3>
                <ol className="mt-4 space-y-5">
                  {photos.map((p, i) => (
                    <li key={p.id} className="grid break-inside-avoid gap-4 sm:grid-cols-[13rem_minmax(0,1fr)] print:grid-cols-[13rem_minmax(0,1fr)]">
                      {p.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.url} alt={p.title ?? `Versão ${i + 1}`} className="aspect-[4/3] w-full rounded-md object-cover" />
                      ) : (
                        <span className="grid aspect-[4/3] place-items-center rounded-md bg-base-200 text-sm">Sem foto</span>
                      )}
                      <div>
                        <h4 className="text-lg font-bold">{p.title || `Versão ${i + 1}`}</h4>
                        <p className="text-sm">{fmtDate(p.takenAt)}</p>
                        {p.notes && <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">{p.notes}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {shown.map((d) => (
              <section key={d.id} className="mt-10">
                <h3 className="break-after-avoid text-2xl font-black tracking-tight [overflow-wrap:anywhere]">{d.title}</h3>
                <p className="mb-3 break-after-avoid text-sm">{d.summary.replaceAll(" · ", ", ")}</p>
                <div className="overflow-x-auto print:overflow-visible" tabIndex={0} role="group" aria-label={d.title}>
                  <QuickbrickDiagramPreview kind={d.kind} data={d.data} />
                </div>
              </section>
            ))}
            {!versions && !shown.length && <p className="mt-8 text-sm">Marque ao menos um item para montar o dossiê.</p>}
          </article>
        </div>
      </ToolScope>
    </PageShell>
  );
}
