import { ToolHeader } from "@/components/kit/ToolPage";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@robostage/stageui/lib";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { InlineAlert, KeyValue, Panel, ToolBadge, ToolEmpty } from "@robostage/stageui/tool/Tool";
import { ToolTable } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";
import { AGE_BAND_META, isAgeBand } from "@/features/account/lib/age";
import type { AccountMeasureRow } from "@/db/schema";
import { ALERT_CATEGORY_LABEL, ALERT_STATUS_LABEL, ANSWER_LABEL, CASE_KIND_LABEL, CASE_STATUS_LABEL, DECISION_LABEL, LEVEL_LABEL, MEASURE_LABEL, MEASURE_RULES, OUTCOME_LABEL, SCOPE_LABEL, TRUST, caseCategoryLabel, type AlertCategory, type AnswerReason, type MeasureRule, type MeasureScope, type Outcome } from "../lib/catalog";
import { formatDay, formatMoment } from "../lib/dates";
import { RULE_TEXT } from "../lib/integrity-rules";
import { REVIEW_TABS, caseKindOf, listAlerts, listAudit, listCases, listGuardianRequests, listMeasures, reviewCounts, type ReviewTab, type loadAlertForReview, type loadCaseForReview } from "../lib/review.server";
import { AlertEvidence } from "./AlertCard";
import { AlertForms, CaseForms, MeasureForm, RevokeMeasure } from "./ReviewForms";

const REVIEW_STATUS: Record<string, string> = { ...ALERT_STATUS_LABEL, waiting: "Aguardando a pessoa", answered: "Explicação recebida" };

const AUDIT: Record<string, string> = {
  open: "Abriu", "case.start": "Começou a análise", "case.subject": "Ligou uma conta ao caso", "measure.warning": "Aplicou orientação", "measure.restriction": "Aplicou restrição",
  "measure.suspension": "Suspendeu a conta", "measure.revoke": "Retirou a medida", "alert.closed": "Encerrou o alerta", "alert.more_info": "Pediu mais informação", "alert.technical": "Encaminhou para validação técnica", "alert.confirmed": "Confirmou o problema",
  "story.start_review": "Começou a ler o relato", "story.approve": "Aprovou o relato", "story.publish": "Publicou o relato", "story.reject": "Recusou o relato", "story.unpublish": "Tirou o relato do ar", "story.back_to_review": "Voltou o relato para revisão",
  "story.edited": "Editou o relato", "story.cover_removed": "Retirou a imagem do relato", "story.correction_done": "Fez a correção pedida", "story.correction_declined": "Recusou a correção pedida",
};
const auditText = (a: string) => AUDIT[a] ?? (a.startsWith("case.close.") ? `Encerrou: ${OUTCOME_LABEL[a.slice(11) as Outcome] ?? ""}` : a);
function targetLink(target: string | null) {
  const [kind, id] = (target ?? "").split(":");
  if (kind === "case") return { href: TRUST.reviewCase(id), label: "caso" };
  if (kind === "alert") return { href: TRUST.reviewAlert(id), label: "alerta" };
  if (kind === "story") return { href: `/dashboard/moderacao/${id}`, label: "relato" };
  if (kind === "measure") return { href: `${TRUST.review}?fila=medidas`, label: "medida" };
  return null;
}
type Audit = Awaited<ReturnType<typeof listAudit>>;
function AuditTable({ rows }: { rows: Audit }) {
  if (!rows.length) return <p className="text-sm">Nada registrado ainda.</p>;
  return (
    <div className="overflow-x-auto">
      <ToolTable>
        <thead><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Nota</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const link = targetLink(r.target);
            return (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{formatMoment(r.createdAt)}</td>
                <td>{r.actor ?? "Desconhecido"}</td>
                <td>{auditText(r.action)}{link && <> · <Link href={link.href} className={textLink()}>{link.label}</Link></>}</td>
                <td className="max-w-xs break-words">{r.note}</td>
              </tr>
            );
          })}
        </tbody>
      </ToolTable>
    </div>
  );
}

/* ------------------------------------------------------------------- filas */

