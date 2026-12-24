import Link from "next/link";
import { LayoutGrid, List } from "lucide-react";
import { HeaderStat, PageHeader, PageShell } from "@robostage/stageui";
import { isR2Configured } from "@/lib/r2";
import { createFileLink } from "@/lib/security/file-links";
import { db } from "@/db/client";
import { engrenaAssets, quickbrickPhotos } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listAcervo } from "@/features/engrena/assets/lib/assets.server";
import { ASSET_CATEGORIES, CATEGORY_LABEL, formatBytes, previewKind, type AssetCategory, type AssetSource } from "@/features/engrena/assets/lib/asset-core";
import { listProjects } from "@/features/engrena/projects/lib/projects.server";
import { AssetUploader } from "@/features/engrena/assets/components/asset-uploader";
import { AssetDetail } from "@/features/engrena/assets/components/asset-detail";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";
import { EmptyHint, relativeDay } from "@/features/engrena/shared/components/ui";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, toolButton, toolGroup } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";

export const metadata = { title: "Acervo · Engrena" };

type Search = { q?: string; categoria?: string; origem?: string; temporada?: string; projeto?: string; view?: string; arquivo?: string; fonte?: string };

const SOURCES: Record<AssetSource, string> = { acervo: "Enviados ao Acervo", "quickbrick-photo": "Fotos do QuickBrick", studio: "Studio 2.0" };

function href(sp: Search, patch: Partial<Search>) {
  const next = { ...sp, ...patch };
  const qs = new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => typeof e[1] === "string" && !!e[1])).toString();
  return qs ? `/dashboard/engrena/acervo?${qs}` : "/dashboard/engrena/acervo";
}

