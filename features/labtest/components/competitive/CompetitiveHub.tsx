// Página do modo Competitivo: escolha a competição e veja só os protocolos
// dela, agrupados pelo tipo de treino, com a chamada de cada um, os
// indicadores principais e os testes que a equipe já tem.

import Link from "next/link";
import { ArrowRight, FlaskConical, History, Plus, Sparkles } from "lucide-react";
import { PageHeader, PageShell } from "@robostage/stageui/platform/PageHeader";
import { ToolBadge } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { getProtocol } from "@/features/labtest/competitions/registry";
import { ACCESS_LABEL, activeModalities, protocolsFor, type CompetitiveAccess } from "@/features/labtest/competitions/access";
import { LockedProtocols } from "./CompetitivePickers";
import { LABTEST_MODES } from "@/features/labtest/modes";
import { listHref, testCompetitionKey } from "@/features/labtest/lib/list-filters";
import { resolveTestProtocol } from "@/features/labtest/protocols/runtime";
import { LabTestTabs } from "@/features/labtest/components/LabTestTabs";
import { COMPETITION_ICONS, TONE_CLASSES } from "./visuals";
import { ctaOf, groupByCategory, mainIndicators } from "./presentation";
import { textLink } from "@/components/kit/TextLink";

type HubTest = {
  id: string;
  name: string;
  mode: string;
  config: unknown;
  lastExecutedAt: Date | null;
  createdAt: Date;
  executionCount: number;
};

const competitive = LABTEST_MODES.find((m) => m.key === "competitive")!;
const lastTouch = (t: HubTest) => (t.lastExecutedAt ?? t.createdAt).getTime();

