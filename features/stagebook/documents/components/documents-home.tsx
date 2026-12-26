"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Clock, Download, FilePlus, FileText, LayoutTemplate, Loader2, Plus, Settings2, Trash2 } from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import { SWATCHES, bgVar, textVar } from "@/features/stagebook/editor/editor-colors";
import { parseDocIcon } from "@/features/stagebook/lib/doc-icon";
import { readRecentDocs } from "@/features/stagebook/editor/recent-docs";
import { TEMPLATES, type DocTemplate } from "@/features/stagebook/editor/templates";
import { templateToEditorState } from "@/features/stagebook/editor/template-state";
import { useLeagueTemplates } from "@/features/stagebook/editor/league-templates-context";
import { RELATION_LABEL } from "@/features/stagebook/editor/league-templates";
import "@/features/stagebook/editor/editor.css";
import { useToast } from "@/components/providers/ToastContext";
import { useNotebook } from "./notebook-context";
import { IntentLink } from "./intent-link";
import { openExportPages } from "./export-pages-dialog";
import {
  createDocument,
  renameDocument,
  updateDocumentContent,
  updateDocumentIcon,
} from "../actions/documents";
import { unwrapAction } from "@/lib/action-result";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { toolButton } from "@/components/kit";
import { Kbd } from "@robostage/stageui/core/Typography";

export type HomeDocument = {
  id: string;
  title: string;
  icon: string | null;
  updatedAt: string; // ISO
};

type RecentItem = HomeDocument & { at: number; opened: boolean };

const QUICK_LIMIT = 8;
const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

function relative(ts: number, now: number) {
  const diff = Math.round((ts - now) / 1000);
  const abs = Math.abs(diff);
  if (abs < 45) return "agora mesmo";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return rtf.format(Math.round(diff / (86400 * 30)), "month");
}

