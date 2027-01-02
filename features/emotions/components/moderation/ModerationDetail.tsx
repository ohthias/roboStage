"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check, ExternalLink, ImageOff, X } from "lucide-react";
import { cn } from "@robostage/stageui";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import {
  InlineAlert,
  Panel,
  Segmented,
  ToolButton,
  ToolDialog,
  ToolInput,
  ToolSelect,
  ToolSwitch,
} from "@robostage/stageui/tool/Tool";
import { useToast } from "@/components/providers/ToastContext";
import {
  confirmStoryRemoval,
  deleteStoryAsModerator,
  editStoryAsModerator,
  moderateStory,
  removeCoverAsModerator,
  resolveCorrectionRequest,
  saveModeratorNote,
} from "../../actions/moderation";
import { STORY_THEMES, eetHref, storyTheme } from "../../lib/content";
import {
  MODERATION_TRANSITIONS,
  STATUS_META,
  STORY_LIMITS,
  STORY_MODALITIES,
  canTransition,
  publicAuthor,
  roleLabel,
  type ModerationAction,
  type StoryInput,
} from "../../lib/story-rules";
import type { ModerationStoryDTO, StoryRequestDTO } from "../../types";
import { StatusPill } from "../StatusPill";
import { StoryBody } from "../StoryBody";
import { FINDING_LABEL, findPersonalData } from "@/features/trust/lib/data-guard";
import { ToolTextarea } from "@/components/kit";
import { NewTabNote } from "@/components/kit/TextLink";

const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const fmt = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : "—");

const EVENT_LABEL: Record<string, string> = {
  created: "Rascunho criado",
  submitted: "Enviado para análise",
  guardian_approved: "Autorizado pelo responsável",
  guardian_declined: "Não autorizado pelo responsável",
  guardian_revoked: "Autorização retirada pelo responsável",
  resubmitted: "Reenviado depois de ajustes",
  withdrawn: "Retirado pela pessoa autora",
  start_review: "Revisão iniciada",
  approve: "Aprovado",
  publish: "Publicado",
  unpublish: "Tirado do ar",
  reject: "Rejeitado",
  back_to_review: "Voltou para revisão",
  edited: "Editado pela moderação",
  cover_removed: "Imagem removida",
  removal_requested: "Remoção pedida",
  correction_requested: "Correção pedida",
  correction_done: "Correção feita",
  correction_declined: "Correção recusada",
};

/** Ordem dos botões de ação. */
const ACTIONS: ModerationAction[] = ["start_review", "approve", "publish", "back_to_review", "unpublish", "reject"];

type Dialog = { kind: "reject" } | { kind: "delete" } | { kind: "resolve"; request: StoryRequestDTO; status: "done" | "declined" } | null;

