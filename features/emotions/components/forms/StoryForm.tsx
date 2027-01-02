"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "@robostage/stageui/core/StageLink";
import { AlertCircle, ArrowRight, Check, ImageOff, Loader2, Lock, Send } from "lucide-react";
import { Button, ButtonLink, Field, Input, MediaDropzone, Select, SwitchRow, cn } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { putToSignedUrl } from "@/lib/upload";
import { confirmCoverUpload, removeCover, requestCoverUpload, saveStoryDraft, submitStory } from "../../actions/stories";
import { STORY_THEMES, eetHref } from "../../lib/content";
import {
  COVER_MAX_BYTES,
  EMPTY_STORY,
  STATUS_META,
  STORY_LIMITS,
  STORY_MODALITIES,
  STORY_ROLES,
  hasErrors,
  validateSubmission,
  type StoryErrors,
  type StoryInput,
  type StoryStatus,
} from "../../lib/story-rules";
import { toneVarOf } from "../Glyphs";
import { StoryEditor } from "./StoryEditor";
import { useDataGuard } from "@/features/trust/components/DataGuard";
import { ToolCheckbox } from "@/components/kit";
import { NewTabNote, textLink } from "@/components/kit/TextLink";

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: Date } | { kind: "error"; message: string };

const AUTOSAVE_MS = 4000;
const timeFmt = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** Ordem dos campos na tela, para levar o foco ao primeiro erro. */
const FIELD_ORDER: (keyof StoryErrors)[] = [
  "title",
  "theme",
  "body",
  "displayName",
  "roleOther",
  "coverAlt",
  "guardianName",
  "guardianEmail",
  "thirdPartyAck",
  "consent",
];

function Step({ n, title, description, children }: { n: string; title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-6 border-t border-base-300 pt-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden="true">
        <span className="font-mono text-sm text-primary">{n}</span>
        <p className="mt-1 text-xl font-black tracking-tight">{title}</p>
        {description && <p className="mt-2 text-sm leading-6 text-base-content/60">{description}</p>}
      </div>
      <div className="min-w-0 space-y-6">{children}</div>
    </fieldset>
  );
}