/** Acervo: os arquivos da equipe, de todas as ferramentas, num lugar só. */
export default async function AcervoPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const scope = await resolveStagebookScope();
  const category = (ASSET_CATEGORIES as readonly string[]).includes(sp.categoria ?? "") ? (sp.categoria as AssetCategory) : undefined;
  const source = sp.origem && sp.origem in SOURCES ? (sp.origem as AssetSource) : undefined;
  const [items, projects] = await Promise.all([
    listAcervo(scope, { q: sp.q?.slice(0, 80), category, source, season: sp.temporada?.slice(0, 40), project: sp.projeto && /^[0-9a-f-]{36}$/i.test(sp.projeto) ? sp.projeto : undefined }),
    listProjects(scope),
  ]);
  const storage = isR2Configured();
  const view = sp.view === "lista" ? "lista" : "grade";
  const selected = sp.arquivo ? items.find((i) => i.id === sp.arquivo && (!sp.fonte || i.source === sp.fonte)) : undefined;
  const seasons = [...new Set(items.map((i) => i.season).filter((s): s is string => !!s))].sort();
  const totalBytes = items.reduce((a, b) => a + b.size, 0);

  // Miniaturas: URLs assinadas localmente (sem ida à rede) para as imagens visíveis.
  const thumbs = new Map<string, string>();
  if (storage && view === "grade") {
    const imgs = items.filter((i) => previewKind(i.contentType, i.fileName) === "image").slice(0, 60);
    const own = imgs.filter((i) => i.source === "acervo").map((i) => i.id);
    const photos = imgs.filter((i) => i.source === "quickbrick-photo").map((i) => i.id);
    const [a, p] = await Promise.all([
      own.length ? db.select({ id: engrenaAssets.id, key: engrenaAssets.objectKey }).from(engrenaAssets).where(inArray(engrenaAssets.id, own)) : [],
      photos.length ? db.select({ id: quickbrickPhotos.id, key: quickbrickPhotos.objectKey }).from(quickbrickPhotos).where(inArray(quickbrickPhotos.id, photos)) : [],
    ]);
    await Promise.all([...a, ...p].map(async (r) => thumbs.set(r.id, await createFileLink(r.key, { expiresIn: 1800 }))));
  }

  return (
    <PageShell width="full">
      <PageHeader
        kicker="Engrena"
        title="Acer"
        highlight="vo"
        sticker="gear"
        stickerTone="accent"
        description="Imagens, vídeos, PDFs, código, modelos 3D, projetos do Studio 2.0 e dados da equipe — de todas as ferramentas, sem cópias. Cada arquivo mostra onde é usado."
        actions={<AssetUploader enabled={storage} compact />}
      >
        <div className="flex flex-wrap gap-2">
          <HeaderStat label="arquivos" value={items.length} filled />
          <HeaderStat label="no total" value={formatBytes(totalBytes)} />
        </div>
      </PageHeader>

      <form action="/dashboard/engrena/acervo" className="flex flex-wrap items-end gap-2" role="search" aria-label="Filtrar o Acervo">
        <input type="hidden" name="view" value={view} />
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Buscar</span>
          <ToolInput name="q" defaultValue={sp.q ?? ""} className="w-48" placeholder="Nome ou descrição" />
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Categoria</span>
          <ToolSelectBox name="categoria" defaultValue={category ?? ""} className="w-44">
            <option value="">Todas</option>
            {ASSET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </ToolSelectBox>
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Origem</span>
          <ToolSelectBox name="origem" defaultValue={source ?? ""} className="w-44">
            <option value="">Todas</option>
            {Object.entries(SOURCES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </ToolSelectBox>
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Projeto</span>
          <ToolSelectBox name="projeto" defaultValue={sp.projeto ?? ""} className="w-44">
            <option value="">Todos</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </ToolSelectBox>
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Temporada</span>
          <ToolSelectBox name="temporada" defaultValue={sp.temporada ?? ""} className="w-32">
            <option value="">Todas</option>
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </ToolSelectBox>
        </label>
        <ToolButton type="submit" variant="secondary">
          Filtrar
        </ToolButton>
        <Link href="/dashboard/engrena/acervo" className={toolButton({ variant: "ghost" })}>
          Limpar
        </Link>
        <div className={cn(toolGroup, "ml-auto")} role="tablist" aria-label="Visualização">
          <Link role="tab" aria-selected={view === "grade"} href={href(sp, { view: "grade" })} className={toolButton({ variant: view === "grade" ? "primary" : "outline" })} aria-label="Grade">
            <LayoutGrid size={14} />
          </Link>
          <Link role="tab" aria-selected={view === "lista"} href={href(sp, { view: "lista" })} className={toolButton({ variant: view === "lista" ? "primary" : "outline" })} aria-label="Lista">
            <List size={14} />
          </Link>
        </div>
      </form>

      <div className={`grid gap-5 ${selected ? "lg:grid-cols-[1fr_24rem]" : ""}`}>
        <div className="min-w-0">
          {items.length === 0 ? (
            <div className="space-y-3">
              <EmptyHint>Nenhum arquivo com esses filtros. Envie arquivos ao Acervo ou adicione fotos e projetos no QuickBrick.</EmptyHint>
              <AssetUploader enabled={storage} />
            </div>
          ) : view === "grade" ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {items.map((it) => (
                <li key={`${it.source}:${it.id}`}>
                  <Link
                    href={href(sp, { arquivo: it.id, fonte: it.source })}
                    aria-current={selected?.id === it.id ? "true" : undefined}
                    className={`group flex h-full flex-col overflow-hidden rounded-xl border bg-base-100 transition-colors hover:border-[#D96936]/50 ${selected?.id === it.id ? "border-[#D96936]" : "border-base-300"}`}
                  >
                    <div className="flex aspect-[4/3] items-center justify-center bg-base-200/50">
                      {thumbs.has(it.id) ? (
                        // eslint-disable-next-line @next/next/no-img-element -- URL pré-assinada e temporária do R2
                        <img src={thumbs.get(it.id)} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/35">{it.fileName.split(".").pop()}</span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-sm font-medium group-hover:text-primary">{it.name}</p>
                      <p className="truncate text-[11px] text-base-content/50">
                        {CATEGORY_LABEL[it.category]} · {formatBytes(it.size)}
                        {it.usedIn.length ? ` · usado em ${it.usedIn.length}` : ""}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-base-300 rounded-2xl border border-base-300 bg-base-100">
              {items.map((it) => (
                <li key={`${it.source}:${it.id}`}>
                  <Link href={href(sp, { arquivo: it.id, fonte: it.source })} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-base-200/50">
                    <ResourceIcon kind="asset" size="size-7" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{it.name}</span>
                      <span className="block truncate text-xs text-base-content/50">
                        {SOURCES[it.source]} · {CATEGORY_LABEL[it.category]}
                        {it.usedIn.length ? ` · usado em ${it.usedIn.map((u) => u.title).join(", ")}` : ""}
                      </span>
                    </span>
                    <span className="hidden text-xs text-base-content/45 sm:inline">{formatBytes(it.size)}</span>
                    <span className="w-20 text-right text-xs text-base-content/45">{relativeDay(it.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        {selected && <AssetDetail key={`${selected.source}:${selected.id}`} item={selected} closeHref={href(sp, { arquivo: undefined, fonte: undefined })} storage={storage} />}
      </div>
    </PageShell>
  );
}
