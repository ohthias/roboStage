import Link from "next/link";
import { Flag } from "lucide-react";
import { InlineAlert, ToolBadge } from "@robostage/stageui/tool/Tool";
import { toolButton } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";
import { AGE_BAND_META, isMinorBand, type AgeBand } from "@/features/account/lib/age";
import { FieldRow, SettingsGroup } from "@/features/stagebook/settings/components/settings-card";
import { roleLabel } from "@/features/stagebook/lib/team-permissions";
import type { UserPreferences } from "@/features/stagebook/types/preferences";
import { CASE_KIND_LABEL, CASE_STATUS_LABEL, MEASURE_LABEL, MEASURE_RULES, OUTCOME_LABEL, SCOPE_LABEL, TRUST, caseCategoryLabel, describeAccountEvent, type CaseKind, type MeasureRule, type MeasureScope, type Outcome } from "../lib/catalog";
import { getAccessOverview, getConsents, getHistory, getMyAlerts, getMyCases, getMyMeasures, type MyMeasure } from "../lib/center.server";
import { formatDay, formatMoment } from "../lib/dates";
import { AlertCard } from "./AlertCard";
import { AppealButton } from "./AppealButton";
import { DataRequestForm } from "./DataRequestForm";
import { HelpContacts } from "./HelpContacts";

/** As áreas da Central em Configurações. Tudo é lido só da conta da sessão. */

const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-5 text-sm text-base-content/75">{children}</p>;

/* ------------------------------------------------------ Privacidade e equipe */

export async function AccessTab({ userId, prefs }: { userId: string; prefs: UserPreferences }) {
  const { teams, open } = await getAccessOverview(userId);
  return (
    <>
      <SettingsGroup title="Quem vê o quê" description="Cada espaço tem as suas pessoas. A equipe do RoboStage só vê o que for denunciado.">
        <FieldRow title="Espaço pessoal" badge={<ToolBadge tone="success">Só você</ToolBadge>}>
          <p className="text-sm leading-6">Documentos, testes e quadros criados fora de uma equipe.</p>
        </FieldRow>
        {teams.map((t) => (
          <FieldRow key={t.id} title={t.name} badge={<ToolBadge>{roleLabel(t.role)}</ToolBadge>} description={`Desde ${formatDay(t.joinedAt)}`}>
            <p className="text-sm leading-6">
              {t.members === 1 ? "Só você está nesta equipe." : `${t.members} pessoas veem o que é criado aqui, com o seu nome.`} {t.members > 1 && `Seu e-mail aparece para ${t.staff === 1 ? "o técnico ou mentor" : `${t.staff} técnicos e mentores`}.`}
            </p>
            <Link href={`/dashboard/team/${t.id}?tab=membros`} className={textLink("quiet", "mt-1 inline-block text-sm font-semibold text-primary")}>Ver membros</Link>
          </FieldRow>
        ))}
      </SettingsGroup>

      <SettingsGroup title="Aberto fora do painel" description="O que outras pessoas conseguem abrir com um link, um código ou no site.">
        {open.length === 0 && <Empty>Nada seu está público agora.</Empty>}
        {open.map((o) => (
          <FieldRow key={o.id} title={o.title} description={o.what} badge={<ToolBadge tone="warning">{o.seen}</ToolBadge>}>
            <div className="flex flex-wrap gap-2 md:justify-end">
              <Link href={o.href} className={toolButton({ variant: "ghost" })}>Abrir</Link>
              <Link href={o.manage} className={toolButton({})}>Mudar ou tirar do ar</Link>
            </div>
          </FieldRow>
        ))}
      </SettingsGroup>

      <SettingsGroup title="Suas escolhas">
        <FieldRow title="Convites para equipes" badge={<ToolBadge tone={prefs.allowTeamInvites ? "warning" : "success"}>{prefs.allowTeamInvites ? "Ligados" : "Desligados"}</ToolBadge>} description="Se outras pessoas podem adicionar você.">
          <Link href="/dashboard/settings?tab=preferencias" className={toolButton({ className: "md:float-right" })}>Mudar em Preferências</Link>
        </FieldRow>
      </SettingsGroup>
    </>
  );
}

/* ---------------------------------------------------- Histórico de atividades */

