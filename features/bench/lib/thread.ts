/**
 * O fio de trabalho: por quais ferramentas o assunto atual já passou e qual é o
 * próximo passo. Puro (sem banco): recebe o que existe e devolve as etapas, para
 * a página desenhar e os testes conferirem.
 *
 * Cada etapa que falta oferece a ação que leva o que já foi feito para a próxima
 * ferramenta, sem digitar de novo.
 */
export type StepAction =
  | { kind: "link"; label: string; href: string; external?: boolean }
  | { kind: "conclusao"; label: string; testId: string; versionId: string | null }
  | { kind: "tarefa"; label: string; testId: string }
  | { kind: "pagina"; label: string; testId: string }
  | { kind: "quadro"; label: string; eventId: string }
  | { kind: "roteiro"; label: string; eventId: string }
  | { kind: "revisao"; label: string; examId: string }
  | { kind: "quadro-projeto"; label: string; projectId: string }
  | { kind: "pagina-caderno"; label: string; notebookId: string };

export type Step = {
  id: string;
  /** Ferramenta onde a etapa vive. */
  tool: string;
  title: string;
  detail?: string;
  href?: string;
  /** `feito`; `vez` = a próxima; `falta` = depois dela; `livre` = opcional, sem ordem. */
  state: "feito" | "vez" | "falta" | "livre";
  action?: StepAction;
};

export type Thread = { title: string; href: string | null; intro: string; steps: Step[] };

type Draft = Omit<Step, "state"> & { done: boolean; free?: boolean };

