"use client";

/**
 * QuickDoc — raiz da ferramenta. Guarda preferências e rascunhos no
 * localStorage e alterna entre a biblioteca (etapa 1) e o editor (etapas 2
 * e 3). O modelo aberto fica na URL (`?modelo=ata-de-reuniao`), então o
 * "voltar" do navegador e links diretos funcionam.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useParams, useRouter, useSearchParams } from "next/navigation";
import { HardDrive, Upload } from "lucide-react";

import Header from "@/components/layout/Header";
import { SkeletonBlock, ToolButton, useToast } from "@robostage/stageui";
import type { Competicao } from "@/features/leagues/shared/lib/routes";
import type { DocDraft, DocSettings } from "@/features/quickdoc/types";
import { getTemplate } from "@/features/quickdoc/lib/templates";
import { QUICKDOC_KEYS, defaultSettings, docQuery, freeDocId, listDrafts, newDraft, readDraft, readSettings, removeDraft, safeRead, safeWrite, writeDraft } from "@/features/quickdoc/lib/storage";
import { FILE_MAX_BYTES, fromFile } from "@/features/quickdoc/lib/file";
import { putImage, sweepImages } from "@/features/quickdoc/lib/images";
import { imageIds, todayIso } from "@/features/quickdoc/lib/values";
import { DocList, type SavedDoc } from "./DocList";
import { ObrLibrary } from "./ObrLibrary";
import { TemplateLibrary } from "./TemplateLibrary";
import { DocEditor, type SaveState } from "./DocEditor";

const SAVE_DELAY = 400;

export default function QuickDoc() {
  const router = useRouter();
  const { competicao } = useParams<{ competicao: Competicao }>();
  const pathname = usePathname();
  const params = useSearchParams();
  // qualquer modelo abre pelo link: um documento antigo não some se o modelo mudar de liga
  const template = getTemplate(params.get("modelo"));
  const docId = params.get("doc") ?? template?.id ?? "";
  const { addToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [mounted, setMounted] = useState(false);
  const [settings, setSettings] = useState<DocSettings>(defaultSettings);
  const [draft, setDraft] = useState<DocDraft | null>(null);
  const [docs, setDocs] = useState<SavedDoc[]>([]);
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
    const saved = listDrafts();
    setDocs(saved);
    // fotos de documentos já excluídos não ficam ocupando espaço
    void sweepImages(new Set(saved.flatMap((d) => imageIds(d.template, d.draft.values)))).catch(() => {});
    const last = safeRead(QUICKDOC_KEYS.current);
    setLastId(typeof last === "string" ? last : null);
    setMounted(true);
  }, []);

  // abre o rascunho do modelo da URL
  useEffect(() => {
    if (!mounted) return;
    // grava o que ficou pendente do modelo anterior antes de trocar
    if (dirty.current && latest.current && latest.current.id !== docId) {
      writeDraft({ ...latest.current, updatedAt: new Date().toISOString() });
      dirty.current = false;
    }
    if (!template) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com a URL e o storage (sistemas externos)
      setDraft(null);
      setDocs(listDrafts());
      return;
    }
    const saved = readDraft(template, safeRead(QUICKDOC_KEYS.drafts), docId);
    const isNew = !listDrafts().some((d) => d.draft.id === docId);
    setDraft(isNew ? { ...newDraft(template, docId), meta: { date: todayIso(), responsibles: "" } } : saved);
    setSaveState(isNew ? "idle" : "saved");
    dirty.current = false;
    safeWrite(QUICKDOC_KEYS.current, template.id);
    setLastId(template.id);
  }, [template, docId, mounted]);

  // salva o rascunho com atraso curto (digitação contínua não grava a cada tecla)
  useEffect(() => {
    if (!draft || !dirty.current) return;
    const t = setTimeout(() => {
      if (!dirty.current) return; // excluído ou já gravado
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

  const started = useMemo(() => new Set(docs.map((d) => d.template.id)), [docs]);
  const openDoc = (d: Pick<DocDraft, "id" | "templateId">) => {
    router.push(`${pathname}${docQuery(d)}`, { scroll: false });
    window.scrollTo({ top: 0 });
  };
  /** Modelo já começado abre o documento mais recente; "Novo deste modelo" fica no menu do editor. */
  const open = (id: string) => openDoc(docs.find((d) => d.template.id === id)?.draft ?? { id, templateId: id });
  const save = (d: DocDraft) => {
    const ok = writeDraft(d);
    if (!ok) addToast("O armazenamento deste navegador está cheio.", "error");
    return ok;
  };
  const flushDraft = () => {
    if (dirty.current && latest.current) save({ ...latest.current, updatedAt: new Date().toISOString() });
    dirty.current = false;
  };
  const duplicate = (d: DocDraft) => {
    const copy = { ...d, id: freeDocId(d.templateId), updatedAt: new Date().toISOString() };
    if (save(copy)) addToast("Cópia criada.", "success");
    return copy;
  };
  const remove = (d: DocDraft) => {
    dirty.current = false;
    removeDraft(d.id);
    setDocs(listDrafts());
    addToast("Documento excluído.", "info");
  };
  const importFile = async (file: File) => {
    const read = file.size <= FILE_MAX_BYTES ? fromFile(await file.text(), freeDocId) : null;
    if (!read) return addToast("Este arquivo não é uma cópia editável do QuickDoc.", "error");
    try {
      await Promise.all(Object.entries(read.images).map(([id, src]) => putImage(id, src)));
    } catch {
      addToast("As fotos do arquivo não puderam ser guardadas.", "warning");
    }
    if (save(read.draft)) openDoc(read.draft);
  };
  const back = () => {
    router.push(pathname, { scroll: false });
  };

  if (template) {
    if (!mounted || !draft || draft.id !== docId)
      return (
        <div className="space-y-3" aria-busy="true" aria-label="Carregando o editor">
          <SkeletonBlock className="h-12 w-full" />
          <div className="grid gap-3 lg:grid-cols-2">
            <SkeletonBlock className="h-[60vh]" />
            <SkeletonBlock className="hidden h-[60vh] lg:block" />
          </div>
        </div>
      );
    return (
      <DocEditor
        key={draft.id}
        template={template}
        draft={draft}
        onDraftChange={onDraftChange}
        settings={settings}
        onSettingsChange={onSettingsChange}
        onBack={back}
        onNew={() => {
          flushDraft();
          openDoc({ id: freeDocId(template.id), templateId: template.id });
        }}
        onDuplicate={() => {
          flushDraft();
          openDoc(duplicate(draft));
        }}
        onDelete={() => {
          remove(draft);
          back();
        }}
        saveState={saveState}
      />
    );
  }

  return (
    <div className="space-y-8">
      <Header
        type="Documentos"
        name="QuickDoc: Documentos em"
        highlight="minutos"
        description={
          competicao === "obr"
            ? "Relatório de Evolução, pôster, ficha técnica, registro de rodada e mais. Traga o robô, a arena e a pontuação das outras ferramentas e baixe em PDF."
            : "Fichas, relatórios e registros prontos para a equipe: escolha um modelo, preencha (ou deixe em branco para imprimir) e exporte em PDF com a cara da equipe."
        }
      >
        <span className="inline-flex items-center gap-2 text-[13px] text-base-content/60">
          <HardDrive className="size-4" aria-hidden />
          Grátis, sem login. Tudo fica salvo só neste aparelho.
        </span>
      </Header>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        tabIndex={-1}
        aria-label="Abrir cópia editável do QuickDoc"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importFile(f);
          e.target.value = "";
        }}
      />
      {docs.length > 0 && <DocList docs={docs} onOpen={openDoc} onDuplicate={(d) => (duplicate(d), setDocs(listDrafts()))} onDelete={remove} />}
      {competicao === "obr" ? (
        <ObrLibrary key="obr" onOpen={open} started={started} />
      ) : (
        <TemplateLibrary key={competicao} competition={competicao} onOpen={open} drafts={[...started]} lastId={mounted ? lastId : null} />
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-base-300 pt-4 text-[13px] text-base-content/70">
        <ToolButton icon={<Upload />} onClick={() => fileRef.current?.click()}>
          Abrir cópia editável
        </ToolButton>
        Recebeu um arquivo .quickdoc.json de um colega? Continue daqui.
      </div>
    </div>
  );
}
