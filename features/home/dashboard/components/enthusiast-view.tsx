import Link from "next/link";
import { ArrowUpRight, Book, Cuboid, Lightbulb, Timer, Trophy } from "lucide-react";
import { ButtonLink } from "@robostage/stageui/core/Button";
import type { Tool } from "@robostage/stageui/platform/Dashboard";
import type { DashboardData } from "@/features/home/dashboard/lib/data";
import { COMPETICOES } from "@/features/leagues/shared/lib/competicoes";
import { GoalsPanel, PracticalHome, pickWork } from "./practical-home";
import { ModeGauge, QuietEmpty, StatRingCard, WeekBars, primaryLeague } from "./shared";

const RELATION_LABEL: Record<string, string> = {
  participante: "Participa",
  interessado: "Interesse",
};

/** Entusiasta — descobrir e experimentar, sem métricas de cobrança. */
export function EnthusiastDashboard({ data }: { data: DashboardData }) {
  const {
    leagueInterests,
    recentDocuments,
    recentTests,
    totalExecutions,
    dailyExecutions,
    testsByMode,
    milestones,
    completedMilestones,
  } = data;
  const league = primaryLeague(data);

  const steps = [
    { done: leagueInterests.length > 0, label: "Escolher uma liga" },
    { done: recentDocuments.length > 0, label: "Escrever uma página" },
    { done: recentTests.length > 0, label: "Criar um teste" },
    { done: totalExecutions > 0, label: "Rodar uma execução" },
  ];
  const doneSteps = steps.filter((s) => s.done).length;

  const tools: Tool[] = [
    { title: "Engrena", description: "Projetos, páginas, tarefas e agenda conectados.", href: "/dashboard/engrena", icon: Book, tone: "secondary" },
    { title: "QuickBrick", description: "Caderno de engenharia com diagramas.", href: "/dashboard/quickbrick", icon: Cuboid, tone: "primary" },
    { title: "ThinkLab", description: "Fluxogramas, gráficos e desenhos do projeto.", href: "/dashboard/thinklab", icon: Lightbulb, tone: "accent", tag: "Beta" },
    { title: "Cronômetro", description: "Treine com o tempo oficial de round.", href: `/${league?.code ?? "fll"}/timers`, icon: Timer, tone: "ink" },
  ];

  return (
    <PracticalHome
      data={data}
      phrase={league ? `Acompanhando ${league.name}.` : "Escolha uma liga para acompanhar as novidades."}
      stats={[
        { label: "Exploração", value: `${doneSteps}/${steps.length}` },
        { label: "Ligas", value: leagueInterests.length },
        { label: "Execuções", value: totalExecutions },
      ]}
      action={
        <ButtonLink
          href={league ? `/${league.code}` : "/dashboard/leagues"}
          tone="primary"
          size="sm"
          iconLeft={<Trophy size={14} />}
        >
          {league ? `Ver ${league.name}` : "Escolher uma liga"}
        </ButtonLink>
      }
      work={pickWork(data, ["documents", "tests"])}
      workEmpty={
        <QuietEmpty
          icon={<Book size={18} />}
          text="Nada por aqui ainda. Que tal começar com uma página no Engrena?"
          href="/dashboard/documents"
          cta="Criar página"
        />
      }
      tools={tools}
      aside={
        <>
          <StatRingCard
            title="Sua exploração"
            value={doneSteps}
            max={steps.length}
            tone="success"
            label={`${doneSteps}/${steps.length}`}
            caption={
              <ul className="space-y-1">
                {steps.map((s) => (
                  <li key={s.label} className={s.done ? "text-base-content line-through decoration-success/60" : ""}>
                    {s.done ? "✓" : "○"} {s.label}
                  </li>
                ))}
              </ul>
            }
          />
          <WeekBars points={dailyExecutions} title="Seu ritmo" />
          <ModeGauge rows={testsByMode} />
          {milestones.length + completedMilestones > 0 && <GoalsPanel milestones={milestones} completed={completedMilestones} limit={2} />}
        </>
      }
      next={{
        title: "Suas ligas",
        kicker: "Interesses",
        href: "/dashboard/leagues",
        action: "Gerenciar",
        content:
          leagueInterests.length === 0 ? (
            <QuietEmpty icon={<Trophy size={18} />} text="Você ainda não marcou nenhuma liga." href="/dashboard/leagues" cta="Escolher" />
          ) : (
            <ul className="space-y-2">
              {leagueInterests.slice(0, 4).map((l) => {
                const code = l.leagueCode.toLowerCase();
                return (
                  <li key={l.id}>
                    <Link
                      href={Object.prototype.hasOwnProperty.call(COMPETICOES, code) ? `/${code}` : "/dashboard/leagues"}
                      className="group flex items-center gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3 transition-colors hover:border-primary/40"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-primary/10 text-primary">
                        <Trophy size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{l.leagueName}</span>
                        <span className="block truncate text-[11px] text-base-content/50">
                          {RELATION_LABEL[l.relationType] ?? l.relationType}
                          {l.teamName ? ` · ${l.teamName}` : ""}
                          {l.season ? ` · ${l.season}` : ""}
                        </span>
                      </span>
                      <ArrowUpRight size={15} className="shrink-0 text-base-content/35 group-hover:text-primary" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ),
      }}
    />
  );
}