/** Cor da "capa" do card: a do ícone da página, senão uma estável pelo título. */
function accentOf(doc: Pick<HomeDocument, "icon" | "title" | "id">): string {
  const parsed = parseDocIcon(doc.icon);
  const own = parsed?.color ?? parsed?.bg;
  if (own) return own;
  const seed = [...(doc.title || doc.id)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return SWATCHES[seed % SWATCHES.length].id;
}

function greeting(hour: number) {
  if (hour < 5) return "Boa noite";
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

const LIST_STEP = 8;

/**
 * Início de Documentos, no espírito da home do Notion: abertos recentemente
 * (cards com capa), modelos para começar rápido e a lista do que foi editado.
 * A árvore completa fica na coluna ao lado.
 */
export function DocumentsHome({ docs, headerAction }: { docs: HomeDocument[]; headerAction?: ReactNode }) {
  const { trashCount } = useNotebook();
  const router = useRouter();
  const { addToast } = useToast();
  const { user } = useUser();
  const [creating, setCreating] = useState<string | null>(null); // id do modelo | "blank"
  const [opened, setOpened] = useState<Record<string, number>>({});
  const [now, setNow] = useState<number | null>(null);
  const [listSize, setListSize] = useState(LIST_STEP);

  // "Abertos recentemente" vem do histórico local; o que nunca foi aberto aqui
  // entra por último, ordenado pela edição mais recente.
  // (lido num callback: o histórico e o relógio só existem no navegador)
  useEffect(() => {
    const id = window.setTimeout(() => {
      const map: Record<string, number> = {};
      readRecentDocs().forEach((e) => (map[e.id] = e.at));
      setOpened(map);
      setNow(Date.now());
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const recents: RecentItem[] = useMemo(() => {
    const items = docs.map((d) => ({
      ...d,
      opened: d.id in opened,
      at: opened[d.id] ?? new Date(d.updatedAt).getTime(),
    }));
    const seen = items.filter((i) => i.opened).sort((a, b) => b.at - a.at);
    const rest = items.filter((i) => !i.opened).sort((a, b) => b.at - a.at);
    return [...seen, ...rest].slice(0, QUICK_LIMIT);
  }, [docs, opened]);

  async function create(tpl: DocTemplate | null) {
    if (creating) return;
    setCreating(tpl?.id ?? "blank");
    try {
      const created = unwrapAction(await createDocument(null, null));
      if (!created) throw new Error("Não foi possível criar a página.");
      if (tpl) {
        const results = await Promise.all([
          renameDocument(created.id, tpl.docTitle ?? tpl.title),
          updateDocumentIcon(created.id, tpl.emoji),
          updateDocumentContent(created.id, templateToEditorState(tpl)),
        ]);
        results.forEach((result) => unwrapAction<unknown>(result));
      }
      router.refresh();
      router.push(`/dashboard/documents/${created.id}`);
    } catch (error) {
      setCreating(null);
      addToast(error instanceof Error ? error.message : "Não foi possível criar a página.", "error");
    }
  }

  const firstName = user?.firstName ?? user?.username ?? null;
  const hello = `${now === null ? "Olá" : greeting(new Date(now).getHours())}${firstName ? `, ${firstName}` : ""}`;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-9 px-4 py-6 sm:px-8 lg:py-10">
      {/* Cabeçalho */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-base-content/45">Documentos</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight" suppressHydrationWarning>
            {hello}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-base-content/55">
            Retome de onde parou ou comece algo novo. Use <Kbd>/</Kbd> dentro de uma página para
            inserir blocos.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {headerAction}
          <ToolButton type="button" variant="ghost" className="gap-1.5 font-normal text-base-content/60" onClick={() => openExportPages(null)}>
            <Download size={15} />
            Exportar
          </ToolButton>
          <Link href="/dashboard/documents/trash" className={toolButton({ variant: "ghost", className: "gap-1.5 font-normal text-base-content/60" })}>
            <Trash2 size={15} />
            Lixeira
            {trashCount > 0 && <span className="text-xs tabular-nums text-base-content/40">{trashCount}</span>}
          </Link>
          <ToolButton type="button" variant="primary" className="gap-1.5" onClick={() => create(null)} disabled={creating !== null}>
            {creating === "blank" ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            Nova página
          </ToolButton>
        </div>
      </header>

      {/* Abertos recentemente */}
      <section aria-labelledby="docs-recent">
        <h2 id="docs-recent" className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-base-content/70">
          <Clock size={14} className="text-base-content/40" /> Abertos recentemente
        </h2>
        {recents.length === 0 ? (
          <button
            type="button"
            onClick={() => create(null)}
            disabled={creating !== null}
            className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-base-300 px-4 py-10 text-center transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <FilePlus size={22} className="text-base-content/30" />
            <span className="text-sm font-medium">Crie sua primeira página</span>
            <span className="text-xs text-base-content/50">Ou comece por um dos modelos abaixo.</span>
          </button>
        ) : (
          <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin] sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-4">
            {recents.map((doc) => {
              const accent = accentOf(doc);
              return (
                <li key={doc.id} className="w-40 shrink-0 snap-start sm:w-auto">
                  <IntentLink
                    href={`/dashboard/documents/${doc.id}`}
                    className="group flex h-full flex-col overflow-hidden rounded-xl border border-base-300/80 bg-base-100 transition hover:border-base-content/20 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span aria-hidden className="block h-11" style={{ background: bgVar(accent) }} />
                    <span className="-mt-5 ml-3 flex size-9 items-center justify-center rounded-lg bg-base-100 shadow-sm ring-1 ring-base-300/60">
                      {doc.icon ? <DocIcon value={doc.icon} size={22} fallback={null} /> : <FileText size={17} className="text-base-content/45" />}
                    </span>
                    <span className="min-w-0 px-3 pb-3 pt-2">
                      <span className="block truncate text-sm font-semibold group-hover:text-primary">{doc.title || "Sem título"}</span>
                      <span className="mt-0.5 block truncate text-xs text-base-content/45" suppressHydrationWarning>
                        {now === null ? "\u00a0" : `${doc.opened ? "Aberto" : "Editado"} ${relative(doc.at, now)}`}
                      </span>
                    </span>
                  </IntentLink>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Modelos: os da competição primeiro, um grupo por liga ativa */}
      <TemplatesSection creating={creating} onCreate={create} />

      {/* Editadas recentemente */}
      {docs.length > 0 && (
        <section aria-labelledby="docs-edited">
          <h2 id="docs-edited" className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-base-content/70">
            <FileText size={14} className="text-base-content/40" /> Editadas recentemente
          </h2>
          <ul className="divide-y divide-base-200 overflow-hidden rounded-xl border border-base-300/80 bg-base-100">
            {docs.slice(0, listSize).map((doc) => (
              <li key={doc.id}>
                <IntentLink
                  href={`/dashboard/documents/${doc.id}`}
                  className="group flex items-center gap-3 px-4 py-2 transition-colors hover:bg-base-200/50"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center">
                    {doc.icon ? <DocIcon value={doc.icon} size={18} fallback={null} /> : <FileText size={15} className="text-base-content/40" />}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm group-hover:text-primary">{doc.title || "Sem título"}</span>
                  <span className="shrink-0 text-xs text-base-content/40" suppressHydrationWarning>
                    {now === null ? "" : relative(new Date(doc.updatedAt).getTime(), now)}
                  </span>
                </IntentLink>
              </li>
            ))}
          </ul>
          {docs.length > listSize && (
            <button
              type="button"
              onClick={() => setListSize((n) => n + LIST_STEP * 2)}
              className="mt-2 inline-flex items-center gap-1 px-1 text-xs text-base-content/55 hover:text-primary"
            >
              <ChevronDown size={13} /> Mostrar mais
            </button>
          )}
        </section>
      )}
    </div>
  );
}

/* ---------- modelos ---------- */

const GENERAL_TAB = "gerais";

function TemplatesSection({ creating, onCreate }: { creating: string | null; onCreate: (tpl: DocTemplate) => void }) {
  const { groups, hasLeagues } = useLeagueTemplates();
  const [picked, setPicked] = useState<string | null>(null);
  const tabs = [
    ...groups.map((g) => ({ id: g.league.id, label: g.label })),
    { id: GENERAL_TAB, label: "Gerais" },
  ];
  // Sem escolha, abre na primeira liga (ou nos gerais, se não houver liga).
  const active = picked && tabs.some((t) => t.id === picked) ? picked : tabs[0].id;
  const group = groups.find((g) => g.league.id === active) ?? null;
  const list = group ? group.templates : TEMPLATES;

  return (
    <section aria-labelledby="docs-templates">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="docs-templates" className="flex items-center gap-1.5 text-sm font-semibold text-base-content/70">
          <LayoutTemplate size={14} className="text-base-content/40" /> Comece com um modelo
        </h2>
        {groups.length > 0 && (
          <div role="tablist" aria-label="Modelos por competição" className="flex flex-wrap gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={tab.id === active}
                onClick={() => setPicked(tab.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  tab.id === active
                    ? "bg-base-content text-base-100"
                    : "text-base-content/60 hover:bg-base-200 hover:text-base-content"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {group && (
        <p className="mb-3 text-xs text-base-content/50">
          Feitos para {group.league.name.trim()}
          {group.season ? ` · temporada ${group.season}` : ""}
          <span className="ml-2 rounded-full bg-base-200 px-2 py-0.5 text-[11px] text-base-content/60">
            {RELATION_LABEL[group.league.relation]}
          </span>
        </p>
      )}

      <ul role={groups.length > 0 ? "tabpanel" : undefined} className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((tpl) => (
          <li key={tpl.id}>
            <TemplateCard tpl={tpl} busy={creating === tpl.id} disabled={creating !== null} onClick={() => onCreate(tpl)} />
          </li>
        ))}
      </ul>

      {!hasLeagues && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-base-content/50">
          <Settings2 size={13} className="text-base-content/40" />
          Quer modelos da sua competição (FLL, FTC, OBR)?
          <Link href="/dashboard/settings?tab=ligas" className="font-medium text-primary hover:underline">
            Ative suas ligas
          </Link>
        </p>
      )}
    </section>
  );
}

function TemplateCard({ tpl, busy, disabled, onClick }: { tpl: DocTemplate; busy: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group flex h-full w-full items-center gap-3 rounded-xl border border-base-300/80 bg-base-100 p-3 text-left transition hover:border-base-content/20 hover:bg-base-200/40 disabled:cursor-wait disabled:opacity-60"
    >
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-lg text-lg"
        style={{ background: bgVar(tpl.accent), color: textVar(tpl.accent) }}
      >
        {busy ? <Loader2 size={17} className="animate-spin" /> : tpl.emoji}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{tpl.title}</span>
        <span className="mt-0.5 line-clamp-2 text-xs text-base-content/50">{tpl.description}</span>
      </span>
    </button>
  );
}
