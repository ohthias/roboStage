"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Box,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileBox,
  History,
  ImagePlus,
  Images,
  Layers3,
  NotebookPen,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Trophy,
  Upload,
} from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import {
  Field,
  Input,
  Select,
  SwitchRow,
  Textarea,
} from "@/components/stage/core/Form";
import { StageImage, type MediaFrame } from "@/components/stage/core/Media";
import {
  ImageGallery,
  MediaDropzone,
} from "@/components/stage/core/MediaClient";
import { Chip } from "@/components/stage/core/Tag";
import { FactList } from "@/components/stage/core/Typography";
import { DocCard } from "@/components/stage/platform/InfoCards";
import { RobotCard } from "@/components/stage/platform/MoreCards";
import {
  IconButton,
  InlineAlert,
  ListItem,
  Panel,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolDialog,
  ToolEmpty,
  ToolSwitch,
  ToolTabs,
} from "@/components/stage/tool/Tool";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import { formatBytes } from "@/lib/format";
import {
  DIAGRAM_META,
  NOTEBOOK_MAX_PHOTOS,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  STUDIO_MAX_BYTES,
  seasonName,
  type DiagramKind,
  type NotebookDiagramDTO,
  type NotebookPhotoDTO,
} from "@/features/quickbrick/notebook/lib/notebook";
import {
  confirmStudioUpload,
  deleteDiagram,
  deleteNotebook,
  deletePhoto,
  getStudioFileUrl,
  removeStudioFile,
  requestStudioUpload,
  updatePhoto,
  type NotebookDetail,
} from "@/features/quickbrick/shared/actions";
import { DiagramIcon } from "./diagram-icon";
import { NotebookFormModal } from "./notebook-form";
import {
  CompareModal,
  NewDiagramModal,
  PhotoUploadModal,
} from "./notebook-modals";
import { StudioViewer, type StudioViewerHandle } from "./StudioViewer";
import {
  fmtDate,
  fmtDelta,
  fmtFull,
  fmtTime,
  putToSignedUrl,
  toLocalInput,
} from "./upload";

type View = "3d" | "photo";
type Focus =
  | { type: "photo"; id: string }
  | { type: "diagram"; id: string }
  | { type: "notebook" };
type Tab = "galeria" | "comparar" | "diagramas";
type ConfirmKind = "notebook" | "photo" | "studio" | "diagram";

/** Siglas curtas para o ícone de documento do DocCard. */
const DIAGRAM_CODE: Record<DiagramKind, string> = {
  estrategia: "MESA",
  "matriz-risco": "RISCO",
  swot: "SWOT",
  "swot-missoes": "SWOT·M",
  "tabela-missoes": "MISS",
  heatmap: "CALOR",
  "arena-resgate": "ARENA",
  "mapa-falhas": "FALHAS",
  "desafios-resgate": "DESAF",
};

const FRAMES: { value: MediaFrame; label: string }[] = [
  { value: "polaroid", label: "Polaroid" },
  { value: "card", label: "Cartão" },
  { value: "plain", label: "Limpa" },
  { value: "sticker", label: "Adesivo" },
  { value: "torn", label: "Papel rasgado" },
  { value: "arch", label: "Arco" },
];

const CONFIRM_COPY: Record<
  ConfirmKind,
  { title: string; description: string; label: string }
> = {
  notebook: {
    title: "Excluir caderno?",
    description:
      "Fotos, diagramas e o arquivo do Studio serão apagados para sempre.",
    label: "Excluir caderno",
  },
  photo: {
    title: "Excluir esta versão?",
    description: "A foto e as observações desta versão serão apagadas.",
    label: "Excluir versão",
  },
  studio: {
    title: "Remover projeto do Studio?",
    description: "O arquivo .io será removido do armazenamento.",
    label: "Remover arquivo",
  },
  diagram: {
    title: "Excluir diagrama?",
    description: "O conteúdo do diagrama será apagado.",
    label: "Excluir diagrama",
  },
};

const rise = (i: number): CSSProperties => ({
  animationDelay: `${Math.min(i * 40, 320)}ms`,
});
const versionName = (p: NotebookPhotoDTO, n: number) =>
  p.title || `Versão ${n}`;