export function CompetitiveHub({
  tests,
  selected,
  access,
}: {
  tests: HubTest[];
  selected?: string | null;
  /** Ligas ativas na conta: só elas aparecem; quem acompanha vê menos protocolos. */
  access: CompetitiveAccess;
}) {
  const MODALITIES = activeModalities(access);
  const byModality = new Map<string, HubTest[]>();
  for (const t of tests) {
    const key = testCompetitionKey(t);
    if (key) byModality.set(key, [...(byModality.get(key) ?? []), t]);
  }
  // Sem escolha: a competição mexida por último, senão a primeira.
  const latest = [...tests].sort((a, b) => lastTouch(b) - lastTouch(a)).map(testCompetitionKey).find(Boolean);
  const current = MODALITIES.find((m) => m.key === selected) ?? MODALITIES.find((m) => m.key === latest) ?? MODALITIES[0];
  // Testes de ligas que saíram da conta continuam acessíveis (nada é apagado).
  const inactive = tests.filter((t) => {
    const key = testCompetitionKey(t);
    return key && !access[key];
  });
  if (!current) return <NoLeagues tests={inactive} total={tests.length} />;
  const { competition, modality } = current;
  const { allowed, locked } = protocolsFor(modality, current.access);
  const list = (byModality.get(current.key) ?? []).sort((a, b) => lastTouch(b) - lastTouch(a));
  const testsOf = (protocolId: string) => list.filter((t) => resolveTestProtocol(t)?.id === protocolId);
  const retired = list.filter((t) => resolveTestProtocol(t)?.status === "deprecated");
  const tone = TONE_CLASSES[modality.tone];
  const Icon = COMPETITION_ICONS[modality.icon];
  const newHref = (protocolId: string) =>
    `/dashboard/labtest/new?modo=competitivo&competicao=${competition.id}&modalidade=${modality.id}&protocolo=${protocolId}`;

  return (
    <PageShell width="full" className="min-h-full">
      <PageHeader
        kicker="LabTest"
        title="Compe"
        highlight="titivo"
        description={competitive.description}
        sticker="gear"
        stickerTone="primary"
        actions={
          <div className="flex items-center gap-2">
            <LabTestTabs active="competitivo" counts={{ competitivo: tests.length }} />
            <Link
              href={`/dashboard/labtest/new?modo=competitivo&competicao=${competition.id}&modalidade=${modality.id}`}
              className={`${kit.btn} ${kit.sm} ${kit.primary} rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm`}
            >
              <Plus /> Novo teste
            </Link>
          </div>
        }
      />

      <nav aria-label="Competição" className="-mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1">
        {MODALITIES.map((m) => {
          const active = m.key === current.key;
          const MIcon = COMPETITION_ICONS[m.modality.icon];
          const t = TONE_CLASSES[m.modality.tone];
          const count = byModality.get(m.key)?.length ?? 0;
          return (
            <Link
              key={m.key}
              href={`/dashboard/labtest/competitivo?competicao=${encodeURIComponent(m.key)}`}
              aria-current={active ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-tl-lg rounded-br-lg border px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                active ? `${t.ring} ${t.soft} ring-2 font-semibold` : "border-base-300 text-base-content/70 hover:border-base-content/30"
              }`}
            >
              <span className={`flex size-6 items-center justify-center rounded ${t.chip}`}>
                <MIcon className="size-3.5" />
              </span>
              {m.modality.name}
              {count > 0 && <span className="font-mono text-[11px] text-base-content/50">{count}</span>}
              {m.access === "follower" && <span className="text-[10px] font-normal text-base-content/50">acompanhando</span>}
            </Link>
          );
        })}
      </nav>

      <section aria-labelledby="modality-title" className="flex flex-col gap-6 motion-safe:animate-rise">
        <header className={`flex flex-wrap items-start gap-3 rounded-tl-2xl rounded-br-2xl border border-base-300 p-4 ${tone.soft}`}>
          <span className={`flex size-11 shrink-0 items-center justify-center rounded-tl-lg rounded-br-lg ${tone.chip}`}>
            <Icon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/50">{competition.name}</p>
            <h2 id="modality-title" className="flex flex-wrap items-center gap-2 text-xl font-bold tracking-tight">
              {modality.name}
              <ToolBadge tone={current.access === "participant" ? "success" : "info"}>{ACCESS_LABEL[current.access]}</ToolBadge>
              {modality.availability === "new" && (
                <ToolBadge tone="accent">
                  <Sparkles className="size-3" /> Novo
                </ToolBadge>
              )}
            </h2>
            <p className="text-sm text-base-content/60">{modality.description}</p>
          </div>
          <Link
            href={listHref({}, { modo: "competitivo", competicao: current.key })}
            className="shrink-0 text-right text-xs text-base-content/60 hover:text-primary"
          >
            <span className="block text-2xl font-black text-base-content">{list.length}</span>
            {list.length === 1 ? "teste" : "testes"} · ver todos
          </Link>
        </header>

        {groupByCategory(allowed).map((group) => (
          <div key={group.category}>
            <h3 className="text-sm font-bold">{group.label}</h3>
            {group.hint && <p className="mb-2 text-xs text-base-content/55">{group.hint}</p>}
            <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {group.protocols.map((protocol) => {
                const own = testsOf(protocol.id);
                return (
                  <li key={protocol.id} className="flex flex-col rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100">
                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/45">{protocol.name}</p>
                      <p className="text-[13px] leading-5 text-base-content/70">{protocol.description}</p>
                      <ul className="flex flex-wrap gap-1" aria-label="Indicadores principais">
                        {mainIndicators(protocol).map((label) => (
                          <li key={label} className="rounded bg-base-200 px-1.5 py-0.5 text-[10px] text-base-content/65">
                            {label}
                          </li>
                        ))}
                      </ul>
                      {own.length > 0 && (
                        <ul className="mt-1 flex flex-col gap-1 border-t border-base-300 pt-2">
                          {own.slice(0, 2).map((t) => (
                            <li key={t.id}>
                              <Link href={`/dashboard/labtest/${t.id}`} className="group flex items-center gap-2 text-xs hover:text-primary">
                                <FlaskConical className="size-3.5 shrink-0 text-base-content/40" />
                                <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
                                <span className="shrink-0 text-[10px] text-base-content/45">
                                  {protocol.compares ? "comparação" : `${t.executionCount} ${t.executionCount === 1 ? "tentativa" : "tentativas"}`}
                                </span>
                                <ArrowRight className="size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                              </Link>
                            </li>
                          ))}
                          {own.length > 2 && <li className="text-[10px] text-base-content/45">+ {own.length - 2} teste(s)</li>}
                        </ul>
                      )}
                    </div>
                    <Link
                      href={newHref(protocol.id)}
                      className="flex items-center justify-between gap-2 rounded-br-xl border-t border-base-300 px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      {ctaOf(protocol)}
                      <ArrowRight className="size-4" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {locked.length > 0 && (
          <LockedProtocols protocols={locked.map((p) => ({ id: p.id, label: p.cta ?? p.name, description: p.description }))} />
        )}

        {retired.length > 0 && (
          <div className="rounded-xl border border-dashed border-base-300 p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <History className="size-4 text-base-content/50" /> Testes de protocolos descontinuados
            </h3>
            <p className="mb-2 text-xs text-base-content/55">
              Continuam abertos, com histórico e análise. Para novos testes, use o protocolo indicado.
            </p>
            <ul className="flex flex-col gap-1.5">
              {retired.slice(0, 8).map((t) => {
                const p = resolveTestProtocol(t)!;
                const replacement = p.deprecated?.replacement ? getProtocol(p.deprecated.replacement) : null;
                return (
                  <li key={t.id} className="flex flex-wrap items-center gap-2 text-xs">
                    <Link href={`/dashboard/labtest/${t.id}`} className={textLink("quiet", "font-medium")}>
                      {t.name}
                    </Link>
                    <span className="text-base-content/50">{p.name}</span>
                    {replacement ? (
                      <span className="text-base-content/50">→ agora: {replacement.name}</span>
                    ) : p.deprecated?.calibrabot ? (
                      <span className="text-base-content/50">→ agora: estudo no CalibraBot</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {inactive.length > 0 && <InactiveTests tests={inactive} />}
    </PageShell>
  );
}

function InactiveTests({ tests }: { tests: HubTest[] }) {
  return (
    <section className="mt-8 rounded-xl border border-dashed border-base-300 p-4">
      <h3 className="text-sm font-bold">Testes de ligas que não estão ativas</h3>
      <p className="mb-2 text-xs text-base-content/55">
        Continuam abertos, com histórico e análise. Para criar testes novos dessas ligas, ative-as em{" "}
        <Link href="/dashboard/settings?tab=ligas" className="font-semibold text-primary hover:underline">
          Ligas e Competições
        </Link>
        .
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {tests.slice(0, 12).map((t) => (
          <li key={t.id}>
            <Link href={`/dashboard/labtest/${t.id}`} className={textLink("quiet", "text-xs")}>
              {t.name}
            </Link>
          </li>
        ))}
        {tests.length > 12 && <li className="text-xs text-base-content/50">+ {tests.length - 12}</li>}
      </ul>
    </section>
  );
}

function NoLeagues({ tests, total }: { tests: HubTest[]; total: number }) {
  return (
    <PageShell width="full" className="min-h-full">
      <PageHeader kicker="LabTest" title="Compe" highlight="titivo" description={competitive.description} sticker="gear" stickerTone="primary" />
      <section className="flex flex-col items-start gap-3 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-6">
        <h2 className="text-lg font-bold">Ative suas ligas para usar o Competitivo</h2>
        <p className="max-w-2xl text-sm text-base-content/65">
          O Competitivo mostra só as competições das ligas da sua conta. Quem participa da liga treina com todos os protocolos;
          quem acompanha conhece a competição com os protocolos de entrada.
        </p>
        <Link href="/dashboard/settings?tab=ligas" className={`${kit.btn} ${kit.sm} ${kit.primary}`}>
          Ir para Ligas e Competições
        </Link>
        {total > 0 && <p className="text-xs text-base-content/50">Seus {total} testes do Competitivo continuam abertos na lista do LabTest.</p>}
      </section>
      {tests.length > 0 && <InactiveTests tests={tests} />}
    </PageShell>
  );
}
