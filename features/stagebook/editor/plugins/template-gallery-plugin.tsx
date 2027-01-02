"use client";

import { useEffect, useState } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getRoot } from "lexical";
import { DocIcon } from "../doc-icon";
import { bgVar, textVar } from "../editor-colors";
import { $applyTemplateToDocument, TEMPLATES, type DocTemplate } from "../templates";
import { useLeagueTemplates } from "../league-templates-context";

/** Galeria "Comece com um modelo": só aparece enquanto a página está vazia. */
export function TemplateGalleryPlugin() {
  const [editor] = useLexicalComposerContext();
  const [empty, setEmpty] = useState(false);
  const { groups } = useLeagueTemplates();
  const [picked, setPicked] = useState<string | null>(null);
  const tabs = [
    ...groups.map((g) => ({ id: g.league.id, label: g.season ? `${g.label} · ${g.season}` : g.label })),
    { id: "gerais", label: "Gerais" },
  ];
  const active = picked && tabs.some((t) => t.id === picked) ? picked : tabs[0].id;
  const list = groups.find((g) => g.league.id === active)?.templates ?? TEMPLATES;

  useEffect(() => {
    const check = () =>
      editor.getEditorState().read(() => {
        const root = $getRoot();
        setEmpty(root.getTextContentSize() === 0 && root.getChildrenSize() <= 1 && root.getFirstChild()?.getType() === "paragraph");
      });
    check();
    return editor.registerUpdateListener(check);
  }, [editor]);

  if (!empty) return null;

  return (
    <div
      className="pointer-events-none absolute left-1 right-1 top-14 z-[1]"
      // Não rouba o foco do editor ao clicar nos cartões.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-xs font-medium uppercase tracking-wide text-base-content/40">Comece com um modelo</span>
        {/* Uma aba por liga ativa + os gerais: a galeria cabe na página vazia. */}
        {tabs.length > 1 && (
          <span role="tablist" aria-label="Modelos por competição" className="pointer-events-auto flex flex-wrap gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={tab.id === active}
                onClick={() => setPicked(tab.id)}
                className={`rounded-full px-2.5 py-0.5 text-xs transition ${
                  tab.id === active
                    ? "bg-base-content text-base-100"
                    : "text-base-content/55 hover:bg-base-200 hover:text-base-content"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </span>
        )}
      </div>
      <TemplateGrid templates={list} onPick={(tpl) => editor.update(() => $applyTemplateToDocument(tpl))} />
    </div>
  );
}

function TemplateGrid({ templates, onPick }: { templates: DocTemplate[]; onPick: (tpl: DocTemplate) => void }) {
  return (
    <div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {templates.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onPick(tpl)}
            className="group pointer-events-auto flex items-center gap-3 rounded-xl border border-base-300 bg-base-100 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl"
              style={{ background: bgVar(tpl.accent), color: textVar(tpl.accent) }}
            >
              <DocIcon value={tpl.emoji} size={24} fallback={null} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{tpl.title}</span>
              <span className="block truncate text-xs text-base-content/50">{tpl.description}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
