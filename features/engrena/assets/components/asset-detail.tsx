"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, FileQuestion, Loader2, Save, Trash2, X } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { ConfirmDialog } from "@/features/stagebook/components/modal";
import { deleteAsset, getAssetUrl, updateAsset } from "../actions";
import { ASSET_CATEGORIES, CATEGORY_LABEL, formatBytes, previewKind, type AssetItem } from "../lib/asset-core";
import { ConnectionsPanel } from "../../connections/components/connections-panel";
import { ResourceIcon } from "../../shared/components/resource-icon";
import type { ResourceKind } from "../../shared/resources";
import { ToolSelectBox, ToolTextarea, toolButton } from "@/components/kit";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";

const SOURCE_LABEL = { acervo: "Enviado ao Acervo", "quickbrick-photo": "Foto do robô (QuickBrick)", studio: "Projeto do Studio 2.0 (QuickBrick)" } as const;

/** Painel lateral do arquivo: pré-visualização, dados, "usado em" e conexões. */
export function AssetDetail({ item, closeHref, storage }: { item: AssetItem; closeHref: string; storage: boolean }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [url, setUrl] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [form, setForm] = useState({ title: item.name === item.fileName ? "" : item.name, description: item.description ?? "", season: item.season ?? "", category: item.category });
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const preview = previewKind(item.contentType, item.fileName);

  useEffect(() => {
    if (!storage) return;
    let alive = true;
    getAssetUrl(item.source, item.id).then((r) => {
      if (!alive) return;
      if (r.ok) setUrl(r.data.url);
      else setUrlError(r.error);
    });
    return () => {
      alive = false;
    };
  }, [item.source, item.id, storage]);

  const save = () =>
    start(async () => {
      const r = await updateAsset(item.id, form);
      if (!r.ok) addToast(r.error, "error");
      else {
        addToast("Arquivo atualizado.", "success");
        router.refresh();
      }
    });

  return (
    <aside className="stage-paper flex flex-col gap-4 rounded-2xl border border-base-300 bg-base-100 p-4" aria-label={`Arquivo ${item.name}`}>
      <div className="flex items-start gap-3">
        <ResourceIcon kind="asset" size="size-9" iconSize={16} />
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-bold leading-tight">{item.name}</h2>
          <p className="truncate text-xs text-base-content/50">
            {item.fileName} · {formatBytes(item.size)} · {CATEGORY_LABEL[item.category]}
          </p>
          <p className="text-[11px] text-base-content/40">{SOURCE_LABEL[item.source]}</p>
        </div>
        <Link href={closeHref} className={toolButton({ variant: "ghost", square: true })} aria-label="Fechar">
          <X size={16} />
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-base-300 bg-base-200/40">
        {!storage ? (
          <p className="p-6 text-center text-xs text-base-content/50">Armazenamento não configurado: pré-visualização indisponível.</p>
        ) : urlError ? (
          <p className="p-6 text-center text-xs text-error">{urlError}</p>
        ) : !url ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="animate-spin text-base-content/40" />
          </div>
        ) : preview === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL pré-assinada e temporária do R2
          <img src={url} alt={item.name} className="max-h-80 w-full object-contain" />
        ) : preview === "video" ? (
          <video src={url} controls className="max-h-80 w-full" />
        ) : preview === "pdf" ? (
          <iframe src={url} title={item.name} className="h-80 w-full" />
        ) : (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-xs text-base-content/55">
            <FileQuestion size={28} className="opacity-50" />
            Sem pré-visualização para este formato. Baixe para abrir no programa certo.
          </div>
        )}
      </div>
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer" className={toolButton({ className: "gap-1.5" })}>
          <Download size={14} /> Abrir / baixar
        </a>
      )}

      <section>
        <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-base-content/45">Usado em</h3>
        {item.usedIn.length === 0 ? (
          <p className="text-xs text-base-content/50">Ainda não está ligado a nenhum recurso. Conecte abaixo ou adicione a um projeto.</p>
        ) : (
          <ul className="space-y-1">
            {item.usedIn.map((u) => (
              <li key={`${u.kind}:${u.id}`}>
                <Link href={u.href} className="flex items-center gap-2 text-sm hover:text-primary">
                  <ResourceIcon kind={u.kind as ResourceKind} size="size-6" iconSize={12} />
                  <span className="truncate">{u.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {item.source === "acervo" ? (
        <>
          <section className="grid gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-base-content/45">Dados</h3>
            <ToolInput className="w-full" placeholder="Título (opcional)" value={form.title} maxLength={160} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-label="Título" />
            <ToolTextarea className="w-full" rows={2} placeholder="Descrição" value={form.description} maxLength={1000} onChange={(e) => setForm({ ...form, description: e.target.value })} aria-label="Descrição" />
            <div className="grid grid-cols-2 gap-2">
              <ToolSelectBox className="max-w-xs" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as AssetItem["category"] })} aria-label="Categoria">
                {ASSET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </ToolSelectBox>
              <ToolInput className="max-w-xs" placeholder="Temporada" value={form.season} maxLength={40} onChange={(e) => setForm({ ...form, season: e.target.value })} aria-label="Temporada" />
            </div>
            <div className="flex gap-2">
              <ToolButton type="button" variant="secondary" className="gap-1.5" onClick={save} disabled={pending}>
                {pending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Salvar
              </ToolButton>
              <ToolButton type="button" variant="ghost" className="gap-1.5 text-error" onClick={() => setConfirming(true)}>
                <Trash2 size={14} /> Excluir
              </ToolButton>
            </div>
          </section>
          <ConnectionsPanel kind="asset" id={item.id} className="border-t border-base-300 pt-3" />
          <ConfirmDialog
            open={confirming}
            title={`Excluir “${item.name}”?`}
            description="O arquivo sai do Acervo e do armazenamento, e as conexões dele somem. Os recursos ligados a ele continuam."
            pending={pending}
            onCancel={() => setConfirming(false)}
            onConfirm={() =>
              start(async () => {
                const r = await deleteAsset(item.id);
                if (!r.ok) addToast(r.error, "error");
                else router.push(closeHref);
              })
            }
          />
        </>
      ) : (
        <p className="text-xs text-base-content/50">
          Este arquivo é gerenciado no QuickBrick. O Acervo só o mostra aqui — nada é copiado.
        </p>
      )}
    </aside>
  );
}
