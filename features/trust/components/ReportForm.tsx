"use client";

import { useState, useTransition } from "react";
import Link from "@robostage/stageui/core/StageLink";
import { CheckCircle2, Send } from "lucide-react";
import { Button, ButtonLink } from "@robostage/stageui";
import { InlineAlert, Segmented, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolSelectBox, ToolTextarea } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";
import { sendReport } from "../actions/cases";
import { CASE_TEXT_MAX, REPORT_CATEGORIES, SECURITY_CATEGORIES, TRUST, isZeroTolerance } from "../lib/catalog";

const label = "mb-1.5 block text-sm font-bold";

/** Denúncia ou falha de segurança. Funciona sem conta. */
export function ReportForm({ signedIn, about }: { signedIn: boolean; about: { url: string; story: string | null; comment: string | null } }) {
  const [kind, setKind] = useState<"report" | "security">("report");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [pageUrl, setPageUrl] = useState(about.url);
  const [involvesMinor, setMinor] = useState(false);
  const [contactEmail, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ code: string; tracked: boolean } | null>(null);
  const [pending, start] = useTransition();
  const item = about.story ? "o relato" : about.comment ? "o comentário" : null;
  const options = Object.entries(kind === "report" ? REPORT_CATEGORIES : SECURITY_CATEGORIES);

  function submit() {
    setError(null);
    start(async () => {
      const r = await sendReport({ kind, category, description, involvesMinor, pageUrl, story: about.story, comment: about.comment, contactEmail }).catch(() => null);
      if (!r) return setError("Sem conexão. O texto continua aqui; tente de novo.");
      if (!r.ok) return setError(r.error);
      setDone(r.data);
      window.scrollTo({ top: 0 });
    });
  }

  if (done) {
    return (
      <div role="status" className="space-y-5 rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-6 sm:p-8">
        <p className="flex items-center gap-2 text-2xl font-black tracking-tight">
          <CheckCircle2 aria-hidden className="text-success" /> Recebemos
        </p>
        <p className="leading-7">
          Seu protocolo é <strong className="font-mono text-lg">{done.code}</strong>. Uma pessoa da equipe do RoboStage vai ler. Quem foi denunciado não fica sabendo quem enviou.
        </p>
        <p className="leading-7 text-base-content/75">
          {done.tracked ? "Você acompanha a resposta na Central." : contactEmail ? "A resposta vai para o e-mail que você deixou." : "Anote o protocolo: sem e-mail, não temos como responder."}
        </p>
        {done.tracked && (
          <ButtonLink href={TRUST.tab("pedidos")} tone="primary">
            Acompanhar
          </ButtonLink>
        )}
      </div>
    );
  }

  return (
    <form
      className="space-y-6 rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-6 sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Segmented
        label="O que você quer relatar"
        value={kind}
        onChange={(v) => {
          setKind(v);
          setCategory("");
        }}
        options={[
          { value: "report", label: "Conteúdo ou pessoa" },
          { value: "security", label: "Falha de segurança" },
        ]}
      />
      {item && <InlineAlert type="info">Você está denunciando {item} que estava lendo. Uma cópia vai junto com a denúncia.</InlineAlert>}

      <div>
        <label htmlFor="report-category" className={label}>
          O que aconteceu
        </label>
        <ToolSelectBox id="report-category" required value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 text-base">
          <option value="" disabled>
            Escolha uma opção
          </option>
          {options.map(([key, c]) => (
            <option key={key} value={key}>
              {c.label}
            </option>
          ))}
        </ToolSelectBox>
      </div>

      {isZeroTolerance(category) && (
        <InlineAlert type="error" title="Se alguém está em perigo agora, ligue 190. Para denunciar às autoridades, Disque 100 (gratuito, 24 horas).">
          Não envie nem copie a imagem. Informe só o endereço da página.
        </InlineAlert>
      )}
      {category === "age" && <InlineAlert type="info">Conte qual é a conta e como você sabe a idade. Quem corrige é uma pessoa da equipe, depois de confirmar.</InlineAlert>}

      <div>
        <label htmlFor="report-text" className={label}>
          Conte com suas palavras
        </label>
        <ToolTextarea id="report-text" required rows={6} maxLength={CASE_TEXT_MAX} value={description} onChange={(e) => setDescription(e.target.value)} className="text-base" aria-describedby="report-text-help" />
        <p id="report-text-help" className="mt-1.5 text-sm text-base-content/70">
          O que foi, quando e com quem. Não precisa ter certeza de tudo.
        </p>
      </div>

      <div>
        <label htmlFor="report-url" className={label}>
          Endereço da página ou nome do espaço <span className="font-normal text-base-content/70">(se souber)</span>
        </label>
        <ToolInput id="report-url" value={pageUrl} maxLength={500} onChange={(e) => setPageUrl(e.target.value)} className="h-11 w-full text-base" />
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-tl-xl rounded-br-xl border border-base-300 p-4 leading-6">
        <ToolCheckbox className="mt-0.5" checked={involvesMinor || isZeroTolerance(category)} disabled={isZeroTolerance(category)} onChange={(e) => setMinor(e.target.checked)} />
        <span>
          <strong>Envolve criança ou adolescente.</strong> Vai para o começo da fila.
        </span>
      </label>

      {!signedIn && (
        <div>
          <label htmlFor="report-email" className={label}>
            Seu e-mail <span className="font-normal text-base-content/70">(só se quiser resposta)</span>
          </label>
          <ToolInput id="report-email" type="email" autoComplete="email" value={contactEmail} onChange={(e) => setEmail(e.target.value)} className="h-11 w-full text-base" />
        </div>
      )}

      {error && (
        <div role="alert">
          <InlineAlert type="error">{error}</InlineAlert>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" tone="primary" disabled={pending} iconLeft={<Send size={16} aria-hidden />}>
          {pending ? "Enviando…" : "Enviar"}
        </Button>
        <p className="text-sm text-base-content/70">
          O que é proibido está nas{" "}
          <Link href="/legal/diretrizes" className={textLink()}>
            Diretrizes da Comunidade
          </Link>
          .
        </p>
      </div>
    </form>
  );
}