export function NotebookStudio({ detail }: { detail: NotebookDetail }) {
  const router = useRouter();
  const { addToast } = useToast();
  const { notebook, storageReady } = detail;

  const [photos, setPhotos] = useState(detail.photos);
  const [studio, setStudio] = useState(notebook.studio);
  const diagrams = detail.diagrams;

  const latest = photos.at(-1) ?? null;
  const [view, setView] = useState<View>(studio ? "3d" : "photo");
  const [focus, setFocus] = useState<Focus>(
    latest ? { type: "photo", id: latest.id } : { type: "notebook" },
  );
  const [activePhotoId, setActivePhotoId] = useState<string | null>(
    latest?.id ?? null,
  );
  const [tab, setTab] = useState<Tab>("galeria");

  const activeIndex = photos.findIndex((p) => p.id === activePhotoId);
  const activePhoto = activeIndex >= 0 ? photos[activeIndex] : null;
  const focusedDiagram =
    focus.type === "diagram"
      ? (diagrams.find((d) => d.id === focus.id) ?? null)
      : null;

  // Visualizador 3D
  const viewerRef = useRef<StudioViewerHandle>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showEdges, setShowEdges] = useState(true);
  const [viewerKey, setViewerKey] = useState(0);

  // Aparência das fotos (só visual, não é salvo)
  const [frame, setFrame] = useState<MediaFrame>("polaroid");
  const [tape, setTape] = useState(true);
  const [tilt, setTilt] = useState(true);
  const [kindFilter, setKindFilter] = useState<DiagramKind | "all">("all");

  // Modais
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [dropKey, setDropKey] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [newDiagramOpen, setNewDiagramOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | {
    kind: ConfirmKind;
    id: string;
  }>(null);
  const [pending, start] = useTransition();

  const photoInput = useRef<HTMLInputElement>(null);
  const studioInput = useRef<HTMLInputElement>(null);
  const [studioProgress, setStudioProgress] = useState<number | null>(null);

  const selectPhoto = (id: string) => {
    setActivePhotoId(id);
    setFocus({ type: "photo", id });
    setView("photo");
  };

  const stepPhoto = (dir: -1 | 1) => {
    if (!photos.length) return;
    const next =
      photos[(Math.max(activeIndex, 0) + dir + photos.length) % photos.length];
    selectPhoto(next.id);
  };

  useHotkey("ArrowLeft", () => stepPhoto(-1), {
    enabled: view === "photo" && photos.length > 1 && !compareOpen,
  });
  useHotkey("ArrowRight", () => stepPhoto(1), {
    enabled: view === "photo" && photos.length > 1 && !compareOpen,
  });

  // Só ligas com suporte (FLL Challenge e OBR Resgate) aceitam conteúdo novo.
  const league = notebook.league;
  const profile = league?.profile ?? null;
  const locked = !league?.supported;
  const lockedMessage = league
    ? `O QuickBrick Studio ainda não tem suporte para ${league.code}. Por enquanto: FLL Challenge e OBR Resgate.`
    : "Defina a competição do caderno em “Editar” para continuar.";
  const openNewDiagram = () =>
    locked ? addToast(lockedMessage, "warning") : setNewDiagramOpen(true);
  const pickStudio = () =>
    locked ? addToast(lockedMessage, "warning") : studioInput.current?.click();
  const canAddPhoto =
    !locked && storageReady && photos.length < NOTEBOOK_MAX_PHOTOS;

  const pickPhoto = () => {
    if (locked) return addToast(lockedMessage, "warning");
    if (!storageReady)
      return addToast(
        "O armazenamento de arquivos não está configurado.",
        "error",
      );
    if (photos.length >= NOTEBOOK_MAX_PHOTOS)
      return addToast(
        `Limite de ${NOTEBOOK_MAX_PHOTOS} fotos por caderno. Remova uma para adicionar outra.`,
        "warning",
      );
    photoInput.current?.click();
  };

  const onPhotoChosen = (file: File | undefined) => {
    if (!file) return;
    if (!(PHOTO_TYPES as readonly string[]).includes(file.type))
      return addToast("Use uma imagem JPG, PNG ou WEBP.", "error");
    if (file.size > PHOTO_MAX_BYTES)
      return addToast("A foto pode ter no máximo 12 MB.", "error");
    setUploadFile(file);
  };

  const closeUpload = () => {
    setUploadFile(null);
    setDropKey((k) => k + 1); // limpa a prévia do dropzone
  };

  const onStudioChosen = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.io$/i.test(file.name))
      return addToast("Envie um arquivo .io do BrickLink Studio 2.0.", "error");
    if (file.size > STUDIO_MAX_BYTES)
      return addToast("O arquivo do Studio pode ter no máximo 60 MB.", "error");
    setStudioProgress(0);
    try {
      const req = await requestStudioUpload(notebook.id, {
        fileName: file.name,
        size: file.size,
      });
      if (!req.ok) throw new Error(req.error);
      await putToSignedUrl(req.data.uploadUrl, file, setStudioProgress);
      const done = await confirmStudioUpload(notebook.id, {
        key: req.data.key,
        fileName: file.name,
      });
      if (!done.ok) throw new Error(done.error);
      setStudio(done.data);
      setViewerKey((k) => k + 1);
      setView("3d");
      addToast("Projeto do Studio enviado!", "success");
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Falha ao enviar o arquivo.",
        "error",
      );
    } finally {
      setStudioProgress(null);
    }
  };

  const getStudioUrl = useCallback(async () => {
    const res = await getStudioFileUrl(notebook.id);
    if (!res.ok) throw new Error(res.error);
    return res.data.url;
  }, [notebook.id]);

  const downloadStudio = async () => {
    const res = await getStudioFileUrl(notebook.id);
    if (!res.ok) return addToast(res.error, "error");
    window.open(res.data.url, "_blank", "noopener");
  };

  const screenshot = () => {
    const data =
      view === "3d" ? viewerRef.current?.screenshot() : activePhoto?.url;
    if (!data) return;
    const a = document.createElement("a");
    a.href = data;
    a.download =
      view === "3d"
        ? `${notebook.name}-3d.png`
        : (activePhoto?.fileName ?? "foto.png");
    a.target = "_blank";
    a.click();
  };

  const runConfirm = () => {
    if (!confirm) return;
    start(async () => {
      if (confirm.kind === "notebook") {
        const res = await deleteNotebook(confirm.id);
        if (!res.ok) return addToast(res.error, "error");
        router.push("/dashboard/quickbrick");
        return;
      }
      if (confirm.kind === "photo") {
        const res = await deletePhoto(confirm.id);
        if (!res.ok) return addToast(res.error, "error");
        const rest = photos.filter((p) => p.id !== confirm.id);
        setPhotos(rest);
        const fallback = rest.at(-1) ?? null;
        setActivePhotoId(fallback?.id ?? null);
        setFocus(
          fallback ? { type: "photo", id: fallback.id } : { type: "notebook" },
        );
        if (!fallback && studio) setView("3d");
      }
      if (confirm.kind === "studio") {
        const res = await removeStudioFile(confirm.id);
        if (!res.ok) return addToast(res.error, "error");
        setStudio(null);
        setView("photo");
      }
      if (confirm.kind === "diagram") {
        const res = await deleteDiagram(confirm.id);
        if (!res.ok) return addToast(res.error, "error");
        setFocus({ type: "notebook" });
        router.refresh();
      }
      setConfirm(null);
    });
  };

  // Par inicial da comparação: versão anterior × versão ativa.
  const compareInitial = useMemo<[string | null, string | null]>(() => {
    const i = activeIndex >= 0 ? activeIndex : photos.length - 1;
    return [photos[Math.max(0, i - 1)]?.id ?? null, photos[i]?.id ?? null];
  }, [activeIndex, photos]);
  const [compareLeft, compareRight] = compareInitial.map(
    (id) => photos.find((p) => p.id === id) ?? null,
  );

  // O quanto do caderno já foi preenchido — vira o anel do RobotCard.
  const checklist = [
    { label: "Nome do robô", done: Boolean(notebook.robotName) },
    { label: "Descrição", done: Boolean(notebook.description?.trim()) },
    { label: "1ª foto", done: photos.length >= 1 },
    { label: "Evolução (2+ fotos)", done: photos.length >= 2 },
    { label: "Projeto 3D", done: Boolean(studio) },
    { label: "Diagrama", done: diagrams.length >= 1 },
  ];
  const completeness = Math.round(
    (checklist.filter((c) => c.done).length / checklist.length) * 100,
  );

  const diagramKinds = [...new Set(diagrams.map((d) => d.kind))];
  const shownDiagrams =
    kindFilter === "all"
      ? diagrams
      : diagrams.filter((d) => d.kind === kindFilter);
  const diagramHref = (d: NotebookDiagramDTO) =>
    `/dashboard/quickbrick/${notebook.id}/diagramas/${d.id}`;

  const goGallery = () => {
    setTab("galeria");
    document
      .getElementById("qb-gallery")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  const heading =
    view === "3d"
      ? (notebook.robotName ?? notebook.name)
      : activePhoto
        ? versionName(activePhoto, activeIndex + 1)
        : "Versões";
  const subheading =
    view === "3d"
      ? studio
        ? `Modelo 3D · ${studio.fileName}`
        : "Modelo 3D do Studio 2.0"
      : activePhoto
        ? `${fmtDate(activePhoto.takenAt)} às ${fmtTime(activePhoto.takenAt)}`
        : "Nenhuma foto ainda";

  const confirmCopy = confirm ? CONFIRM_COPY[confirm.kind] : null;

  return (
    <div className="qb-paper h-full min-h-screen px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pt-8">
      {/* ── Cabeçalho ─────────────────────────────────────── */}
      <header className="mx-auto mb-6 flex max-w-[1500px] flex-wrap items-end justify-between gap-4 border-b border-base-300 pb-5 motion-safe:animate-rise">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href="/dashboard/quickbrick"
            className="stage-noise grid size-14 shrink-0 place-items-center rounded-tl-xl rounded-br-xl text-white shadow-[3px_3px_0_0_var(--stage-shadow)] transition duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:-translate-y-0.5"
            aria-label="Voltar aos cadernos"
            title="Voltar aos cadernos"
            style={{
              background: notebook.coverColor ?? "var(--color-primary)",
            }}
          >
            <NotebookPen className="size-6" strokeWidth={1.8} />
          </Link>
          <div className="min-w-0">
            <nav
              aria-label="Caminho"
              className="stage-kicker flex items-center gap-1 text-base-content/45"
            >
              <Link href="/dashboard/quickbrick" className="hover:text-primary">
                / QuickBrick Studio
              </Link>
              <span>/ Caderno</span>
            </nav>
            <h1 className="mt-1 truncate text-3xl font-black leading-tight tracking-tight sm:text-4xl">
              {notebook.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {league ? (
                <Chip
                  active={league.supported}
                  tone="primary"
                  soon={!league.supported}
                  icon={<Trophy size={12} />}
                >
                  {league.code}
                </Chip>
              ) : (
                <Chip soon icon={<Trophy size={12} />}>
                  Sem competição
                </Chip>
              )}
              {notebook.season && (
                <Chip icon={<CalendarDays size={12} />}>
                  {seasonName(notebook.season) ?? notebook.season}
                </Chip>
              )}
              {notebook.robotName && (
                <Chip icon={<Bot size={12} />}>Robô {notebook.robotName}</Chip>
              )}
              <span className="text-xs text-base-content/45">
                Atualizado em {fmtDate(notebook.updatedAt)}
              </span>
            </div>
          </div>
        </div>
        <div
          role="toolbar"
          aria-label="Ações do caderno"
          className="flex flex-wrap items-center gap-1.5"
        >
          <ToolButton variant="ghost" icon={<Images />} onClick={goGallery}>
            Galeria
          </ToolButton>
          <ToolButton icon={<Layers3 />} onClick={openNewDiagram}>
            Novo diagrama
          </ToolButton>
          <ToolButton icon={<Pencil />} onClick={() => setEditOpen(true)}>
            Editar
          </ToolButton>
          <IconButton
            label="Excluir caderno"
            icon={<Trash2 />}
            className="hover:border-error/40 hover:bg-error/10 hover:text-error"
            onClick={() => setConfirm({ kind: "notebook", id: notebook.id })}
          />
        </div>
      </header>

      {(locked || !storageReady) && (
        <div className="mx-auto mb-5 grid max-w-[1500px] gap-2">
          {locked && (
            <InlineAlert
              type="info"
              title="Caderno em modo consulta"
              action={
                <ToolButton size="xs" onClick={() => setEditOpen(true)}>
                  Escolher competição
                </ToolButton>
              }
            >
              {lockedMessage} O conteúdo já salvo continua disponível.
            </InlineAlert>
          )}
          {!storageReady && (
            <InlineAlert type="warning" title="Armazenamento indisponível">
              O R2 não está configurado neste servidor — fotos e o arquivo do
              Studio não podem ser enviados.
            </InlineAlert>
          )}
        </div>
      )}

      <div className="mx-auto grid max-w-[1500px] gap-5 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_310px]">
        {/* ── Coluna esquerda ─────────────────────────────── */}
        <aside className="order-2 space-y-5 lg:order-1">
          <Panel
            className="motion-safe:animate-rise"
            icon={<History />}
            title={
              <span className="flex items-center gap-2">
                Versões do robô
                <ToolBadge>
                  {photos.length}/{NOTEBOOK_MAX_PHOTOS}
                </ToolBadge>
              </span>
            }
            actions={
              <IconButton
                size="xs"
                label="Adicionar versão"
                icon={<Plus />}
                onClick={pickPhoto}
                disabled={!canAddPhoto}
              />
            }
          >
            {photos.length === 0 ? (
              <ToolEmpty
                icon={<Camera />}
                title="Linha do tempo vazia"
                description="Envie a primeira foto do robô para começar."
                action={
                  <ToolButton
                    size="xs"
                    variant="primary"
                    icon={<ImagePlus />}
                    onClick={pickPhoto}
                    disabled={!canAddPhoto}
                  >
                    Adicionar foto
                  </ToolButton>
                }
              />
            ) : (
              <ol className="relative space-y-1 before:absolute before:bottom-3 before:left-[1.6rem] before:top-3 before:w-px before:bg-base-300">
                {[...photos].reverse().map((p, i) => {
                  const n = photos.indexOf(p) + 1;
                  const active = focus.type === "photo" && focus.id === p.id;
                  return (
                    <li
                      key={p.id}
                      className="relative motion-safe:animate-rise"
                      style={rise(i)}
                    >
                      <button
                        type="button"
                        onClick={() => selectPhoto(p.id)}
                        aria-current={active || undefined}
                        className={`flex w-full items-center gap-3 rounded-md px-1.5 py-1.5 text-left transition-colors duration-[var(--duration-fast)] focus-visible:outline-2 focus-visible:outline-primary ${
                          active
                            ? "bg-primary/10"
                            : "hover:bg-base-content/[0.05]"
                        }`}
                      >
                        <span className="w-11 shrink-0">
                          {p.url ? (
                            <StageImage
                              src={p.url}
                              alt=""
                              ratio="1/1"
                              sizes="44px"
                              unoptimized
                            />
                          ) : (
                            <span className="grid aspect-square place-items-center rounded-2xl bg-base-200 text-base-content/40">
                              <Camera className="size-4" />
                            </span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={`block truncate text-[13px] font-semibold leading-tight ${active ? "text-primary" : ""}`}
                          >
                            {versionName(p, n)}
                          </span>
                          <span className="block truncate text-[11px] text-base-content/55">
                            {fmtDate(p.takenAt)} · {fmtTime(p.takenAt)}
                          </span>
                        </span>
                        <ToolBadge
                          tone={n === photos.length ? "primary" : "ink"}
                        >
                          v{n}
                        </ToolBadge>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>

          <Panel
            className="motion-safe:animate-rise"
            icon={<Layers3 />}
            title={
              <span className="flex items-center gap-2">
                Diagramas <ToolBadge>{diagrams.length}</ToolBadge>
              </span>
            }
            actions={
              <IconButton
                size="xs"
                label="Novo diagrama"
                icon={<Plus />}
                onClick={openNewDiagram}
                disabled={locked}
              />
            }
            footer={
              diagrams.length > 0 ? (
                <ToolButton
                  size="xs"
                  variant="ghost"
                  iconRight={<ArrowRight />}
                  onClick={() => setTab("diagramas")}
                >
                  Ver todos
                </ToolButton>
              ) : undefined
            }
          >
            {diagrams.length === 0 ? (
              <ToolEmpty
                icon={<Layers3 />}
                title="Sem diagramas"
                description={
                  profile === "obr-resgate"
                    ? "Arena do resgate, mapa de falhas, tabela de desafios, riscos e SWOT ficam aqui."
                    : "Estratégia, riscos, SWOT, missões e mapa de calor ficam aqui."
                }
              />
            ) : (
              <ul className="-mx-1 space-y-0.5">
                {diagrams.map((d) => (
                  <li key={d.id}>
                    <ListItem
                      title={d.title}
                      description={DIAGRAM_META[d.kind].label}
                      selected={focus.type === "diagram" && focus.id === d.id}
                      onClick={() => setFocus({ type: "diagram", id: d.id })}
                      leading={
                        <span
                          className="grid size-7 place-items-center rounded-md text-white"
                          style={{ background: DIAGRAM_META[d.kind].color }}
                        >
                          <DiagramIcon kind={d.kind} className="size-3.5" />
                        </span>
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel className="motion-safe:animate-rise" icon={<Upload />} title="Enviar foto">
            {canAddPhoto ? (
              <MediaDropzone
                key={dropKey}
                accept={PHOTO_TYPES.join(",")}
                maxFiles={1}
                maxSizeMB={PHOTO_MAX_BYTES / 1024 / 1024}
                label="Arraste a foto da nova versão"
                hint={`JPG, PNG ou WEBP até 12 MB · ${NOTEBOOK_MAX_PHOTOS - photos.length} vagas restantes`}
                onChange={(files) => files[0] && onPhotoChosen(files[0])}
              />
            ) : (
              <InlineAlert
                type={photos.length >= NOTEBOOK_MAX_PHOTOS ? "warning" : "info"}
                title="Envio de fotos indisponível"
              >
                {photos.length >= NOTEBOOK_MAX_PHOTOS
                  ? `Limite de ${NOTEBOOK_MAX_PHOTOS} fotos atingido. Remova uma versão para adicionar outra.`
                  : locked
                    ? lockedMessage
                    : "O armazenamento de arquivos não está configurado."}
              </InlineAlert>
            )}
          </Panel>
        </aside>

        {/* ── Centro ───────────────────────────────────────── */}
        <section className="order-1 min-w-0 space-y-5 lg:order-2">
          <div className="qb-sheet qb-spiral relative overflow-hidden motion-safe:animate-rise">
            <div className="flex flex-wrap items-start justify-between gap-4 px-6 pt-5 sm:px-8">
              <div className="min-w-0">
                <p className="qb-label">
                  {view === "3d" ? "Modelo 3D" : "Versão do robô"}
                </p>
                <h2 className="mt-1 truncate text-2xl font-black leading-tight tracking-tight sm:text-3xl">
                  {heading}
                </h2>
                <p className="truncate text-sm text-base-content/55">
                  {subheading}
                </p>
              </div>
              <Segmented
                label="Modo de visão"
                value={view}
                onChange={(v) => {
                  setView(v);
                  if (v === "photo" && activePhoto)
                    setFocus({ type: "photo", id: activePhoto.id });
                }}
                options={[
                  { value: "3d", label: "Modelo 3D", icon: <Box /> },
                  { value: "photo", label: "Foto", icon: <Camera /> },
                ]}
              />
            </div>

            <div className="qb-stage relative mx-4 mt-4 h-[380px] overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-300 sm:mx-6 sm:h-[460px]">
              {view === "3d" ? (
                studio ? (
                  <StudioViewer
                    key={viewerKey}
                    ref={viewerRef}
                    getUrl={getStudioUrl}
                    autoRotate={autoRotate}
                    showEdges={showEdges}
                  />
                ) : (
                  <div className="grid h-full place-items-center p-6">
                    <ToolEmpty
                      className="max-w-sm bg-base-100/85"
                      icon={<FileBox />}
                      title="Sem projeto do Studio"
                      description="Envie o arquivo .io do BrickLink Studio 2.0 para ver o robô em 3D."
                      action={
                        <ToolButton
                          variant="primary"
                          icon={<Upload />}
                          onClick={pickStudio}
                          disabled={!storageReady || studioProgress !== null}
                        >
                          Enviar arquivo .io
                        </ToolButton>
                      }
                    />
                  </div>
                )
              ) : activePhoto?.url ? (
                <div
                  key={activePhoto.id}
                  className="grid h-full place-items-center p-6 motion-safe:animate-pop"
                >
                  <StageImage
                    src={activePhoto.url}
                    alt={activePhoto.title ?? "Foto do robô"}
                    frame={frame}
                    badge={`v${activeIndex + 1}`}
                    sizes="(min-width: 1280px) 50vw, 100vw"
                    unoptimized
                    imgClassName="object-cover"
                    className="aspect-[4/3] h-full max-w-full"
                  />
                </div>
              ) : (
                <div className="grid h-full place-items-center p-6">
                  <ToolEmpty
                    className="max-w-sm bg-base-100/85"
                    icon={<Camera />}
                    title={
                      activePhoto ? "Foto indisponível" : "Nenhuma foto ainda"
                    }
                    description="Cada foto vira uma versão do robô, com data, hora e observações."
                    action={
                      <ToolButton
                        variant="primary"
                        icon={<ImagePlus />}
                        onClick={pickPhoto}
                        disabled={!canAddPhoto}
                      >
                        Adicionar foto
                      </ToolButton>
                    }
                  />
                </div>
              )}

              {studioProgress !== null && (
                <div className="absolute inset-x-6 bottom-4 flex items-center gap-3 rounded-md border border-base-300 bg-base-100/90 px-3 py-2 text-xs font-semibold">
                  Enviando .io
                  <progress
                    className="progress progress-primary flex-1"
                    value={Math.round(studioProgress * 100)}
                    max={100}
                  />
                  {Math.round(studioProgress * 100)}%
                </div>
              )}
            </div>

            {/* Barra de ferramentas do palco */}
            <div
              role="toolbar"
              aria-label="Ferramentas do palco"
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6"
            >
              {view === "3d" ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <ToolSwitch
                    label="Girar"
                    checked={autoRotate}
                    onChange={setAutoRotate}
                    disabled={!studio}
                  />
                  <ToolSwitch
                    label="Arestas"
                    checked={showEdges}
                    onChange={setShowEdges}
                    disabled={!studio}
                  />
                  <ToolButton
                    variant="ghost"
                    icon={<RotateCcw />}
                    onClick={() => viewerRef.current?.resetView()}
                    disabled={!studio}
                  >
                    Resetar vista
                  </ToolButton>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <IconButton
                    label="Versão anterior (←)"
                    icon={<ChevronLeft />}
                    variant="outline"
                    onClick={() => stepPhoto(-1)}
                    disabled={photos.length < 2}
                  />
                  <ToolBadge className="tabular-nums">
                    {photos.length
                      ? `${Math.max(activeIndex, 0) + 1} / ${photos.length}`
                      : "0 / 0"}
                  </ToolBadge>
                  <IconButton
                    label="Próxima versão (→)"
                    icon={<ChevronRight />}
                    variant="outline"
                    onClick={() => stepPhoto(1)}
                    disabled={photos.length < 2}
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                {view === "photo" && (
                  <ToolButton
                    variant="ghost"
                    icon={<ExternalLink />}
                    onClick={() =>
                      activePhoto &&
                      window.open(activePhoto.url, "_blank", "noopener")
                    }
                    disabled={!activePhoto?.url}
                  >
                    Original
                  </ToolButton>
                )}
                <ToolButton
                  icon={<Camera />}
                  onClick={screenshot}
                  disabled={view === "3d" ? !studio : !activePhoto?.url}
                >
                  {view === "3d" ? "Captura" : "Baixar foto"}
                </ToolButton>
                {view === "3d" && studio && (
                  <>
                    <ToolButton icon={<Download />} onClick={downloadStudio}>
                      .io
                    </ToolButton>
                    <ToolButton
                      icon={<RefreshCw />}
                      onClick={pickStudio}
                      disabled={studioProgress !== null}
                    >
                      Trocar
                    </ToolButton>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Galeria · Comparar · Diagramas */}
          <section
            id="qb-gallery"
            className="qb-sheet scroll-mt-24 p-4 sm:p-5 motion-safe:animate-rise"
            style={rise(2)}
          >
            <ToolTabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "galeria", label: "Galeria", count: photos.length },
                { value: "comparar", label: "Comparar versões" },
              ]}
            />

            <div key={tab} className="pt-5 motion-safe:animate-rise">
              {tab === "galeria" && (
                <div className="space-y-5">
                  {photos.some((p) => p.url) ? (
                    <ImageGallery
                      className="px-3 pt-2"
                      columns={3}
                      items={photos
                        .map((p, i) => ({ p, i }))
                        .filter(({ p }) => p.url)
                        .map(({ p, i }) => ({
                          key: p.id,
                          src: p.url,
                          alt: versionName(p, i + 1),
                          ratio: "1/1" as const,
                          frame: "polaroid" as const,
                          tape: tape && i % 2 === 0,
                          tilt: tilt ? ((i % 3) - 1) * 1.5 : undefined,
                          badge: `v${i + 1}`,
                          caption: versionName(p, i + 1),
                          credit: fmtFull(p.takenAt),
                          sizes: "(min-width: 1024px) 220px, 45vw",
                          unoptimized: true,
                        }))}
                    />
                  ) : (
                    <ToolEmpty
                      icon={<Images />}
                      title="Galeria vazia"
                      description="As fotos das versões aparecem aqui como polaroids."
                    />
                  )}

                  <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_240px]">
                    <div className="self-start rounded-lg border border-base-300 bg-base-100 px-3 py-2">
                      <p className="qb-label mb-1">Aparência</p>
                      <SwitchRow
                        label="Fita adesiva"
                        description="Nas polaroids da galeria e do palco."
                        checked={tape}
                        onChange={setTape}
                      />
                      <SwitchRow
                        label="Fotos inclinadas"
                        description="Um leve giro, como coladas à mão."
                        checked={tilt}
                        onChange={setTilt}
                      />
                    </div>
                  </div>
                </div>
              )}

              {tab === "comparar" &&
                (photos.length < 2 || !compareLeft || !compareRight ? (
                  <ToolEmpty
                    icon={<Images />}
                    title="Precisa de duas versões"
                    description="Com duas fotos ou mais você compara imagens e anotações lado a lado."
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="grid items-center gap-6 sm:grid-cols-[1fr_auto_1fr]">
                      <CompareSlot
                        photo={compareLeft}
                        number={photos.indexOf(compareLeft) + 1}
                        hint="Versão anterior"
                        tilt={tilt ? -1.5 : undefined}
                      />
                      <div className="flex flex-col items-center gap-1.5">
                        <span className="stage-noise grid size-11 place-items-center rounded-full bg-primary text-xs font-black text-primary-content motion-safe:animate-pop">
                          VS
                        </span>
                        <span className="qb-hand text-sm text-base-content/55">
                          {fmtDelta(compareLeft.takenAt, compareRight.takenAt)}
                        </span>
                      </div>
                      <CompareSlot
                        photo={compareRight}
                        number={photos.indexOf(compareRight) + 1}
                        hint="Você está aqui"
                        tilt={tilt ? 1.5 : undefined}
                      />
                    </div>
                    <div className="flex justify-end">
                      <ToolButton
                        variant="primary"
                        iconRight={<ArrowRight />}
                        onClick={() => setCompareOpen(true)}
                      >
                        Abrir comparação completa
                      </ToolButton>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        </section>

        {/* ── Coluna direita ──────────────────────────────── */}
        <aside className="order-3 space-y-5 lg:col-span-2 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0 xl:col-span-1 xl:block xl:space-y-5">
          <div className="space-y-3 motion-safe:animate-rise">
            <RobotCard
              name={notebook.robotName ?? notebook.name}
              version={
                photos.length ? `Versão ${photos.length}` : "Sem versões"
              }
              image={latest?.url || undefined}
              unoptimized
              accuracy={completeness}
              accuracyLabel="Caderno completo"
              specs={[
                { label: "Competição", value: league?.code ?? "—" },
                {
                  label: "Temporada",
                  value:
                    seasonName(notebook.season)?.replace(/\s*\(.*\)$/, "") ??
                    "—",
                },
                { label: "Versões", value: photos.length },
                { label: "Diagramas", value: diagrams.length },
              ]}
              tags={notebook.tags.map((t) => t.name)}
            />
            <div
              className="flex flex-wrap gap-1.5"
              aria-label={`Caderno ${completeness}% completo`}
            >
              {checklist.map((c) => (
                <Chip
                  key={c.label}
                  soon={!c.done}
                  active={c.done}
                  tone="success"
                  icon={c.done ? <Check size={12} /> : undefined}
                >
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>

          {focusedDiagram ? (
            <DiagramDetails
              diagram={focusedDiagram}
              href={diagramHref(focusedDiagram)}
              onDelete={() =>
                setConfirm({ kind: "diagram", id: focusedDiagram.id })
              }
            />
          ) : activePhoto && focus.type === "photo" ? (
            <VersionDetails
              key={activePhoto.id}
              photo={activePhoto}
              number={activeIndex + 1}
              onSaved={(p) =>
                setPhotos((list) =>
                  list
                    .map((x) => (x.id === p.id ? p : x))
                    .sort((a, b) => a.takenAt.localeCompare(b.takenAt)),
                )
              }
              onDelete={() => setConfirm({ kind: "photo", id: activePhoto.id })}
            />
          ) : null}

          <Panel
            title="Sobre o caderno"
            icon={<NotebookPen />}
            actions={
              <IconButton
                size="xs"
                label="Editar caderno"
                icon={<Pencil />}
                onClick={() => setEditOpen(true)}
              />
            }
          >
            {notebook.description ? (
              <p className="qb-ruled whitespace-pre-wrap text-sm text-base-content/80">
                {notebook.description}
              </p>
            ) : (
              <p className="rounded-md border border-dashed border-base-300 px-3 py-2.5 text-xs leading-relaxed text-base-content/55">
                Sem descrição. Use “Editar” para contar o objetivo do robô.
              </p>
            )}
            <div className="mt-4 space-y-2">
              <p className="qb-label">Tags e meta</p>
              <ResourceLabels
                kind="quickbrick"
                resourceId={notebook.id}
                initialTags={notebook.tags}
                initialMilestone={notebook.milestone}
              />
            </div>
          </Panel>

          <Panel
            title="Projeto Studio 2.0"
            icon={<FileBox />}
            actions={
              studio ? (
                <IconButton
                  size="xs"
                  label="Remover arquivo do Studio"
                  icon={<Trash2 />}
                  className="hover:text-error"
                  onClick={() =>
                    setConfirm({ kind: "studio", id: notebook.id })
                  }
                />
              ) : undefined
            }
            footer={
              studio ? (
                <>
                  <ToolButton
                    size="xs"
                    variant="ghost"
                    icon={<Download />}
                    onClick={downloadStudio}
                  >
                    Baixar .io
                  </ToolButton>
                  <ToolButton
                    size="xs"
                    icon={<Box />}
                    onClick={() => setView("3d")}
                  >
                    Ver em 3D
                  </ToolButton>
                </>
              ) : undefined
            }
          >
            {studio ? (
              <FactList
                className="text-sm [&>div]:py-2"
                items={[
                  {
                    label: "Arquivo",
                    value: (
                      <span
                        className="block max-w-[150px] truncate"
                        title={studio.fileName}
                      >
                        {studio.fileName}
                      </span>
                    ),
                  },
                  { label: "Tamanho", value: formatBytes(studio.size) },
                  { label: "Enviado", value: fmtDate(studio.uploadedAt) },
                ]}
              />
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-base-content/65">
                  Exporte o projeto no{" "}
                  <a
                    href="https://www.bricklink.com/v3/studio/download.page"
                    target="_blank"
                    rel="noreferrer"
                    className="link link-primary"
                  >
                    BrickLink Studio 2.0
                  </a>{" "}
                  e envie o arquivo{" "}
                  <code className="rounded bg-base-200 px-1">.io</code> para ter
                  a prévia 3D.
                </p>
                <ToolButton
                  variant="primary"
                  icon={<Upload />}
                  className="w-full"
                  onClick={pickStudio}
                  disabled={!storageReady || studioProgress !== null}
                >
                  Enviar arquivo .io
                </ToolButton>
              </div>
            )}
          </Panel>
        </aside>
      </div>

      {/* Entradas de arquivo escondidas */}
      <input
        ref={photoInput}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          onPhotoChosen(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={studioInput}
        type="file"
        accept=".io"
        className="hidden"
        onChange={(e) => {
          void onStudioChosen(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {uploadFile && (
        <PhotoUploadModal
          key={`${uploadFile.name}-${uploadFile.lastModified}-${uploadFile.size}`}
          notebookId={notebook.id}
          file={uploadFile}
          versionNumber={photos.length + 1}
          onClose={closeUpload}
          onUploaded={(photo) => {
            setPhotos((list) =>
              [...list, photo].sort((a, b) =>
                a.takenAt.localeCompare(b.takenAt),
              ),
            );
            selectPhoto(photo.id);
            addToast("Versão salva no caderno!", "success");
          }}
        />
      )}
      <NewDiagramModal
        open={newDiagramOpen}
        notebookId={notebook.id}
        profile={profile}
        defaultSeason={notebook.season}
        onClose={() => setNewDiagramOpen(false)}
      />
      {compareOpen && (
        <CompareModal
          open
          photos={photos}
          initial={compareInitial}
          onClose={() => setCompareOpen(false)}
        />
      )}
      {editOpen && (
        <NotebookFormModal
          open
          notebook={notebook}
          leagues={detail.leagues}
          onClose={() => setEditOpen(false)}
        />
      )}

      <ToolDialog
        open={confirm !== null}
        onClose={() => !pending && setConfirm(null)}
        title={confirmCopy?.title ?? ""}
        description={confirmCopy?.description}
        footer={
          <>
            <ToolButton
              variant="ghost"
              onClick={() => setConfirm(null)}
              disabled={pending}
            >
              Cancelar
            </ToolButton>
            <ToolButton
              variant="danger"
              icon={
                pending ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  <Trash2 />
                )
              }
              onClick={runConfirm}
              disabled={pending}
            >
              {pending ? "Excluindo…" : confirmCopy?.label}
            </ToolButton>
          </>
        }
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Peças de interface
// ---------------------------------------------------------------------------

function CompareSlot({
  photo,
  number,
  hint,
  tilt,
}: {
  photo: NotebookPhotoDTO;
  number: number;
  hint: string;
  tilt?: number;
}) {
  return (
    <div className="mx-auto w-full max-w-[260px]">
      {photo.url ? (
        <StageImage
          src={photo.url}
          alt={versionName(photo, number)}
          frame="polaroid"
          ratio="1/1"
          tilt={tilt}
          badge={`v${number}`}
          caption={versionName(photo, number)}
          sizes="260px"
          unoptimized
        />
      ) : (
        <div className="grid aspect-square place-items-center rounded-2xl bg-base-200 text-base-content/40">
          <Camera />
        </div>
      )}
      <p className="mt-3 text-center text-xs text-base-content/55">
        <span className="font-semibold text-base-content/75">{hint}</span> ·{" "}
        {fmtDate(photo.takenAt)}
      </p>
    </div>
  );
}

function VersionDetails({
  photo,
  number,
  onSaved,
  onDelete,
}: {
  photo: NotebookPhotoDTO;
  number: number;
  onSaved: (photo: NotebookPhotoDTO) => void;
  onDelete: () => void;
}) {
  const { addToast } = useToast();
  const [title, setTitle] = useState(photo.title ?? "");
  const [takenAt, setTakenAt] = useState(() =>
    toLocalInput(new Date(photo.takenAt)),
  );
  const [notes, setNotes] = useState(photo.notes ?? "");
  const [saving, setSaving] = useState(false);

  const dirty =
    title !== (photo.title ?? "") ||
    notes !== (photo.notes ?? "") ||
    new Date(takenAt).getTime() !==
      new Date(toLocalInput(new Date(photo.takenAt))).getTime();

  const save = async () => {
    if (!dirty || saving || !takenAt) return;
    setSaving(true);
    const res = await updatePhoto(photo.id, {
      title,
      notes,
      takenAt: new Date(takenAt).toISOString(),
    });
    setSaving(false);
    if (!res.ok) return addToast(res.error, "error");
    onSaved(res.data);
    addToast("Versão atualizada.", "success");
  };

  return (
    <Panel
      className="motion-safe:animate-rise"
      title="Detalhes da versão"
      icon={<Camera />}
      actions={
        <IconButton
          size="xs"
          label="Excluir versão"
          icon={<Trash2 />}
          className="hover:text-error"
          onClick={onDelete}
        />
      }
      footer={
        <>
          <span
            className={`mr-auto text-xs ${dirty ? "font-semibold text-warning" : "text-base-content/50"}`}
          >
            {dirty ? "Alterações não salvas" : "Tudo anotado"}
          </span>
          <ToolButton
            size="xs"
            variant="primary"
            icon={
              saving ? (
                <span className="loading loading-spinner loading-xs" />
              ) : (
                <Check />
              )
            }
            onClick={() => void save()}
            disabled={!dirty || saving || !takenAt}
          >
            Salvar
          </ToolButton>
        </>
      }
    >
      <div className="mb-4 flex items-center gap-3">
        <span className="w-16 shrink-0">
          {photo.url ? (
            <StageImage
              src={photo.url}
              alt=""
              frame="sticker"
              ratio="1/1"
              sizes="64px"
              unoptimized
            />
          ) : (
            <span className="grid aspect-square place-items-center rounded-2xl bg-base-200 text-base-content/40">
              <Camera className="size-5" />
            </span>
          )}
        </span>
        <div className="min-w-0">
          <ToolBadge tone="primary">Versão {number}</ToolBadge>
          <p className="qb-serif mt-1 truncate text-xl leading-tight">
            {title || `Versão ${number}`}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <Field label="Nome da versão">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            placeholder={`Versão ${number}`}
            className="input-sm"
          />
        </Field>
        <Field label="Data e hora">
          <Input
            type="datetime-local"
            value={takenAt}
            onChange={(e) => setTakenAt(e.target.value)}
            className="input-sm"
          />
        </Field>
        <Field
          label="Mudanças nesta versão"
          hint={`${notes.length}/4000 · Ctrl+Enter salva`}
        >
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                void save();
              }
            }}
            maxLength={4000}
            rows={5}
            placeholder="O que mudou no robô? Anexos, motores, sensores, programação…"
            className="qb-ruled resize-y"
          />
        </Field>
      </div>

      <FactList
        className="mt-3 text-sm [&>div]:py-2"
        items={[
          {
            label: "Registrada",
            value: `${fmtDate(photo.createdAt)} · ${fmtTime(photo.createdAt)}`,
          },
          {
            label: "Arquivo",
            value: (
              <span
                className="block max-w-[150px] truncate"
                title={photo.fileName}
              >
                {photo.fileName}
              </span>
            ),
          },
          { label: "Tamanho", value: formatBytes(photo.size) },
        ]}
      />
    </Panel>
  );
}

function DiagramDetails({
  diagram,
  href,
  onDelete,
}: {
  diagram: NotebookDiagramDTO;
  href: string;
  onDelete: () => void;
}) {
  const meta = DIAGRAM_META[diagram.kind];
  return (
    <Panel
      className="motion-safe:animate-rise"
      title="Detalhes do diagrama"
      icon={<Layers3 />}
      actions={
        <IconButton
          size="xs"
          label="Excluir diagrama"
          icon={<Trash2 />}
          className="hover:text-error"
          onClick={onDelete}
        />
      }
    >
      <div className="flex items-center gap-3">
        <span
          className="stage-noise grid size-14 shrink-0 place-items-center rounded-tl-xl rounded-br-xl text-white shadow-[3px_3px_0_0_var(--stage-shadow)]"
          style={{ background: meta.color }}
        >
          <DiagramIcon kind={diagram.kind} className="size-6" />
        </span>
        <div className="min-w-0">
          <ToolBadge>{meta.label}</ToolBadge>
          <p className="qb-serif mt-1 truncate text-xl leading-tight">
            {diagram.title}
          </p>
        </div>
      </div>
      <FactList
        className="mt-3 text-sm [&>div]:py-2"
        items={[
          { label: "Conteúdo", value: diagram.summary },
          ...(diagram.season
            ? [
                {
                  label: "Temporada",
                  value: seasonName(diagram.season) ?? diagram.season,
                },
              ]
            : []),
          {
            label: "Editado",
            value: `${fmtDate(diagram.updatedAt)} · ${fmtTime(diagram.updatedAt)}`,
          },
        ]}
      />
      <p className="qb-hand mt-3 text-base leading-snug text-base-content/55">
        {meta.description}
      </p>
      <DocCard
        className="mt-4"
        title="Abrir no editor"
        meta={meta.label}
        href={href}
        kind="link"
        label={DIAGRAM_CODE[diagram.kind]}
        color={meta.color}
      />
    </Panel>
  );
}
