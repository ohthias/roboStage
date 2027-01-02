import { CalendarDays, ChevronRight, Lock, Radio, User, Users } from "lucide-react";
import { roleLabel } from "@/features/stagebook/lib/team-permissions";
import type { MyTeamSummary } from "@/features/stagebook/lib/team-queries";
import { CreateTeamButton } from "./create-team-modal";
import { TeamAvatar } from "./team-avatar";
import { EnterSpaceCard } from "./enter-space-card";

/**
 * "Suas equipes": o espaço pessoal e cada equipe numa lista. Entrar numa
 * linha também torna aquele espaço o ativo (o mesmo da barra lateral).
 */
export function TeamsHub({
  teams,
  activeId,
  canCreateTeam,
}: {
  teams: MyTeamSummary[];
  activeId: string | null;
  canCreateTeam: boolean;
}) {
  const row = (active: boolean) =>
    `group flex w-full items-center gap-4 px-4 py-3.5 transition-colors hover:bg-base-200/60 focus-visible:bg-base-200/60 focus-visible:outline-none ${
      active ? "bg-primary/[0.04]" : ""
    }`;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Suas equipes</h1>
          <p className="mt-1 max-w-lg text-sm text-base-content/55">
            Escolha onde trabalhar. O espaço que você abrir vira o ativo: Kanban, LabTest, documentos e agenda passam a
            abrir nele.
          </p>
        </div>
        {canCreateTeam && <CreateTeamButton />}
      </div>

      <ul className="divide-y divide-base-200 overflow-hidden rounded-xl border border-base-300/80 bg-base-100">
        {/* Espaço pessoal */}
        <li>
          <EnterSpaceCard teamId={null} isActive={activeId === null} href="/dashboard" className={row(activeId === null)}>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-base-content text-base-100">
              <User size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-semibold">Espaço pessoal</span>
                {activeId === null && <ActiveBadge />}
              </span>
              <span className="block truncate text-xs text-base-content/50">Seus testes, páginas e quadros, só seus.</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-base-content/30 transition-transform group-hover:translate-x-0.5" />
          </EnterSpaceCard>
        </li>

        {teams.map((team) => {
          const active = team.id === activeId;
          return (
            <li key={team.id}>
              <EnterSpaceCard teamId={team.id} isActive={active} href={`/dashboard/team/${team.id}`} className={row(active)}>
                <TeamAvatar name={team.name} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-semibold">{team.name}</span>
                    {active && <ActiveBadge />}
                    {team.liveSession && (
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success"
                        title={team.liveSession}
                      >
                        <Radio size={11} className="motion-safe:animate-pulse" /> Treino agora
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-base-content/50">
                    {[roleLabel(team.role), team.subtitle].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="hidden shrink-0 items-center gap-4 text-xs text-base-content/50 sm:flex">
                  <span className="inline-flex items-center gap-1" title="Membros">
                    <Users size={13} /> {team.memberCount}
                  </span>
                  {team.upcomingEvents > 0 && (
                    <span className="inline-flex items-center gap-1" title="Próximos eventos">
                      <CalendarDays size={13} /> {team.upcomingEvents}
                    </span>
                  )}
                </span>
                <ChevronRight size={16} className="shrink-0 text-base-content/30 transition-transform group-hover:translate-x-0.5" />
              </EnterSpaceCard>
            </li>
          );
        })}
      </ul>

      {teams.length === 0 && (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-base-300 p-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Users size={18} />
          </span>
          <h2 className="font-semibold">Você ainda não está em nenhuma equipe</h2>
          <p className="max-w-sm text-sm text-base-content/60">
            Uma equipe junta treinos, metas, Kanbans, ThinkLabs e LabTests num só lugar.
            {canCreateTeam
              ? " Crie a sua ou aceite um convite que chegou por e-mail."
              : " Peça a um técnico ou mentor que te convide por e-mail."}
          </p>
          {canCreateTeam ? (
            <div className="mt-1">
              <CreateTeamButton />
            </div>
          ) : (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-base-content/45">
              <Lock size={12} />
              Criar equipe é permitido a mentores técnicos, entusiastas e organizadores.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ActiveBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
      Ativo
    </span>
  );
}
