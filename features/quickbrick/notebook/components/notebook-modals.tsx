"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, CalendarClock, ImagePlus, Plus, Tag } from "lucide-react";
import { DialogNote, FieldGroup, FormDialog, OptionCard } from "@robostage/stageui/core/FormDialog";
import { Field, Input, Select, Stepper, Textarea } from "@robostage/stageui/core/Form";
import { StageImage } from "@robostage/stageui/core/Media";
import { FactList } from "@robostage/stageui/core/Typography";
import { ToolBadge, ToolDialog, ToolButton } from "@robostage/stageui/tool/Tool";
import { formatBytes } from "@/lib/format";
import {
  confirmPhotoUpload,
  createDiagram,
  requestPhotoUpload,
} from "@/features/quickbrick/shared/actions";
import {
  DIAGRAM_GROUPS,
  DIAGRAM_META,
  type DiagramGroup,
  type DiagramKind,
  type NotebookPhotoDTO,
  type QuickbrickProfile,
} from "@/features/quickbrick/notebook/lib/notebook";
import {
  PROFILE_DIAGRAMS,
  PROFILE_LABEL,
  isExclusiveDiagram,
  seasonForProfile,
  seasonsFor,
} from "@/features/quickbrick/notebook/lib/notebook-profiles";
import { DiagramIcon } from "./diagram-icon";
import { fmtDelta, fmtFull, putToSignedUrl, toLocalInput } from "./upload";
import { ToolProgress, ToolSpinner } from "@/components/kit";

// ---------------------------------------------------------------------------
// Nova versão (foto + data/hora + observações)
// ---------------------------------------------------------------------------

export function PhotoUploadModal({
  notebookId,
  file,
  versionNumber,
  onClose,
  onUploaded,
}: {
  notebookId: string;
  file: File | null;
  versionNumber: number;
  onClose: () => void;
  onUploaded: (photo: NotebookPhotoDTO) => void;
}) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  // O pai monta o modal com `key` por arquivo, então o estado nasce limpo.
  // A data sugerida é a de modificação do arquivo (normalmente a da foto).
  const [title, setTitle] = useState(`Versão ${versionNumber}`);
  const [notes, setNotes] = useState("");
  const [takenAt, setTakenAt] = useState(() => toLocalInput(new Date(file?.lastModified || Date.now())));
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = progress !== null;

  const submit = async () => {
    if (!file) return;
    setError(null);
    setProgress(0);
    try {
      const req = await requestPhotoUpload(notebookId, { fileName: file.name, contentType: file.type, size: file.size });
      if (!req.ok) throw new Error(req.error);
      await putToSignedUrl(req.data.uploadUrl, file, setProgress);
      const done = await confirmPhotoUpload(notebookId, {
        key: req.data.key,
        fileName: file.name,
        contentType: file.type,
        title,
        notes,
        takenAt: new Date(takenAt).toISOString(),
      });
      if (!done.ok) throw new Error(done.error);
      onUploaded(done.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao enviar a foto.");
      setProgress(null);
    }
  };

  return (
    <FormDialog
      open={Boolean(file)}
      onClose={onClose}
      eyebrow={`QuickBrick · Versão ${versionNumber}`}
      title="Nova versão do robô"
      description="A foto fica salva com data e hora. Anote o que mudou desde a versão anterior."
      size="lg"
      busy={busy}
      onSubmit={() => void submit()}
      footer={
        <>
          <span className="text-xs text-base-content/50">{file ? `${file.name} · ${formatBytes(file.size)}` : ""}</span>
          <div className="flex gap-2">
            <ToolButton type="button" variant="ghost" size="md" onClick={onClose} disabled={busy}>
              Cancelar
            </ToolButton>
            <ToolButton type="submit" variant="primary" size="md" className="gap-2" disabled={busy || !takenAt}>
              {busy ? <ToolSpinner /> : <ImagePlus className="size-4" />}
              Salvar versão
            </ToolButton>
          </div>
        </>
      }
    >
      <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
        <div className="self-start px-2 pt-2">
          {preview && (
            <StageImage
              src={preview}
              alt="Pré-visualização"
              frame="polaroid"
              ratio="1/1"
              tape
              tilt={-2}
              badge={`v${versionNumber}`}
              caption={title || `Versão ${versionNumber}`}
              sizes="200px"
              unoptimized
            />
          )}
        </div>

        <div className="space-y-4">
          <Field label="Nome da versão">
            <Input
              icon={<Tag size={16} />}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              disabled={busy}
            />
          </Field>
          <Field label="Data e hora" hint="Sugerimos a data do arquivo — normalmente a da foto.">
            <Input
              icon={<CalendarClock size={16} />}
              type="datetime-local"
              value={takenAt}
              onChange={(e) => setTakenAt(e.target.value)}
              required
              disabled={busy}
            />
          </Field>
          <Field label="Mudanças nesta versão (opcional)" hint={`${notes.length}/4000`}>
            <Textarea
              className="qb-ruled min-h-28"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={4000}
              placeholder="Ex.: troquei a garra por um anexo passivo, motor C mais baixo…"
              disabled={busy}
            />
          </Field>

          {progress !== null && (
            <div className="flex items-center gap-3 text-xs font-semibold">
              <ToolProgress className="flex-1" value={Math.round(progress * 100)} max={100} />
              {Math.round(progress * 100)}%
            </div>
          )}
          {error && <DialogNote tone="error">{error}</DialogNote>}
        </div>
      </div>
    </FormDialog>
  );
}