export async function HistoryTab({ userId, page }: { userId: string; page: number }) {
  const { rows, more } = await getHistory(userId, page);
  const link = (p: number) => `${TRUST.tab("historico")}&pagina=${p}`;
  return (
    <SettingsGroup title="O que mudou na conta" description="Entradas, cargos, exclusões, transferências e exportações do último ano. Só você vê esta lista.">
      {rows.length === 0 && <Empty>{page > 1 ? "Não há mais nada." : "Ainda não há nada aqui. As próximas ações importantes aparecem nesta lista."}</Empty>}
      {rows.length > 0 && (
        <ol className="divide-y divide-base-300">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-x-6 gap-y-0.5 py-3 text-sm sm:flex-row sm:items-baseline sm:justify-between">
              <span className="min-w-0 break-words font-medium">{describeAccountEvent(r.kind, r.data)}</span>
              <time dateTime={r.createdAt.toISOString()} className="shrink-0 text-xs text-base-content/75">{formatMoment(r.createdAt)}</time>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
        <p>Não reconhece algo? <Link href={TRUST.tab("seguranca")} className={textLink()}>Encerre as outras sessões</Link> e troque a senha.</p>
        <span className="flex gap-2">
          {page > 1 && <Link href={link(page - 1)} className={toolButton({})}>Mais recentes</Link>}
          {more && <Link href={link(page + 1)} className={toolButton({})}>Mais antigas</Link>}
        </span>
      </div>
    </SettingsGroup>
  );
}

/* ----------------------------------------------------- Termos e autorizações */

const GUARDIAN_STATE = (r: { decision: string | null; expiresAt: Date }) =>
  r.decision === "approved" ? ({ text: "Autorizado", tone: "success" } as const)
  : r.decision === "declined" ? ({ text: "Não autorizado", tone: "warning" } as const)
  : r.decision === "revoked" ? ({ text: "Autorização retirada", tone: "warning" } as const)
  : r.expiresAt < new Date() ? ({ text: "Venceu sem resposta", tone: "paper" } as const)
  : ({ text: "Aguardando", tone: "paper" } as const);

export async function ConsentTab({ userId, prefs, band }: { userId: string; prefs: UserPreferences; band: AgeBand | null }) {
  const { acceptances, guardian, stories } = await getConsents(userId);
  const minor = isMinorBand(band);
  return (
    <>
      <SettingsGroup title="Termos e Privacidade" description="As versões que você aceitou.">
        {acceptances.length === 0 && <Empty>Não encontramos um aceite registrado.</Empty>}
        {acceptances.map((a, i) => (
          <FieldRow key={a.version} title={`Versão de ${a.version.split("-").reverse().join("/")}`} badge={i === 0 && <ToolBadge tone="success">Em vigor</ToolBadge>}>
            <p className="text-sm">Aceita em {formatMoment(a.at)}</p>
          </FieldRow>
        ))}
        <p className="flex flex-wrap gap-x-4 gap-y-1 py-4 text-sm">
          <Link href="/legal/terms" className={textLink()}>Termos de Uso</Link>
          <Link href="/legal/privacy" className={textLink()}>Privacidade</Link>
          <Link href="/legal/diretrizes" className={textLink()}>Diretrizes</Link>
        </p>
      </SettingsGroup>

      <SettingsGroup title="Suas autorizações">
        <FieldRow title="E-mails de novidades" badge={<ToolBadge tone={prefs.emailProductUpdates ? "warning" : "success"}>{prefs.emailProductUpdates ? "Autorizados" : "Não autorizados"}</ToolBadge>} description={minor ? "Só para maiores de 18 anos." : "Você pode retirar quando quiser."}>
          {!minor && <Link href="/dashboard/settings?tab=preferencias" className={toolButton({ className: "md:float-right" })}>{prefs.emailProductUpdates ? "Retirar" : "Mudar em Preferências"}</Link>}
        </FieldRow>
        <FieldRow title="Relatos no Faz Parte" description="Retirar um relato tira ele do site na hora.">
          <Link href="/faz-parte/relatos/meus" className={toolButton({ className: "md:float-right" })}>Meus relatos</Link>
        </FieldRow>
        {band && <FieldRow title="Faixa de idade" description="Informada no cadastro. Para corrigir, envie um pedido."><p className="text-sm font-bold">{AGE_BAND_META[band].label}</p><Link href={TRUST.tab("pedidos")} className={textLink("quiet", "mt-1 inline-block text-sm font-semibold text-primary")}>Pedir correção</Link></FieldRow>}
      </SettingsGroup>

      {(guardian || stories.length > 0) && (
        <SettingsGroup title="Autorizações do responsável" description="Seu responsável pode voltar atrás quando quiser, pelo link que recebeu por e-mail.">
          {guardian && (
            <FieldRow title="Uso da conta" badge={<ToolBadge tone={GUARDIAN_STATE(guardian).tone}>{GUARDIAN_STATE(guardian).text}</ToolBadge>}>
              <p className="text-sm">Pedido enviado a {guardian.name} em {formatDay(guardian.createdAt)}.</p>
            </FieldRow>
          )}
          {stories.map((s) => (
            <FieldRow key={s.id} title={s.title || "Relato sem título"} description="Relato no Faz Parte" badge={<ToolBadge tone={GUARDIAN_STATE(s).tone}>{GUARDIAN_STATE(s).text}</ToolBadge>}>
              <p className="text-sm">{s.decidedAt ? `Respondido em ${formatDay(s.decidedAt)}` : `Enviado em ${formatDay(s.createdAt)}`}</p>
            </FieldRow>
          ))}
        </SettingsGroup>
      )}
    </>
  );
}

/* --------------------------------------------------- Denúncias e solicitações */

const inForce = (m: MyMeasure) => !m.revokedAt && (!m.endsAt || m.endsAt > new Date());

export async function RequestsTab({ userId, minor }: { userId: string; minor: boolean }) {
  const [cases, alerts, measures] = await Promise.all([getMyCases(userId), getMyAlerts(userId), getMyMeasures(userId)]);
  return (
    <>
      {minor && <HelpContacts minor />}
      <SettingsGroup
        title="Denunciar"
        description="Conteúdo, comportamento ou falha de segurança. Ninguém fica sabendo que foi você."
        action={<Link href={TRUST.report} className={toolButton({ variant: "primary", size: "md" })}><Flag size={14} aria-hidden /> Fazer uma denúncia</Link>}
      >
        {cases.length === 0 && <Empty>Você ainda não enviou nada.</Empty>}
        {cases.map((c) => (
          <FieldRow key={c.id} title={c.code} badge={<ToolBadge tone={c.status === "closed" ? "success" : "paper"}>{CASE_STATUS_LABEL[c.status]}</ToolBadge>} description={`${CASE_KIND_LABEL[c.kind as CaseKind]} de ${formatDay(c.createdAt)}`}>
            <p className="text-sm font-bold">{caseCategoryLabel(c.kind, c.category)}</p>
            {c.response ? (
              <p className="mt-1 whitespace-pre-line text-sm leading-6">{c.outcome && `${OUTCOME_LABEL[c.outcome as Outcome] ?? ""}. `}{c.response}</p>
            ) : (
              <p className="mt-1 text-sm text-base-content/75">{c.dueAt ? `Respondemos até ${formatDay(c.dueAt)}.` : "Uma pessoa da equipe vai ler e responder aqui."}</p>
            )}
          </FieldRow>
        ))}
      </SettingsGroup>

      {alerts.length > 0 && (
        <SettingsGroup title="Pedidos de esclarecimento" description="O Stage Integrity achou registros fora do padrão. Não é uma acusação: conte o que aconteceu. O registro original não muda, e só você e a revisão veem isto.">
          {alerts.map((a) => (
            <AlertCard
              key={a.id}
              alert={{
                id: a.id, category: a.category, rule: a.rule, product: a.product, label: a.resourceLabel, evidence: a.evidence, status: a.status, createdAt: a.createdAt.toISOString(),
                log: [
                  ...a.answers.map((r) => ({ id: r.id, mine: true, title: r.reason, body: r.body, at: r.createdAt.toISOString() })),
                  ...a.decisions.map((d) => ({ id: d.id, mine: false, title: d.decision as string, body: d.message, at: d.createdAt.toISOString() })),
                ].sort((x, y) => x.at.localeCompare(y.at)),
              }}
            />
          ))}
        </SettingsGroup>
      )}

      {measures.length > 0 && (
        <SettingsGroup title="Medidas na sua conta" description="Sempre decididas por uma pessoa. Você pode contestar.">
          {measures.map((m) => (
            <FieldRow key={m.id} title={MEASURE_LABEL[m.kind]} badge={<ToolBadge tone={m.kind !== "warning" && inForce(m) ? "warning" : "paper"}>{m.kind === "warning" ? "Aviso" : m.revokedAt ? "Retirada" : inForce(m) ? "Em vigor" : "Terminou"}</ToolBadge>} description={<>{formatDay(m.createdAt)}{m.endsAt && ` até ${formatDay(m.endsAt)}`}</>}>
              <p className="whitespace-pre-line text-sm leading-6">{m.reason}</p>
              <p className="mt-1 text-xs leading-5 text-base-content/75">{MEASURE_RULES[m.rule as MeasureRule] ?? m.rule}{m.scopes.length > 0 && `. Restrito: ${m.scopes.map((s) => SCOPE_LABEL[s as MeasureScope]?.toLowerCase() ?? s).join("; ")}.`}</p>
              {inForce(m) && <div className="mt-3"><AppealButton about="measure" id={m.id} /></div>}
            </FieldRow>
          ))}
        </SettingsGroup>
      )}

      <SettingsGroup title="Pedir algo sobre os seus dados" description="Respondemos em até 15 dias.">
        <div className="space-y-4 py-5">
          <InlineAlert type="info">Para baixar uma cópia, limpar o espaço pessoal ou excluir a conta, use <Link href="/dashboard/settings?tab=dados" className={textLink()}>Dados</Link>: é na hora.</InlineAlert>
          <DataRequestForm />
        </div>
      </SettingsGroup>
    </>
  );
}
