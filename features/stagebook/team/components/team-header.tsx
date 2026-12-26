import Link from "next/link";
import { ArrowLeftRight, Check, ChevronDown, Minus, Settings, type LucideIcon } from "lucide-react";
import { ROLE_META, roleCan, type TeamCapability, type TeamRole } from "@/features/stagebook/lib/team-permissions";
import { TeamAvatar } from "./team-avatar";
import { toolButton } from "@/components/kit";

const CAPABILITY_ROWS: { capability: TeamCapability; label: string }[] = [
  { capability: "tool.create", label: "Ver e criar Kanbans, ThinkLabs e LabTests" },
  { capability: "session.run", label: "Conduzir treinos e marcar presença" },
  { capability: "milestone.manage", label: "Criar e editar os marcos" },
  { capability: "roster.manage", label: "Escala de competições e funções" },
  { capability: "session.delete.any", label: "Excluir sessões de outras pessoas" },
  { capability: "team.edit", label: "Editar nome, foto e perfil" },
  { capability: "team.members.manage", label: "Convidar, remover e trocar cargos" },
  { capability: "team.delete", label: "Excluir a equipe" },
];

export type HeaderTab = {
  id: string;
  label: string;
  Icon: LucideIcon;
  /** Abas do mesmo grupo ficam juntas; entre grupos entra um separador. */
  group: string;
  /** Uma frase sobre para que a aba serve (tooltip). */
  hint: string;
  count?: number;
};

/**
 * Cabeçalho do workspace da equipe: identidade, trocar de equipe, o seu cargo
 * (com o que ele permite) e configurações; abaixo, as seções em abas,
 * agrupadas e fixas logo abaixo da navbar ao rolar.
 */
export function TeamHeader({
  team,
  logoUrl,
  subtitle,
  tabs,
  activeTab,
  role,
  canEditTeam,
}: {
  team: { id: string; name: string };
  logoUrl: string | null;
  subtitle: string;
  tabs: HeaderTab[];
  activeTab: string;
  role: TeamRole;
  canEditTeam: boolean;
}) {
  const base = `/dashboard/team/${team.id}`;

  return (
    <>
      <header className="border-b border-base-300/70 bg-base-100 px-4 sm:px-6">
        <div className="flex items-center gap-3 py-3">
          <TeamAvatar name={team.name} imageUrl={logoUrl} size="md" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold leading-tight tracking-tight">{team.name}</h1>
            {subtitle && <p className="truncate text-xs text-base-content/50">{subtitle}</p>}
          </div>

          <Link
            href="/dashboard/team?view=all"
            className={toolButton({ variant: "ghost", className: "gap-1.5 font-normal text-base-content/60" })}
            title="Ver todas as suas equipes"
          >
            <ArrowLeftRight size={14} />
            <span className="hidden sm:inline">Trocar de equipe</span>
          </Link>

          {/* Cargo: abre o que ele permite */}
          <div className="dropdown dropdown-end hidden sm:block">
            <div
              tabIndex={0}
              role="button"
              className={toolButton({ className: "gap-1 px-3 font-medium" })}
              aria-label={`Seu cargo: ${ROLE_META[role].label}. Ver o que você pode fazer`}
            >
              {ROLE_META[role].label}
              <ChevronDown size={13} className="opacity-50" />
            </div>
            <div
              tabIndex={0}
              className="dropdown-content z-40 mt-2 w-72 rounded-xl border border-base-300 bg-base-100 p-3 shadow-xl"
            >
              <p className="text-sm font-semibold">Você é {ROLE_META[role].label.toLowerCase()}</p>
              <p className="mt-0.5 text-xs text-base-content/55">{ROLE_META[role].description}</p>
              <ul className="mt-3 space-y-1.5 text-xs">
                {CAPABILITY_ROWS.map(({ capability, label }) => {
                  const allowed = roleCan(role, capability);
                  return (
                    <li key={capability} className={`flex items-start gap-2 ${allowed ? "" : "text-base-content/35"}`}>
                      {allowed ? (
                        <Check size={12} className="mt-0.5 shrink-0 text-success" />
                      ) : (
                        <Minus size={12} className="mt-0.5 shrink-0" />
                      )}
                      {label}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {canEditTeam && (
            <Link
              href={`${base}/settings`}
              className={toolButton({ variant: "ghost", square: true })}
              aria-label="Configurações da equipe"
              title="Configurações da equipe"
            >
              <Settings size={16} />
            </Link>
          )}
        </div>
      </header>

      {/* Seções: fixas logo abaixo da navbar ao rolar. Separadas em grupos:
          o dia a dia, as ferramentas e a memória/pessoas da equipe. */}
      <nav
        aria-label="Seções da equipe"
        className="sticky top-[var(--dash-nav-h,3.5rem)] z-10 border-b border-base-300/70 bg-base-100/95 px-2 backdrop-blur perf-lite:bg-base-100 sm:px-4"
      >
        <ul className="flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
          {tabs.map(({ id, label, Icon, count, group, hint }, i) => {
            const active = id === activeTab;
            const newGroup = i > 0 && tabs[i - 1].group !== group;
            return (
              <li key={id} className="flex shrink-0 items-center">
                {newGroup && <span aria-hidden="true" className="mx-1.5 h-4 w-px bg-base-300" />}
                <Link
                  href={`${base}?tab=${id}`}
                  title={hint}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex h-11 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    active ? "font-semibold text-base-content" : "text-base-content/55 hover:text-base-content"
                  }`}
                >
                  <Icon size={15} className={active ? "text-primary" : "opacity-60"} />
                  {label}
                  {count !== undefined && count > 0 && (
                    <span className="text-[11px] tabular-nums text-base-content/35">{count}</span>
                  )}
                  {active && (
                    <span aria-hidden="true" className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-primary" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