export async function ReviewQueue({ tab }: { tab: ReviewTab }) {
  const counts = await reviewCounts();
  return (
    <PageShell width="lg">
      <ToolHeader
        title="Fila de revisão"
        description="Abrir um caso fica registrado. Você vê só o que faz parte dele."
        actions={<Link href="/dashboard/moderacao" className={textLink()}>Relatos do Faz Parte</Link>}
      />
      <nav aria-label="Filas" className="-mx-1 overflow-x-auto">
        <ul className="flex gap-1 border-b border-base-300 px-1">
          {REVIEW_TABS.map((t) => (
            <li key={t.id}>
              <Link href={`${TRUST.review}?fila=${t.id}`} aria-current={t.id === tab ? "page" : undefined} className={cn("-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold", t.id === tab ? "border-primary" : "border-transparent text-base-content/75 hover:text-base-content")}>
                {t.label}
                {Boolean(counts[t.id]) && <span className="rounded bg-base-200 px-1.5 font-mono text-xs">{counts[t.id]}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Queue tab={tab} />
    </PageShell>
  );
}

const list = "divide-y divide-base-300 overflow-hidden rounded-lg border border-base-300 bg-base-100";
const rowLink = "grid gap-1 px-4 py-3.5 hover:bg-base-200/60 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center";

async function Queue({ tab }: { tab: ReviewTab }) {
  const kind = caseKindOf(tab);
  if (kind) {
    const rows = await listCases(kind);
    if (!rows.length) return <ToolEmpty title="Nada nesta fila" description="Quando alguém enviar algo, aparece aqui. Os urgentes vêm primeiro." />;
    return (
      <ul className={list}>
        {rows.map((c) => {
          const late = c.status !== "closed" && c.dueAt && c.dueAt < new Date();
          return (
            <li key={c.id}>
              <Link href={TRUST.reviewCase(c.id)} className={rowLink}>
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  <strong>{caseCategoryLabel(kind, c.category)}</strong>
                  <ToolBadge tone={c.status === "closed" ? "success" : "paper"}>{c.outcome ? OUTCOME_LABEL[c.outcome as Outcome] : CASE_STATUS_LABEL[c.status]}</ToolBadge>
                  {c.status !== "closed" && c.priority === "urgent" && <ToolBadge tone="warning">Urgente</ToolBadge>}
                  {c.involvesMinor && <ToolBadge>Menor de idade</ToolBadge>}
                  {late && <ToolBadge tone="warning">Prazo vencido</ToolBadge>}
                </span>
                <span className="text-xs text-base-content/75">{c.code} · {formatMoment(c.createdAt)}{c.status !== "closed" && c.dueAt && ` · responder até ${formatDay(c.dueAt)}`}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }
  if (tab === "integridade" || tab === "acessos") {
    const { rows, rules } = await listAlerts(tab === "acessos");
    return (
      <div className="space-y-6">
        {!rows.length ? <ToolEmpty title="Nenhum alerta" description="As verificações rodam depois de cada registro e nunca bloqueiam ninguém." /> : (
          <ul className={list}>
            {rows.map((a) => (
              <li key={a.id}>
                <Link href={TRUST.reviewAlert(a.id)} className={rowLink}>
                  <span className="min-w-0 text-sm"><strong>{ALERT_CATEGORY_LABEL[a.category as AlertCategory]}</strong> · {RULE_TEXT[a.rule]}</span>
                  <span className="flex items-center gap-2 text-xs text-base-content/75"><ToolBadge tone={a.status === "answered" ? "warning" : "paper"}>{REVIEW_STATUS[a.status]}</ToolBadge>{formatMoment(a.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {rules.length > 0 && (
          <Panel title="Alarmes falsos por regra">
            <p className="mb-3 text-sm">Regra que quase sempre termina sem problema precisa ficar mais folgada (<code>integrity-rules.ts</code>).</p>
            <ToolTable><thead><tr><th>Regra</th><th>Sem problema</th><th>Confirmados</th></tr></thead><tbody>{rules.map((r) => <tr key={r.rule}><td>{RULE_TEXT[r.rule] ?? r.rule}</td><td>{r.closed} de {r.closed + r.confirmed}</td><td>{r.confirmed}</td></tr>)}</tbody></ToolTable>
          </Panel>
        )}
      </div>
    );
  }
  if (tab === "medidas") {
    const rows = await listMeasures();
    if (!rows.length) return <ToolEmpty title="Nenhuma medida" description="Medidas saem de um caso ou de um alerta confirmado." />;
    return <ul className={list}>{rows.map(({ measure: m, name, active }) => <li key={m.id} className="p-4"><MeasureSummary m={m} name={name ?? "Sem nome"} active={active} /></li>)}</ul>;
  }
  if (tab === "responsaveis") {
    const rows = await listGuardianRequests();
    if (!rows.length) return <ToolEmpty title="Nenhum pedido" description="Autorizações de contas de menores de 12 anos e de relatos aparecem aqui, sem nomes." />;
    const state = (r: (typeof rows)[number]) => (r.decision === "approved" ? "Autorizado" : r.decision === "declined" ? "Não autorizado" : r.decision === "revoked" ? "Retirado" : r.expiresAt < new Date() ? "Venceu" : "Aguardando");
    return <div className="overflow-x-auto"><ToolTable><thead><tr><th>Sobre</th><th>Situação</th><th>Enviado</th><th>Vale até</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.about}</td><td>{state(r)}</td><td>{formatMoment(r.createdAt)}</td><td>{formatDay(r.expiresAt)}</td></tr>)}</tbody></ToolTable></div>;
  }
  return <AuditTable rows={await listAudit()} />;
}

function MeasureSummary({ m, name, active, revocable = true }: { m: AccountMeasureRow; name?: string; active: boolean; revocable?: boolean }) {
  return (
    <div className="text-sm leading-6">
      <p className="flex flex-wrap items-center gap-2"><strong>{MEASURE_LABEL[m.kind]}{name && `: ${name}`}</strong><ToolBadge tone={active && m.kind !== "warning" ? "warning" : "paper"}>{m.revokedAt ? "Retirada" : m.kind === "warning" ? "Aviso" : active ? "Em vigor" : "Terminou"}</ToolBadge></p>
      <p>{m.reason}</p>
      <p className="text-xs text-base-content/75">{MEASURE_RULES[m.rule as MeasureRule]} · {formatDay(m.createdAt)}{m.endsAt && ` até ${formatDay(m.endsAt)}`}{m.scopes.length > 0 && ` · ${m.scopes.map((s) => SCOPE_LABEL[s as MeasureScope]).join("; ")}`}</p>
      {active && revocable && m.kind !== "warning" && <RevokeMeasure id={m.id} />}
    </div>
  );
}

/* ----------------------------------------------------------------- detalhe */

const isActive = (m: AccountMeasureRow) => !m.revokedAt && (!m.endsAt || m.endsAt > new Date());
type Person = { name: string | null; email: string; band: string | null } | null;
function PersonPanel({ title, person, measures }: { title: string; person: Person; measures: AccountMeasureRow[] }) {
  if (!person) return null;
  return (
    <Panel title={title}>
      <KeyValue items={[{ label: "Nome", value: person.name ?? "Sem nome" }, { label: "E-mail", value: person.email }, { label: "Idade", value: isAgeBand(person.band) ? AGE_BAND_META[person.band].label : "Não informada" }]} />
      {measures.length > 0 && <div className="mt-4 space-y-3 border-t border-base-300 pt-3">{measures.map((m) => <MeasureSummary key={m.id} m={m} active={isActive(m)} />)}</div>}
    </Panel>
  );
}
const Back = ({ fila }: { fila: string }) => <Link href={`${TRUST.review}?fila=${fila}`} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"><ArrowLeft size={14} aria-hidden /> Voltar à fila</Link>;
const TAB_OF = { report: "denuncias", security: "seguranca", data: "dados", appeal: "contestacoes" } as const;

export function CaseDetail({ data }: { data: NonNullable<Awaited<ReturnType<typeof loadCaseForReview>>> }) {
  const { row, subject, trail, measures } = data;
  const [relatedKind, relatedId] = (row.related ?? "").split(":");
  return (
    <PageShell width="lg" density="compact">
      <Back fila={TAB_OF[row.kind]} />
      <ToolHeader
        title={caseCategoryLabel(row.kind, row.category)}
        description={`${CASE_KIND_LABEL[row.kind]} ${row.code}. Recebido em ${formatMoment(row.createdAt)}${row.dueAt ? `. Responder até ${formatDay(row.dueAt)}` : ""}`}
      />
      {row.category === "minor_abuse" && row.status !== "closed" && (
        <InlineAlert type="error" title="Tolerância zero">Não copie nem baixe imagens. Preserve o endereço, retire o conteúdo do ar, suspenda a conta e comunique às autoridades (Disque 100, Polícia Federal). Não avise a pessoa antes de agir.</InlineAlert>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="O que foi enviado">
            <p className="whitespace-pre-line break-words text-sm leading-7">{row.description}</p>
            {row.pageUrl && <p className="mt-3 break-all text-sm"><strong>Página:</strong> {row.pageUrl}</p>}
            {relatedKind === "alert" && <p className="mt-3 text-sm"><Link href={TRUST.reviewAlert(relatedId)} className={textLink()}>Abrir o alerta contestado</Link></p>}
            {relatedKind === "measure" && <p className="mt-3 text-sm">Contesta uma medida. Para rever, use “Retirar” no painel da conta e depois encerre o caso.</p>}
          </Panel>
          {row.snapshot && <Panel title="Conteúdo denunciado, na hora do envio"><p className="whitespace-pre-line break-words text-sm leading-7">{row.snapshot}</p></Panel>}
          {row.response && <Panel title={`Encerrado: ${OUTCOME_LABEL[row.outcome as Outcome] ?? ""}`}><p className="whitespace-pre-line text-sm leading-7">{row.response}</p></Panel>}
          <Panel title="Registro"><AuditTable rows={trail} /></Panel>
        </div>
        <div className="space-y-6">
          <PersonPanel title={row.kind === "report" ? "Conta envolvida" : "Conta"} person={subject} measures={measures} />
          <CaseForms id={row.id} kind={row.kind} status={row.status} hasSubject={Boolean(subject)} />
          {subject && row.kind === "report" && row.status !== "closed" && <MeasureForm userId={subject.id} source={`case:${row.id}`} fromAlert={false} />}
        </div>
      </div>
    </PageShell>
  );
}

export function AlertDetail({ data }: { data: NonNullable<Awaited<ReturnType<typeof loadAlertForReview>>> }) {
  const { row, person, answers, decisions, trail, measures } = data;
  const log = [
    ...answers.map((a) => ({ id: a.id, at: a.createdAt, title: `Explicação: ${ANSWER_LABEL[a.reason as AnswerReason] ?? a.reason}`, body: a.body })),
    ...decisions.map((d) => ({ id: d.id, at: d.createdAt, title: DECISION_LABEL[d.decision], body: d.message })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  return (
    <PageShell width="lg" density="compact">
      <Back fila={row.category === "authorship" ? "acessos" : "integridade"} />
      <ToolHeader
        title={row.resourceLabel ?? row.product}
        description={`Stage Integrity, ${ALERT_CATEGORY_LABEL[row.category as AlertCategory]}. ${RULE_TEXT[row.rule]}`}
      />
      <InlineAlert type="info">Um alerta não é prova. Pontuação alta pode ser só um robô melhor. Leia a explicação antes de decidir.</InlineAlert>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="O que disparou">
            <AlertEvidence evidence={row.evidence} />
            <div className="mt-3 border-t border-base-300 pt-3"><KeyValue items={[{ label: "Produto", value: row.product }, { label: "Quando", value: formatMoment(row.createdAt) }, { label: "Gravidade", value: LEVEL_LABEL[row.severity] }, { label: "Chance de explicação comum", value: LEVEL_LABEL[row.legitChance] }, { label: "Situação", value: REVIEW_STATUS[row.status] }]} /></div>
          </Panel>
          <Panel title="Conversa">
            {log.length === 0 && <p className="text-sm">A pessoa ainda não respondeu.</p>}
            <ol className="space-y-3">{log.map((l) => <li key={l.id} className="rounded-md border border-base-300 p-3 text-sm leading-6"><p className="font-bold">{l.title}</p><p className="whitespace-pre-line break-words">{l.body}</p><p className="text-xs text-base-content/75">{formatMoment(l.at)}</p></li>)}</ol>
          </Panel>
          <Panel title="Registro"><AuditTable rows={trail} /></Panel>
        </div>
        <div className="space-y-6">
          <PersonPanel title="Conta" person={person} measures={measures} />
          <AlertForms id={row.id} status={row.status} />
          {person && row.status !== "closed" && <MeasureForm userId={person.id} source={`alert:${row.id}`} fromAlert />}
        </div>
      </div>
    </PageShell>
  );
}
