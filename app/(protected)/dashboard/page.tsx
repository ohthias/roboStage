import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SkeletonBlock } from "@robostage/stageui";
import { ToolHeader } from "@/components/kit/ToolPage";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { requireOnboardingComplete } from "@/features/onboarding/lib/status";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { loadNavCompetition } from "@/features/stagebook/shell/lib/nav-context.server";
import { BLOCK_VIEW, type BenchLoads } from "@/features/bench/components/blocks";
import { BenchSettings } from "@/features/bench/components/bench-settings";
import { ThreadView } from "@/features/bench/components/thread-view";
import { attempt, loadAgenda, loadEventFacts, loadLeagueFacts, loadLesson, loadShowLive, loadTasks } from "@/features/bench/lib/blocks.server";
import { focusTest } from "@/features/bench/lib/focus.server";
import { BLOCKS, visibleBlocks, type BlockId, type ThreadKind } from "@/features/bench/lib/profile";
import { benchContext } from "@/features/bench/lib/prefs.server";
import { eventThread, leagueThread, lessonThread, testThread } from "@/features/bench/lib/thread";
import { dayLabel, daysFromToday, dueOf, greeting, timeLabel } from "@/features/bench/lib/time";
import "@/features/bench/components/bench.css";

export const metadata: Metadata = { title: "Bancada" };

const THREAD_LABEL: Record<ThreadKind, string> = { teste: "Teste", aula: "Aula", evento: "Evento", liga: "Liga" };

/**
 * Bancada: a página inicial do painel. O perfil e as funções ligadas decidem o que aparece;
 * no topo, o trabalho atual e o próximo passo dele em outra ferramenta. Cada
 * bloco carrega por conta própria, então um lento não segura os outros.
 */