// ---------------------------------------------------------------------------
// Novo diagrama
// ---------------------------------------------------------------------------

export function NewDiagramModal({
  open,
  notebookId,
  profile,
  defaultSeason,
  onClose,
}: {
  open: boolean;
  notebookId: string;
  /** Perfil do Studio da liga do caderno: decide as ferramentas oferecidas. */
  profile: QuickbrickProfile | null;
  defaultSeason: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const kinds = PROFILE_DIAGRAMS[profile ?? "geral"];
  const [kind, setKind] = useState<DiagramKind>(kinds[0]);
  const [title, setTitle] = useState("");
  const [season, setSeason] = useState(() => seasonForProfile(defaultSeason, profile));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const meta = DIAGRAM_META[kind];

  const submit = () => {
    setError(null);
    start(async () => {
      const res = await createDiagram(notebookId, { kind, title, season });
      if (!res.ok) return setError(res.error);
      router.push(`/dashboard/quickbrick/${notebookId}/diagramas/${res.data.id}`);
    });
  };

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Novo diagrama"
      description={
        "Fica salvo no caderno e vira bloco nos Documentos. Vários já abrem com um exemplo para editar."
      }
      size="lg"
      busy={pending}
      onSubmit={submit}
      footer={
        <>
          <span />
          <div className="flex gap-2">
            <ToolButton type="button" variant="ghost" size="md" onClick={onClose} disabled={pending}>
              Cancelar
            </ToolButton>
            <ToolButton type="submit" variant="primary" size="md" className="gap-2" disabled={pending}>
              {pending ? <ToolSpinner /> : <Plus size={16} />}
              Criar e abrir
            </ToolButton>
          </div>
        </>
      }
    >
      {(Object.keys(DIAGRAM_GROUPS) as DiagramGroup[]).map((g) => {
        const list = kinds.filter((k) => DIAGRAM_META[k].group === g);
        return (
          list.length > 0 && (
            <FieldGroup key={g} legend={DIAGRAM_GROUPS[g]}>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={DIAGRAM_GROUPS[g]}>
                {list.map((k) => {
                  const m = DIAGRAM_META[k];
                  return (
                    <OptionCard
                      key={k}
                      active={k === kind}
                      onClick={() => setKind(k)}
                      color={m.color}
                      icon={<DiagramIcon kind={k} className="size-4" />}
                      title={m.label}
                      badge={profile && isExclusiveDiagram(k, profile) ? `Só ${PROFILE_LABEL[profile]}` : undefined}
                      description={m.description}
                    />
                  );
                })}
              </div>
            </FieldGroup>
          )
        );
      })}

      <div className={`grid gap-4 ${meta.needsSeason ? "sm:grid-cols-2" : ""}`}>
        <Field label="Título (opcional)" hint={`Se ficar vazio, usamos “${meta.label}”.`}>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            placeholder={meta.label}
          />
        </Field>
        {meta.needsSeason && (
          <Field label="Temporada">
            <Select value={season} onChange={(e) => setSeason(e.target.value)}>
              {seasonsFor(profile).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>

      {error && <DialogNote tone="error">{error}</DialogNote>}
    </FormDialog>
  );
}

// ---------------------------------------------------------------------------
// Comparar versões
// ---------------------------------------------------------------------------
// Comparar versões
// ---------------------------------------------------------------------------

export function CompareModal({
  open,
  photos,
  initial,
  onClose,
}: {
  open: boolean;
  photos: NotebookPhotoDTO[];
  initial: [string | null, string | null];
  onClose: () => void;
}) {
  // Montado só quando aberto: o par inicial vale para esta abertura.
  const indexOf = (id: string | null) => Math.max(0, photos.findIndex((p) => p.id === id));
  const [leftIdx, setLeftIdx] = useState(() => indexOf(initial[0]));
  const [rightIdx, setRightIdx] = useState(() => indexOf(initial[1]));

  const left = photos[leftIdx] ?? null;
  const right = photos[rightIdx] ?? null;

  return (
    <ToolDialog open={open} onClose={onClose} title="Comparar versões" description="Escolha as versões com − e + para ver fotos e anotações lado a lado." size="lg">
      <div className="grid items-start gap-4 pb-2 sm:grid-cols-[1fr_auto_1fr]">
        <CompareSide photos={photos} index={leftIdx} onChange={setLeftIdx} />
        <div className="hidden flex-col items-center gap-1 self-center text-base-content/50 sm:flex">
          <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-content">
            <ArrowLeftRight className="size-4" />
          </span>
          {left && right && <span className="qb-hand text-sm">{fmtDelta(left.takenAt, right.takenAt)}</span>}
        </div>
        <CompareSide photos={photos} index={rightIdx} onChange={setRightIdx} />
      </div>
    </ToolDialog>
  );
}

function CompareSide({ photos, index, onChange }: { photos: NotebookPhotoDTO[]; index: number; onChange: (i: number) => void }) {
  const photo = photos[index];
  if (!photo) return null;
  const name = photo.title || `Versão ${index + 1}`;
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <ToolBadge tone="primary">v{index + 1}</ToolBadge>
          <p className="mt-1 truncate text-sm font-bold">{name}</p>
        </div>
        <Stepper label="Versão para comparar" value={index + 1} min={1} max={photos.length} onChange={(v) => onChange(v - 1)} />
      </div>
      {photo.url ? (
        <StageImage src={photo.url} alt={name} frame="plain" ratio="4/3" sizes="(min-width: 640px) 320px, 90vw" unoptimized imgClassName="object-contain" />
      ) : (
        <div className="grid aspect-[4/3] place-items-center rounded-2xl bg-base-200 text-xs text-base-content/50">Foto indisponível</div>
      )}
      <FactList className="text-sm [&>div]:py-1.5" items={[{ label: "Data", value: fmtFull(photo.takenAt) }, { label: "Tamanho", value: formatBytes(photo.size) }]} />
      <p className="qb-ruled min-h-24 whitespace-pre-wrap rounded-lg border border-base-300 px-3 text-sm">{photo.notes || "Sem observações."}</p>
    </div>
  );
}