function Check2({
  id,
  checked,
  onChange,
  children,
  error,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={cn("flex cursor-pointer gap-3 rounded-tl-xl rounded-br-xl border p-4", error ? "border-error bg-error/5" : "border-base-300 bg-base-100")}>
        <ToolCheckbox
          id={id}
          className="mt-0.5 shrink-0"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <span className="text-sm leading-6">{children}</span>
      </label>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-semibold text-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function StoryForm({
  initial,
  accountMinor = false,
}: {
  /** A conta é de menor de 18: a chave fica ligada. */
  accountMinor?: boolean;
  initial: { id: string | null; status: StoryStatus; input: StoryInput; coverUrl: string | null; rejectionReason: string | null } | null;
}) {
  const { guard, dialog: guardDialog } = useDataGuard();
  const { addToast } = useToast();
  const [id, setId] = useState<string | null>(initial?.id ?? null);
  const [status, setStatus] = useState<StoryStatus>(initial?.status ?? "draft");
  const [input, setInput] = useState<StoryInput>(() => {
    const base = initial?.input ?? EMPTY_STORY;
    return accountMinor ? { ...base, isMinor: true } : base;
  });
  const [coverUrl, setCoverUrl] = useState<string | null>(initial?.coverUrl ?? null);
  const [errors, setErrors] = useState<StoryErrors>({});
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [upload, setUpload] = useState<number | null>(null);
  const [dropKey, setDropKey] = useState(0);

  const idRef = useRef(id);
  const savingRef = useRef<Promise<string | null> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const set = <K extends keyof StoryInput>(key: K, value: StoryInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  /** Salva o rascunho; devolve o id (cria na primeira vez). Uma gravação por vez. */
  const persist = async (data: StoryInput, quiet = false): Promise<string | null> => {
    if (savingRef.current) await savingRef.current;
    const run = (async () => {
      setSave({ kind: "saving" });
      const res = await saveStoryDraft(idRef.current, data);
      if (!res.ok) {
        setSave({ kind: "error", message: res.error });
        if (!quiet) addToast(res.error, "error");
        return null;
      }
      idRef.current = res.data.id;
      setId(res.data.id);
      setStatus(res.data.status);
      setSave({ kind: "saved", at: new Date(res.data.updatedAt) });
      setDirty(false);
      // Guarda o id na URL sem recarregar a página: voltar ao rascunho depois funciona.
      if (!window.location.search.includes(res.data.id)) {
        window.history.replaceState(null, "", eetHref.edit(res.data.id));
      }
      return res.data.id;
    })();
    savingRef.current = run;
    try {
      return await run;
    } finally {
      savingRef.current = null;
    }
  };

  // Salvamento automático: alguns segundos depois de parar de digitar.
  useEffect(() => {
    if (!dirty || done || (!input.title && !input.body)) return;
    const t = setTimeout(() => void persist(input, true), AUTOSAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- persist muda a cada render; o gatilho é o texto.
  }, [input, dirty, done]);

  // Aviso ao sair com alterações não salvas.
  useEffect(() => {
    if (!dirty || done) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, done]);

  const focusFirstError = (e: StoryErrors) => {
    const key = FIELD_ORDER.find((k) => e[k]);
    if (!key) return;
    const el = formRef.current?.querySelector<HTMLElement>(`[data-field="${key}"] :is(input,textarea,select)`);
    el?.focus();
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const clientErrors = validateSubmission(input, { hasCover: Boolean(coverUrl) });
    if (hasErrors(clientErrors)) {
      setErrors(clientErrors);
      focusFirstError(clientErrors);
      return;
    }
    // Relato é público: endereço, telefone e documento pedem confirmação antes.
    if (!(await guard({ content: [input.title, input.body, input.coverAlt], audience: "public", action: "Enviar" }))) return;
    setSubmitting(true);
    if (savingRef.current) await savingRef.current;
    const res = await submitStory(idRef.current, input);
    setSubmitting(false);
    if (!res.ok) {
      addToast(res.error, "error");
      return;
    }
    if ("fieldErrors" in res.data) {
      setErrors(res.data.fieldErrors);
      focusFirstError(res.data.fieldErrors);
      return;
    }
    idRef.current = res.data.id;
    setId(res.data.id);
    setStatus(res.data.status);
    setDirty(false);
    setDone(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onCover = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > COVER_MAX_BYTES) {
      setErrors((e) => ({ ...e, cover: "A imagem pode ter no máximo 8 MB." }));
      return;
    }
    setErrors((e) => ({ ...e, cover: undefined }));
    setUpload(0);
    try {
      // A imagem pertence a um relato: cria o rascunho antes, se ainda não existe.
      const storyId = idRef.current ?? (await persist({ ...input, title: input.title || "Sem título" }, false));
      if (!storyId) throw new Error("Salve o rascunho antes de enviar a imagem.");
      const req = await requestCoverUpload(storyId, { contentType: file.type, size: file.size });
      if (!req.ok) throw new Error(req.error);
      await putToSignedUrl(req.data.uploadUrl, file, setUpload);
      const conf = await confirmCoverUpload(storyId, req.data.key);
      if (!conf.ok) throw new Error(conf.error);
      setCoverUrl(conf.data.coverUrl);
      addToast("Imagem adicionada.", "success");
    } catch (error) {
      setErrors((e) => ({ ...e, cover: error instanceof Error ? error.message : "Não foi possível enviar a imagem." }));
    } finally {
      setUpload(null);
      setDropKey((k) => k + 1);
    }
  };

  const onRemoveCover = async () => {
    if (!idRef.current) return;
    const res = await removeCover(idRef.current);
    if (!res.ok) return addToast(res.error, "error");
    setCoverUrl(null);
  };

  /* ----------------------------------------------------------- enviado */
  if (done) {
    return (
      <div role="status" className="stage-paper mx-auto max-w-3xl rounded-tl-[2.5rem] rounded-br-[2.5rem] border border-base-300 bg-base-100 p-8 sm:p-12">
        <span className="grid size-14 place-items-center rounded-tl-xl rounded-br-xl bg-success text-success-content">
          <Check size={28} aria-hidden />
        </span>
        <h2 className="stage-display mt-6 text-4xl sm:text-5xl">Recebemos sua história.</h2>
        <p className="mt-5 text-lg leading-8 text-base-content/75">
          Obrigado por confiar o que você viveu a este espaço.{" "}
          {input.isMinor && (
            <strong>Enviamos um e-mail para o seu responsável. O relato só pode ser publicado depois que ele ler e autorizar. </strong>
          )}
          Agora alguém da equipe RoboStage vai ler com calma. Se for preciso algum ajuste
          para proteger você ou outras pessoas, a gente avisa antes de publicar.
        </p>
        <ol className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
          {(["pending", "in_review", "published"] as const).map((s, i) => (
            <li key={s} className={cn("rounded-tl-xl rounded-br-xl border p-4", i === 0 ? "border-base-content bg-base-content text-base-100" : "border-base-300")}>
              <span className="font-mono text-xs opacity-70">0{i + 1}</span>
              <p className="mt-1 font-bold">{STATUS_META[s].label}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-base-content/65">
          Você acompanha o status em Meus relatos e recebe um aviso no painel quando houver novidade.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={eetHref.myStories} tone="primary" iconRight={<ArrowRight size={16} aria-hidden />}>
            Meus relatos
          </ButtonLink>
          <ButtonLink href={eetHref.stories} tone="outline">
            Ler outros relatos
          </ButtonLink>
        </div>
      </div>
    );
  }

  const errorList = FIELD_ORDER.filter((k) => errors[k]);
  const theme = STORY_THEMES.find((t) => t.key === input.theme);

  return (
    <>
    {guardDialog}
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-10">
      {initial?.rejectionReason && status === "rejected" && (
        <div role="note" className="rounded-tl-2xl rounded-br-2xl border border-primary/40 bg-primary/5 p-5">
          <p className="font-black">Por que este relato não foi publicado</p>
          <p className="mt-1 leading-7 text-base-content/80">{initial.rejectionReason}</p>
          <p className="mt-2 text-sm text-base-content/60">Ajuste o que fizer sentido e envie de novo.</p>
        </div>
      )}

      {errorList.length > 0 && (
        <div role="alert" className="rounded-tl-2xl rounded-br-2xl border border-error/40 bg-error/5 p-5">
          <p className="flex items-center gap-2 font-black text-error">
            <AlertCircle size={18} aria-hidden /> Falta pouco para enviar
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-sm">
            {errorList.map((k) => (
              <li key={k}>{errors[k]}</li>
            ))}
          </ul>
        </div>
      )}

      <Step n="01" title="Sua história" description="Não precisa ser uma história de vitória, nem ter um final perfeito.">
        <div data-field="title">
          <Field label="Título" error={errors.title} hint="Uma frase que represente a história.">
            <Input
              value={input.title}
              onChange={(e) => set("title", e.target.value.slice(0, STORY_LIMITS.title))}
              maxLength={STORY_LIMITS.title}
              placeholder="Ex.: O round em que o robô parou"
              aria-invalid={Boolean(errors.title)}
              className="h-12 text-lg font-bold"
            />
          </Field>
        </div>

        <div data-field="theme" role="radiogroup" aria-label="Tema principal" aria-invalid={Boolean(errors.theme)}>
          <p className="text-sm font-semibold text-base-content/80">Tema principal</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {STORY_THEMES.map((t) => (
              <label
                key={t.key}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-tl-xl rounded-br-xl border p-3 text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                  input.theme === t.key ? "border-base-content bg-base-content text-base-100" : "border-base-300 bg-base-100 hover:border-base-content",
                )}
              >
                <input type="radio" name="theme" className="sr-only" checked={input.theme === t.key} onChange={() => set("theme", t.key)} />
                <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: toneVarOf[t.tone] }} />
                {t.label}
              </label>
            ))}
          </div>
          {errors.theme && <p className="mt-1.5 text-xs font-semibold text-error">{errors.theme}</p>}
        </div>

        <div data-field="body">
          <p className="mb-2 text-sm font-semibold text-base-content/80">História</p>
          <StoryEditor value={input.body} onChange={(v) => set("body", v)} error={errors.body} describedBy="story-body-help" />
          {errors.body ? (
            <p className="mt-1.5 text-xs font-semibold text-error">{errors.body}</p>
          ) : (
            <p id="story-body-help" className="mt-1.5 text-xs text-base-content/60">
              Evite nomes completos, escolas e detalhes que identifiquem outras pessoas sem que elas tenham autorizado.
            </p>
          )}
        </div>
      </Step>

      <Step n="02" title="Sobre você" description="Nenhum e-mail ou dado de contato aparece no site. Só o que você preencher aqui.">
        <div className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 px-4 py-2">
          <SwitchRow
            label="Publicar como anônimo"
            description="O relato aparece assinado como “Anônimo”, sem nome e sem equipe."
            checked={input.anonymous}
            onChange={(v) => set("anonymous", v)}
          />
        </div>
        {!input.anonymous && (
          <div data-field="displayName">
            <Field label="Nome público ou pseudônimo" error={errors.displayName} hint="Pode ser só o primeiro nome, um apelido ou um pseudônimo.">
              <Input
                value={input.displayName}
                onChange={(e) => set("displayName", e.target.value.slice(0, STORY_LIMITS.displayName))}
                maxLength={STORY_LIMITS.displayName}
                placeholder="Ex.: Ana R."
                aria-invalid={Boolean(errors.displayName)}
              />
            </Field>
          </div>
        )}
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Seu papel na robótica">
            <Select value={input.role} onChange={(e) => set("role", e.target.value as StoryInput["role"])}>
              {STORY_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
          {input.role === "outro" && (
            <div data-field="roleOther">
              <Field label="Qual?" error={errors.roleOther}>
                <Input
                  value={input.roleOther}
                  onChange={(e) => set("roleOther", e.target.value.slice(0, STORY_LIMITS.roleOther))}
                  placeholder="Ex.: voluntária, juíza, família"
                  aria-invalid={Boolean(errors.roleOther)}
                />
              </Field>
            </div>
          )}
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          {!input.anonymous && (
            <Field label="Equipe (opcional)">
              <Input value={input.team} onChange={(e) => set("team", e.target.value.slice(0, STORY_LIMITS.team))} maxLength={STORY_LIMITS.team} />
            </Field>
          )}
          <Field label="Modalidade (opcional)">
            <Select value={input.modality} onChange={(e) => set("modality", e.target.value)}>
              <option value="">Não informar</option>
              {STORY_MODALITIES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Temporada (opcional)">
            <Input value={input.season} onChange={(e) => set("season", e.target.value.slice(0, STORY_LIMITS.season))} placeholder="Ex.: 2025/26" />
          </Field>
        </div>
      </Step>

      <Step n="03" title="Imagem" description="Opcional. Prefira fotos sem rostos de outras pessoas, ou com a autorização delas.">
        {coverUrl ? (
          <div className="grid gap-4 sm:grid-cols-[14rem_1fr] sm:items-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt="" className="aspect-[4/3] w-full rounded-tl-2xl rounded-br-2xl border border-base-300 object-cover" />
            <div className="space-y-4">
              <div data-field="coverAlt">
                <Field label="Descrição da imagem" error={errors.coverAlt} hint="Para quem usa leitor de tela. Ex.: robô parado na mesa de competição.">
                  <Input
                    value={input.coverAlt}
                    onChange={(e) => set("coverAlt", e.target.value.slice(0, STORY_LIMITS.coverAlt))}
                    aria-invalid={Boolean(errors.coverAlt)}
                  />
                </Field>
              </div>
              <Button type="button" tone="ghost" size="sm" onClick={onRemoveCover} iconLeft={<ImageOff size={15} aria-hidden />}>
                Remover imagem
              </Button>
            </div>
          </div>
        ) : (
          <>
            <MediaDropzone
              key={dropKey}
              accept="image/jpeg,image/png,image/webp"
              maxFiles={1}
              maxSizeMB={8}
              label="Arraste uma imagem aqui"
              hint="ou clique para escolher · JPG, PNG ou WEBP de até 8 MB"
              onChange={(files) => void onCover(files[0])}
            />
            {upload !== null && (
              <p role="status" className="flex items-center gap-2 text-sm text-base-content/70">
                <Loader2 size={15} className="animate-spin" aria-hidden /> Enviando… {Math.round(upload * 100)}%
              </p>
            )}
          </>
        )}
        {errors.cover && (
          <p role="alert" className="text-sm font-semibold text-error">
            {errors.cover}
          </p>
        )}
      </Step>

      <Step n="04" title="Autorizações" description="Para publicar com cuidado, precisamos que você confirme alguns pontos.">
        <div className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 px-4 py-2">
          <SwitchRow
            label="Tenho menos de 18 anos"
            description="Nesse caso, um responsável precisa ler e autorizar a publicação."
            checked={input.isMinor}
            onChange={(v) => !accountMinor && set("isMinor", v)}
          />
        </div>
        {input.isMinor && (
          <div className="space-y-4 rounded-tl-2xl rounded-br-2xl border-l-4 border-warning bg-warning/10 p-5">
            <p className="text-sm leading-6">
              Vamos mandar um e-mail para sua mãe, pai ou responsável com um link para ler e autorizar. Sem essa resposta, nada é publicado.
              Converse antes de enviar. Recomendamos publicar com pseudônimo ou como anônimo.
            </p>
            <div data-field="guardianName">
              <Field label="Nome do responsável" error={errors.guardianName} hint="Fica guardado só para a moderação. Nunca aparece no site.">
                <Input
                  value={input.guardianName}
                  onChange={(e) => set("guardianName", e.target.value.slice(0, STORY_LIMITS.guardianName))}
                  aria-invalid={Boolean(errors.guardianName)}
                />
              </Field>
            </div>
            <div data-field="guardianEmail">
              <Field label="E-mail do responsável" error={errors.guardianEmail} hint="Usado só para pedir a autorização. Não pode ser o seu.">
                <Input
                  type="email"
                  autoComplete="off"
                  value={input.guardianEmail}
                  onChange={(e) => set("guardianEmail", e.target.value.slice(0, STORY_LIMITS.guardianEmail))}
                  aria-invalid={Boolean(errors.guardianEmail)}
                />
              </Field>
            </div>
          </div>
        )}
        <div data-field="thirdPartyAck">
          <Check2 id="third-party" checked={input.thirdPartyAck} onChange={(v) => set("thirdPartyAck", v)} error={errors.thirdPartyAck}>
            O relato não identifica outras pessoas (nome completo, foto, escola) sem a autorização delas.
          </Check2>
        </div>
        <div data-field="consent">
          <Check2 id="consent" checked={input.consent} onChange={(v) => set("consent", v)} error={errors.consent}>
            Autorizo o RoboStage a publicar este relato no Faz Parte, inclusive o que conto sobre minhas emoções e minha saúde, e a fazer ajustes editoriais (revisão de texto, retirada de
            dados pessoais) antes da publicação. Sei que posso pedir correção ou remoção a qualquer momento.{" "}
            <Link href={`${eetHref.about}#privacidade`} className={textLink()} target="_blank">
              Como cuidamos dos relatos
            <NewTabNote /></Link>
          </Check2>
        </div>
      </Step>

      <div className="sticky bottom-0 z-20 -mx-6 border-t border-base-300 bg-base-100/95 px-6 py-4 perf-lite:bg-base-100 sm:static sm:mx-0 sm:rounded-tl-2xl sm:rounded-br-2xl sm:border sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="flex items-center gap-2 text-sm text-base-content/60">
            <Lock size={14} aria-hidden />
            {save.kind === "saving" && "Salvando rascunho…"}
            {save.kind === "saved" && `Rascunho salvo às ${timeFmt.format(save.at)} · só você vê`}
            {save.kind === "error" && <span className="text-error">{save.message}</span>}
            {save.kind === "idle" && (id ? "Rascunho · só você vê" : "Nada é publicado sem a sua autorização e sem moderação.")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              tone="outline"
              disabled={save.kind === "saving" || (!input.title && !input.body)}
              onClick={async () => {
                const ok = await persist(input);
                if (ok) addToast("Rascunho salvo.", "success");
              }}
            >
              Salvar rascunho
            </Button>
            <Button type="submit" tone="primary" loading={submitting} iconRight={<Send size={16} aria-hidden />}>
              Enviar para análise
            </Button>
          </div>
        </div>
        {theme && <span className="sr-only">Tema escolhido: {theme.label}</span>}
      </div>
    </form>
    </>
  );
}
