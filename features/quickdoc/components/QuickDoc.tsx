"use client";

/**
 * QuickDoc — raiz da ferramenta. Guarda preferências e rascunhos no
 * localStorage e alterna entre a biblioteca (etapa 1) e o editor (etapas 2
 * e 3). O modelo aberto fica na URL (`?modelo=ata-de-reuniao`), então o
 * "voltar" do navegador e links diretos funcionam.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useParams, useRouter, useSearchParams } from "next/navigation";
import { HardDrive } from "lucide-react";

import Header from "@/components/layout/Header";
import { SkeletonBlock } from "@/components/stage";
import type { Competicao } from "@/features/leagues/shared/lib/routes";
import type { DocDraft, DocSettings } from "@/features/quickdoc/types";
import { getTemplatesForCompetition } from "@/features/quickdoc/lib/templates";
import { QUICKDOC_KEYS, defaultSettings, draftIds, newDraft, readDraft, readSettings, safeRead, safeWrite, writeDraft } from "@/features/quickdoc/lib/storage";
import { todayIso } from "@/features/quickdoc/lib/values";
import { TemplateLibrary } from "./TemplateLibrary";
import { DocEditor, type SaveState } from "./DocEditor";

const SAVE_DELAY = 400;

export default function QuickDoc() {
  const router = useRouter();
  const { competicao } = useParams<{ competicao: Competicao }>();
  const pathname = usePathname();
  const params = useSearchParams();
  const template = getTemplatesForCompetition(competicao).find(({ id }) => id === params.get("modelo"));

  const [mounted, setMounted] = useState(false);
  const [settings, setSettings] = useState<DocSettings>(defaultSettings);
  const [draft, setDraft] = useState<DocDraft | null>(null);
  const [drafts, setDrafts] = useState<string[]>([]);
  const [lastId, setLastId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const dirty = useRef(false);
  const latest = useRef<DocDraft | null>(null);
  useEffect(() => {
    latest.current = draft;
  }, [draft]);

  // preferências e lista de rascunhos: só depois de montar (sem divergir do HTML do servidor)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o storage só no cliente, depois da hidratação
    setSettings(readSettings(safeRead(QUICKDOC_KEYS.settings)));
    setDrafts(draftIds());
    const last = safeRead(QUICKDOC_KEYS.current);
    setLastId(typeof last === "string" ? last : null);
    setMounted(true);
  }, []);

  // abre o rascunho do modelo da URL
  useEffect(() => {
    if (!mounted) return;
    // grava o que ficou pendente do modelo anterior antes de trocar
    if (dirty.current && latest.current && latest.current.templateId !== template?.id) {
      writeDraft({ ...latest.current, updatedAt: new Date().toISOString() });
      dirty.current = false;
    }
    if (!template) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com a URL e o storage (sistemas externos)
      setDraft(null);
      setDrafts(draftIds());
      return;
    }
    const saved = readDraft(template, safeRead(QUICKDOC_KEYS.drafts));
    const isNew = !draftIds().includes(template.id);
    setDraft(isNew ? { ...newDraft(template), meta: { date: todayIso(), responsibles: "" } } : saved);
    setSaveState(isNew ? "idle" : "saved");
    dirty.current = false;
    safeWrite(QUICKDOC_KEYS.current, template.id);
    setLastId(template.id);
  }, [template, mounted]);

  // salva o rascunho com atraso curto (digitação contínua não grava a cada tecla)
  useEffect(() => {
    if (!draft || !dirty.current) return;
    const t = setTimeout(() => {
      const ok = writeDraft({ ...draft, updatedAt: new Date().toISOString() });
      if (ok) dirty.current = false;
      setSaveState(ok ? "saved" : "error");
    }, SAVE_DELAY);
    return () => clearTimeout(t);
  }, [draft]);

  // e grava o que faltar ao sair da página ou da ferramenta
  useEffect(() => {
    const flush = () => {
      if (dirty.current && latest.current) {
        writeDraft({ ...latest.current, updatedAt: new Date().toISOString() });
        dirty.current = false;
      }
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const onDraftChange = useCallback((updater: (d: DocDraft) => DocDraft) => {
    dirty.current = true;
    setDraft((d) => (d ? updater(d) : d));
  }, []);

  const onSettingsChange = useCallback((patch: Partial<DocSettings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      if (!safeWrite(QUICKDOC_KEYS.settings, next)) setSaveState("error");
      return next;
    });
  }, []);

  const open = (id: string) => {
    router.push(`${pathname}?modelo=${encodeURIComponent(id)}`, { scroll: false });
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    router.push(pathname, { scroll: false });
  };

  if (template) {
    if (!mounted || !draft || draft.templateId !== template.id)
      return (
        <div className="space-y-3" aria-busy="true" aria-label="Carregando o editor">
          <SkeletonBlock className="h-12 w-full" />
          <div className="grid gap-3 lg:grid-cols-2">
            <SkeletonBlock className="h-[60vh]" />
            <SkeletonBlock className="hidden h-[60vh] lg:block" />
          </div>
        </div>
      );
    return <DocEditor template={template} draft={draft} onDraftChange={onDraftChange} settings={settings} onSettingsChange={onSettingsChange} onBack={back} saveState={saveState} />;
  }

  return (
    <div className="space-y-8">
      <Header
        type="Documentos"
        name="QuickDoc: Documentos em"
        highlight="minutos"
        description="Fichas, relatórios e registros prontos para a equipe: escolha um modelo, preencha (ou deixe em branco para imprimir) e exporte em PDF com a cara da equipe."
      >
        <span className="inline-flex items-center gap-2 text-[13px] text-base-content/60">
          <HardDrive className="size-4" aria-hidden />
          Grátis, sem login. Tudo fica salvo só neste aparelho.
        </span>
      </Header>
      <TemplateLibrary key={competicao} competition={competicao} onOpen={open} drafts={mounted ? drafts : []} lastId={mounted ? lastId : null} />
    </div>
  );
}