export default async function BenchPage({ searchParams }: { searchParams: Promise<{ teste?: string | string[]; fio?: string | string[] }> }) {
  // Antes das consultas: layout e página rodam em paralelo.
  await requireOnboardingComplete();
  const scope = await resolveStagebookScope();
  const [{ teste, fio }, { bench, access, teamId }, [me]] = await Promise.all([
    searchParams,
    benchContext(scope),
    db.select({ name: users.name }).from(users).where(eq(users.id, scope.userId)).limit(1),
  ]);
  const blocks = visibleBlocks(bench, teamId !== null, access.capabilities);
  // Conta sem LabTest que acompanha uma equipe (professor) não tem o fio do teste.
  const threads = bench.threads.filter((t) => t !== "teste" || access.capabilities.labtest);
  const thread = threads.find((t) => t === fio) ?? threads[0];
  const wants = (id: BlockId) => blocks.includes(id);
  const none = Promise.resolve(null);
  const loads: BenchLoads = {
    scope,
    tasks: attempt("tarefas", () => loadTasks(scope)),
    agenda: attempt("agenda", () => loadAgenda(scope)),
    focus: access.capabilities.labtest && (thread === "teste" || wants("comparar")) ? attempt("teste em foco", () => focusTest(scope, typeof teste === "string" ? teste : null)) : none,
    showlive: thread === "evento" || wants("showlive") ? attempt("ShowLive", loadShowLive) : none,
  };
  const first = me?.name?.trim().split(/\s+/)[0];
  const column = (side: boolean) => blocks.filter((id) => BLOCKS[id].side === side);

  return (
    <div className="mx-auto w-full max-w-[1240px] space-y-9 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <ToolHeader
        tour="home"
        title={`${greeting()}${first ? `, ${first}` : ""}`}
        description={
          <Suspense fallback={<SkeletonBlock className="h-5 w-72 max-w-full" />}>
            <Today loads={loads} />
          </Suspense>
        }
        actions={
          <div data-tour="organize">
            <BenchSettings trigger="page" persona={access.persona} on={bench.extras.map((f) => f.id)} blocks={bench.blocks} inTeam={teamId !== null} />
          </div>
        }
      />

      <Suspense key={`${thread}-${teste ?? ""}`} fallback={<SkeletonBlock className="h-56" />}>
        <Lead thread={thread} threads={threads} loads={loads} />
      </Suspense>

      {blocks.length === 0 ? (
        <p className="border-y border-base-300 py-6 text-sm">Todos os blocos estão ocultos. Use “Organizar” para trazer algum de volta.</p>
      ) : (
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {[false, true].map((side) => (
            <div key={String(side)} className={`min-w-0 space-y-10 ${column(side).length ? "" : "hidden"}`}>
              {column(side).map((id) => {
                const View = BLOCK_VIEW[id];
                return (
                  <Suspense key={id} fallback={<BlockSkeleton id={id} />}>
                    <View {...loads} />
                  </Suspense>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BlockSkeleton({ id }: { id: BlockId }) {
  return (
    <div aria-busy="true">
      <p className="mb-3 text-lg font-black tracking-tight">{BLOCKS[id].label}</p>
      <SkeletonBlock className="h-32" />
    </div>
  );
}

/** O dia em uma ou duas frases, com o que está em aberto levando direto ao lugar. */
async function Today({ loads }: { loads: BenchLoads }) {
  const [tasks, agenda] = await Promise.all([loads.tasks, loads.agenda]);
  const count = (due: ReturnType<typeof dueOf>) => tasks?.items.filter((t) => dueOf(t.dueAt) === due).length ?? 0;
  const late = count("atrasadas");
  const today = count("hoje");
  const next = agenda?.rows[0];
  const link = "font-semibold text-base-content underline decoration-current/40 underline-offset-4 hover:decoration-current";
  if (agenda?.live)
    return (
      <p>
        O treino está acontecendo agora:{" "}
        <Link href={agenda.live.href} className={link}>
          entrar em {agenda.live.title}
        </Link>
        .
      </p>
    );
  const parts = [late && `${late} ${late === 1 ? "tarefa atrasada" : "tarefas atrasadas"}`, today && `${today} para hoje`].filter(Boolean).join(" e ");
  return (
    <p>
      {parts ? (
        <Link href="/dashboard/engrena/tarefas" className={link}>
          {parts}
        </Link>
      ) : (
        "Nenhuma tarefa com prazo para hoje"
      )}
      .{" "}
      {next && daysFromToday(next.at, undefined, next.allDay) <= 7 && (
        <>
          <Link href={next.href} className={link}>
            {next.title}
          </Link>{" "}
          {dayLabel(next.at, undefined, next.allDay)}
          {!next.allDay && ` às ${timeLabel(next.at)}`}.
        </>
      )}
    </p>
  );
}

/** O fio em foco. Se a leitura falhar, a bancada segue sem ele. */
async function Lead({ thread, threads, loads }: { thread: ThreadKind; threads: ThreadKind[]; loads: BenchLoads }) {
  const { scope } = loads;
  const switcher = threads.map((t) => ({ href: `/dashboard?fio=${t}`, label: THREAD_LABEL[t], active: t === thread }));
  switch (thread) {
    case "teste": {
      const data = await loads.focus;
      if (!data) return null;
      const { focus, others } = data;
      const tests = focus && !others.some((t) => t.id === focus.id) ? [{ id: focus.id, name: focus.name }, ...others] : others;
      return <ThreadView thread={testThread(focus, dayLabel)} switcher={switcher} picker={focus ? { label: "Trocar teste", param: "teste", current: focus.id, items: tests.map(({ id, name }) => ({ id, name })) } : undefined} />;
    }
    case "aula": {
      const facts = await attempt("aula em foco", () => loadLesson(scope));
      return facts && <ThreadView thread={lessonThread(facts, dayLabel)} switcher={switcher} />;
    }
    case "evento": {
      const live = await loads.showlive;
      const facts = await attempt("evento em foco", () => loadEventFacts(scope, live));
      return facts && <ThreadView thread={eventThread(facts, dayLabel)} switcher={switcher} />;
    }
    case "liga": {
      const facts = await attempt("liga em foco", async () => loadLeagueFacts(scope, await loadNavCompetition(scope)));
      return facts && <ThreadView thread={leagueThread(facts)} switcher={switcher} />;
    }
  }
}
