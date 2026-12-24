"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "@robostage/stageui/core/StageLink";
import { ArrowUpRight, LogIn, PenLine, ShieldCheck } from "lucide-react";
import { Button, ButtonLink, Field, Modal, Textarea, useConfirm } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { deleteStory, requestStoryChange, withdrawStory } from "../actions/stories";
import { eetHref, storyTheme } from "../lib/content";
import { AUTHOR_CAN, STATUS_META, STORY_LIMITS } from "../lib/story-rules";
import type { AuthorStoryDTO } from "../types";
import { PageIntro } from "./PageIntro";
import { formatStoryDate } from "./StoryCard";
import { StatusPill } from "./StatusPill";
import { signInHref } from "./signin";

type RequestDraft = { story: AuthorStoryDTO; kind: "correction" | "removal" };

/** Painel da pessoa autora: status de cada relato e o que dá para fazer em cada um. */
export function MyStoriesView({ signedIn, stories, moderator }: { signedIn: boolean; stories: AuthorStoryDTO[]; moderator: boolean }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { addToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [request, setRequest] = useState<RequestDraft | null>(null);
  const [message, setMessage] = useState("");
  const [requestError, setRequestError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) return addToast(res.error ?? "Não foi possível concluir.", "error");
      addToast(success, "success");
      router.refresh();
    });

  const sendRequest = async () => {
    if (!request) return;
    if (request.kind === "correction" && message.trim().length < 10) {
      setRequestError("Conte o que precisa ser corrigido.");
      return;
    }
    setBusy(true);
    const res = await requestStoryChange(request.story.id, request.kind, message);
    setBusy(false);
    if (!res.ok) return setRequestError(res.error);
    addToast(request.kind === "removal" ? "Pedido registrado. O relato já saiu do site." : "Pedido de correção enviado.", "success");
    setRequest(null);
    router.refresh();
  };

  if (!signedIn) {
    return (
      <>
        <PageIntro label="Meus relatos" title="Seus relatos ficam" highlight="com você." />
        <section className="px-6 py-16">
          <div className="mx-auto max-w-3xl rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 p-8">
            <p className="text-xl font-black">Entre para ver seus relatos</p>
            <p className="mt-2 leading-7 text-base-content/70">Aqui você acompanha a análise, edita rascunhos e pede correção ou remoção.</p>
            <ButtonLink href={signInHref(eetHref.myStories)} tone="primary" className="mt-6" iconLeft={<LogIn size={16} aria-hidden />}>
              Entrar
            </ButtonLink>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageIntro
        label="Meus relatos"
        title="Seus relatos ficam"
        highlight="com você."
        lead="Acompanhe a análise de cada história, continue rascunhos e peça correção ou remoção quando quiser. Pedir remoção tira o relato do site na hora."
        aside={
          <div className="flex flex-col items-start gap-3">
            <ButtonLink href={eetHref.submit} tone="primary" iconLeft={<PenLine size={16} aria-hidden />}>
              Escrever novo relato
            </ButtonLink>
            {moderator && (
              <ButtonLink href={eetHref.moderation} tone="outline" iconLeft={<ShieldCheck size={16} aria-hidden />}>
                Moderação
              </ButtonLink>
            )}
          </div>
        }
      />

      <section aria-label="Lista dos seus relatos" className="px-6 py-14 sm:py-20">
        <div className="mx-auto max-w-5xl">
          {stories.length === 0 ? (
            <div className="stage-paper rounded-tl-[2rem] rounded-br-[2rem] border border-dashed border-base-content/25 bg-base-200/40 px-8 py-14 text-center">
              <p className="text-2xl font-black tracking-tight">Você ainda não escreveu nenhum relato.</p>
              <p className="mx-auto mt-3 max-w-md leading-7 text-base-content/65">
                Quando começar, o rascunho fica salvo aqui, visível só para você, até você decidir enviar.
              </p>
              <ButtonLink href={eetHref.submit} tone="primary" className="mt-8" iconLeft={<PenLine size={16} aria-hidden />}>
                Começar a escrever
              </ButtonLink>
            </div>
          ) : (
            <ul className="space-y-5" aria-busy={pending}>
              {stories.map((s) => {
                const openReqs = s.requests.filter((r) => r.status === "open");
                const answered = s.requests.filter((r) => r.status !== "open" && r.response);
                return (
                  <li key={s.id} className="stage-paper rounded-tl-[1.75rem] rounded-br-[1.75rem] border border-base-300 bg-base-100 p-6 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill status={s.status} />
                          {s.removalRequested && <span className="text-xs font-bold text-primary">Remoção pedida · fora do site</span>}
                          <span className="text-xs text-base-content/55">{storyTheme(s.theme).label}</span>
                        </div>
                        <h2 className="mt-3 text-2xl font-black leading-tight tracking-tight">{s.title}</h2>
                        <p className="mt-1 text-sm text-base-content/60">
                          {s.wordCount} palavras · atualizado em {formatStoryDate(s.updatedAt)}
                          {s.publishedAt && ` · publicado em ${formatStoryDate(s.publishedAt)}`}
                        </p>
                      </div>
                      {s.status === "published" && s.slug && !s.removalRequested && (
                        <Link href={eetHref.story(s.slug)} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
                          Ver no site <ArrowUpRight size={14} aria-hidden />
                        </Link>
                      )}
                    </div>

                    <p className="mt-4 text-sm leading-6 text-base-content/70">{STATUS_META[s.status].author}</p>
                    {s.waitingGuardian && (
                      <p className="mt-2 text-sm font-semibold leading-6">
                        Aguardando a autorização do seu responsável, por e-mail. O link vale por 14 dias. Se ele não recebeu, volte o relato para rascunho e
                        envie de novo.
                      </p>
                    )}
                    {s.rejectionReason && (
                      <div className="mt-3 rounded-tl-xl rounded-br-xl border-l-4 border-primary bg-primary/5 p-4 text-sm leading-6">
                        <span className="font-bold">Motivo: </span>
                        {s.rejectionReason}
                      </div>
                    )}
                    {s.editedByModeration && (
                      <p className="mt-3 text-sm text-base-content/65">A moderação fez ajustes no texto antes de publicar.</p>
                    )}
                    {openReqs.map((r) => (
                      <p key={r.id} className="mt-3 text-sm text-base-content/65">
                        {r.kind === "removal" ? "Pedido de remoção" : "Pedido de correção"} enviado em {formatStoryDate(r.createdAt)} · aguardando a
                        moderação.
                      </p>
                    ))}
                    {answered.map((r) => (
                      <p key={r.id} className="mt-3 rounded-tl-xl rounded-br-xl bg-base-200/70 p-3 text-sm leading-6">
                        <span className="font-bold">{r.status === "done" ? "Correção feita" : "Correção não feita"}: </span>
                        {r.response}
                      </p>
                    ))}

                    <div className="mt-5 flex flex-wrap gap-2 border-t border-dashed border-base-300 pt-4">
                      {AUTHOR_CAN.edit(s.status) && (
                        <ButtonLink href={eetHref.edit(s.id)} tone="ink" size="sm" iconLeft={<PenLine size={14} aria-hidden />}>
                          {s.status === "rejected" ? "Ajustar e reenviar" : "Continuar escrevendo"}
                        </ButtonLink>
                      )}
                      {AUTHOR_CAN.withdraw(s.status) && (
                        <Button
                          tone="outline"
                          size="sm"
                          disabled={pending}
                          onClick={() => run(() => withdrawStory(s.id), "O relato voltou para rascunho.")}
                        >
                          Voltar para rascunho
                        </Button>
                      )}
                      {AUTHOR_CAN.request(s.status) && (
                        <Button
                          tone="outline"
                          size="sm"
                          disabled={pending}
                          onClick={() => {
                            setMessage("");
                            setRequestError(undefined);
                            setRequest({ story: s, kind: "correction" });
                          }}
                        >
                          Pedir correção
                        </Button>
                      )}
                      {AUTHOR_CAN.request(s.status) && !s.removalRequested && (
                        <Button
                          tone="ghost"
                          size="sm"
                          className="text-primary"
                          disabled={pending}
                          onClick={() => {
                            setMessage("");
                            setRequestError(undefined);
                            setRequest({ story: s, kind: "removal" });
                          }}
                        >
                          Pedir remoção
                        </Button>
                      )}
                      {AUTHOR_CAN.delete(s.status) && (
                        <Button
                          tone="ghost"
                          size="sm"
                          className="text-primary"
                          disabled={pending}
                          onClick={async () => {
                            const ok = await confirm({
                              title: "Excluir este relato?",
                              message: "O texto e a imagem serão apagados de vez. Não dá para desfazer.",
                              intent: "danger",
                              confirmLabel: "Excluir",
                            });
                            if (ok) run(() => deleteStory(s.id), "Relato excluído.");
                          }}
                        >
                          Excluir
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <Modal
        open={Boolean(request)}
        onClose={() => setRequest(null)}
        title={request?.kind === "removal" ? "Pedir remoção" : "Pedir correção"}
        description={
          request?.kind === "removal"
            ? "O relato sai do site agora e não volta a ser publicado. Depois, a equipe apaga o texto e a imagem de vez."
            : "Conte o que precisa mudar. A equipe ajusta e avisa você no painel."
        }
        size="sm"
        sticker={false}
        footer={
          <>
            <Button tone="ghost" onClick={() => setRequest(null)}>
              Cancelar
            </Button>
            <Button tone="primary" loading={busy} onClick={sendRequest}>
              {request?.kind === "removal" ? "Remover do site" : "Enviar pedido"}
            </Button>
          </>
        }
      >
        <Field
          label={request?.kind === "removal" ? "Quer contar o motivo? (opcional)" : "O que precisa ser corrigido"}
          error={requestError}
        >
          <Textarea
            rows={5}
            value={message}
            maxLength={STORY_LIMITS.requestMessage}
            onChange={(e) => setMessage(e.target.value)}
            data-autofocus
            aria-invalid={Boolean(requestError)}
          />
        </Field>
      </Modal>
    </>
  );
}