function CheckRow({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) {
  return (
    <li className="flex gap-2.5 py-1.5">
      <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", ok ? "bg-success text-success-content" : "bg-error text-error-content")}>
        {ok ? <Check size={12} aria-hidden /> : <X size={12} aria-hidden />}
      </span>
      <span className="text-sm">
        <span className="font-semibold">{label}</span>
        {detail && <span className="block text-xs text-base-content/55">{detail}</span>}
      </span>
    </li>
  );
}

export function ModerationDetail({ story }: { story: ModerationStoryDTO }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<"preview" | "edit">("preview");
  const [edit, setEdit] = useState<StoryInput>(story.input);
  const [editNote, setEditNote] = useState("");
  const [note, setNote] = useState(story.moderatorNote ?? "");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [text, setText] = useState("");
  const [dialogError, setDialogError] = useState<string>();

  const i = story.input;
  const locked = story.isOwn;
  const removal = Boolean(story.removalRequestedAt);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string, after?: () => void) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        addToast(res.error ?? "Não foi possível concluir.", "error");
        return;
      }
      addToast(success, "success");
      after?.();
      router.refresh();
    });

  const openDialog = (d: Dialog) => {
    setText("");
    setDialogError(undefined);
    setDialog(d);
  };

  const confirmDialog = () => {
    if (!dialog) return;
    if (text.trim().length < 10 && !(dialog.kind === "resolve" && dialog.status === "done")) {
      setDialogError("Escreva pelo menos 10 caracteres.");
      return;
    }
    if (dialog.kind === "reject") {
      act(() => moderateStory(story.id, "reject", { reason: text }), "Relato rejeitado. A pessoa autora foi avisada.", () => setDialog(null));
    } else if (dialog.kind === "delete") {
      act(() => deleteStoryAsModerator(story.id, text), "Relato excluído.", () => router.push(eetHref.moderation));
    } else {
      act(
        () => resolveCorrectionRequest(dialog.request.id, dialog.status, text),
        dialog.status === "done" ? "Correção marcada como feita." : "Pedido respondido.",
        () => setDialog(null),
      );
    }
  };

  const checks = [
    { ok: Boolean(story.consentAt), label: "Consentimento de publicação", detail: story.consentAt ? `Dado em ${fmt(story.consentAt)}` : "Não registrado" },
    { ok: i.thirdPartyAck, label: "Declarou não identificar terceiros", detail: "Confira o texto mesmo assim." },
    ...(i.isMinor
      ? [
          {
            ok: Boolean(story.guardianConsentAt && i.guardianName),
            label: "Menor de idade: autorização do responsável",
            detail: story.guardianConsentAt ? `${i.guardianName} · ${fmt(story.guardianConsentAt)}` : "Aguardando a resposta do responsável ao e-mail",
          },
        ]
      : []),
    ...(story.coverUrl ? [{ ok: Boolean(i.coverAlt), label: "Imagem com descrição", detail: i.coverAlt || "Sem descrição" }] : []),
  ];

  return (
    <PageShell width="xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={eetHref.moderation} className="inline-flex items-center gap-2 text-sm font-semibold text-base-content/60 hover:text-base-content">
          <ArrowLeft size={16} aria-hidden /> Fila de moderação
        </Link>
        {story.status === "published" && story.slug && !removal && (
          <Link href={eetHref.story(story.slug)} target="_blank" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            Ver no site <ExternalLink size={14} aria-hidden />
          <NewTabNote /></Link>
        )}
      </div>

      {locked && (
        <InlineAlert type="warning" title="Este relato é seu">
          Outra pessoa da moderação precisa analisá-lo.
        </InlineAlert>
      )}
      {removal && (
        <InlineAlert type="error" title={`Remoção pedida em ${fmt(story.removalRequestedAt)}`}>
          O relato já está fora do site e não pode voltar a ser publicado. Confirme a exclusão definitiva abaixo.
        </InlineAlert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={story.status} />
              {story.editedByModeration && <span className="text-xs text-base-content/55">editado pela moderação</span>}
            </div>
            <Segmented
              label="Modo"
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { value: "preview", label: "Como vai aparecer" },
                { value: "edit", label: "Editar", disabled: locked },
              ]}
            />
          </div>

          {mode === "preview" ? (
            <article className="rounded-lg border border-base-300 bg-base-100 p-6 sm:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-base-content/55">{storyTheme(i.theme || "").label}</p>
              <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{i.title}</h1>
              <p className="mt-4 font-bold">{publicAuthor({ anonymous: i.anonymous, displayName: i.displayName || null })}</p>
              <p className="text-sm text-base-content/60">
                {[roleLabel(i.role, i.roleOther), i.anonymous ? null : i.team, i.modality, i.season].filter(Boolean).join(" · ")}
              </p>
              {story.coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={story.coverUrl} alt={i.coverAlt} className="mt-8 max-h-96 w-full rounded-lg border border-base-300 object-cover" />
              )}
              <PersonalDataNote text={`${i.title}\n${i.body}`} />
              <StoryBody body={i.body} className="mt-8 text-base" />
            </article>
          ) : (
            <form
              className="space-y-4 rounded-lg border border-base-300 bg-base-100 p-5"
              onSubmit={(e) => {
                e.preventDefault();
                act(() => editStoryAsModerator(story.id, edit, editNote), "Alterações salvas.", () => setMode("preview"));
              }}
            >
              <InlineAlert type="info">
                A pessoa autora vê que o texto foi ajustado. Prefira mudanças mínimas: retirar dados pessoais, nomes de terceiros e erros que
                atrapalhem a leitura.
              </InlineAlert>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-base-content/70">Título</span>
                <ToolInput value={edit.title} maxLength={STORY_LIMITS.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-base-content/70">Texto</span>
                <ToolTextarea
                  value={edit.body}
                  onChange={(e) => setEdit({ ...edit, body: e.target.value.slice(0, STORY_LIMITS.body) })}
                  rows={18}
                  className="w-full font-mono text-sm leading-6"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-base-content/70">Tema</span>
                  <ToolSelect value={edit.theme} onChange={(e) => setEdit({ ...edit, theme: e.target.value as StoryInput["theme"] })}>
                    {STORY_THEMES.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </ToolSelect>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-base-content/70">Modalidade</span>
                  <ToolSelect value={edit.modality} onChange={(e) => setEdit({ ...edit, modality: e.target.value })}>
                    <option value="">Não informar</option>
                    {STORY_MODALITIES.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </ToolSelect>
                </label>
                {!story.input.anonymous && (
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-base-content/70">Nome público</span>
                    <ToolInput value={edit.displayName} onChange={(e) => setEdit({ ...edit, displayName: e.target.value })} />
                  </label>
                )}
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-base-content/70">Equipe</span>
                  <ToolInput value={edit.team} onChange={(e) => setEdit({ ...edit, team: e.target.value })} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-base-content/70">Temporada</span>
                  <ToolInput value={edit.season} onChange={(e) => setEdit({ ...edit, season: e.target.value })} />
                </label>
                {story.coverUrl && (
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-base-content/70">Descrição da imagem</span>
                    <ToolInput value={edit.coverAlt} onChange={(e) => setEdit({ ...edit, coverAlt: e.target.value })} />
                  </label>
                )}
              </div>
              {!story.input.anonymous && (
                <ToolSwitch label="Publicar como anônimo (não dá para desfazer pela moderação)" checked={edit.anonymous} onChange={(v) => setEdit({ ...edit, anonymous: v })} />
              )}
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-base-content/70">O que mudou (fica no histórico)</span>
                <ToolInput value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="Ex.: retirei o nome da escola" />
              </label>
              <div className="flex justify-end gap-2">
                <ToolButton type="button" variant="ghost" onClick={() => { setEdit(story.input); setMode("preview"); }}>
                  Descartar
                </ToolButton>
                <ToolButton type="submit" variant="primary" disabled={pending}>
                  Salvar alterações
                </ToolButton>
              </div>
            </form>
          )}
        </div>

        <div className="space-y-4">
          <Panel title="Decisão">
            <p className="text-sm text-base-content/65">{STATUS_META[story.status].label}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {ACTIONS.filter((a) => canTransition(a, story.status)).map((a) => {
                const disabled =
                  pending || (locked && a !== "unpublish") || (removal && (a === "approve" || a === "publish" || a === "back_to_review"));
                return (
                  <ToolButton
                    key={a}
                    size="sm"
                    variant={a === "reject" ? "danger" : a === "publish" || a === "approve" || a === "start_review" ? "primary" : "outline"}
                    disabled={disabled}
                    onClick={() =>
                      a === "reject"
                        ? openDialog({ kind: "reject" })
                        : act(() => moderateStory(story.id, a), `${MODERATION_TRANSITIONS[a].label}: feito.`)
                    }
                  >
                    {MODERATION_TRANSITIONS[a].label}
                  </ToolButton>
                );
              })}
            </div>
            {story.rejectionReason && story.status === "rejected" && (
              <p className="mt-3 rounded-md bg-base-200 p-2.5 text-xs leading-5">
                <span className="font-semibold">Motivo enviado: </span>
                {story.rejectionReason}
              </p>
            )}
          </Panel>

          <Panel title="Antes de aprovar">
            <ul>
              {checks.map((c) => (
                <CheckRow key={c.label} {...c} />
              ))}
            </ul>
            <p className="mt-2 text-xs leading-5 text-base-content/55">
              Leia procurando nomes completos, escolas, fotos de outras pessoas e qualquer sinal de risco. Se a história indicar que alguém
              está em perigo, siga o protocolo de cuidado da equipe antes de qualquer decisão editorial.
            </p>
            {story.coverUrl && (
              <ToolButton size="xs" variant="ghost" className="mt-2" icon={<ImageOff size={13} />} disabled={pending || locked} onClick={() => act(() => removeCoverAsModerator(story.id), "Imagem removida.")}>
                Remover imagem
              </ToolButton>
            )}
          </Panel>

          <Panel title="Dados internos">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-base-content/60">Conta</dt>
                <dd className="text-right font-semibold">{story.accountName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-base-content/60">Enviado</dt>
                <dd>{fmt(story.submittedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-base-content/60">Publicado</dt>
                <dd>{fmt(story.publishedAt)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-base-content/50">O nome da conta não aparece no site. E-mails não são mostrados nem aqui.</p>
            <label className="mt-4 block space-y-1">
              <span className="text-xs font-semibold text-base-content/70">Nota interna</span>
              <ToolTextarea
                value={note}
                maxLength={STORY_LIMITS.moderatorNote}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="w-full"
                placeholder="Só a moderação vê."
              />
            </label>
            <ToolButton size="xs" variant="outline" className="mt-2" disabled={pending || note === (story.moderatorNote ?? "")} onClick={() => act(() => saveModeratorNote(story.id, note), "Nota salva.")}>
              Salvar nota
            </ToolButton>
          </Panel>

          {(story.requests.length > 0 || removal) && (
            <Panel title="Pedidos da pessoa autora">
              <ul className="space-y-3">
                {story.requests.map((r) => (
                  <li key={r.id} className="rounded-md border border-base-300 p-3 text-sm">
                    <p className="font-semibold">
                      {r.kind === "removal" ? "Remoção" : "Correção"} · {fmt(r.createdAt)}
                      <span className="ml-2 text-xs font-normal text-base-content/55">{r.status === "open" ? "aberto" : r.status === "done" ? "feito" : "recusado"}</span>
                    </p>
                    {r.message && <p className="mt-1 whitespace-pre-line text-base-content/75">{r.message}</p>}
                    {r.response && <p className="mt-1 text-xs text-base-content/60">Resposta: {r.response}</p>}
                    {r.status === "open" && r.kind === "correction" && (
                      <div className="mt-2 flex gap-2">
                        <ToolButton size="xs" variant="primary" disabled={pending} onClick={() => openDialog({ kind: "resolve", request: r, status: "done" })}>
                          Marcar como feita
                        </ToolButton>
                        <ToolButton size="xs" variant="ghost" disabled={pending} onClick={() => openDialog({ kind: "resolve", request: r, status: "declined" })}>
                          Recusar
                        </ToolButton>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {removal && (
                <ToolButton
                  size="sm"
                  variant="danger"
                  className="mt-3"
                  disabled={pending}
                  onClick={() => act(() => confirmStoryRemoval(story.id), "Relato excluído de vez.", () => router.push(eetHref.moderation))}
                >
                  Confirmar exclusão definitiva
                </ToolButton>
              )}
            </Panel>
          )}

          <Panel title="Histórico" collapsible defaultOpen={false}>
            <ol className="space-y-2 text-sm">
              {story.events.map((e) => (
                <li key={e.id} className="border-l-2 border-base-300 pl-3">
                  <p className="font-semibold">{EVENT_LABEL[e.action] ?? e.action}</p>
                  <p className="text-xs text-base-content/55">
                    {fmt(e.createdAt)}
                    {e.actor && ` · ${e.actor}`}
                  </p>
                  {e.note && <p className="mt-0.5 text-xs text-base-content/70">{e.note}</p>}
                </li>
              ))}
            </ol>
          </Panel>

          {!locked && (
            <ToolButton size="xs" variant="ghost" className="text-error" disabled={pending} onClick={() => openDialog({ kind: "delete" })}>
              Excluir relato (spam ou fora do propósito)
            </ToolButton>
          )}
          <Link href={eetHref.about} target="_blank" className="flex items-center gap-1 text-xs text-base-content/55 hover:text-base-content">
            Regras de privacidade da iniciativa <ArrowUpRight size={12} aria-hidden />
          <NewTabNote /></Link>
        </div>
      </div>

      <ToolDialog
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        size="sm"
        title={
          dialog?.kind === "reject"
            ? "Rejeitar relato"
            : dialog?.kind === "delete"
              ? "Excluir relato"
              : dialog?.kind === "resolve" && dialog.status === "done"
                ? "Correção feita"
                : "Recusar correção"
        }
        description={
          dialog?.kind === "reject"
            ? "A pessoa autora vê este motivo e pode ajustar e reenviar. Escreva com cuidado e sem julgamento."
            : dialog?.kind === "delete"
              ? "Apaga o texto, a imagem e o histórico. A pessoa autora recebe o motivo."
              : "A resposta aparece para a pessoa autora em Meus relatos."
        }
        footer={
          <>
            <ToolButton variant="ghost" onClick={() => setDialog(null)}>
              Cancelar
            </ToolButton>
            <ToolButton variant={dialog?.kind === "resolve" ? "primary" : "danger"} disabled={pending} onClick={confirmDialog}>
              Confirmar
            </ToolButton>
          </>
        }
      >
        <ToolTextarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          data-autofocus
          aria-label="Mensagem"
          aria-invalid={Boolean(dialogError)}
          className="w-full"
          placeholder={dialog?.kind === "reject" ? "Ex.: O texto cita o nome completo de um colega. Pode trocar por um apelido?" : ""}
        />
        {dialogError && <p className="mt-1 text-xs font-semibold text-error">{dialogError}</p>}
      </ToolDialog>
    </PageShell>
  );
}

/** Data Guard na moderação: dados pessoais que o texto parece ter, antes de publicar. */
function PersonalDataNote({ text }: { text: string }) {
  const found = findPersonalData(text);
  if (!found.length) return null;
  return (
    <p role="note" className="mt-6 rounded-md border border-warning bg-warning/10 p-3 text-sm leading-6">
      <strong>Confira antes de publicar.</strong> O texto parece ter {found.map((f) => `${FINDING_LABEL[f.kind].toLowerCase()} (${f.sample})`).join(", ")}.
    </p>
  );
}
