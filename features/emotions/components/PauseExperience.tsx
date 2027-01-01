"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Lock, LogIn, Plus, Trash2 } from "lucide-react";
import { Button, ButtonLink, cn, useConfirm } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { deleteAllReflections, deleteReflection, saveReflection } from "../actions/reflections";
import { FEELING_WORDS, REFLECTION_PROMPTS, eetHref, findPrompt } from "../lib/content";
import type { ReflectionDTO } from "../types";
import { signInHref } from "./signin";

const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const BODY_MAX = 10000;

type Draft = { id: string | null; promptKey: string | null; feelings: string[]; body: string };
const EMPTY: Draft = { id: null, promptKey: null, feelings: [], body: "" };

/**
 * E. Pausa para sentir. Escrita simples e privada: só a própria pessoa lê o
 * que salva aqui. Sem login dá para escrever, mas nada é guardado.
 */
export function PauseExperience({
  signedIn,
  initialPrompt,
  initialReflections,
}: {
  signedIn: boolean;
  initialPrompt: string | null;
  initialReflections: ReflectionDTO[];
}) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [reflections, setReflections] = useState(initialReflections);
  const [draft, setDraft] = useState<Draft>({ ...EMPTY, promptKey: findPrompt(initialPrompt) ? initialPrompt : REFLECTION_PROMPTS[0].key });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // Pergunta de um tema (vinda da página do tema) entra no topo da lista.
  const prompts = useMemo(() => {
    const extra = initialPrompt && !REFLECTION_PROMPTS.some((p) => p.key === initialPrompt) ? findPrompt(initialPrompt) : undefined;
    return extra ? [extra, ...REFLECTION_PROMPTS] : [...REFLECTION_PROMPTS];
  }, [initialPrompt]);

  const prompt = findPrompt(draft.promptKey);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const update = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    setJustSaved(false);
  };

  const toggleFeeling = (f: string) =>
    update({ feelings: draft.feelings.includes(f) ? draft.feelings.filter((x) => x !== f) : [...draft.feelings, f] });

  const onSave = async () => {
    if (!draft.body.trim() && draft.feelings.length === 0) {
      addToast("Escreva algo ou escolha ao menos uma palavra.", "info");
      return;
    }
    setSaving(true);
    const res = await saveReflection(draft.id, { promptKey: draft.promptKey, feelings: draft.feelings, body: draft.body });
    setSaving(false);
    if (!res.ok) return addToast(res.error, "error");
    setReflections((list) => [res.data, ...list.filter((r) => r.id !== res.data.id)]);
    setDraft((d) => ({ ...d, id: res.data.id }));
    setDirty(false);
    setJustSaved(true);
  };

  const onNew = () => {
    setDraft({ ...EMPTY, promptKey: REFLECTION_PROMPTS[0].key });
    setDirty(false);
    setJustSaved(false);
  };

  const onOpen = (r: ReflectionDTO) => {
    setDraft({ id: r.id, promptKey: r.promptKey, feelings: r.feelings, body: r.body });
    setDirty(false);
    setJustSaved(false);
    document.getElementById("pausa-escrita")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onDelete = async (r: ReflectionDTO) => {
    const ok = await confirm({ title: "Apagar esta reflexão?", message: "Ela será apagada de vez.", intent: "danger", confirmLabel: "Apagar" });
    if (!ok) return;
    const res = await deleteReflection(r.id);
    if (!res.ok) return addToast(res.error, "error");
    setReflections((list) => list.filter((x) => x.id !== r.id));
    if (draft.id === r.id) onNew();
  };

  const onDeleteAll = async () => {
    const ok = await confirm({
      title: "Apagar todas as reflexões?",
      message: "Tudo o que você escreveu na Pausa para sentir será apagado de vez.",
      intent: "danger",
      confirmLabel: "Apagar tudo",
      requireText: "APAGAR",
    });
    if (!ok) return;
    const res = await deleteAllReflections();
    if (!res.ok) return addToast(res.error, "error");
    setReflections([]);
    onNew();
    addToast("Reflexões apagadas.", "success");
  };

  return (
    <div className="grid gap-14 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
      <div id="pausa-escrita" className="min-w-0 scroll-mt-36 space-y-12">
        <div>
          <h2 className="stage-display text-3xl">Escolha uma pergunta</h2>
          <div role="radiogroup" aria-label="Pergunta" className="mt-5 grid gap-2 sm:grid-cols-2">
            {prompts.map((p) => {
              const active = draft.promptKey === p.key;
              return (
                <label
                  key={p.key}
                  className={cn(
                    "flex cursor-pointer flex-col gap-1 rounded-tl-xl rounded-br-xl border p-4 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                    active ? "border-base-content bg-base-content text-base-100" : "border-base-300 bg-base-100 hover:border-base-content",
                  )}
                >
                  <input type="radio" name="prompt" className="sr-only" checked={active} onChange={() => update({ promptKey: p.key })} />
                  <span className="text-lg font-bold leading-snug">{p.text}</span>
                </label>
              );
            })}
            <label
              className={cn(
                "flex cursor-pointer items-center rounded-tl-xl rounded-br-xl border border-dashed p-4 font-bold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                draft.promptKey === null ? "border-base-content bg-base-200" : "border-base-300 hover:border-base-content",
              )}
            >
              <input type="radio" name="prompt" className="sr-only" checked={draft.promptKey === null} onChange={() => update({ promptKey: null })} />
              Escrever livremente
            </label>
          </div>
        </div>

        <div>
          <h2 className="stage-display text-3xl">Dê nome ao que você sente</h2>
          <p className="mt-1 text-sm text-base-content/85">Opcional. Escolha quantas quiser, inclusive as que parecem não combinar.</p>
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Palavras para o que sente">
            {FEELING_WORDS.map((f) => {
              const on = draft.feelings.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleFeeling(f)}
                  className={cn(
                    "min-h-11 cursor-pointer rounded-tl-xl rounded-br-xl border-2 px-3.5 text-base font-bold transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    on ? "border-base-content bg-base-content text-base-100" : "border-base-content/40 hover:border-base-content",
                  )}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="pausa-texto" className="stage-display block text-3xl">
            {prompt?.text ?? "O que está passando por aí?"}
          </label>
          <textarea
            id="pausa-texto"
            value={draft.body}
            onChange={(e) => update({ body: e.target.value.slice(0, BODY_MAX) })}
            rows={9}
            placeholder="Sem certo ou errado. Ninguém além de você vai ler isto."
            className="stage-paper mt-5 block w-full resize-y rounded-tl-[2rem] rounded-br-[2rem] border-2 border-base-content bg-neutral p-6 text-xl leading-9 text-base-content outline-none placeholder:text-base-content/80 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-base-content/85" aria-live="polite">
              <Lock size={14} aria-hidden />
              {signedIn
                ? justSaved
                  ? "Guardado. Só você pode ler."
                  : draft.id
                    ? "Editando uma reflexão salva."
                    : "Privado: não vai para a equipe, mentores ou moderação."
                : "Sem entrar na conta, nada é salvo: ao fechar a página, o texto some."}
            </p>
            <div className="flex flex-wrap gap-2">
              {draft.id && (
                <Button tone="ghost" size="sm" onClick={onNew} iconLeft={<Plus size={15} aria-hidden />}>
                  Nova reflexão
                </Button>
              )}
              {signedIn ? (
                <Button tone="ink" loading={saving} onClick={onSave} iconLeft={justSaved ? <Check size={16} aria-hidden /> : undefined}>
                  {justSaved ? "Guardado" : "Guardar para mim"}
                </Button>
              ) : (
                <ButtonLink href={signInHref(eetHref.pause)} tone="ink" iconLeft={<LogIn size={16} aria-hidden />}>
                  Entrar para guardar
                </ButtonLink>
              )}
            </div>
          </div>
        </div>
      </div>

      <aside aria-labelledby="minhas-reflexoes" className="min-w-0">
        <div className="lg:sticky lg:top-36">
          <div className="flex items-center justify-between gap-3">
            <h2 id="minhas-reflexoes" className="text-xl font-black tracking-tight">
              Suas reflexões
            </h2>
            {reflections.length > 0 && (
              <button type="button" onClick={onDeleteAll} className="min-h-11 cursor-pointer text-xs font-semibold text-base-content/85 hover:text-primary">
                Apagar todas
              </button>
            )}
          </div>
          {!signedIn ? (
            <p className="mt-4 rounded-tl-xl rounded-br-xl border border-dashed border-base-300 p-5 text-sm leading-6 text-base-content/85">
              Com uma conta, você guarda o que escreve e retoma depois, de qualquer aparelho. Só você vê.
            </p>
          ) : reflections.length === 0 ? (
            <p className="mt-4 rounded-tl-xl rounded-br-xl border border-dashed border-base-300 p-5 text-sm leading-6 text-base-content/85">
              Nada guardado ainda. Quando você salvar uma reflexão, ela aparece aqui.
            </p>
          ) : (
            <ul className="mt-4 max-h-[70vh] space-y-3 overflow-y-auto pr-1">
              {reflections.map((r) => (
                <li
                  key={r.id}
                  className={cn(
                    "rounded-tl-xl rounded-br-xl border bg-base-100 p-4",
                    draft.id === r.id ? "border-base-content" : "border-base-300",
                  )}
                >
                  <p className="text-sm text-base-content/85">
                    <time dateTime={r.updatedAt}>{dateFmt.format(new Date(r.updatedAt))}</time>
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug">{findPrompt(r.promptKey)?.text ?? "Escrita livre"}</p>
                  {r.feelings.length > 0 && <p className="mt-1 text-sm font-semibold">{r.feelings.join(", ")}</p>}
                  {r.body && <p className="mt-2 line-clamp-2 text-sm text-base-content/85">{r.body}</p>}
                  <div className="mt-3 flex gap-4 text-sm font-semibold">
                    <button type="button" onClick={() => onOpen(r)} className="min-h-11 cursor-pointer hover:text-primary">
                      Abrir
                    </button>
                    <button type="button" onClick={() => onDelete(r)} className="min-h-11 cursor-pointer inline-flex items-center gap-1 text-base-content/85 hover:text-primary">
                      <Trash2 size={12} aria-hidden /> Apagar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
