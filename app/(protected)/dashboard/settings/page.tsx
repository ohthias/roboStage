import Link from "next/link";
import { Suspense } from "react";
import { currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import {
  ArrowLeft,
  BarChart3,
  Database,
  Eye,
  FileCheck2,
  Flag,
  History,
  KeyRound,
  Mail,
  Plug,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { cn } from "@robostage/stageui/lib";
import { PageHeader, PageShell } from "@robostage/stageui/platform/PageHeader";
import { requireAuthenticatedUser } from "@/features/stagebook/lib/scope";
import { getPreferencesFor } from "@/features/stagebook/lib/preferences-core";
import { getUserUsage } from "@/features/stagebook/lib/usage";
import { getAccountDeletionPreview } from "@/features/stagebook/actions/account";
import { isPersonaType } from "@/features/stagebook/lib/persona";
import { personaChoices } from "@/features/stagebook/lib/persona-lock";
import type { CleanupCategory } from "@/features/stagebook/lib/cleanup-categories";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import { ProfileSection } from "@/features/stagebook/settings/components/profile-section";
import { PersonaSection } from "@/features/stagebook/settings/components/persona-section";
import { EmailSection } from "@/features/stagebook/settings/components/email-section";
import { PasswordSection } from "@/features/stagebook/settings/components/password-section";
import { IntegrationsSection, PreferencesSection } from "@/features/stagebook/settings/components/preferences-section";
import { SecuritySection } from "@/features/stagebook/settings/components/security-section";
import { UsagePanel } from "@/features/stagebook/settings/components/usage-panel";
import { DataSection } from "@/features/stagebook/settings/components/data-section";
import { AgeInfo } from "@/features/account/components/age-info";
import { isAgeBand } from "@/features/account/lib/age";
import { AccessTab, ConsentTab, HistoryTab, RequestsTab } from "@/features/trust/components/CenterTabs";
import { isMinorBand } from "@/features/account/lib/age";
import { SettingsIntro } from "@/features/stagebook/settings/components/settings-card";
import { ReverifyProvider } from "@/features/stagebook/settings/components/reverify";
import { LeaguesView } from "@/features/stagebook/leagues/components/leagues-view";
import { LeagueNewsBanner } from "@/features/stagebook/leagues/components/league-news-banner";
import { loadLeagueItems } from "@/features/stagebook/leagues/lib/load";

const GROUPS = ["Conta", "Acesso", "Central de Segurança", "Plataforma", "Seus dados"] as const;

type TabMeta = {
  id: string;
  label: string;
  group: (typeof GROUPS)[number];
  icon: LucideIcon;
  /** Uma linha: o que a pessoa resolve nesta aba. */
  description: string;
};

const TABS = [
  { id: "perfil", label: "Meus dados", group: "Conta", icon: UserRound, description: "Foto, nome, nome de usuário e o tipo da sua conta." },
  { id: "email", label: "E-mail", group: "Conta", icon: Mail, description: "Endereços ligados à conta e qual deles recebe os avisos." },
  { id: "senha", label: "Senha", group: "Acesso", icon: KeyRound, description: "Crie ou troque a senha usada para entrar." },
  { id: "seguranca", label: "Proteção da conta", group: "Central de Segurança", icon: ShieldCheck, description: "Sessões abertas e verificação em duas etapas." },
  { id: "equipes", label: "Privacidade e equipe", group: "Central de Segurança", icon: Eye, description: "Quem vê cada espaço e o que está aberto para fora." },
  { id: "historico", label: "Histórico", group: "Central de Segurança", icon: History, description: "As ações importantes na sua conta." },
  { id: "termos", label: "Termos e autorizações", group: "Central de Segurança", icon: FileCheck2, description: "O que você aceitou e o que pode retirar." },
  { id: "pedidos", label: "Denúncias e pedidos", group: "Central de Segurança", icon: Flag, description: "Denuncie, explique um registro, conteste ou peça algo sobre seus dados." },
  { id: "preferencias", label: "Preferências", group: "Plataforma", icon: SlidersHorizontal, description: "Menu, painéis e quem pode te convidar para equipes." },
  { id: "integracoes", label: "Integrações", group: "Plataforma", icon: Plug, description: "Ferramentas do ecossistema que aparecem no seu painel." },
  { id: "ligas", label: "Ligas e competições", group: "Plataforma", icon: Trophy, description: "Onde sua equipe compete, o que você acompanha e o que cada liga libera nas ferramentas." },
  { id: "uso", label: "Uso", group: "Seus dados", icon: BarChart3, description: "Quanto conteúdo você criou e onde ele está." },
  { id: "dados", label: "Dados", group: "Seus dados", icon: Database, description: "Baixe uma cópia, limpe o espaço pessoal ou exclua a conta." },
] as const satisfies readonly TabMeta[];

type TabId = (typeof TABS)[number]["id"];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; pagina?: string }> }) {
  const { tab: rawTab, pagina } = await searchParams;
  const tab: TabId = TABS.find((t) => t.id === rawTab)?.id ?? "perfil";
  const tabIndex = TABS.findIndex((t) => t.id === tab);
  const current = TABS[tabIndex];

  const userId = await requireAuthenticatedUser();
  const [clerkUser, row, prefs] = await Promise.all([
    currentUser(),
    db.query.users.findFirst({ where: eq(users.id, userId), columns: { personaType: true, createdAt: true, ageBand: true, personaSwitchedAt: true, personaPrevious: true } }),
    getPreferencesFor(userId),
  ]);
  const persona = isPersonaType(row?.personaType) ? row.personaType : null;
  const displayName = [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") || "Sua conta";
  const email = clerkUser?.primaryEmailAddress?.emailAddress ?? null;
  // Conta criada: a linha do banco (webhook) ou, na falta dela, o Clerk.
  const choices = personaChoices({
    createdAt: row?.createdAt ?? clerkUser?.createdAt ?? 0,
    current: persona,
    switchedAt: row?.personaSwitchedAt,
    previous: row?.personaPrevious,
  });

  return (
    <PageShell width="xl">
      <PageHeader
        kicker="Conta"
        title="Configurações"
        sticker="gear"
        stickerTone="primary"
        description="Seus dados, o acesso à conta e como o RoboStage se comporta para você. As mudanças valem só para a sua conta."
        actions={
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-base-300 bg-base-100 px-3 text-sm font-semibold transition-colors hover:bg-base-200/60"
          >
            <ArrowLeft size={15} /> Voltar ao painel
          </Link>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <SettingsNav active={tab} />

        <div className="min-w-0 space-y-8">
          <SettingsIntro index={tabIndex + 1} group={current.group} title={current.label} description={current.description} />

          {tab === "ligas" && <LeaguesTab userId={userId} />}

          {/* Ligas e Tags usam o kit ferramenta direto; as demais abas passam pela ponte de formulários. */}
          {tab !== "ligas" && (
          <ReverifyProvider>
            <div className="stage-form-bridge space-y-8">
              {tab === "perfil" && (
                <>
                  <ProfileSection />
                  <PersonaSection current={persona} choices={choices} prefs={prefs} />
                  <AgeInfo current={isAgeBand(row?.ageBand) ? row.ageBand : null} />
                </>
              )}
              {tab === "email" && <EmailSection />}
              {tab === "senha" && <PasswordSection />}
              {tab === "seguranca" && <SecuritySection />}
              {tab === "equipes" && <AccessTab userId={userId} prefs={prefs} />}
              {tab === "historico" && <HistoryTab userId={userId} page={Math.min(500, Math.max(1, Math.trunc(Number(pagina)) || 1))} />}
              {tab === "termos" && <ConsentTab userId={userId} prefs={prefs} band={isAgeBand(row?.ageBand) ? row.ageBand : null} />}
              {tab === "pedidos" && <RequestsTab userId={userId} minor={isMinorBand(row?.ageBand)} />}
              {tab === "preferencias" && <PreferencesSection initial={prefs} persona={persona} />}
              {tab === "integracoes" && (
                <IntegrationsSection initial={prefs} showliveUrl={SHOWLIVE_URL} />
              )}
              {tab === "uso" && <UsagePanel usage={await getUserUsage(userId)} />}
              {tab === "dados" && <DataTab userId={userId} />}
            </div>
          </ReverifyProvider>
          )}
        </div>
      </div>
    </PageShell>
  );
}

/** Menu das abas: lista agrupada no desktop, faixa rolável no celular. */
function SettingsNav({ active }: { active: TabId }) {
  return (
    <nav aria-label="Seções das configurações" className="min-w-0 lg:sticky lg:top-20 lg:self-start">
      {/* celular e tablet */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:hidden">
        {TABS.map(({ id, label, icon: Icon }) => {
          const on = id === active;
          return (
            <Link
              key={id}
              href={`/dashboard/settings?tab=${id}`}
              aria-current={on ? "page" : undefined}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm border px-3 text-[13px] font-semibold transition-colors",
                on
                  ? "stage-noise border-transparent bg-primary text-primary-content"
                  : "border-base-300 bg-base-100 text-base-content/70 hover:text-base-content",
              )}
            >
              <Icon size={14} />
              {label}
            </Link>
          );
        })}
      </div>

      {/* desktop */}
      <div className="hidden space-y-5 lg:block">
        {GROUPS.map((group) => (
          <div key={group}>
            <p className="stage-kicker mb-2 px-3 text-base-content/40">/ {group}</p>
            <ul className="space-y-1">
              {TABS.filter((t) => t.group === group).map(({ id, label, icon: Icon }) => {
                const on = id === active;
                return (
                  <li key={id}>
                    <Link
                      href={`/dashboard/settings?tab=${id}`}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        "flex h-10 items-center gap-2.5 rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm px-3 text-sm transition-colors",
                        on
                          ? "stage-noise stage-shadow bg-primary font-bold text-primary-content"
                          : "font-medium text-base-content/65 hover:bg-base-200 hover:text-base-content",
                      )}
                    >
                      <Icon size={16} className="shrink-0" />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

/** Ligas e competições: a mesma tela de antes, agora como aba das configurações. */
async function LeaguesTab({ userId }: { userId: string }) {
  const { items, followed } = await loadLeagueItems(userId);
  return (
    <LeaguesView
      leagues={items}
      news={
        <Suspense fallback={<div className="h-72 animate-pulse rounded-tl-[30px] rounded-br-[30px] bg-base-200" aria-hidden />}>
          <LeagueNewsBanner followed={followed} />
        </Suspense>
      }
    />
  );
}

async function DataTab({ userId }: { userId: string }) {
  const [usage, teams] = await Promise.all([getUserUsage(userId), getAccountDeletionPreview()]);
  const personal = (key: string) => usage.categories.find((c) => c.key === key)?.personalCount ?? 0;

  const counts: Record<CleanupCategory, number> = {
    documents: personal("documents"),
    kanban: personal("boards"),
    thinklab: personal("thinklab"),
    tests: personal("tests"),
    calendar: personal("events"),
    labels: personal("tags") + personal("milestones"),
    notifications: personal("notifications"),
  };

  return <DataSection counts={counts} teams={teams} />;
}