/** A primeira etapa que falta é a vez; as seguintes esperam. */
export function sequence(drafts: Draft[]): Step[] {
  let found = false;
  return drafts.map(({ done, free, ...step }) => {
    if (done) return { ...step, state: "feito" as const };
    if (free) return { ...step, state: "livre" as const };
    const state = found ? ("falta" as const) : ("vez" as const);
    found = true;
    return { ...step, state };
  });
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/* ------------------------------------------------------------------ teste */

export type TestFacts = {
  id: string;
  name: string;
  runs: number;
  lastRun: string | null;
  version: { id: string; name: string; number: number } | null;
  conclusion: { body: string; kind: string } | null;
  task: { title: string; href: string; done: boolean } | null;
  page: { title: string; href: string } | null;
};

export function testThread(t: TestFacts | null, when: (iso: string) => string): Thread {
  if (!t)
    return {
      title: "Comece pelo primeiro teste",
      href: null,
      intro: "O que você medir aqui segue para a conclusão, a tarefa e a página da equipe.",
      steps: sequence([
        { id: "teste", tool: "LabTest", title: "Criar um teste", detail: "Uma saída, um motor ou um sensor.", done: false, action: { kind: "link", label: "Novo teste", href: "/dashboard/labtest/new" } },
        { id: "rodadas", tool: "LabTest", title: "Registrar execuções", detail: "Uma por tentativa, logo depois que ela acontece.", done: false },
        { id: "conclusao", tool: "LabTest", title: "Escrever a conclusão", detail: "O que o resultado mostrou.", done: false },
        { id: "tarefa", tool: "Kanban", title: "Virar tarefa", detail: "Com o teste já ligado ao cartão.", done: false },
        { id: "pagina", tool: "Documentos", title: "Compartilhar com a equipe", detail: "Página com o gráfico do teste.", done: false },
      ]),
    };
  const run = `/dashboard/labtest/${t.id}/execute`;
  return {
    title: t.name,
    href: `/dashboard/labtest/${t.id}`,
    intro: "",
    steps: sequence([
      {
        id: "rodadas",
        tool: "LabTest",
        title: t.runs ? plural(t.runs, "execução", "execuções") : "Nenhuma execução ainda",
        detail: t.lastRun ? `Última ${when(t.lastRun)}` : "Registre a primeira tentativa.",
        href: t.runs ? `/dashboard/labtest/${t.id}` : undefined,
        done: t.runs > 0,
        action: { kind: "link", label: t.runs ? "Rodar de novo" : "Rodar agora", href: run },
      },
      {
        id: "versao",
        tool: "Configuração",
        title: t.version ? t.version.name : "Sem versão registrada",
        detail: t.version ? `Versão ${t.version.number}` : "Anote o que mudou no robô para comparar depois.",
        href: `/dashboard/labtest/${t.id}`,
        done: !!t.version,
        free: true,
      },
      {
        id: "conclusao",
        tool: "Conclusão",
        title: t.conclusion ? clip(t.conclusion.body, 90) : "O que o resultado mostrou?",
        href: t.conclusion ? `/dashboard/labtest/${t.id}` : undefined,
        done: !!t.conclusion,
        action: t.conclusion || !t.runs ? undefined : { kind: "conclusao", label: "Escrever", testId: t.id, versionId: t.version?.id ?? null },
      },
      {
        id: "tarefa",
        tool: "Kanban",
        title: t.task ? clip(t.task.title, 70) : "Transformar em tarefa",
        detail: t.task ? (t.task.done ? "Concluída" : "Em aberto") : "O cartão já sai ligado ao teste.",
        href: t.task?.href,
        done: !!t.task,
        action: t.task || !t.runs ? undefined : { kind: "tarefa", label: "Criar tarefa", testId: t.id },
      },
      {
        id: "pagina",
        tool: "Documentos",
        title: t.page ? clip(t.page.title, 70) : "Mostrar para a equipe",
        detail: t.page ? undefined : "Página com o gráfico, a versão e a conclusão.",
        href: t.page?.href,
        done: !!t.page,
        action: t.page || !t.runs ? undefined : { kind: "pagina", label: "Gerar página", testId: t.id },
      },
    ]),
  };
}

/* ------------------------------------------------------------------- aula */

export type LessonFacts = {
  plan: { title: string; href: string; updatedAt: string } | null;
  exam: { id: string; title: string; phase: string; answered: number; code: string | null; weak: { theme: string; pct: number } | null } | null;
  review: { title: string; href: string; done: boolean } | null;
};

export function lessonThread({ plan, exam, review }: LessonFacts, when: (iso: string) => string): Thread {
  const examHref = exam ? `/dashboard/ensino/provas/${exam.id}` : null;
  return {
    title: exam?.title ?? plan?.title ?? "Comece pela próxima aula",
    href: examHref ?? plan?.href ?? null,
    intro: exam || plan ? "" : "Do plano à revisão: o que a turma errar volta como tarefa para a próxima aula.",
    steps: sequence([
      { id: "plano", tool: "Planos", title: plan ? clip(plan.title, 70) : "Planejar a aula", detail: plan ? `Editado ${when(plan.updatedAt)}` : "Objetivo, etapas e materiais.", href: plan?.href, done: !!plan, action: plan ? undefined : { kind: "link", label: "Novo plano", href: "/dashboard/ensino/planos?novo=1" } },
      { id: "prova", tool: "Provas", title: exam ? clip(exam.title, 70) : "Montar a prova", detail: exam ? exam.phase : "Com as suas questões ou as do banco.", href: examHref ?? undefined, done: !!exam && exam.phase !== "Rascunho", action: !exam ? { kind: "link", label: "Nova prova", href: "/dashboard/ensino/provas?novo=1" } : exam.phase === "Rascunho" ? { kind: "link", label: "Terminar", href: examHref! } : undefined },
      { id: "entregas", tool: "Turma", title: exam?.answered ? plural(exam.answered, "entrega", "entregas") : "Esperando a turma", detail: exam?.code ? `Código ${exam.code}` : "A turma entra com um código.", href: exam?.answered ? examHref! : undefined, done: !!exam?.answered },
      { id: "erros", tool: "Resultado", title: exam?.weak ? `${exam.weak.theme}: ${exam.weak.pct}% de acerto` : exam?.answered ? "Nenhum tema abaixo do esperado" : "Onde a turma errou", href: exam?.answered ? examHref! : undefined, done: !!exam?.answered },
      { id: "revisao", tool: "Kanban", title: review ? clip(review.title, 70) : "Preparar a revisão", detail: review ? (review.done ? "Concluída" : "Em aberto") : "Uma tarefa com o tema mais fraco.", href: review?.href, done: !!review, free: !!exam?.answered && !exam.weak, action: review || !exam?.weak ? undefined : { kind: "revisao", label: "Criar tarefa", examId: exam.id } },
    ]),
  };
}

/* ----------------------------------------------------------------- evento */

export type EventFacts = {
  event: { id: string; title: string; at: string; href: string; location: string | null } | null;
  board: { title: string; href: string } | null;
  page: { title: string; href: string } | null;
  live: { name: string; status: "live" | "draft" | "finished"; href: string } | null;
  showliveUrl: string;
};

export function eventThread({ event, board, page, live, showliveUrl }: EventFacts, when: (iso: string) => string): Thread {
  return {
    title: event?.title ?? "Comece pela data do evento",
    href: event?.href ?? null,
    intro: event ? "" : "Com o evento no calendário, o quadro de tarefas e o roteiro saem prontos daqui.",
    steps: sequence([
      { id: "data", tool: "Calendário", title: event ? `Acontece ${when(event.at)}` : "Marcar a data", detail: event ? (event.location ?? "Sem local definido") : "Crie um evento do tipo competição.", href: event?.href, done: !!event, action: event ? undefined : { kind: "link", label: "Abrir calendário", href: "/dashboard/calendar" } },
      { id: "quadro", tool: "Kanban", title: board ? clip(board.title, 70) : "Dividir as tarefas", detail: board ? undefined : "Quadro com etapas de preparação.", href: board?.href, done: !!board, action: board || !event ? undefined : { kind: "quadro", label: "Montar quadro", eventId: event.id } },
      { id: "roteiro", tool: "Documentos", title: page ? clip(page.title, 70) : "Escrever o roteiro", detail: page ? undefined : "Programação, salas, avaliadores e voluntários.", href: page?.href, done: !!page, action: page || !event ? undefined : { kind: "roteiro", label: "Criar roteiro", eventId: event.id } },
      { id: "placar", tool: "ShowLive", title: live ? clip(live.name, 70) : "Preparar o placar", detail: live ? { live: "Ao vivo agora", draft: "Rascunho", finished: "Encerrado" }[live.status] : "Equipes, rodadas e telão.", href: undefined, done: !!live && live.status !== "draft", action: { kind: "link", label: live ? "Abrir" : "Criar no ShowLive", href: live?.href ?? showliveUrl, external: true } },
    ]),
  };
}

/* ------------------------------------------------------------------- liga */

export type LeagueFacts = {
  league: { key: string; label: string; full: string } | null;
  nextEvent: { title: string; href: string; at: string } | null;
  started: { title: string; href: string } | null;
};

export function leagueThread({ league, nextEvent, started }: LeagueFacts): Thread {
  const base = league ? `/${league.key}` : null;
  return {
    title: league ? league.full : "Escolha uma liga para começar",
    href: base,
    intro: league ? "" : "Com uma liga marcada, as regras, o pontuador e os próximos eventos aparecem aqui.",
    steps: sequence([
      { id: "liga", tool: "Ligas", title: league ? `Você acompanha a ${league.label}` : "Escolher a liga", href: base ?? undefined, done: !!league, action: league ? undefined : { kind: "link", label: "Ver as ligas", href: "/dashboard/leagues" } },
      { id: "regras", tool: "Regras", title: "Entender a temporada", detail: "Manuais e documentos oficiais.", done: false, free: true, action: base ? { kind: "link", label: "Ler as regras", href: `${base}/docs` } : undefined },
      { id: "round", tool: "Pontuador", title: "Contar um round", detail: "Marque o que o robô fez e veja o total.", done: false, free: true, action: base ? { kind: "link", label: "Abrir pontuador", href: `${base}/score` } : undefined },
      { id: "evento", tool: "Eventos", title: nextEvent ? clip(nextEvent.title, 70) : "Achar uma competição", detail: nextEvent ? nextEvent.at : "Etapas, seletivas e transmissões.", href: nextEvent?.href, done: false, free: true, action: nextEvent ? undefined : { kind: "link", label: "Ver eventos", href: "/news?categoria=eventos#lista" } },
      { id: "projeto", tool: "Documentos", title: started ? clip(started.title, 70) : "Começar o seu projeto", detail: started ? "Seu último trabalho" : "Uma ideia, um desenho, um teste.", href: started?.href, done: !!started, free: true, action: started ? undefined : { kind: "link", label: "Abrir documentos", href: "/dashboard/documents" } },
    ]),
  };
}

/* ---------------------------------------------------------------- caderno */

export type NotebookFacts = {
  id: string;
  name: string;
  photos: number;
  lastPhoto: { title: string; at: string } | null;
  studio: boolean;
  diagrams: { id: string; title: string }[];
  test: { title: string; href: string } | null;
  page: { title: string; href: string } | null;
};

export function notebookThread(n: NotebookFacts | null, when: (iso: string) => string): Thread {
  const href = n ? `/dashboard/quickbrick/${n.id}` : null;
  const open = (label: string): StepAction | undefined => (href ? { kind: "link", label, href } : undefined);
  return {
    title: n?.name ?? "Um caderno para cada robô",
    href,
    intro: n ? "" : "As versões, a estratégia e os testes do robô ficam ligados, do primeiro protótipo ao torneio.",
    steps: sequence([
      ...(n ? [] : [{ id: "caderno", tool: "QuickBrick", title: "Criar o caderno", detail: "Nome do robô e a liga.", done: false, action: { kind: "link" as const, label: "Novo caderno", href: "/dashboard/quickbrick?novo=1" } }]),
      { id: "versao", tool: "Versões", title: n?.photos ? plural(n.photos, "versão com foto", "versões com foto") : "Fotografar a versão", detail: n?.lastPhoto ? `${clip(n.lastPhoto.title, 40)}, ${when(n.lastPhoto.at)}` : "Foto, data e o que mudou.", href: n?.photos ? href! : undefined, done: !!n?.photos, action: n?.photos ? undefined : open("Adicionar foto") },
      { id: "studio", tool: "Studio 2.0", title: n?.studio ? "Modelo 3D guardado" : "Guardar o modelo 3D", detail: n?.studio ? undefined : "Arquivo .io do robô.", href: n?.studio ? href! : undefined, done: !!n?.studio, free: true },
      { id: "estrategia", tool: "Diagramas", title: n?.diagrams.length ? clip(n.diagrams[0].title, 70) : "Planejar a estratégia", detail: n && n.diagrams.length > 1 ? `e mais ${n.diagrams.length - 1}` : n?.diagrams.length ? undefined : "Mesa, riscos e missões.", href: n?.diagrams.length ? `${href}/diagramas/${n.diagrams[0].id}` : undefined, done: !!n?.diagrams.length, action: n?.diagrams.length ? undefined : open("Abrir caderno") },
      { id: "teste", tool: "LabTest", title: n?.test ? clip(n.test.title, 70) : "Testar esta versão", detail: n?.test ? undefined : "O teste já sai ligado ao caderno.", href: n?.test?.href, done: !!n?.test, action: n && !n.test ? { kind: "link", label: "Novo teste", href: `/dashboard/labtest/new?caderno=${n.id}` } : undefined },
      { id: "pagina", tool: "Documentos", title: n?.page ? clip(n.page.title, 70) : "Mostrar para a equipe", detail: n?.page ? undefined : "Página com as versões e os diagramas.", href: n?.page?.href, done: !!n?.page, action: n && !n.page ? { kind: "pagina-caderno", label: "Gerar página", notebookId: n.id } : undefined },
    ]),
  };
}

/* ---------------------------------------------------------------- projeto */

export type ProjectFacts = {
  id: string;
  name: string;
  objectives: { done: boolean }[];
  counts: Partial<Record<string, number>>;
};

export function projectThread(p: ProjectFacts | null): Thread {
  const href = p ? `/dashboard/engrena/projetos/${p.id}` : null;
  const n = (kind: string) => p?.counts[kind] ?? 0;
  const met = p?.objectives.filter((o) => o.done).length ?? 0;
  const open = (label: string): StepAction | undefined => (href ? { kind: "link", label, href } : undefined);
  const tests = n("test") + n("quickbrick") + n("anatix");
  return {
    title: p?.name ?? "Um projeto junta tudo sem copiar",
    href,
    intro: p ? "" : "Páginas, tarefas, testes e decisões da mesma iniciativa, cada um na sua ferramenta.",
    steps: sequence([
      { id: "objetivos", tool: "Projeto", title: !p ? "Criar o projeto" : p.objectives.length ? `${met} de ${p.objectives.length} objetivos` : "Definir os objetivos", detail: p ? undefined : "Em branco ou a partir de um modelo.", href: p?.objectives.length ? href! : undefined, done: !!p?.objectives.length, action: !p ? { kind: "link", label: "Novo projeto", href: "/dashboard/engrena/projetos?novo=1" } : p.objectives.length ? undefined : open("Abrir projeto") },
      { id: "paginas", tool: "Documentos", title: n("document") ? plural(n("document"), "página", "páginas") : "Escrever o plano", detail: n("document") ? undefined : "O problema, a ideia e o que falta saber.", href: n("document") ? href! : undefined, done: n("document") > 0, action: n("document") ? undefined : open("Adicionar página") },
      { id: "tarefas", tool: "Kanban", title: n("board") + n("card") ? plural(n("board") + n("card"), "quadro ou tarefa", "quadros e tarefas") : "Dividir as tarefas", detail: n("board") + n("card") ? undefined : "O quadro já entra no projeto.", href: n("board") + n("card") ? href! : undefined, done: n("board") + n("card") > 0, action: !p || n("board") + n("card") ? undefined : { kind: "quadro-projeto", label: "Montar quadro", projectId: p.id } },
      { id: "testes", tool: "LabTest", title: tests ? plural(tests, "experimento", "experimentos") : "Provar que funciona", detail: tests ? undefined : "Testes e versões do robô.", href: tests ? href! : undefined, done: tests > 0, action: tests ? undefined : open("Ligar um teste") },
      { id: "decisoes", tool: "Decisões", title: n("decision") ? plural(n("decision"), "decisão registrada", "decisões registradas") : "Registrar a decisão", detail: n("decision") ? undefined : "O que foi escolhido e por quê.", href: n("decision") ? href! : undefined, done: n("decision") > 0, action: !p || n("decision") ? undefined : { kind: "link", label: "Registrar", href: `/dashboard/engrena/decisoes/nova?sobre=project:${p.id}` } },
    ]),
  };
}
